/** Paramètres du joueur, persistés dans localStorage (avec repli si indisponible). */
const KEY = 'website-destroyer:settings';
const BEST_KEY = 'website-destroyer:best';

export const DEFAULT_SETTINGS = {
  sfxVolume: 0.7,
  music: true,
  difficulty: 'normal', // facile | normal | difficile
  particles: 'high', // high | low
  labels: true,
};

function safeGet(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
function safeSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage indisponible (navigation privée) : on ignore */
  }
}

export const settings = { ...DEFAULT_SETTINGS, ...(safeGet(KEY) || {}) };

export function saveSettings(patch) {
  Object.assign(settings, patch);
  safeSet(KEY, settings);
  return settings;
}

/** Meilleur score par site (clé = hôte). Retourne { best, isRecord }. */
export function recordScore(host, score) {
  const all = safeGet(BEST_KEY) || {};
  const previous = all[host] || 0;
  const isRecord = score > previous;
  if (isRecord) {
    all[host] = score;
    safeSet(BEST_KEY, all);
  }
  return { best: Math.max(previous, score), previous, isRecord };
}
