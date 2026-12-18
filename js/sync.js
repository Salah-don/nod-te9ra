import { get, onChange, replace } from './store.js';
import * as cloud from './cloud.js';

// Last write wins, decided by the `_at` timestamp stored inside the data itself.
export const status = { text: '' };
let timer;
let applying = false;
const say = (t) => { status.text = t; window.dispatchEvent(new Event('nt9sync')); };
const hhmm = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const adopt = (data) => { applying = true; replace(data); applying = false; };
const hasData = (s) => s.modules.length || s.tasks.length || s.projects.length;

export async function syncNow() {
  if (!cloud.user()) return;
  try {
    const remote = await cloud.pull();
    const local = get();
    if (remote && (remote._at || 0) > (local._at || 0)) adopt(remote);
    else if (!remote || (local._at || 0) > (remote._at || 0)) await cloud.push(local);
    say(`Synchronisé à ${hhmm()}`);
  } catch {
    say('Hors-ligne : synchro dès que possible');
  }
}

// Returns 'confirm' when the account needs e-mail confirmation before it can sign in.
export async function login(mode, email, password) {
  if (mode === 'up') { if (!(await cloud.signUp(email, password))) return 'confirm'; } else await cloud.signIn(email, password);
  const remote = await cloud.pull();
  const keepCloud = remote && (!hasData(get()) || confirm('Ton compte contient déjà des données.\nOK = utiliser celles du cloud (remplace ce téléphone)\nAnnuler = garder ce téléphone et écraser le cloud'));
  if (keepCloud) adopt(remote); else await cloud.push(get());
  say(`Synchronisé à ${hhmm()}`);
  return '';
}

export const logout = () => { cloud.signOut(); say(''); };

onChange(() => {
  if (applying || !cloud.user()) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, 1500);
});
window.addEventListener('online', syncNow);
syncNow();
