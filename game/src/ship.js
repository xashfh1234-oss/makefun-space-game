// Ship state, inertial flight physics, fuel management, nebula scooping, and upgrades.

import { SHIP_BASE, UPGRADES, WORLD_RADIUS } from './config.js';

export function createShip() {
  return {
    x: 260,
    y: 120,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 4,
    radius: 16,
    fuel: SHIP_BASE.maxFuel,
    maxFuel: SHIP_BASE.maxFuel,
    hull: SHIP_BASE.maxHull,
    maxHull: SHIP_BASE.maxHull,
    data: 0,
    relics: 0,
    thrusting: false,
    boosting: false,
    braking: false,
    inNebula: false,
    orbitTarget: null,
    scanTimer: 0,
    invulnTimer: 0,
    particles: [],
    upgrades: {
      thruster: 0,
      scanner: 0,
      tank: 0,
      hull: 0,
    },
  };
}

export function getShipStats(ship) {
  return {
    thrust: SHIP_BASE.thrust * (1 + ship.upgrades.thruster * 0.2),
    fuelBurn: SHIP_BASE.fuelBurnPerSec * Math.pow(0.85, ship.upgrades.thruster),
    scanRange: SHIP_BASE.scanRange + ship.upgrades.scanner * 260,
    scoopMult: 1 + ship.upgrades.tank * 0.25,
  };
}

export function applyUpgrade(ship, upgradeId) {
  const def = UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return false;
  const level = ship.upgrades[upgradeId] || 0;
  const cost = def.cost + level * 20;
  if (level >= def.maxLevel || ship.data < cost) return false;

  ship.data -= cost;
  ship.upgrades[upgradeId] = level + 1;

  if (upgradeId === 'tank') {
    ship.maxFuel += 30;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 30);
  } else if (upgradeId === 'hull') {
    ship.maxHull += 25;
    ship.hull = ship.maxHull;
  }
  return true;
}

