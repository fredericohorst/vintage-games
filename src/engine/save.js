// Progresso salvo localmente, por jogador (perfil com nome) e por save (slot).
// Estrutura: { profiles: [{id, name, color}], games: { [jogo]: { [perfil]: [slot0, slot1, slot2] } }, settings }
// Cada slot guarda { unlocked, best: {fase: pontos}, done }.
const KEY = 'vintage-games:v2';
const OLD_KEY = 'vintage-games:v1'; // formato antigo, sem perfis (mantido intacto como backup)
export const PROFILE_COLORS = ['#33d6ff', '#ff4d6d', '#4ade80', '#ffd23f', '#b05cff', '#ff9f1c'];
export const MAX_PROFILES = 6;

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function persist(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* sem armazenamento: segue sem salvar */
  }
}

// Saves antigos (sem perfil) viram o perfil "JOGADOR 1", slot 1
function migrate() {
  const old = read(OLD_KEY);
  const data = { profiles: [], games: {}, settings: { ...old?.settings } };
  if (old?.games && Object.keys(old.games).length) {
    data.profiles.push({ id: 'p1', name: 'JOGADOR 1', color: PROFILE_COLORS[0] });
    for (const [game, progress] of Object.entries(old.games)) data.games[game] = { p1: [progress] };
    persist(data);
  }
  return data;
}

function load() {
  const data = read(KEY) || migrate();
  data.profiles ??= [];
  data.games ??= {};
  data.settings ??= {};
  return data;
}

const total = (p) => Object.values(p?.best || {}).reduce((a, b) => a + b, 0);

export const save = {
  profiles() {
    return load().profiles;
  },
  addProfile(name) {
    const data = load();
    const used = new Set(data.profiles.map((p) => p.color));
    const profile = {
      id: `p${Date.now().toString(36)}`,
      name,
      color: PROFILE_COLORS.find((c) => !used.has(c)) || PROFILE_COLORS[data.profiles.length % PROFILE_COLORS.length],
    };
    data.profiles.push(profile);
    persist(data);
    return profile;
  },
  removeProfile(id) {
    const data = load();
    data.profiles = data.profiles.filter((p) => p.id !== id);
    for (const g of Object.values(data.games)) delete g[id];
    persist(data);
  },

  hasProgress(game, profileId, slot = 0) {
    return !!load().games[game]?.[profileId]?.[slot];
  },
  progress(game, profileId, slot = 0) {
    return { unlocked: 1, best: {}, done: false, ...load().games[game]?.[profileId]?.[slot] };
  },
  setProgress(game, profileId, slot, value) {
    const data = load();
    ((data.games[game] ??= {})[profileId] ??= [])[slot] = value;
    persist(data);
  },
  clearProgress(game, profileId, slot) {
    const data = load();
    const slots = data.games[game]?.[profileId];
    if (slots) slots[slot] = null;
    persist(data);
  },
  totalScore: total,

  // Recordes do jogo: soma dos melhores pontos de cada fase, por jogador e save
  ranking(game) {
    const data = load();
    const list = [];
    for (const p of data.profiles) {
      (data.games[game]?.[p.id] || []).forEach((slot, i) => {
        const score = total(slot);
        if (score > 0) list.push({ name: p.name, color: p.color, slot: i, score });
      });
    }
    return list.sort((a, b) => b.score - a.score);
  },

  settings() {
    return { muted: false, portalSel: 0, lastProfile: {}, lastSlot: {}, ...load().settings };
  },
  setSettings(patch) {
    const data = load();
    data.settings = { ...this.settings(), ...patch };
    persist(data);
  },
};
