const STORAGE_KEY = 'asherfun_progress_v1';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { xp: 0, completed: {} };
    const parsed = JSON.parse(raw);
    return {
      xp: Number(parsed.xp) || 0,
      completed: parsed.completed || {},
    };
  } catch {
    return { xp: 0, completed: {} };
  }
}

let state = loadState();
const listeners = new Set();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
  listeners.forEach((fn) => fn(state));
}

export const progressStore = {
  getState() {
    return state;
  },

  isCompleted(gameId, levelIndex) {
    return Boolean(state.completed[gameId]?.includes(levelIndex));
  },

  getCompletedCount(gameId) {
    return state.completed[gameId]?.length || 0;
  },

  getTotalSolved() {
    return Object.values(state.completed).reduce((acc, arr) => acc + arr.length, 0);
  },

  completeLevel(gameId, levelIndex, xpReward = 100) {
    if (!state.completed[gameId]) {
      state.completed[gameId] = [];
    }
    const firstTime = !state.completed[gameId].includes(levelIndex);
    if (firstTime) {
      state.completed[gameId].push(levelIndex);
      state.xp += xpReward;
    } else {
      state.xp += 15; // Replay bonus
    }
    persist();
    return { firstTime, totalXp: state.xp };
  },

  addBonusXp(amount = 25) {
    state.xp += amount;
    persist();
  },

  reset() {
    state = { xp: 0, completed: {} };
    persist();
  },

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
