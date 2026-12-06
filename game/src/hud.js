// Diegetic astronavigation HUD controller: telemetry gauges, expedition log, survey modal, and overlays.

import { UPGRADES } from './config.js';

export function createHud(actions) {
  const els = {
    sectorLabel: document.getElementById('sector-label'),
    fuelValue: document.getElementById('fuel-value'),
    fuelFill: document.getElementById('fuel-fill'),
    hullValue: document.getElementById('hull-value'),
    hullFill: document.getElementById('hull-fill'),
    dataValue: document.getElementById('data-value'),
    surveyValue: document.getElementById('survey-value'),
    relicValue: document.getElementById('relic-value'),
    coordsLabel: document.getElementById('coords-label'),
    logCount: document.getElementById('log-count'),
    logList: document.getElementById('log-list'),
    missionText: document.getElementById('mission-text'),
    orbitPrompt: document.getElementById('orbit-prompt'),
    orbitPromptText: document.getElementById('orbit-prompt-text'),
    banner: document.getElementById('discovery-banner'),
    bannerTag: document.getElementById('discovery-tag'),
    bannerTitle: document.getElementById('discovery-title'),
    bannerDetail: document.getElementById('discovery-detail'),
    surveyModal: document.getElementById('survey-modal'),
    surveyType: document.getElementById('survey-type'),
    surveyName: document.getElementById('survey-name'),
    surveyDesc: document.getElementById('survey-desc'),
    surveyMetrics: document.getElementById('survey-metrics'),
    surveyActions: document.getElementById('survey-actions'),
    upgradeList: document.getElementById('upgrade-list'),
    overlay: document.getElementById('overlay-screen'),
    overlayKicker: document.getElementById('overlay-kicker'),
    overlayTitle: document.getElementById('overlay-title'),
    overlaySubtitle: document.getElementById('overlay-subtitle'),
    overlayStats: document.getElementById('overlay-stats'),
    btnLaunch: document.getElementById('btn-launch'),
    btnNewSeed: document.getElementById('btn-new-seed'),
    btnScan: document.getElementById('btn-scan'),
    btnAudio: document.getElementById('btn-audio'),
    btnCloseSurvey: document.getElementById('btn-close-survey'),
  };

  els.btnLaunch.addEventListener('click', actions.onLaunch);
  els.btnNewSeed.addEventListener('click', actions.onNewSeed);
  els.btnScan.addEventListener('click', actions.onScan);
  els.btnCloseSurvey.addEventListener('click', actions.onCloseSurvey);
  els.btnAudio.addEventListener('click', () => {
    const on = actions.onToggleAudio();
    els.btnAudio.textContent = on ? 'AUDIO: ON' : 'AUDIO: OFF';
  });

  let bannerTimer = 0;

  function showBanner(tag, title, detail, duration = 3.8) {
    els.bannerTag.textContent = tag;
    els.bannerTitle.textContent = title;
    els.bannerDetail.textContent = detail;
    els.banner.classList.remove('hidden');
    bannerTimer = duration;
  }

  function tickBanner(dt) {
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) els.banner.classList.add('hidden');
    }
  }

  function updateTelemetry(sector, ship, logbook) {
    els.sectorLabel.textContent = `SECTOR ${sector.theme.id} · ${sector.theme.name}`;
    els.fuelValue.textContent = `${Math.round(ship.fuel)} / ${ship.maxFuel}`;
    els.fuelFill.style.width = `${Math.max(0, Math.min(100, (ship.fuel / ship.maxFuel) * 100))}%`;
    els.hullValue.textContent = `${Math.round((ship.hull / ship.maxHull) * 100)}%`;
    els.hullFill.style.width = `${Math.max(0, Math.min(100, (ship.hull / ship.maxHull) * 100))}%`;
    els.dataValue.textContent = String(Math.round(ship.data));

    const surveyedCount = sector.planets.filter((p) => p.surveyed).length;
    els.surveyValue.textContent = `${surveyedCount} / ${sector.planets.length}`;
    els.relicValue.textContent = `${ship.relics} / 3`;
    els.coordsLabel.textContent = `${(ship.x / 100).toFixed(1)}, ${(ship.y / 100).toFixed(1)} AU`;

    // Active mission guidance
    if (ship.relics >= 3 && sector.gate.isFinal) {
      els.missionText.textContent = 'All 3 Helios Relics recovered! Approach the HELIOS GATE and press [E] to awaken it.';
    } else if (sector.index < 2) {
      els.missionText.textContent = `Scan & survey worlds in ${sector.theme.name}, claim the Relic Monolith, then jump via ${sector.gate.name}.`;
    } else {
      els.missionText.textContent = 'Recover the final Relic Monolith in Helios Rift, then dock with the HELIOS GATE.';
    }

    // Orbit contextual prompt
    if (ship.orbitTarget && els.surveyModal.classList.contains('hidden')) {
      const target = ship.orbitTarget;
      if (target.kind === 'planet') {
        els.orbitPromptText.textContent = `Orbiting ${target.ref.name} · Press [E] to Survey & Fabricate`;
      } else if (target.kind === 'beacon') {
        els.orbitPromptText.textContent = `In range of ${target.ref.name} · Press [E] to Recover Telemetry`;
      } else if (target.kind === 'gate') {
        els.orbitPromptText.textContent = `At ${target.ref.name} · Press [E] to Engage Warp`;
      }
      els.orbitPrompt.classList.remove('hidden');
    } else {
      els.orbitPrompt.classList.add('hidden');
    }

    // Expedition Log list
    els.logCount.textContent = `${logbook.entries.length} ENTRIES`;
    els.logList.innerHTML = logbook.entries
      .slice(0, 8)
      .map(
        (item) => `
        <li class="log-item ${item.type}">
          <div class="log-item-head">
            <span class="log-kind">${item.title}</span>
            <span class="log-time">${item.time}</span>
          </div>
          <div class="log-body">${item.detail}</div>
        </li>`
      )
      .join('');
  }

  function openSurveyModal(planet, ship, handlers) {
    els.surveyType.textContent = planet.biome.label;
    els.surveyName.textContent = planet.name;
    els.surveyDesc.textContent = planet.biome.desc;

    els.surveyMetrics.innerHTML = `
      <div class="metric-card"><div class="metric-k">DATA YIELD</div><div class="metric-v">+${planet.biome.dataYield}</div></div>
      <div class="metric-card"><div class="metric-k">FUEL SYNTHESIS</div><div class="metric-v">+${planet.biome.fuelYield}</div></div>
      <div class="metric-card"><div class="metric-k">HAZARD</div><div class="metric-v">${planet.hazard}</div></div>
    `;

    els.surveyActions.innerHTML = '';

    const surveyBtn = document.createElement('button');
    surveyBtn.className = 'hud-btn primary';
    surveyBtn.textContent = planet.surveyed ? 'SURFACE SURVEYED' : `RUN BIOME SURVEY (+${planet.biome.dataYield} DATA)`;
    surveyBtn.disabled = planet.surveyed;
    surveyBtn.addEventListener('click', () => {
      handlers.onSurveyPlanet(planet);
      openSurveyModal(planet, ship, handlers);
    });
    els.surveyActions.appendChild(surveyBtn);

    const fuelBtn = document.createElement('button');
    fuelBtn.className = 'hud-btn';
    fuelBtn.textContent = planet.refueled ? 'FUEL HARVESTED' : `SYNTHESIZE FUEL (+${planet.biome.fuelYield})`;
    fuelBtn.disabled = planet.refueled;
    fuelBtn.addEventListener('click', () => {
      handlers.onRefuelPlanet(planet);
      openSurveyModal(planet, ship, handlers);
    });
    els.surveyActions.appendChild(fuelBtn);

    // Upgrades
    els.upgradeList.innerHTML = '';
    for (const upg of UPGRADES) {
      const level = ship.upgrades[upg.id] || 0;
      const cost = upg.cost + level * 20;
      const maxed = level >= upg.maxLevel;
      const btn = document.createElement('button');
      btn.className = 'upgrade-btn';
      btn.disabled = maxed || ship.data < cost;
      btn.innerHTML = `
        <div class="upgrade-name">${upg.name} (Lv ${level}/${upg.maxLevel})</div>
        <div class="upgrade-meta">${maxed ? 'MAXED' : `${cost} Data · ${upg.summary}`}</div>
      `;
      btn.addEventListener('click', () => {
        if (handlers.onBuyUpgrade(upg.id)) {
          openSurveyModal(planet, ship, handlers);
        }
      });
      els.upgradeList.appendChild(btn);
    }

    els.surveyModal.classList.remove('hidden');
  }

  function closeSurveyModal() {
    els.surveyModal.classList.add('hidden');
  }

  function showOverlay(mode, stats = null) {
    els.overlay.classList.remove('hidden');
    if (mode === 'title') {
      els.overlayKicker.textContent = 'DEEP SPACE RECONNAISSANCE';
      els.overlayTitle.textContent = 'VESPERA DRIFT';
      els.overlayStats.classList.add('hidden');
      els.btnLaunch.textContent = 'LAUNCH EXPEDITION';
    } else if (mode === 'victory') {
      els.overlayKicker.textContent = 'HELIOS GATE AWAKENED';
      els.overlayTitle.textContent = 'EXPEDITION COMPLETE';
      els.overlaySubtitle.textContent =
        'RV Solis-IV charted the Vespera Rift, decoded the ancient Helios Relics, and opened the deep-space corridor.';
      els.overlayStats.classList.remove('hidden');
      els.overlayStats.innerHTML = stats;
      els.btnLaunch.textContent = 'FLY AGAIN';
    } else if (mode === 'stranded') {
      els.overlayKicker.textContent = 'SIGNAL LOST';
      els.overlayTitle.textContent = 'VESSEL ADRIFT';
      els.overlaySubtitle.textContent =
        'RV Solis-IV ran out of propellant or suffered critical hull failure. Plot a tighter fuel route on your next sortie.';
      els.overlayStats.classList.remove('hidden');
      els.overlayStats.innerHTML = stats;
      els.btnLaunch.textContent = 'RETRY SECTOR';
    }
  }

  function hideOverlay() {
    els.overlay.classList.add('hidden');
  }

  return {
    showBanner,
    tickBanner,
    updateTelemetry,
    openSurveyModal,
    closeSurveyModal,
    showOverlay,
    hideOverlay,
  };
}
