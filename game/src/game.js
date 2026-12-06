// Main game loop, sector transitions, planet surveying, and deterministic screenshot modes for Vespera Drift.

import { SoundEngine } from './audio.js';
import { TOTAL_SECTORS } from './config.js';
import { generateSector } from './galaxy.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createLogbook } from './logbook.js';
import { renderRadar, renderWorld } from './render.js';
import { createScanner, triggerScan, updateScanner } from './scanner.js';
import { applyUpgrade, createShip, updateShip } from './ship.js';

const canvas = document.getElementById('space-canvas');
const ctx = canvas.getContext('2d');
const radarCanvas = document.getElementById('radar-canvas');

const params = new URLSearchParams(window.location.search);
let currentSeed = Number(params.get('seed')) || 1;
const shotMode = params.get('shot');

const audio = new SoundEngine();
const logbook = createLogbook();
const scanner = createScanner();

let sectorIndex = 0;
let sector = generateSector(0, currentSeed);
let ship = createShip();
let mode = 'title'; // title | playing | survey | victory | stranded
let simTime = 0;
let totalSurveyed = 0;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const hud = createHud({
  onLaunch() {
    if (mode === 'victory' || mode === 'stranded') {
      startNewExpedition(currentSeed);
    } else {
      mode = 'playing';
      hud.hideOverlay();
      logbook.add('discovery', 'LAUNCH · RV SOLIS-IV', 'Departing Vespera Rim. Pulse [SPACE] to scan nearby worlds.');
    }
  },
  onNewSeed() {
    currentSeed = Math.floor(Math.random() * 9000) + 1000;
    startNewExpedition(currentSeed);
  },
  onScan() {
    if (mode === 'playing') triggerScan(scanner, ship, audio);
  },
  onCloseSurvey() {
    if (mode === 'survey') {
      mode = 'playing';
      hud.closeSurveyModal();
    }
  },
  onToggleAudio() {
    return audio.toggle();
  },
});

const input = createInput(canvas, {
  onScan() {
    if (mode === 'playing') triggerScan(scanner, ship, audio);
  },
  onInteract() {
    if (mode === 'survey') {
      mode = 'playing';
      hud.closeSurveyModal();
      return;
    }
    if (mode !== 'playing' || !ship.orbitTarget) return;
    const target = ship.orbitTarget;
    if (target.kind === 'planet') {
      mode = 'survey';
      hud.openSurveyModal(target.ref, ship, surveyHandlers);
    } else if (target.kind === 'beacon') {
      recoverBeacon(target.ref);
    } else if (target.kind === 'gate') {
      engageGate(target.ref);
    }
  },
  onEscape() {
    if (mode === 'survey') {
      mode = 'playing';
      hud.closeSurveyModal();
    }
  },
  onCanvasClick(sx, sy) {
    if (mode !== 'playing') return;
    const dx = sx - canvas.width / 2;
    const dy = sy - canvas.height / 2;
    ship.angle = Math.atan2(dy, dx);
  },
});

const surveyHandlers = {
  onSurveyPlanet(planet) {
    if (planet.surveyed) return;
    planet.surveyed = true;
    planet.scanned = true;
    totalSurveyed += 1;
    ship.data += planet.biome.dataYield;
    if (planet.biome.isRelic && !planet.artifactClaimed) {
      planet.artifactClaimed = true;
      ship.relics += 1;
      audio.playDiscoveryChord(true);
      logbook.add('relic', `RELIC DECODED · ${planet.name}`, `Helios Obelisk synchronized (+${planet.biome.dataYield} Data, Relic ${ship.relics}/3).`);
      hud.showBanner('ANCIENT RELIC RECOVERED', `${planet.name} Monolith`, `Relic ${ship.relics}/3 · +${planet.biome.dataYield} Research Data`);
    } else {
      audio.playDiscoveryChord(false);
      logbook.add('discovery', `SURVEY · ${planet.name}`, `${planet.biome.label} cataloged (+${planet.biome.dataYield} Data).`);
      hud.showBanner('BIOME SURVEY COMPLETE', planet.name, `${planet.biome.label} · +${planet.biome.dataYield} Research Data`);
    }
  },
  onRefuelPlanet(planet) {
    if (planet.refueled || ship.fuel >= ship.maxFuel) return;
    planet.refueled = true;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + planet.biome.fuelYield);
    audio.playRefuel();
    logbook.add('discovery', `REFUEL · ${planet.name}`, `Synthesized +${planet.biome.fuelYield} propellant from orbital scoop.`);
  },
  onBuyUpgrade(upgradeId) {
    const ok = applyUpgrade(ship, upgradeId);
    if (ok) {
      audio.playDiscoveryChord(false);
      logbook.add('discovery', 'SYSTEM UPGRADED', `Installed ${upgradeId.toUpperCase()} module on RV Solis-IV.`);
    }
    return ok;
  },
};

