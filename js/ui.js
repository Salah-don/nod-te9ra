export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2200);
}

// Bottom sheet with a form. onSubmit(values) returns an error string to keep it open.
export function sheet({ title, body, ok = 'Enregistrer', onSubmit, onRemove, onMount }) {
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<form class="sheet clay" novalidate><i class="grab"></i><h2>${esc(title)}</h2>${body}<p class="err" hidden></p>
    <div class="btns">${onRemove ? '<button type="button" class="btn dng" data-rm>Supprimer</button>' : ''}<button type="button" class="btn" data-x>Annuler</button><button class="btn pri">${ok}</button></div></form>`;
  const f = o.firstChild;
  const close = () => { o.classList.add('out'); setTimeout(() => o.remove(), 180); };
  o.addEventListener('click', (e) => { if (e.target === o || e.target.hasAttribute('data-x')) close(); });
  f.querySelector('[data-rm]')?.addEventListener('click', () => { if (confirm('Supprimer définitivement ?')) { onRemove(); close(); } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = f.querySelector('.pri');
    ok.disabled = true;
    let err;
    try { err = await onSubmit(Object.fromEntries(new FormData(f))); } catch (x) { err = x.message || 'Erreur'; }
    ok.disabled = false;
    if (err) { const p = f.querySelector('.err'); p.textContent = err; p.hidden = false; } else close();
  });
  document.body.append(o);
  onMount?.(f);
  return close;
}

const ICONS = {
  today: '<path d="M5 6h14M5 12h14M5 18h9"/>',
  mods: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 8h6"/>',
  proj: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  cal: '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 13l9 5 9-5"/>',
  stats: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  check: '<path d="M5 12.5 9.5 17 19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;

export const ring = (pct, size = 84) => {
  const r = 34, c = 2 * Math.PI * r;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" class="rb"/><circle cx="42" cy="42" r="${r}" class="rf" stroke-dasharray="${(c * pct) / 100} ${c}" transform="rotate(-90 42 42)"/><text x="42" y="48" text-anchor="middle">${pct}%</text></svg>`;
};
export const bar = (pct) => `<div class="bar"><i style="width:${pct}%"></i></div>`;
