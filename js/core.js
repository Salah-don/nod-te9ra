// Pure logic (no DOM, no storage) so it can be unit-tested with node:test.
export const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysUntil = (from, to) => Math.round((parse(to) - parse(from)) / 864e5);
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const minutes = (a, b) => (a && b ? Math.max(0, toMin(b) - toMin(a)) : 0);
export const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
export const modulePct = (s, mid) => avg(s.chapters.filter((c) => c.mid === mid).map((c) => c.pct || 0));
export const projectPct = (p) => (p.steps.length ? Math.round((100 * p.steps.filter((x) => x.done).length) / p.steps.length) : 0);
export const doneMinutes = (tasks, date) => tasks.filter((t) => t.date === date && t.done).reduce((n, t) => n + minutes(t.start, t.end), 0);
const hasDone = (s, d) => s.tasks.some((t) => t.date === d && t.done);
export const streak = (s, today) => {
  let n = 0;
  let d = hasDone(s, today) ? today : addDays(today, -1);
  while (hasDone(s, d)) { n++; d = addDays(d, -1); }
  return n;
};
export const fmtH = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? pad(m % 60) : ''}` : `${m} min`);

// Returns an error message (French) or '' when the task is valid.
export function validateTask(s, t) {
  if (!t.date) return 'Choisis une date.';
  if (!t.start || !t.end) return 'Précise l’heure de début et de fin.';
  if (minutes(t.start, t.end) <= 0) return 'La fin doit être après le début.';
  if (t.kind === 'rev') {
    if (s.uni[t.date]) return 'Jour d’université : pas de révision ce jour-là.';
    if (!t.mid) return 'Choisis un module (ajoute-en un d’abord).';
  }
  if (t.kind === 'proj' && !t.pid) return 'Choisis un projet (ajoute-en un d’abord).';
  return '';
}
