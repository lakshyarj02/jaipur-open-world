import { JaipurOpenWorldEngine } from './game/engine.js';
import { LIVERIES } from './game/car.js';

const $ = (id) => document.getElementById(id);
const COMPASS_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const loadingScreen = $('loading-screen');
const loadingBar = $('loading-bar');
const titleScreen = $('title-screen');
const hud = $('hud');
const metroHud = $('metro-hud');
const metroPrompt = $('metro-prompt');
const mapModal = $('map-modal');
const garageDrawer = $('garage-drawer');
const discoveryToast = $('discovery-toast');
const gemToast = $('gem-toast');
const touchControls = $('touch-controls');

let discoveryTimer = null;
let gemTimer = null;

function showDiscovery(lm, isNew) {
  $('discovery-tag').textContent = isNew ? `${lm.tag} • DISCOVERED` : `${lm.tag} • ARRIVED`;
  $('discovery-name').textContent = lm.name;
  $('discovery-desc').textContent = lm.desc;
  discoveryToast.classList.remove('hidden');
  clearTimeout(discoveryTimer);
  discoveryTimer = setTimeout(() => discoveryToast.classList.add('hidden'), isNew ? 4800 : 2800);
}

function renderLandmarkList() {
  const list = $('landmark-list');
  list.innerHTML = '';
  engine.getLandmarksStatus().forEach((lm) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lm-item';
    btn.innerHTML = `
      <div class="lm-info">
        <span class="lm-name">${lm.name}</span>
        <span class="lm-sub">${lm.subtitle}</span>
      </div>
      <span class="lm-status${lm.discovered ? ' found' : ''}">${lm.discovered ? 'VISITED' : 'TRAVEL'}</span>
    `;
    btn.addEventListener('click', () => engine.fastTravelTo(lm.id));
    list.appendChild(btn);
  });
}

function buildMetroStrip() {
  const strip = $('metro-route-strip');
  strip.innerHTML = '';
  engine.getMetroStations().forEach((st) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'metro-st-btn';
    btn.dataset.stid = st.id;
    btn.textContent = `${st.code} · ${st.name}`;
    btn.addEventListener('click', () => engine.jumpMetroToStation(st.id));
    strip.appendChild(btn);
  });
}

const engine = new JaipurOpenWorldEngine(
  $('game-canvas'),
  $('minimap-canvas'),
  $('world-map-canvas'),
  {
    onStateChange(next) {
      titleScreen.classList.toggle('hidden', next !== 'title');
      hud.classList.toggle('hidden', next !== 'roam');
      metroHud.classList.toggle('hidden', next !== 'metro');
      mapModal.classList.toggle('hidden', next !== 'map');
      if (next === 'map') {
        garageDrawer.classList.add('hidden');
        renderLandmarkList();
      }
      if (next === 'metro') {
        metroPrompt.classList.add('hidden');
        buildMetroStrip();
      }
      if (next !== 'roam') {
        garageDrawer.classList.add('hidden');
      }
    },
    onLandmarkDiscovered(lm, isNew) {
      showDiscovery(lm, isNew);
    },
    onGemCollected(label, count, total) {
      $('gem-toast-text').textContent = `✦ ${label} (${count}/${total})`;
      gemToast.classList.remove('hidden');
      clearTimeout(gemTimer);
      gemTimer = setTimeout(() => gemToast.classList.add('hidden'), 2400);
    },
    onMuteChange(muted) {
      $('icon-sound-on').classList.toggle('hidden', muted);
      $('icon-sound-off').classList.toggle('hidden', !muted);
    },
    onHudUpdate(d) {
      $('hud-place').textContent = d.placeName;
      $('hud-alt').textContent = `${d.elevation}m`;
      $('hud-compass').textContent = COMPASS_DIRS[Math.round(d.headingDeg / 45) % 8];
      $('hud-places').textContent = `${d.discovered}/${d.totalLandmarks}`;
      $('hud-gems').textContent = `${d.gems}/${d.totalGems}`;
      $('hud-speed').textContent = d.speedKmh;
      $('hud-gear').textContent = d.gear;

      const rpmArcLen = 226.2;
      const rpmFill = $('rpm-fill');
      rpmFill.style.strokeDashoffset = String(rpmArcLen * (1 - d.rpmNorm));
      rpmFill.style.stroke = d.rpmNorm > 0.85 ? '#ff574d' : (d.rpmNorm > 0.65 ? '#f5ca74' : '#38c7b8');

      $('hud-nitro').style.width = `${Math.round(d.nitro)}%`;

      const driftBadge = $('drift-badge');
      driftBadge.classList.toggle('hidden', !d.drifting);
      if (d.drifting) $('drift-pts').textContent = `+${d.driftPoints}`;

      if (d.nearbyStation) {
        $('metro-prompt-text').textContent = `Press [E] to Board Metro — ${d.nearbyStation.name}`;
        metroPrompt.classList.remove('hidden');
      } else {
        metroPrompt.classList.add('hidden');
      }
    },
    onMetroHudUpdate(md) {
      const cur = md.currentStation;
      $('metro-current-station').textContent = `${cur.code} • ${cur.name}`;
      document.querySelectorAll('.metro-st-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.stid === cur.id);
      });
    },
  }
);

