// 2D Canvas renderer for Vespera Drift: parallax starfield, nebulae, procedural planets, ship silhouette, lidar, and radar.

import { WORLD_RADIUS } from './config.js';

export function renderWorld(ctx, canvas, state) {
  const { sector, ship, scanner, time } = state;
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;

  // Deep space background gradient
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.85);
  bg.addColorStop(0, '#0a1428');
  bg.addColorStop(0.6, '#050a16');
  bg.addColorStop(1, '#02040a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Parallax starfield
  for (const s of sector.stars) {
    const sx = ((s.x - ship.x * s.depth) % (w + 200) + (w + 200)) % (w + 200) - 100;
    const sy = ((s.y - ship.y * s.depth) % (h + 200) + (h + 200)) % (h + 200) - 100;
    const twinkle = 0.78 + 0.22 * Math.sin(time * 2.1 + s.x * 0.03);
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Camera transform centered on ship
  ctx.save();
  ctx.translate(cx - ship.x, cy - ship.y);

  // Subtle astronavigation sector rings around star
  ctx.strokeStyle = 'rgba(77, 226, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let r = 400; r <= WORLD_RADIUS; r += 400) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fuel-rich volumetric nebulae
  for (const neb of sector.nebulae) {
    const grad = ctx.createRadialGradient(neb.x, neb.y, neb.radius * 0.08, neb.x, neb.y, neb.radius);
    grad.addColorStop(0, neb.color);
    grad.addColorStop(0.55, neb.color.replace(/0\.\d+\)/, '0.09)'));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(77, 226, 255, 0.14)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.radius * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Central Star
  drawStar(ctx, sector.star, time);

  // Helios / Sector Warp Gate
  drawGate(ctx, sector.gate, time);

  // Planets
  for (const planet of sector.planets) {
    drawPlanet(ctx, planet, sector.star, time);
  }

  // Derelict Beacons
  for (const beacon of sector.beacons) {
    if (!beacon.recovered) drawBeacon(ctx, beacon, time);
  }

  // Asteroids
  for (const ast of sector.asteroids) {
    drawAsteroid(ctx, ast);
  }

  // Lidar Scan Pulses & Echoes
  for (const pulse of scanner.pulses) {
    const alpha = Math.max(0, 1 - pulse.radius / pulse.maxRadius);
    ctx.strokeStyle = `rgba(77, 226, 255, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(77, 226, 255, ${(alpha * 0.06).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const echo of scanner.echoes) {
    const t = 1 - echo.life / echo.maxLife;
    ctx.strokeStyle = echo.color;
    ctx.globalAlpha = Math.max(0, echo.life / echo.maxLife);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(echo.x, echo.y, echo.radius + t * 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Exhaust Particles
  for (const p of ship.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ship Silhouette & Velocity Vector
  drawShip(ctx, ship, time);

  ctx.restore();

  // Off-screen directional compass chevron toward the Helios / Warp Gate
  drawGateCompass(ctx, w, h, ship, sector.gate);
}

function drawGateCompass(ctx, w, h, ship, gate) {
  const dx = gate.x - ship.x;
  const dy = gate.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < Math.min(w, h) * 0.42) return;
  const angle = Math.atan2(dy, dx);
  const edgeR = Math.min(w, h) * 0.39;
  const px = w / 2 + Math.cos(angle) * edgeR;
  const py = h / 2 + Math.sin(angle) * edgeR;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.fillStyle = '#44e5a0';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, star, time) {
  const pulse = 1 + 0.04 * Math.sin(time * 2.4);
  const halo = ctx.createRadialGradient(star.x, star.y, star.radius * 0.4, star.x, star.y, star.radius * 3.2 * pulse);
  halo.addColorStop(0, star.color);
  halo.addColorStop(0.32, star.glow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 3.2 * pulse, 0, Math.PI * 2);
  ctx.fill();

  const core = ctx.createRadialGradient(star.x - 16, star.y - 16, 8, star.x, star.y, star.radius);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.65, star.color);
  core.addColorStop(1, 'rgba(255, 160, 60, 0.9)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlanet(ctx, planet, star, time) {
  const { x, y, radius, biome } = planet;

  // Orbit docking ring
  ctx.strokeStyle = planet.surveyed
    ? 'rgba(68, 229, 160, 0.25)'
    : planet.scanned
      ? 'rgba(77, 226, 255, 0.24)'
      : 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.arc(x, y, planet.orbitRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Back half of rings
  if (biome.hasRings) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(planet.ringTilt);
    ctx.strokeStyle = biome.isRelic ? 'rgba(185, 131, 255, 0.5)' : 'rgba(242, 207, 148, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.85, radius * 0.46, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Atmospheric halo
  const atmo = ctx.createRadialGradient(x, y, radius * 0.85, x, y, radius * 1.48);
  atmo.addColorStop(0, biome.atmosphere);
  atmo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.48, 0, Math.PI * 2);
  ctx.fill();

  // Planet body clipped
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();

  const sunAngle = Math.atan2(star.y - y, star.x - x);
  const lx = x + Math.cos(sunAngle) * radius * 0.45;
  const ly = y + Math.sin(sunAngle) * radius * 0.45;

  const surf = ctx.createRadialGradient(lx, ly, radius * 0.1, x, y, radius * 1.15);
  surf.addColorStop(0, biome.palette[2]);
  surf.addColorStop(0.55, biome.palette[1]);
  surf.addColorStop(1, biome.palette[0]);
  ctx.fillStyle = surf;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

  // Surface bands / craters
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (const f of planet.features) {
    ctx.beginPath();
    ctx.arc(x + f.fx * radius, y + f.fy * radius, f.fr * radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Night-side terminator shadow
  const sx = x - Math.cos(sunAngle) * radius * 0.65;
  const sy = y - Math.sin(sunAngle) * radius * 0.65;
  const shadow = ctx.createRadialGradient(sx, sy, radius * 0.1, sx, sy, radius * 1.1);
  shadow.addColorStop(0, 'rgba(3, 6, 14, 0.72)');
  shadow.addColorStop(1, 'rgba(3, 6, 14, 0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();

  // Front half of rings
  if (biome.hasRings) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(planet.ringTilt);
    ctx.strokeStyle = biome.isRelic ? 'rgba(210, 168, 255, 0.72)' : 'rgba(255, 224, 168, 0.65)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.85, radius * 0.46, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // Relic Monolith beacon pulse
  if (biome.isRelic && !planet.artifactClaimed) {
    const ringR = radius + 12 + (Math.sin(time * 3) * 4 + 4);
    ctx.strokeStyle = 'rgba(185, 131, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Label beneath planet
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.surveyed ? '#44e5a0' : planet.scanned ? '#e6f0ff' : '#8aa2c2';
  const tag = planet.scanned ? `${planet.name} · ${biome.label}` : 'UNCHARTED BODY';
  ctx.fillText(tag, x, y + radius + 22);
}

function drawBeacon(ctx, beacon, time) {
  const pulse = 0.65 + 0.35 * Math.sin(time * 5);
  ctx.save();
  ctx.translate(beacon.x, beacon.y);
  ctx.rotate(time * 0.7);
  ctx.strokeStyle = `rgba(255, 190, 85, ${pulse})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(-10, -10, 20, 20);
  ctx.fillStyle = '#ffbe55';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (beacon.scanned) {
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffbe55';
    ctx.fillText(beacon.name, beacon.x, beacon.y + 26);
  }
}

function drawAsteroid(ctx, ast) {
  ctx.save();
  ctx.translate(ast.x, ast.y);
  ctx.rotate(ast.rot);
  ctx.fillStyle = '#364154';
  ctx.strokeStyle = '#60708a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ast.verts.forEach((v, i) => {
    const vx = Math.cos(v.a) * v.r;
    const vy = Math.sin(v.a) * v.r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGate(ctx, gate, time) {
  ctx.save();
  ctx.translate(gate.x, gate.y);

  // Outer vortex glow
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, gate.radius * 1.9);
  glow.addColorStop(0, 'rgba(68, 229, 160, 0.55)');
  glow.addColorStop(0.55, 'rgba(77, 226, 255, 0.22)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, gate.radius * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Rotating ring segments
  ctx.rotate(time * 0.6);
  ctx.strokeStyle = '#44e5a0';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, gate.radius, i * (Math.PI / 2) + 0.18, (i + 1) * (Math.PI / 2) - 0.18);
    ctx.stroke();
  }
  ctx.restore();

  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#44e5a0';
  ctx.fillText(gate.name, gate.x, gate.y + gate.radius + 22);
}

function drawShip(ctx, ship, time) {
  // Velocity vector indicator
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 18) {
    ctx.strokeStyle = 'rgba(77, 226, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x + ship.vx * 0.32, ship.y + ship.vy * 0.32);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Nebula scoop shimmer
  if (ship.inNebula) {
    ctx.strokeStyle = 'rgba(68, 229, 160, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Main engine flame plume
  if (ship.thrusting) {
    const flameLen = (ship.boosting ? 28 : 18) + Math.sin(time * 42) * 4;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flameLen, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, ship.boosting ? '#4de2ff' : '#ffbe55');
    grad.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flameLen, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }

  // RV Solis-IV hull silhouette
  ctx.fillStyle = '#dce9f8';
  ctx.strokeStyle = '#5da8ff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(20, 0);        // Nose cone
  ctx.lineTo(6, -7);        // Starboard fuselage
  ctx.lineTo(-10, -15);     // Swept wing tip
  ctx.lineTo(-15, -10);
  ctx.lineTo(-12, -5);
  ctx.lineTo(-15, 0);       // Engine bell
  ctx.lineTo(-12, 5);
  ctx.lineTo(-15, 10);
  ctx.lineTo(-10, 15);      // Port wing tip
  ctx.lineTo(6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing cockpit canopy
  ctx.fillStyle = '#4de2ff';
  ctx.beginPath();
  ctx.ellipse(5, 0, 6, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderRadar(radarCanvas, sector, ship) {
  const ctx = radarCanvas.getContext('2d');
  const size = radarCanvas.width;
  const half = size / 2;
  const scale = (half - 10) / WORLD_RADIUS;

  ctx.clearRect(0, 0, size, size);

  // Range rings
  ctx.strokeStyle = 'rgba(77, 226, 255, 0.16)';
  ctx.lineWidth = 1;
  for (const frac of [0.33, 0.66, 1]) {
    ctx.beginPath();
    ctx.arc(half, half, (half - 8) * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Nebulae
  for (const neb of sector.nebulae) {
    ctx.fillStyle = 'rgba(77, 226, 255, 0.12)';
    ctx.beginPath();
    ctx.arc(half + neb.x * scale, half + neb.y * scale, Math.max(4, neb.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }

  // Central Star
  ctx.fillStyle = sector.star.color;
  ctx.beginPath();
  ctx.arc(half, half, 4, 0, Math.PI * 2);
  ctx.fill();

  // Planets
  for (const p of sector.planets) {
    const px = half + p.x * scale;
    const py = half + p.y * scale;
    ctx.fillStyle = p.surveyed ? '#44e5a0' : p.biome.isRelic ? '#b983ff' : p.scanned ? '#4de2ff' : 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(px, py, p.biome.isRelic ? 3.5 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beacons
  for (const b of sector.beacons) {
    if (b.recovered || !b.scanned) continue;
    ctx.fillStyle = '#ffbe55';
    ctx.fillRect(half + b.x * scale - 2, half + b.y * scale - 2, 4, 4);
  }

  // Gate
  ctx.strokeStyle = '#44e5a0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(half + sector.gate.x * scale, half + sector.gate.y * scale, 4, 0, Math.PI * 2);
  ctx.stroke();

  // Ship blip + heading
  const sx = half + ship.x * scale;
  const sy = half + ship.y * scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4de2ff';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(ship.angle) * 9, sy + Math.sin(ship.angle) * 9);
  ctx.stroke();
}
