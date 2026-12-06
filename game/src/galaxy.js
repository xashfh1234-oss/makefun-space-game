// Procedural star-sector generator: stars, planets, rings, nebulae, asteroids, derelict beacons, and the Helios Gate.

import { BIOMES, SECTOR_THEMES, WORLD_RADIUS } from './config.js';
import { createRng } from './rng.js';

const PREFIXES = ['Vesper', 'Thalass', 'Kael', 'Orin', 'Solv', 'Aure', 'Nere', 'Cygn', 'Erid', 'Lyra', 'Pyro', 'Zeph'];
const SUFFIXES = ['a-IV', 'is-II', 'on-IX', 'ar-VII', 'en-III', 'ia-V', 'us-VI', 'os-VIII', 'ea-I', 'um-X'];

function makePlanetName(rng, used) {
  for (let i = 0; i < 20; i++) {
    const name = `${rng.pick(PREFIXES)}${rng.pick(SUFFIXES)}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  return `Sector-${rng.int(100, 999)}`;
}

export function generateSector(sectorIndex, seed = 1) {
  const theme = SECTOR_THEMES[Math.min(sectorIndex, SECTOR_THEMES.length - 1)];
  const rng = createRng(seed * 7919 + (sectorIndex + 1) * 104729);
  const usedNames = new Set();

  // Background parallax stars
  const stars = [];
  for (let i = 0; i < 260; i++) {
    stars.push({
      x: rng.range(-WORLD_RADIUS * 1.4, WORLD_RADIUS * 1.4),
      y: rng.range(-WORLD_RADIUS * 1.4, WORLD_RADIUS * 1.4),
      size: rng.range(0.7, 2.3),
      depth: rng.range(0.18, 0.72),
      alpha: rng.range(0.35, 0.95),
      tint: rng.pick(['#ffffff', '#cde8ff', '#ffe9c4', '#d4c6ff']),
    });
  }

  // Fuel-rich volumetric nebulae
  const nebulae = [];
  for (let i = 0; i < theme.nebulaZones; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(480, WORLD_RADIUS * 0.76);
    nebulae.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: rng.range(240, 380),
      color: i % 2 === 0 ? theme.nebulaA : theme.nebulaB,
      fuelRate: 8.5,
    });
  }

  // Central Star
  const star = {
    x: 0,
    y: 0,
    radius: 96,
    color: theme.starColor,
    glow: theme.starGlow,
    gravity: 22000,
    name: `${theme.name.split(' ')[0]} Prime`,
  };

  // Planets: guarantee 1 Relic Monolith per sector + varied biomes
  const planets = [];
  const regularBiomes = BIOMES.filter((b) => !b.isRelic);
  const relicBiome = BIOMES.find((b) => b.isRelic);

  for (let i = 0; i < theme.planetCount; i++) {
    const isRelic = i === theme.planetCount - 1;
    const biome = isRelic ? relicBiome : regularBiomes[i % regularBiomes.length];
    const orbitDist = 360 + i * ((WORLD_RADIUS - 620) / Math.max(1, theme.planetCount - 1)) + rng.range(-55, 55);
    const angle = (i * 2.15 + rng.range(-0.4, 0.4)) % (Math.PI * 2);
    const radius = biome.id === 'gas' ? rng.range(54, 68) : rng.range(34, 48);

    // Precompute deterministic surface bands/craters for crisp rendering
    const features = [];
    for (let f = 0; f < 5; f++) {
      features.push({
        fx: rng.range(-0.55, 0.55),
        fy: rng.range(-0.55, 0.55),
        fr: rng.range(0.14, 0.34),
      });
    }

    planets.push({
      id: `p-${sectorIndex}-${i}`,
      name: makePlanetName(rng, usedNames),
      biome,
      x: Math.cos(angle) * orbitDist,
      y: Math.sin(angle) * orbitDist,
      radius,
      orbitRadius: radius + 76,
      gravity: radius * 165,
      ringTilt: rng.range(-0.45, 0.45),
      scanned: i === 0, // Closest planet starts on radar
      surveyed: false,
      refueled: false,
      artifactClaimed: false,
      features,
      hazard: biome.id === 'cinder' ? 'High Thermal' : biome.id === 'relic' ? 'Graviton Pulse' : 'Low',
    });
  }

  // Derelict Beacons (grant bonus data + reveal nearby worlds)
  const beacons = [];
  for (let i = 0; i < theme.beaconCount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(620, WORLD_RADIUS * 0.78);
    beacons.push({
      id: `b-${sectorIndex}-${i}`,
      name: `Beacon ${theme.id}-${i + 1}`,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: 18,
      scanned: false,
      recovered: false,
      dataYield: 30 + sectorIndex * 10,
      fuelYield: 22,
    });
  }

  // Asteroid clusters
  const asteroids = [];
  for (let i = 0; i < theme.asteroidCount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(310, WORLD_RADIUS * 0.92);
    const radius = rng.range(11, 24);
    const verts = [];
    const count = 7;
    for (let v = 0; v < count; v++) {
      const va = (v / count) * Math.PI * 2;
      verts.push({ a: va, r: radius * rng.range(0.72, 1.15) });
    }
    asteroids.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      vx: rng.range(-10, 10),
      vy: rng.range(-10, 10),
      rot: rng.range(0, Math.PI * 2),
      vrot: rng.range(-0.5, 0.5),
      radius,
      verts,
    });
  }

  // Sector Warp / Helios Gate on the outer rim
  const gateAngle = rng.range(0.4, Math.PI * 1.6);
  const gate = {
    x: Math.cos(gateAngle) * (WORLD_RADIUS * 0.82),
    y: Math.sin(gateAngle) * (WORLD_RADIUS * 0.82),
    radius: 56,
    name: sectorIndex < 2 ? `Sector ${sectorIndex + 2} Warp Gate` : 'HELIOS GATE',
    isFinal: sectorIndex === 2,
    scanned: false,
  };

  return {
    index: sectorIndex,
    theme,
    star,
    stars,
    nebulae,
    planets,
    beacons,
    asteroids,
    gate,
  };
}
