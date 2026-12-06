// Active pulse-wave lidar scanner, echo blips, and planetary/beacon discovery resolution.

import { SHIP_BASE } from './config.js';
import { getShipStats } from './ship.js';

export function createScanner() {
  return {
    pulses: [],
    echoes: [],
  };
}

export function triggerScan(scanner, ship, audio) {
  if (ship.scanTimer > 0) return false;
  if (ship.fuel < SHIP_BASE.scanCost) return false;

  const stats = getShipStats(ship);
  ship.fuel = Math.max(0, ship.fuel - SHIP_BASE.scanCost);
  ship.scanTimer = SHIP_BASE.scanCooldown;

  scanner.pulses.push({
    x: ship.x,
    y: ship.y,
    radius: 20,
    maxRadius: stats.scanRange,
    speed: 620,
    hitIds: new Set(),
  });

  audio.playScanPulse();
  return true;
}

export function updateScanner(scanner, sector, ship, dt, audio, logbook, onBanner) {
  for (let i = scanner.pulses.length - 1; i >= 0; i--) {
    const pulse = scanner.pulses[i];
    pulse.radius += pulse.speed * dt;

    // Check planets
    for (const planet of sector.planets) {
      if (pulse.hitIds.has(planet.id)) continue;
      const dist = Math.hypot(planet.x - pulse.x, planet.y - pulse.y);
      if (dist <= pulse.radius) {
        pulse.hitIds.add(planet.id);
        scanner.echoes.push({
          x: planet.x,
          y: planet.y,
          radius: planet.radius + 8,
          life: 1.1,
          maxLife: 1.1,
          color: planet.biome.isRelic ? '#b983ff' : '#4de2ff',
        });
        if (!planet.scanned) {
          planet.scanned = true;
          ship.data += 12;
          audio.playEchoPing(Boolean(planet.biome.isRelic));
          logbook.add(
            planet.biome.isRelic ? 'relic' : 'discovery',
            `LIDAR LOCK · ${planet.name}`,
            `${planet.biome.label} charted (+12 Data). Orbit to survey.`
          );
          if (planet.biome.isRelic) {
            onBanner('RELIC SIGNAL DETECTED', planet.name, 'Ancient Helios signature locked on orbital radar');
          }
        }
      }
    }

    // Check derelict beacons
    for (const beacon of sector.beacons) {
      if (pulse.hitIds.has(beacon.id)) continue;
      const dist = Math.hypot(beacon.x - pulse.x, beacon.y - pulse.y);
      if (dist <= pulse.radius) {
        pulse.hitIds.add(beacon.id);
        scanner.echoes.push({
          x: beacon.x,
          y: beacon.y,
          radius: 24,
          life: 1.2,
          maxLife: 1.2,
          color: '#ffbe55',
        });
        if (!beacon.scanned) {
          beacon.scanned = true;
          audio.playEchoPing(false);
          logbook.add('discovery', `SIGNAL · ${beacon.name}`, 'Derelict telemetry buoy located. Approach and press [E].');
        }
      }
    }

    // Check Helios / Warp Gate
    if (!pulse.hitIds.has('gate')) {
      const dist = Math.hypot(sector.gate.x - pulse.x, sector.gate.y - pulse.y);
      if (dist <= pulse.radius) {
        pulse.hitIds.add('gate');
        scanner.echoes.push({
          x: sector.gate.x,
          y: sector.gate.y,
          radius: sector.gate.radius + 12,
          life: 1.3,
          maxLife: 1.3,
          color: '#44e5a0',
        });
        if (!sector.gate.scanned) {
          sector.gate.scanned = true;
          audio.playEchoPing(true);
          logbook.add('discovery', `GATE LOCATED`, `${sector.gate.name} plotted on orbital radar.`);
        }
      }
    }

    if (pulse.radius >= pulse.maxRadius) {
      scanner.pulses.splice(i, 1);
    }
  }

  for (let i = scanner.echoes.length - 1; i >= 0; i--) {
    scanner.echoes[i].life -= dt;
    if (scanner.echoes[i].life <= 0) scanner.echoes.splice(i, 1);
  }
}
