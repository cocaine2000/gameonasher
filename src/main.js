import { GAMES } from './games/registry.js';
import { initHero3D } from './components/hero3d.js';
import { progressStore } from './utils/storage.js';
import { sound } from './utils/audio.js';

const hubView = document.getElementById('hub-view');
const gameView = document.getElementById('game-view');
const gameGrid = document.getElementById('game-grid');
const gameMount = document.getElementById('game-mount');
const hubHeading = document.getElementById('hub-heading');
const gameHeading = document.getElementById('game-heading');
const gameStemBadge = document.getElementById('game-stem-badge');
const gameLevelBar = document.getElementById('game-level-bar');

const xpDisplay = document.getElementById('xp-display');
const solvedDisplay = document.getElementById('solved-display');
const soundToggleBtn = document.getElementById('sound-toggle');
const resetProgressBtn = document.getElementById('reset-progress-btn');

const stemModal = document.getElementById('stem-modal');
const stemModalTitle = document.getElementById('stem-modal-title');
const stemModalBody = document.getElementById('stem-modal-body');
const openStemModalBtn = document.getElementById('open-stem-modal-btn');

const victoryModal = document.getElementById('victory-modal');
const victoryTitle = document.getElementById('victory-modal-title');
const victoryMsg = document.getElementById('victory-message');
const victoryStats = document.getElementById('victory-stats');
const victoryNextBtn = document.getElementById('victory-next-btn');

const gameSearchInput = document.getElementById('game-search');

let activeCategory = 'all';
let searchQuery = '';
let activeGameMeta = null;
let activeGameModule = null;
let activeGameInstance = null;
let activeLevelIndex = 0;
let navRequestToken = 0;

// Initialize 3D Floating Toys in Hub Hero
const heroController = initHero3D(document.getElementById('hero-canvas'));

// Mandatory light-dismiss fallback for browsers without native `closedby` support
if (!('closedBy' in HTMLDialogElement.prototype)) {
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const isDialogContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (isDialogContent) return;
      dialog.close();
    });
  }
}

// Sync Topbar XP & Sound Icon
function updateTopbarStats() {
  const st = progressStore.getState();
  xpDisplay.textContent = String(st.xp);
  solvedDisplay.textContent = String(progressStore.getTotalSolved());
}
progressStore.subscribe(() => {
  updateTopbarStats();
  if (!hubView.hidden) renderGameCards();
  if (activeGameMeta && activeGameModule) renderLevelButtons();
});
updateTopbarStats();

soundToggleBtn.textContent = sound.muted ? '🔇' : '🔊';
soundToggleBtn.addEventListener('click', () => {
  const muted = sound.toggleMute();
  soundToggleBtn.textContent = muted ? '🔇' : '🔊';
});

resetProgressBtn.addEventListener('click', () => {
  if (window.confirm('Reset all earned XP and completed puzzle checkmarks?')) {
    progressStore.reset();
    sound.click();
  }
});

function updateFilterCounts() {
  const allBtn = document.querySelector('.filter-pill[data-filter="all"]');
  const mpBtn = document.querySelector('.filter-pill[data-filter="Multiplayer"]');
  if (allBtn) allBtn.textContent = `✨ All (${GAMES.length})`;
  if (mpBtn) {
    const mpCount = GAMES.filter((g) => g.multiplayer).length;
    mpBtn.textContent = `🌐 Multiplayer (${mpCount})`;
  }
}

