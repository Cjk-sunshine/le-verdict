// Identité du joueur sur cet appareil : code de salle + jeton secret.
const KEY = 'verdict:session';

function safe(fn, fallback) {
  try { return fn(); } catch { return fallback; }
}

export const loadSession = () => safe(() => JSON.parse(localStorage.getItem(KEY)) || null, null);
export const saveSession = s => safe(() => localStorage.setItem(KEY, JSON.stringify(s)));
export const clearSession = () => safe(() => localStorage.removeItem(KEY));

export const loadLocal = (k, d) => safe(() => JSON.parse(localStorage.getItem('verdict:' + k)) ?? d, d);
export const saveLocal = (k, v) => safe(() => localStorage.setItem('verdict:' + k, JSON.stringify(v)));