function recoverBeacon(beacon) {
  beacon.recovered = true;
  beacon.scanned = true;
  ship.data += beacon.dataYield;
  ship.fuel = Math.min(ship.maxFuel, ship.fuel + beacon.fuelYield);
  // Reveal 2 closest unscanned planets
  const unscanned = sector.planets
    .filter((p) => !p.scanned)
    .sort((a, b) => Math.hypot(a.x - beacon.x, a.y - beacon.y) - Math.hypot(b.x - beacon.x, b.y - beacon.y));
  for (const p of unscanned.slice(0, 2)) {
    p.scanned = true;
  }
  audio.playDiscoveryChord(false);
  logbook.add('discovery', `BEACON · ${beacon.name}`, `Recovered +${beacon.dataYield} Data, +${beacon.fuelYield} Fuel, and star-chart coordinates.`);
  hud.showBanner('DERELICT BEACON RECOVERED', beacon.name, `+${beacon.dataYield} Data · +${beacon.fuelYield} Fuel · Chart updated`);
}

function engageGate(gate) {
  if (gate.isFinal) {
    if (ship.relics < 3) {
      hud.showBanner('HELIOS GATE LOCKED', '3 Relics Required', `Recovered ${ship.relics}/3 Relics. Scan for Relic Monoliths.`);
      return;
    }
    mode = 'victory';
    audio.playDiscoveryChord(true);
    const statsHtml = `
      <div class="metric-card"><div class="metric-k">DATA COLLECTED</div><div class="metric-v">${Math.round(ship.data)}</div></div>
      <div class="metric-card"><div class="metric-k">WORLDS SURVEYED</div><div class="metric-v">${totalSurveyed}</div></div>
      <div class="metric-card"><div class="metric-k">RELICS</div><div class="metric-v">${ship.relics} / 3</div></div>
    `;
    hud.showOverlay('victory', statsHtml);
    return;
  }

  if (!gate.isFinal && ship.relics < sectorIndex + 1) {
    hud.showBanner('WARP GATE LOCKED', 'Sector Relic Required', `Recover this sector's Relic Monolith before warping (${ship.relics}/${sectorIndex + 1}).`);
    return;
  }

  sectorIndex = Math.min(TOTAL_SECTORS - 1, sectorIndex + 1);
  sector = generateSector(sectorIndex, currentSeed);
  ship.x = 260;
  ship.y = 120;
  ship.vx = 0;
  ship.vy = 0;
  ship.fuel = Math.min(ship.maxFuel, ship.fuel + 25);
  scanner.pulses.length = 0;
  scanner.echoes.length = 0;
  audio.playDiscoveryChord(true);
  logbook.add('relic', `WARP JUMP · SECTOR ${sector.theme.id}`, `Entered ${sector.theme.name} (+25 reserve fuel).`);
  hud.showBanner(`ENTERED SECTOR ${sector.theme.id}`, sector.theme.name, 'New star chart loaded · Scan for Relic Monoliths');
}

function startNewExpedition(seed) {
  sectorIndex = 0;
  sector = generateSector(0, seed);
  ship = createShip();
  scanner.pulses.length = 0;
  scanner.echoes.length = 0;
  logbook.clear();
  totalSurveyed = 0;
  simTime = 0;
  mode = 'playing';
  hud.closeSurveyModal();
  hud.hideOverlay();
  logbook.add('discovery', 'LAUNCH · RV SOLIS-IV', 'Departing Vespera Rim. Pulse [SPACE] to scan nearby worlds.');
}

