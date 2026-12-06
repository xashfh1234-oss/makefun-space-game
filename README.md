# Vespera Drift

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/xashfh1234-oss/makefun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/xashfh1234-oss/makefun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Vespera Drift** is an original, offline 2D space exploration game built for the [make.fun "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## Gameplay

Pilot the deep-space reconnaissance vessel **RV Solis-IV** across three procedural star sectors (**Vespera Rim**, **Cinder Expanse**, and **Helios Rift**):

- **Inertial Flight & Fuel Strategy**: Balance main-engine thrust (`W/A/S/D`), boost (`Shift`), and inertial dampers (`X`) while navigating orbital gravity wells and asteroid fields. Scoop propellant from volumetric fuel nebulae or synthesize fuel in orbit.
- **Active Lidar Scanning**: Emit expanding pulse waves (`Space`) to locate uncharted worlds, derelict telemetry beacons, and Relic Monoliths.
- **Planetary Survey & Ship Fabricator**: Enter orbit and press `E` to survey diverse biomes (Pelagic Reef, Cinder Forge, Cryo Spire, Verdant Arch, Ringed Giant, Relic Monolith) and spend Research Data to upgrade Ion Thrusters, Deep Lidar Array, Cryo Fuel Cells, and Ablative Plating.
- **Expedition Log & Helios Gate**: Track every discovery in the live Expedition Log, recover all 3 Ancient Relics, and awaken the **Helios Gate**.

## Run Locally

```bash
node serve.ts
# Open http://127.0.0.1:8080 in desktop Chrome
```

## Build Dossier

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