function buildLiveryPicker(container) {
  LIVERIES.forEach((liv, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `livery-swatch${idx === 0 ? ' active' : ''}`;
    btn.style.background = liv.swatch;
    btn.title = liv.name;
    btn.dataset.idx = String(idx);
    btn.addEventListener('click', () => {
      document.querySelectorAll('.livery-swatch').forEach((b) => {
        b.classList.toggle('active', b.dataset.idx === String(idx));
      });
      engine.setLivery(idx);
    });
    container.appendChild(btn);
  });
}
buildLiveryPicker($('livery-picker'));
buildLiveryPicker($('hud-livery-picker'));

document.querySelectorAll('[data-time]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.time;
    document.querySelectorAll('[data-time]').forEach((b) => {
      b.classList.toggle('active', b.dataset.time === preset);
    });
    engine.setTimePreset(preset);
  });
});

// Controls
$('btn-explore').addEventListener('click', () => engine.startExplore());
$('btn-map').addEventListener('click', () => engine.toggleMap());
$('minimap-btn').addEventListener('click', () => engine.toggleMap());
$('btn-close-map').addEventListener('click', () => engine.toggleMap());
$('btn-garage').addEventListener('click', () => garageDrawer.classList.toggle('hidden'));
$('btn-camera').addEventListener('click', () => engine.cycleCamera());
$('btn-reset').addEventListener('click', () => engine.resetCar());
$('btn-metro-quick').addEventListener('click', () => engine.boardMetro());
metroPrompt.addEventListener('click', () => engine.boardMetro());
$('btn-metro-exit').addEventListener('click', () => engine.exitMetro());
$('btn-metro-cam').addEventListener('click', () => engine.cycleCamera());
$('btn-metro-dir-l').addEventListener('click', () => engine.setMetroDirection(-1));
$('btn-metro-dir-r').addEventListener('click', () => engine.setMetroDirection(1));
$('btn-audio').addEventListener('click', () => {
  const muted = engine.toggleMute();
  $('icon-sound-on').classList.toggle('hidden', muted);
  $('icon-sound-off').classList.toggle('hidden', !muted);
});

function syncTouchVisibility() {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(max-width: 760px)').matches;
  touchControls.classList.toggle('hidden', !isTouch);
}
syncTouchVisibility();
window.addEventListener('resize', syncTouchVisibility);
touchControls.querySelectorAll('.touch-btn').forEach((btn) => {
  const key = btn.dataset.key;
  const down = (e) => { e.preventDefault(); engine.setTouchInput(key, true); };
  const up = (e) => { e.preventDefault(); engine.setTouchInput(key, false); };
  btn.addEventListener('touchstart', down, { passive: false });
  btn.addEventListener('touchend', up, { passive: false });
  btn.addEventListener('touchcancel', up, { passive: false });
  btn.addEventListener('mousedown', down);
  btn.addEventListener('mouseup', up);
  btn.addEventListener('mouseleave', up);
});

engine.initWorld((pct) => {
  loadingBar.style.width = `${pct}%`;
}).then(() => {
  loadingScreen.style.opacity = '0';
  setTimeout(() => {
    loadingScreen.classList.add('hidden');
    titleScreen.classList.remove('hidden');
  }, 420);
}).catch((err) => {
  console.error('Failed to initialize Jaipur Open World:', err);
  loadingScreen.querySelector('.loading-sub').textContent = `Init error: ${err?.message || err}`;
});
