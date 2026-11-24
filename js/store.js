import { migrate } from './core.js';

const KEY = 'nodte9ra.v1';
const empty = () => ({ modules: [], chapters: [], tasks: [], projects: [], uni: {} });

function load() {
  try { return migrate({ ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }); } catch { return empty(); }
}

let state = load();
const listeners = new Set();

export const get = () => state;
export const onChange = (f) => listeners.add(f);
export const uid = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// fn receives the current state and returns a NEW state (never mutate).
export function update(fn) {
  state = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep in memory */ }
  listeners.forEach((f) => f());
}

export const exportJSON = () => JSON.stringify(state, null, 1);
export function importJSON(text) {
  const d = JSON.parse(text);
  if (!d || typeof d !== 'object') throw new Error('Fichier invalide');
  update(() => migrate({ ...empty(), ...d }));
}
