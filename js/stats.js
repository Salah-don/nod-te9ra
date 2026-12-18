import { iso, addDays, parse, doneMinutes, modulePct, weightedPct, coefOf, projectPct, streak, fmtH } from './core.js';
import { esc, ring, bar } from './ui.js';
import { user } from './cloud.js';
import { status } from './sync.js';

function bars14(s, today) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const vals = days.map((d) => doneMinutes(s.tasks, d));
  const max = Math.max(60, ...vals);
  const w = 20;
  const rects = vals.map((v, i) => {
    const h = Math.round((v / max) * 100);
    const x = 6 + i * 22;
    return `<rect x="${x}" y="${112 - h}" width="${w}" height="${Math.max(h, 3)}" rx="6" class="${v ? 'bf' : 'be'}"/>` +
      (i % 2 === 0 ? `<text x="${x + w / 2}" y="130" text-anchor="middle">${parse(days[i]).getDate()}</text>` : '');
  }).join('');
  return `<svg viewBox="0 0 316 136" class="chart" role="img" aria-label="Minutes faites sur 14 jours">${rects}</svg>`;
}

export function stats(s) {
  const today = iso(new Date());
  const overall = weightedPct(s);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const weekMin = week.reduce((n, d) => n + doneMinutes(s.tasks, d), 0);
  const weekTasks = s.tasks.filter((t) => week.includes(t.date));
  const weekDone = weekTasks.filter((t) => t.done).length;
  const mods = s.modules.map((m) => { const p = modulePct(s, m.id); return `<div class="mrow"><span>${esc(m.name)} <small>coef ${coefOf(m)}</small></span><b>${p}%</b>${bar(p)}</div>`; }).join('');
  const projs = s.projects.map((p) => { const v = projectPct(p); return `<div class="mrow"><span>${esc(p.name)}</span><b>${v}%</b>${bar(v)}</div>`; }).join('');
  return `<header class="top"><h1>Progrès</h1></header>
  <section class="clay card hero">${ring(overall, 96)}<div><b>Avancement global</b><span>pondéré par les coefficients</span></div></section>
  <div class="kpis">
    <div class="clay card kpi"><b>${streak(s, today)}</b><span>jours d’affilée</span></div>
    <div class="clay card kpi"><b>${fmtH(weekMin)}</b><span>cette semaine</span></div>
    <div class="clay card kpi"><b>${weekDone}/${weekTasks.length}</b><span>tâches 7 j</span></div>
  </div>
  <section class="clay card"><h3>14 derniers jours</h3>${bars14(s, today)}</section>
  <section class="clay card"><h3>Modules</h3>${mods || '<p class="mut">Aucun module.</p>'}</section>
  <section class="clay card"><h3>Projets</h3>${projs || '<p class="mut">Aucun projet.</p>'}</section>
  <section class="clay card"><h3>Compte et cloud</h3>${user()
    ? `<small>${esc(user())} · ${esc(status.text || 'connecté')}</small><div class="btns"><button class="btn" data-act="syncnow">Synchroniser</button><button class="btn" data-act="logout">Déconnexion</button></div>`
    : '<small>Connecte-toi pour sauvegarder et retrouver tes données sur tous tes appareils.</small><button class="btn pri wide" data-act="login">Connexion / Créer un compte</button>'}</section>
  <section class="clay card"><h3>Données</h3><div class="btns"><button class="btn" data-act="export">Sauvegarder</button><button class="btn" data-act="import">Restaurer</button></div></section>`;
}