export function updateShip(ship, sector, input, dt, audio, onImpact) {
  const stats = getShipStats(ship);
  ship.scanTimer = Math.max(0, ship.scanTimer - dt);
  ship.invulnTimer = Math.max(0, ship.invulnTimer - dt);

  // Rotation via keyboard or mouse steering
  if (input.left) ship.angle -= SHIP_BASE.turnSpeed * dt;
  if (input.right) ship.angle += SHIP_BASE.turnSpeed * dt;

  // Main engine thrust
  ship.thrusting = false;
  ship.boosting = false;
  ship.braking = input.brake;

  if (input.up && ship.fuel > 0) {
    const boost = input.boost && ship.fuel > 2;
    const accel = stats.thrust * (boost ? SHIP_BASE.boostMult : 1);
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    const burn = stats.fuelBurn * (boost ? SHIP_BASE.boostBurnMult : 1) * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.thrusting = true;
    ship.boosting = boost;
    audio.playThrustTick(boost);

    // Exhaust particles
    const backX = ship.x - Math.cos(ship.angle) * 16;
    const backY = ship.y - Math.sin(ship.angle) * 16;
    ship.particles.push({
      x: backX + (Math.random() - 0.5) * 4,
      y: backY + (Math.random() - 0.5) * 4,
      vx: ship.vx - Math.cos(ship.angle) * (boost ? 175 : 115) + (Math.random() - 0.5) * 28,
      vy: ship.vy - Math.sin(ship.angle) * (boost ? 175 : 115) + (Math.random() - 0.5) * 28,
      life: boost ? 0.42 : 0.3,
      maxLife: boost ? 0.42 : 0.3,
      color: boost ? '#4de2ff' : '#ffbe55',
      size: boost ? 4.2 : 3,
    });
  } else if (input.down && ship.fuel > 0) {
    // Reverse RCS thrusters
    ship.vx -= Math.cos(ship.angle) * stats.thrust * 0.48 * dt;
    ship.vy -= Math.sin(ship.angle) * stats.thrust * 0.48 * dt;
    ship.fuel = Math.max(0, ship.fuel - stats.fuelBurn * 0.45 * dt);
  }

  // Inertial dampers
  const drag = ship.braking ? SHIP_BASE.damperDrag : SHIP_BASE.drag;
  const dragPow = Math.pow(drag, dt * 60);
  ship.vx *= dragPow;
  ship.vy *= dragPow;

  // Gentle orbital gravity from central star & nearby planets
  const bodies = [sector.star, ...sector.planets];
  for (const body of bodies) {
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq) || 1;
    if (dist < body.radius * 5.2 && dist > body.radius + 14) {
      const pull = Math.min(95, body.gravity / distSq);
      ship.vx += (dx / dist) * pull * dt;
      ship.vy += (dy / dist) * pull * dt;
    }
    // Soft bounce off star/planet surface
    const minDist = body.radius + ship.radius;
    if (dist < minDist) {
      const nx = (ship.x - body.x) / dist;
      const ny = (ship.y - body.y) / dist;
      ship.x = body.x + nx * minDist;
      ship.y = body.y + ny * minDist;
      ship.vx = nx * 65;
      ship.vy = ny * 65;
      if (body === sector.star && ship.invulnTimer <= 0) {
        ship.hull = Math.max(0, ship.hull - 14);
        ship.invulnTimer = 0.8;
        audio.playImpact();
        onImpact('Solar corona scorched hull (-14% Hull)');
      }
    }
  }

  // Clamp max speed
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_BASE.maxSpeed) {
    const scale = SHIP_BASE.maxSpeed / speed;
    ship.vx *= scale;
    ship.vy *= scale;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Keep ship inside sector boundary
  const radial = Math.hypot(ship.x, ship.y);
  if (radial > WORLD_RADIUS) {
    const nx = ship.x / radial;
    const ny = ship.y / radial;
    ship.x = nx * WORLD_RADIUS;
    ship.y = ny * WORLD_RADIUS;
    ship.vx *= -0.35;
    ship.vy *= -0.35;
  }

  // Nebula fuel scooping
  ship.inNebula = false;
  for (const neb of sector.nebulae) {
    if (Math.hypot(ship.x - neb.x, ship.y - neb.y) < neb.radius * 0.82) {
      ship.inNebula = true;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + neb.fuelRate * stats.scoopMult * dt);
      break;
    }
  }

  // Asteroid drift & collision
  for (const ast of sector.asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;
    ast.rot += ast.vrot * dt;
    const dist = Math.hypot(ship.x - ast.x, ship.y - ast.y);
    if (dist < ast.radius + ship.radius && ship.invulnTimer <= 0) {
      ship.hull = Math.max(0, ship.hull - 10);
      ship.invulnTimer = 0.9;
      const nx = (ship.x - ast.x) / (dist || 1);
      const ny = (ship.y - ast.y) / (dist || 1);
      ship.vx = nx * 110;
      ship.vy = ny * 110;
      audio.playImpact();
      onImpact('Asteroid impact (-10% Hull)');
    }
  }

  // Detect nearest orbitable planet, beacon, or gate
  ship.orbitTarget = null;
  for (const planet of sector.planets) {
    if (Math.hypot(ship.x - planet.x, ship.y - planet.y) <= planet.orbitRadius) {
      ship.orbitTarget = { kind: 'planet', ref: planet };
      break;
    }
  }
  if (!ship.orbitTarget) {
    for (const beacon of sector.beacons) {
      if (!beacon.recovered && Math.hypot(ship.x - beacon.x, ship.y - beacon.y) <= 72) {
        ship.orbitTarget = { kind: 'beacon', ref: beacon };
        break;
      }
    }
  }
  if (!ship.orbitTarget && Math.hypot(ship.x - sector.gate.x, ship.y - sector.gate.y) <= sector.gate.radius + 54) {
    ship.orbitTarget = { kind: 'gate', ref: sector.gate };
  }

  // Update exhaust particles
  for (let i = ship.particles.length - 1; i >= 0; i--) {
    const p = ship.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.particles.splice(i, 1);
  }
}