// Render Semantic Game Cards (<article class="game-card"> with subgrid, stretched link & deferred below-fold rendering)
function renderGameCards() {
  updateFilterCounts();
  const q = searchQuery.trim().toLowerCase();

  const filtered = GAMES.filter((g) => {
    const catOk =
      activeCategory === 'all'
        ? true
        : activeCategory === 'Multiplayer'
          ? Boolean(g.multiplayer)
          : g.category === activeCategory;
    if (!catOk) return false;
    if (!q) return true;
    const hay = `${g.title} ${g.badge} ${g.category} ${g.tagline} ${g.multiplayer ? 'multiplayer online' : ''}`.toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    gameGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:2rem 0;">No 3D games matched "${q.replace(/[<>&"]/g, '')}". Try clearing the search filter!</p>`;
    return;
  }

  gameGrid.innerHTML = filtered
    .map((g, idx) => {
      const doneCount = progressStore.getCompletedCount(g.id);
      const totalCount = g.levelCount || 1;
      const progressText =
        doneCount === 0
          ? `${totalCount} ${totalCount === 1 ? 'Lab Mode' : 'Challenges'}`
          : doneCount >= totalCount
            ? `★ All ${totalCount} Complete!`
            : `${doneCount}/${totalCount} Solved`;

      // Apply content-visibility: auto ONLY to cards strictly below the initial fold (idx >= 6)
      const deferClass = idx >= 6 ? ' deferred-card' : '';
      const mpPill = g.multiplayer ? `<span class="mp-corner-pill">🌐 MULTIPLAYER</span>` : '';

      return `
        <article class="game-card${deferClass}" data-game-id="${g.id}" style="--card-accent:${g.accent};--card-gradient:${g.gradient}">
          <div class="media">${g.svg}${mpPill}</div>
          <header>
            <h2><a href="#/game/${g.id}" class="card-link">${g.title}</a></h2>
            <span class="badge-pill">${g.badge}</span>
          </header>
          <p>${g.tagline}</p>
          <footer>
            <span class="card-progress">${progressText}</span>
            <span class="card-play-cta" aria-hidden="true">Play 3D →</span>
          </footer>
        </article>
      `;
    })
    .join('');
}

if (gameSearchInput) {
  gameSearchInput.addEventListener('input', () => {
    searchQuery = gameSearchInput.value;
    renderGameCards();
  });
  gameSearchInput.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const firstLink = gameGrid.querySelector('a.card-link');
      if (firstLink) firstLink.focus();
    }
  });
}

// Category Filter Pills
document.querySelectorAll('.filter-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    activeCategory = pill.dataset.filter;
    sound.click();
    renderGameCards();
  });
});

function renderLevelButtons() {
  if (!activeGameMeta || !activeGameModule) return;
  const levels = activeGameModule.levels;
  gameLevelBar.innerHTML = levels
    .map((lvlName, idx) => {
      const isDone = progressStore.isCompleted(activeGameMeta.id, idx);
      const isAct = idx === activeLevelIndex;
      const shortLabel = lvlName.split('.')[0] ? `Lv ${idx + 1}` : `${idx + 1}`;
      return `<button type="button" class="lvl-btn ${isAct ? 'active' : ''} ${isDone ? 'completed' : ''}" data-lvl="${idx}" title="${lvlName}">${shortLabel}</button>`;
    })
    .join('');

  gameLevelBar.querySelectorAll('.lvl-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.lvl);
      activeLevelIndex = idx;
      sound.click();
      renderLevelButtons();
      if (activeGameInstance?.setLevel) {
        activeGameInstance.setLevel(idx);
      }
    });
  });
}

// STEM Guide Modal
openStemModalBtn.addEventListener('click', () => {
  if (!activeGameMeta) return;
  sound.click();
  stemModalTitle.textContent = activeGameMeta.stemGuide.title;
  stemModalBody.innerHTML = activeGameMeta.stemGuide.html;
  stemModal.showModal();
});

// Victory Modal Handler
victoryModal.addEventListener('close', () => {
  const action = victoryModal.returnValue;
  victoryModal.returnValue = ''; // Mandatory reset per dialog guidance
  if (action === 'next' && activeGameMeta && activeGameModule) {
    const nextIdx = activeLevelIndex + 1;
    if (nextIdx < activeGameModule.levels.length) {
      activeLevelIndex = nextIdx;
      renderLevelButtons();
      activeGameInstance?.setLevel(nextIdx);
    } else {
      window.location.hash = '#/';
    }
  }
});

function triggerWinModal({ levelIndex, title, message, stats = [] }) {
  if (!activeGameMeta || !activeGameModule) return;
  const { firstTime } = progressStore.completeLevel(activeGameMeta.id, levelIndex, 120);
  victoryTitle.textContent = title || 'Challenge Complete!';
  victoryMsg.textContent = message;
  const xpChip = `<span class="stat-chip">+${firstTime ? 120 : 15} XP</span>`;
  victoryStats.innerHTML = xpChip + stats.map((s) => `<span class="stat-chip">${s}</span>`).join('');

  const hasNext = levelIndex + 1 < activeGameModule.levels.length;
  victoryNextBtn.textContent = hasNext ? 'Next Level →' : 'Back to All Games →';
  if (!victoryModal.open) {
    victoryModal.showModal();
  }
}

// SPA Navigation with Lazy Dynamic Import + View Transitions API + Programmatic Focus Routing
async function mountGameById(gameId) {
  const meta = GAMES.find((g) => g.id === gameId);
  if (!meta) {
    showHub();
    return;
  }

  const token = ++navRequestToken;

  // Fetch only this game's JS chunk before running synchronous View Transition
  let loadedModule;
  try {
    loadedModule = await meta.load();
  } catch (err) {
    console.error('Failed to load game chunk:', err);
    showHub();
    return;
  }
  if (token !== navRequestToken) return;

  const cardEl = gameGrid.querySelector(`[data-game-id="${gameId}"]`);
  if (cardEl) cardEl.classList.add('selected');

  const applyDomSwitch = () => {
    if (activeGameInstance) {
      activeGameInstance.dispose();
      activeGameInstance = null;
    }
    gameMount.innerHTML = '';

    activeGameMeta = meta;
    activeGameModule = loadedModule;
    activeLevelIndex = 0;

    hubView.hidden = true;
    gameView.hidden = false;
    heroController.setPaused(true);

    gameHeading.textContent = meta.title;
    gameStemBadge.textContent = meta.badge;
    renderLevelButtons();

    activeGameInstance = loadedModule.mount(gameMount, {
      currentLevel: 0,
      onWin: triggerWinModal,
    });
  };

  if (!document.startViewTransition) {
    applyDomSwitch();
    gameHeading.focus();
    return;
  }

  const transition = document.startViewTransition(() => {
    if (cardEl) cardEl.classList.remove('selected');
    applyDomSwitch();
  });
  transition.finished.finally(() => {
    gameHeading.focus();
  });
}

function showHub() {
  navRequestToken++;
  const prevId = activeGameMeta?.id;

  const applyDomSwitch = () => {
    if (activeGameInstance) {
      activeGameInstance.dispose();
      activeGameInstance = null;
    }
    activeGameMeta = null;
    activeGameModule = null;
    gameMount.innerHTML = '';

    gameView.hidden = true;
    hubView.hidden = false;
    heroController.setPaused(false);
    renderGameCards();

    if (prevId) {
      const returningCard = gameGrid.querySelector(`[data-game-id="${prevId}"]`);
      if (returningCard) returningCard.classList.add('selected');
    }
  };

  if (!document.startViewTransition) {
    applyDomSwitch();
    document.querySelectorAll('.game-card.selected').forEach((el) => el.classList.remove('selected'));
    hubHeading.focus();
    return;
  }

  const transition = document.startViewTransition(() => {
    applyDomSwitch();
  });
  transition.finished.finally(() => {
    document.querySelectorAll('.game-card.selected').forEach((el) => el.classList.remove('selected'));
    hubHeading.focus();
  });
}

const LEGACY_ROUTE_ALIASES = {
  rover: 'moon-rover-rumble',
  gravity: 'gravity-garden',
  launch: 'launch-lab',
  laser: 'laser-lab',
  fold: 'fold-cube',
  towers: 'tower-shuffle',
  bits: 'binary-bulbs',
  flip: 'circuit-flip',
  pendulums: 'pendulum-wave',
  fractal: 'fractal-forest',
};

function handleRoute() {
  const hash = window.location.hash || '#/';
  if (hash.startsWith('#/game/')) {
    const id = hash.slice('#/game/'.length).trim();
    mountGameById(LEGACY_ROUTE_ALIASES[id] || id);
  } else {
    const raw = hash.replace(/^#\/?/, '').trim();
    if (raw && (LEGACY_ROUTE_ALIASES[raw] || GAMES.some((g) => g.id === raw))) {
      mountGameById(LEGACY_ROUTE_ALIASES[raw] || raw);
    } else {
      showHub();
    }
  }
}

renderGameCards();
window.addEventListener('hashchange', handleRoute);
if (window.location.hash && window.location.hash !== '#/') {
  handleRoute();
}
