import { get, update, uid, onChange, exportJSON, importJSON } from './store.js';
import * as K from './core.js';
import { esc, sheet, toast, icon, ring, bar } from './ui.js';
import { cal3d, dayDetail, monthLabel, shiftMonth } from './cal3d.js';
import { stats } from './stats.js';
import { login, logout, syncNow } from './sync.js';

const root = document.getElementById('app');
const todayIso = () => K.iso(new Date());
const S = { tab: 'today', day: todayIso(), month: todayIso().slice(0, 7), sel: todayIso() };
try { S.tab = localStorage.getItem('nt9.tab') || 'today'; } catch { /* storage blocked */ }

const TABS = [['today', 'Jour'], ['mods', 'Modules'], ['proj', 'Projets'], ['cal', 'Calendrier'], ['stats', 'Progrès']];
const longDate = (d) => K.parse(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const byNum = (a, b) => a.num - b.num;
const chapterLabel = (c) => `Ch.${c.num} — ${c.name}`;

// ---------- views ----------
function taskSub(s, t) {
  if (t.kind === 'proj') return esc(s.projects.find((p) => p.id === t.pid)?.name || 'Projet');
  const m = s.modules.find((x) => x.id === t.mid);
  const c = s.chapters.find((x) => x.id === t.cid);
  return esc([m?.name, c && `Ch.${c.num}`].filter(Boolean).join(' · '));
}

function viewToday() {
  const s = get();
  const d = S.day;
  const uni = !!s.uni[d];
  const list = s.tasks.filter((t) => t.date === d).sort((a, b) => a.start.localeCompare(b.start));
  const done = list.filter((t) => t.done).length;
  const pct = list.length ? Math.round((100 * done) / list.length) : 0;
  const rows = list.map((t) => `<div class="task clay ${t.done ? 'done' : ''}">
      <button class="chk" data-act="tog" data-id="${t.id}" aria-label="Terminé">${icon('check')}</button>
      <div class="tb" data-act="edittask" data-id="${t.id}"><b>${esc(t.title)}</b><small>${esc(t.start)} – ${esc(t.end)} · ${taskSub(s, t)}</small></div></div>`).join('');
  return `<header class="top"><button class="ib" data-act="dprev" aria-label="Jour précédent">‹</button>
      <div><h1>${esc(longDate(d))}</h1>${d === todayIso() ? '<small>Aujourd’hui</small>' : '<button class="lnk" data-act="dtoday">Revenir à aujourd’hui</button>'}</div>
      <button class="ib" data-act="dnext" aria-label="Jour suivant">›</button></header>
    <section class="clay card hero">${ring(pct)}<div><b>${done}/${list.length} tâches</b><span>${K.fmtH(K.doneMinutes(s.tasks, d))} faites</span></div></section>
    <label class="clay card uni ${uni ? 'on' : ''}"><span>J’ai université ce jour</span><input type="checkbox" data-chg="uni" ${uni ? 'checked' : ''}><i class="sw"></i></label>
    ${uni ? '<p class="note">Jour d’université : pas de révision. Tu peux quand même avancer un projet.</p>' : ''}
    ${K.evalsOn(s, d).map((e) => `<p class="note ev ${e.type}"><b>${esc(K.EVAL_TYPES[e.type])}</b> · ${esc(e.module)} · coef ${K.coefOf(e)}</p>`).join('')}
    ${rows || '<p class="mut empty">Aucune tâche ce jour.</p>'}
    <button class="btn pri wide" data-act="addtask">${icon('plus')} Nouvelle tâche</button>`;
}

function viewMods() {
  const s = get();
  const today = todayIso();
  const cards = s.modules.map((m) => {
    const p = K.modulePct(s, m.id);
    const nx = K.nextEval(m, today);
    const evs = (m.evals || []).slice().sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map((e) => `<div class="ev ${e.type}" data-act="editeval" data-id="${m.id}" data-eid="${e.id}">
        <b>${esc(K.EVAL_TYPES[e.type])}${e.name ? ` · ${esc(e.name)}` : ''}</b><span>${e.date ? esc(e.date) : 'date à définir'}</span><em>coef ${K.coefOf(e)}</em></div>`).join('');
    const chs = s.chapters.filter((c) => c.mid === m.id).sort(byNum).map((c) => `<div class="chap" data-act="editchap" data-id="${c.id}">
        <span class="num">${c.num}</span><span class="cn">${esc(c.name)}</span><b>${c.pct || 0}%</b>${bar(c.pct || 0)}</div>`).join('');
    return `<section class="clay card"><div class="mh"><div><h3>${esc(m.name)}</h3>
        <small>Coef ${K.coefOf(m)}${nx ? ` · ${esc(K.EVAL_TYPES[nx.type])} J-${K.daysUntil(today, nx.date)}` : ''}</small></div>
        <button class="ib sm" data-act="editmod" data-id="${m.id}" aria-label="Modifier">⋯</button></div>
        <div class="mrow"><b>${p}%</b>${bar(p)}</div>${chs}
        <button class="btn wide" data-act="addchap" data-id="${m.id}">${icon('plus')} Chapitre</button>
        ${evs}<button class="btn wide" data-act="addeval" data-id="${m.id}">${icon('plus')} Interro / Examen</button></section>`;
  }).join('');
  return `<header class="top"><h1>Modules</h1></header>${cards || '<p class="mut empty">Ajoute ton premier module.</p>'}
    <button class="btn pri wide" data-act="addmod">${icon('plus')} Nouveau module</button>`;
}

function viewProj() {
  const s = get();
  const cards = s.projects.map((p) => {
    const v = K.projectPct(p);
    const steps = p.steps.map((x) => `<button class="step ${x.done ? 'done' : ''}" data-act="tstep" data-id="${p.id}" data-sid="${x.id}"><i>${icon('check')}</i>${esc(x.t)}</button>`).join('');
    const left = p.due ? K.daysUntil(todayIso(), p.due) : null;
    return `<section class="clay card"><div class="mh"><div><h3>${esc(p.name)}</h3><small>${p.due ? `Pour le ${esc(p.due)}${left >= 0 ? ` · J-${left}` : ' · en retard'}` : 'Sans date limite'}</small></div>
      <button class="ib sm" data-act="editproj" data-id="${p.id}" aria-label="Modifier">⋯</button></div>
      <div class="mrow"><b>${v}%</b>${bar(v)}</div>${steps}
      <button class="btn wide" data-act="addstep" data-id="${p.id}">${icon('plus')} Étape</button></section>`;
  }).join('');
  return `<header class="top"><h1>Projets</h1></header>${cards || '<p class="mut empty">Aucun projet pour l’instant.</p>'}
    <button class="btn pri wide" data-act="addproj">${icon('plus')} Nouveau projet</button>`;
}

function viewCal() {
  const s = get();
  return `<header class="top"><button class="ib" data-act="mprev" aria-label="Mois précédent">‹</button><h1>${esc(monthLabel(S.month))}</h1><button class="ib" data-act="mnext" aria-label="Mois suivant">›</button></header>
    ${cal3d(s, S.month, S.sel)}
    <p class="legend"><i class="lg has"></i>travail <i class="lg uni"></i>université <i class="lg plan"></i>prévu <i class="lg e-interro"></i>interro <i class="lg e-tp"></i>TP <i class="lg e-exam"></i>examen</p>
    ${dayDetail(s, S.sel)}`;
}

const VIEWS = { today: viewToday, mods: viewMods, proj: viewProj, cal: viewCal, stats: () => stats(get()) };

function render() {
  const y = window.scrollY;
  root.innerHTML = `<main class="page" data-tab="${S.tab}">${VIEWS[S.tab]()}</main>
    <nav class="nav clay">${TABS.map(([k, l]) => `<button class="${k === S.tab ? 'on' : ''}" data-act="tab" data-t="${k}">${icon(k)}<span>${l}</span></button>`).join('')}</nav>`;
  window.scrollTo(0, y);
}

// ---------- forms ----------
const opt = (v, label, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(label)}</option>`;

function taskSheet(t) {
  const s = get();
  const cur = t || { kind: 'rev', date: S.day, start: '18:00', end: '19:00' };
  const chOpts = (mid, cid) => ['<option value="">— aucun —</option>', ...s.chapters.filter((c) => c.mid === mid).sort(byNum).map((c) => opt(c.id, chapterLabel(c), c.id === cid))].join('');
  sheet({
    title: t ? 'Modifier la tâche' : 'Nouvelle tâche',
    body: `<div class="seg"><label><input type="radio" name="kind" value="rev" ${cur.kind === 'rev' ? 'checked' : ''}><span>Révision</span></label><label><input type="radio" name="kind" value="proj" ${cur.kind === 'proj' ? 'checked' : ''}><span>Projet</span></label></div>
      <label class="f">Titre (optionnel)<input name="title" value="${esc(t?.title || '')}" maxlength="80"></label>
      <label class="f">Date<input type="date" name="date" value="${cur.date}" required></label>
      <div class="two"><label class="f">Début<input type="time" name="start" value="${cur.start}" required></label><label class="f">Fin<input type="time" name="end" value="${cur.end}" required></label></div>
      <div class="k-rev"><label class="f">Module<select name="mid">${s.modules.map((m) => opt(m.id, m.name, m.id === (cur.mid || s.modules[0]?.id))).join('') || '<option value="">Aucun module</option>'}</select></label>
        <label class="f">Chapitre<select name="cid">${chOpts(cur.mid || s.modules[0]?.id, cur.cid)}</select></label></div>
      <div class="k-proj"><label class="f">Projet<select name="pid">${s.projects.map((p) => opt(p.id, p.name, p.id === cur.pid)).join('') || '<option value="">Aucun projet</option>'}</select></label></div>`,
    onMount: (f) => {
      const sync = () => { const rev = f.kind.value === 'rev'; f.querySelector('.k-rev').hidden = !rev; f.querySelector('.k-proj').hidden = rev; };
      f.addEventListener('change', (e) => {
        if (e.target.name === 'kind') sync();
        if (e.target.name === 'mid') f.cid.innerHTML = chOpts(f.mid.value, '');
      });
      sync();
    },
    onRemove: t && (() => update((st) => ({ ...st, tasks: st.tasks.filter((x) => x.id !== t.id) }))),
    onSubmit: (v) => {
      const next = { ...t, id: t?.id || uid(), done: t?.done || false, kind: v.kind, date: v.date, start: v.start, end: v.end,
        mid: v.kind === 'rev' ? v.mid : '', cid: v.kind === 'rev' ? v.cid : '', pid: v.kind === 'proj' ? v.pid : '' };
      const err = K.validateTask(s, next);
      if (err) return err;
      const c = s.chapters.find((x) => x.id === next.cid);
      const p = s.projects.find((x) => x.id === next.pid);
      next.title = v.title.trim() || (c ? chapterLabel(c) : p ? p.name : s.modules.find((m) => m.id === next.mid)?.name || 'Tâche');
      update((st) => ({ ...st, tasks: t ? st.tasks.map((x) => (x.id === t.id ? next : x)) : [...st.tasks, next] }));
      S.day = next.date;
      return '';
    },
  });
}

function pctSheet(c, onDone) {
  sheet({
    title: `Avancement : ${chapterLabel(c)}`,
    body: `<label class="f">Où en es-tu ? <b id="pv">${c.pct || 0}%</b><input type="range" name="pct" min="0" max="100" step="5" value="${c.pct || 0}"></label>`,
    onMount: (f) => f.pct.addEventListener('input', () => { f.querySelector('#pv').textContent = `${f.pct.value}%`; }),
    onSubmit: (v) => { update((st) => ({ ...st, chapters: st.chapters.map((x) => (x.id === c.id ? { ...x, pct: Number(v.pct) } : x)) })); onDone?.(); return ''; },
  });
}

function moduleSheet(m) {
  sheet({
    title: m ? 'Modifier le module' : 'Nouveau module',
    body: `<label class="f">Nom du module<input name="name" value="${esc(m?.name || '')}" maxlength="50" required></label>
      <label class="f">Coefficient<input type="number" name="coef" min="0.5" step="0.5" value="${m ? K.coefOf(m) : 1}"></label>`,
    onRemove: m && (() => update((st) => ({ ...st, modules: st.modules.filter((x) => x.id !== m.id), chapters: st.chapters.filter((c) => c.mid !== m.id), tasks: st.tasks.filter((t) => t.mid !== m.id) }))),
    onSubmit: (v) => {
      if (!v.name.trim()) return 'Donne un nom au module.';
      const next = { evals: [], ...m, id: m?.id || uid(), name: v.name.trim(), coef: Number(v.coef) > 0 ? Number(v.coef) : 1 };
      update((st) => ({ ...st, modules: m ? st.modules.map((x) => (x.id === m.id ? next : x)) : [...st.modules, next] }));
      return '';
    },
  });
}

// Interro / Examen TP / Examen of a module. The date can stay empty and be filled in later.
function evalSheet(mid, ev) {
  const setEvals = (fn) => update((st) => ({ ...st, modules: st.modules.map((m) => (m.id === mid ? { ...m, evals: fn(m.evals || []) } : m)) }));
  sheet({
    title: ev ? 'Modifier l’évaluation' : 'Interro / Examen',
    body: `<div class="seg three">${Object.entries(K.EVAL_TYPES).map(([k, l]) => `<label><input type="radio" name="type" value="${k}" ${(ev?.type || 'exam') === k ? 'checked' : ''}><span class="t-${k}">${l}</span></label>`).join('')}</div>
      <label class="f">Date (tu peux la laisser vide)<input type="date" name="date" value="${ev?.date || ''}"></label>
      <div class="two"><label class="f">Coefficient<input type="number" name="coef" min="0.5" step="0.5" value="${ev ? K.coefOf(ev) : 1}"></label>
      <label class="f">Nom (optionnel)<input name="name" value="${esc(ev?.name || '')}" maxlength="40"></label></div>`,
    onRemove: ev && (() => setEvals((l) => l.filter((x) => x.id !== ev.id))),
    onSubmit: (v) => {
      const next = { id: ev?.id || uid(), type: v.type, date: v.date, coef: Number(v.coef) > 0 ? Number(v.coef) : 1, name: v.name.trim() };
      setEvals((l) => (ev ? l.map((x) => (x.id === ev.id ? next : x)) : [...l, next]));
      return '';
    },
  });
}

function loginSheet() {
  sheet({
    title: 'Compte cloud',
    ok: 'Continuer',
    body: `<div class="seg"><label><input type="radio" name="mode" value="in" checked><span>Connexion</span></label><label><input type="radio" name="mode" value="up"><span>Créer un compte</span></label></div>
      <label class="f">E-mail<input type="email" name="email" autocomplete="email" required></label>
      <label class="f">Mot de passe (6 caractères min.)<input type="password" name="password" autocomplete="current-password" minlength="6" required></label>`,
    onSubmit: async (v) => {
      if (!v.email.trim() || v.password.length < 6) return 'E-mail et mot de passe (6 caractères min.) requis.';
      return (await login(v.mode, v.email.trim(), v.password)) === 'confirm' ? 'Compte créé. Confirme ton e-mail, puis choisis « Connexion ».' : '';
    },
  });
}

function chapterSheet(mid, c) {
  const s = get();
  const nextNum = Math.max(0, ...s.chapters.filter((x) => x.mid === mid).map((x) => x.num)) + 1;
  sheet({
    title: c ? 'Modifier le chapitre' : 'Nouveau chapitre',
    body: `<div class="two"><label class="f">Numéro<input type="number" name="num" min="1" value="${c?.num || nextNum}" required></label>
      <label class="f">Avancement <b id="pv">${c?.pct || 0}%</b><input type="range" name="pct" min="0" max="100" step="5" value="${c?.pct || 0}"></label></div>
      <label class="f">Nom du chapitre<input name="name" value="${esc(c?.name || '')}" maxlength="60" required></label>`,
    onMount: (f) => f.pct.addEventListener('input', () => { f.querySelector('#pv').textContent = `${f.pct.value}%`; }),
    onRemove: c && (() => update((st) => ({ ...st, chapters: st.chapters.filter((x) => x.id !== c.id), tasks: st.tasks.map((t) => (t.cid === c.id ? { ...t, cid: '' } : t)) }))),
    onSubmit: (v) => {
      if (!v.name.trim() || !(Number(v.num) >= 1)) return 'Numéro et nom requis.';
      const next = { id: c?.id || uid(), mid, num: Number(v.num), name: v.name.trim(), pct: Number(v.pct) };
      update((st) => ({ ...st, chapters: c ? st.chapters.map((x) => (x.id === c.id ? next : x)) : [...st.chapters, next] }));
      return '';
    },
  });
}

function projectSheet(p) {
  sheet({
    title: p ? 'Modifier le projet' : 'Nouveau projet',
    body: `<label class="f">Nom du projet<input name="name" value="${esc(p?.name || '')}" maxlength="60" required></label>
      <label class="f">Date limite (optionnel)<input type="date" name="due" value="${p?.due || ''}"></label>`,
    onRemove: p && (() => update((st) => ({ ...st, projects: st.projects.filter((x) => x.id !== p.id), tasks: st.tasks.filter((t) => t.pid !== p.id) }))),
    onSubmit: (v) => {
      if (!v.name.trim()) return 'Donne un nom au projet.';
      const next = { steps: [], ...p, id: p?.id || uid(), name: v.name.trim(), due: v.due };
      update((st) => ({ ...st, projects: p ? st.projects.map((x) => (x.id === p.id ? next : x)) : [...st.projects, next] }));
      return '';
    },
  });
}

function stepSheet(pid) {
  sheet({
    title: 'Nouvelle étape',
    body: '<label class="f">Étape<input name="t" maxlength="80" required></label>',
    onSubmit: (v) => {
      if (!v.t.trim()) return 'Écris l’étape.';
      update((st) => ({ ...st, projects: st.projects.map((p) => (p.id === pid ? { ...p, steps: [...p.steps, { id: uid(), t: v.t.trim(), done: false }] } : p)) }));
      return '';
    },
  });
}

// ---------- actions ----------
const find = (list, id) => get()[list].find((x) => x.id === id);
const ACTIONS = {
  tab: ({ t }) => { S.tab = t; try { localStorage.setItem('nt9.tab', t); } catch { /* ignore */ } window.scrollTo(0, 0); render(); },
  dprev: () => { S.day = K.addDays(S.day, -1); render(); },
  dnext: () => { S.day = K.addDays(S.day, 1); render(); },
  dtoday: () => { S.day = todayIso(); render(); },
  addtask: () => taskSheet(null),
  edittask: ({ id }) => taskSheet(find('tasks', id)),
  tog: ({ id }) => {
    const t = find('tasks', id);
    update((st) => ({ ...st, tasks: st.tasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));
    const c = !t.done && t.cid && find('chapters', t.cid);
    if (c) pctSheet(c);
  },
  addmod: () => moduleSheet(null),
  editmod: ({ id }) => moduleSheet(find('modules', id)),
  addeval: ({ id }) => evalSheet(id, null),
  editeval: ({ id, eid }) => evalSheet(id, find('modules', id).evals.find((e) => e.id === eid)),
  addchap: ({ id }) => chapterSheet(id, null),
  editchap: ({ id }) => { const c = find('chapters', id); chapterSheet(c.mid, c); },
  addproj: () => projectSheet(null),
  editproj: ({ id }) => projectSheet(find('projects', id)),
  addstep: ({ id }) => stepSheet(id),
  tstep: ({ id, sid }) => update((st) => ({ ...st, projects: st.projects.map((p) => (p.id === id ? { ...p, steps: p.steps.map((x) => (x.id === sid ? { ...x, done: !x.done } : x)) } : p)) })),
  mprev: () => { S.month = shiftMonth(S.month, -1); render(); },
  mnext: () => { S.month = shiftMonth(S.month, 1); render(); },
  pickday: ({ d }) => { S.sel = d; render(); },
  openday: ({ d }) => { S.day = d; ACTIONS.tab({ t: 'today' }); },
  login: loginSheet,
  logout: () => { if (confirm('Se déconnecter ? Tes données restent sur ce téléphone.')) { logout(); render(); } },
  syncnow: () => syncNow().then(() => toast('Synchronisation terminée')),
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' }));
    a.download = `nod-te9ra-${todayIso()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  import: () => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = 'application/json,.json';
    i.onchange = async () => {
      try { importJSON(await i.files[0].text()); toast('Données restaurées'); } catch { toast('Fichier invalide'); }
    };
    i.click();
  },
};

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) ACTIONS[el.dataset.act]?.({ ...el.dataset });
});
root.addEventListener('change', (e) => {
  if (e.target.dataset.chg !== 'uni') return;
  const on = e.target.checked;
  const clash = on && get().tasks.some((t) => t.date === S.day && t.kind === 'rev');
  update((st) => { const uni = { ...st.uni }; if (on) uni[S.day] = true; else delete uni[S.day]; return { ...st, uni }; });
  if (clash) toast('Tu as déjà des révisions ce jour : déplace-les.');
});

onChange(render);
window.addEventListener('nt9sync', render);
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
