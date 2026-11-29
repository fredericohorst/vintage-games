// Progresso salvo localmente (fases liberadas, recordes, configurações).
const KEY = 'vintage-games:v1';

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function persist(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* sem armazenamento: segue sem salvar */
  }
}

export const save = {
  game(id) {
    const g = load().games?.[id];
    return { unlocked: 1, best: {}, done: false, ...g };
  },
  setGame(id, value) {
    const data = load();
    (data.games ??= {})[id] = value;
    persist(data);
  },
  settings() {
    return { muted: false, portalSel: 0, ...load().settings };
  },
  setSettings(patch) {
    const data = load();
    data.settings = { ...this.settings(), ...patch };
    persist(data);
  },
};