// Deterministic screenshot staging for authentic real-engine renders
function applyShotMode(shot) {
  hud.hideOverlay();
  mode = 'playing';
  simTime = 14.5;

  if (shot === 'cover') {
    sectorIndex = 0;
    sector = generateSector(0, currentSeed);
    const p0 = sector.planets[0];
    const p1 = sector.planets[4]; // Ringed Giant
    p0.scanned = true;
    p0.surveyed = true;
    p1.scanned = true;
    p1.x = p0.x + 250;
    p1.y = p0.y - 110;
    ship.x = p0.x + 70;
    ship.y = p0.y + 40;
    ship.vx = 95;
    ship.vy = -52;
    ship.angle = -0.45;
    ship.thrusting = true;
    ship.boosting = true;
    ship.fuel = 78;
    ship.hull = 94;
    ship.data = 112;
    ship.relics = 1;
    for (let i = 0; i < 14; i++) {
      ship.particles.push({
        x: ship.x - Math.cos(ship.angle) * (18 + i * 7),
        y: ship.y - Math.sin(ship.angle) * (18 + i * 7),
        vx: 0,
        vy: 0,
        life: 0.4 - i * 0.025,
        maxLife: 0.4,
        color: i % 2 === 0 ? '#4de2ff' : '#ffbe55',
        size: 4.5 - i * 0.2,
      });
    }
    logbook.setElapsed(142);
    logbook.add('discovery', `SURVEY · ${p0.name}`, 'Pelagic Reef cataloged (+35 Data). Deuterium currents mapped.');
    logbook.add('relic', 'RELIC SIGNAL · Orin-IX', 'Harmonic Helios signature detected in outer Vespera Rim.');
    logbook.add('discovery', 'BEACON · Beacon 1-1', 'Recovered +30 Data, +22 Fuel, and star-chart coordinates.');
  } else if (shot === 'scan') {
    sectorIndex = 1;
    sector = generateSector(1, currentSeed);
    const p = sector.planets[2];
    p.scanned = true;
    ship.x = p.x - 190;
    ship.y = p.y + 85;
    ship.vx = 60;
    ship.vy = -30;
    ship.angle = -0.35;
    ship.thrusting = true;
    ship.fuel = 64;
    ship.data = 165;
    ship.relics = 1;
    scanner.pulses.push({ x: ship.x, y: ship.y, radius: 225, maxRadius: 760, speed: 0, hitIds: new Set() });
    scanner.echoes.push({ x: p.x, y: p.y, radius: p.radius + 14, life: 0.72, maxLife: 1.1, color: '#4de2ff' });
    logbook.setElapsed(268);
    logbook.add('discovery', `LIDAR LOCK · ${p.name}`, `${p.biome.label} charted (+12 Data). Orbit to survey.`);
    logbook.add('relic', 'WARP JUMP · SECTOR 2', 'Entered Cinder Expanse (+25 reserve fuel).');
    hud.showBanner('LIDAR ECHO LOCKED', p.name, `${p.biome.label} · Hydrogen ice rings detected`, 99);
  } else if (shot === 'survey') {
    sectorIndex = 1;
    sector = generateSector(1, currentSeed);
    const relicPlanet = sector.planets[sector.planets.length - 1];
    relicPlanet.scanned = true;
    ship.x = relicPlanet.x - relicPlanet.radius - 42;
    ship.y = relicPlanet.y + 18;
    ship.angle = -0.2;
    ship.fuel = 52;
    ship.data = 140;
    ship.relics = 2;
    ship.orbitTarget = { kind: 'planet', ref: relicPlanet };
    mode = 'survey';
    logbook.setElapsed(385);
    logbook.add('relic', `ORBIT · ${relicPlanet.name}`, 'Relic Monolith in docking range. Ready for biome survey.');
    logbook.add('discovery', 'SYSTEM UPGRADED', 'Installed THRUSTER module on RV Solis-IV.');
    hud.openSurveyModal(relicPlanet, ship, surveyHandlers);
  } else if (shot === 'deepspace') {
    sectorIndex = 2;
    sector = generateSector(2, currentSeed);
    sector.gate.scanned = true;
    ship.x = sector.gate.x - 165;
    ship.y = sector.gate.y + 62;
    ship.vx = 78;
    ship.vy = -26;
    ship.angle = -0.32;
    ship.thrusting = true;
    ship.fuel = 21;
    ship.hull = 82;
    ship.data = 295;
    ship.relics = 3;
    ship.upgrades.thruster = 2;
    ship.upgrades.scanner = 2;
    ship.orbitTarget = { kind: 'gate', ref: sector.gate };
    logbook.setElapsed(512);
    logbook.add('relic', 'RELIC DECODED · Cygnia-V', 'All 3 Helios Relics synchronized. Gate unlocked.');
    logbook.add('discovery', 'LOW FUEL ADVISORY', '21% propellant remaining. Final approach to Helios Gate.');
    hud.showBanner('HELIOS GATE UNLOCKED', '3 / 3 Relics Synchronized', 'Approach gate and press [E] to complete expedition', 99);
  }

  hud.updateTelemetry(sector, ship, logbook);
  renderWorld(ctx, canvas, { sector, ship, scanner, time: simTime });
  renderRadar(radarCanvas, sector, ship);
}

let lastFrame = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  simTime += dt;

  if (mode === 'playing') {
    logbook.tick(dt);
    hud.tickBanner(dt);
    updateShip(ship, sector, input, dt, audio, (msg) => {
      logbook.add('discovery', 'HULL ALERT', msg);
    });
    updateScanner(scanner, sector, ship, dt, audio, logbook, (tag, title, detail) => {
      hud.showBanner(tag, title, detail);
    });

    const canRefuelHere = Boolean(
      ship.orbitTarget &&
      ((ship.orbitTarget.kind === 'planet' && !ship.orbitTarget.ref.refueled) ||
       (ship.orbitTarget.kind === 'beacon' && !ship.orbitTarget.ref.recovered))
    );
    if (ship.hull <= 0 || (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4 && !ship.inNebula && !canRefuelHere)) {
      mode = 'stranded';
      const statsHtml = `
        <div class="metric-card"><div class="metric-k">DATA COLLECTED</div><div class="metric-v">${Math.round(ship.data)}</div></div>
        <div class="metric-card"><div class="metric-k">WORLDS SURVEYED</div><div class="metric-v">${totalSurveyed}</div></div>
        <div class="metric-card"><div class="metric-k">RELICS</div><div class="metric-v">${ship.relics} / 3</div></div>
      `;
      hud.showOverlay('stranded', statsHtml);
    }
  }

  hud.updateTelemetry(sector, ship, logbook);
  renderWorld(ctx, canvas, { sector, ship, scanner, time: simTime });
  renderRadar(radarCanvas, sector, ship);

  requestAnimationFrame(loop);
}

if (shotMode) {
  applyShotMode(shotMode);
} else {
  hud.showOverlay('title');
  requestAnimationFrame(loop);
}
