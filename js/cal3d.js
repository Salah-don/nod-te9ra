import { iso, parse, pad, doneMinutes, fmtH, evalsOn, EVAL_TYPES, coefOf } from './core.js';
import { esc } from './ui.js';

const MIN_H = 5;
const MAX_H = 64;
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

export const monthLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
export const shiftMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

// Month as a 3D block grid: bar height = minutes of work done that day.
export function cal3d(s, ym, selected) {
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(y, m, 0).getDate();
  const today = iso(new Date());
  const cells = Array.from({ length: offset }, () => '<i class="c3 ghost"></i>');
  for (let d = 1; d <= days; d++) {
    const date = `${ym}-${pad(d)}`;
    const mins = doneMinutes(s.tasks, date);
    const uni = s.uni[date];
    const planned = s.tasks.some((t) => t.date === date);
    const h = uni ? MIN_H : mins ? Math.min(MAX_H, MIN_H + mins * 0.4) : MIN_H;
    const evs = evalsOn(s, date);
    const top = ['exam', 'tp', 'interro'].find((t) => evs.some((e) => e.type === t)); // most serious wins
    const cls = ['c3', uni && 'uni', top && `e-${top}`, mins && 'has', !mins && planned && 'plan', date === today && 'today', date === selected && 'sel'].filter(Boolean).join(' ');
    cells.push(`<button class="${cls}" style="--h:${h}px" data-act="pickday" data-d="${date}" aria-label="${date}"><b class="top">${d}</b><b class="fr"></b><b class="rt"></b></button>`);
  }
  return `<div class="cal3d"><div class="wk">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div><div class="grid3">${cells.join('')}</div></div>`;
}

export function dayDetail(s, date) {
  const list = s.tasks.filter((t) => t.date === date).sort((a, b) => a.start.localeCompare(b.start));
  const d = parse(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const evRows = evalsOn(s, date).map((e) => `<li class="ev ${e.type}"><b>${esc(EVAL_TYPES[e.type])}</b> · ${esc(e.module)} · coef ${coefOf(e)}</li>`).join('');
  const rows = evRows + list.map((t) => `<li class="${t.done ? 'done' : ''}">${esc(t.start)}–${esc(t.end)} · ${esc(t.title)}</li>`).join('');
  return `<section class="clay card"><h3>${esc(d)}</h3>
    <small>${s.uni[date] ? 'Jour d’université · ' : ''}${fmtH(doneMinutes(s.tasks, date))} faites</small>
    <ul class="mini">${rows || '<li class="mut">Rien de prévu.</li>'}</ul>
    <button class="btn wide" data-act="openday" data-d="${date}">Ouvrir ce jour</button></section>`;
}
