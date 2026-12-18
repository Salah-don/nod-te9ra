// Thin Supabase client (auth + one backup row per user) with plain fetch: no dependency.
const API = 'https://vavydkupteficwcvfytb.supabase.co';
// Publishable key: meant to be public. Rows are protected by RLS (each user sees only their own).
const KEY = 'sb_publishable_hlSKFTMJd1Cw5cwwMQAqaw_QfLm7eGF';
const SESSION = 'nodte9ra.auth';
const base = { apikey: KEY, 'Content-Type': 'application/json' };

const read = () => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch { return null; } };
const write = (s) => { try { if (s) localStorage.setItem(SESSION, JSON.stringify(s)); else localStorage.removeItem(SESSION); } catch { /* storage blocked */ } };
export const user = () => read()?.user?.email || null;
export const signOut = () => write(null);

async function call(path, body) {
  const r = await fetch(API + path, { method: 'POST', headers: base, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.message || 'Erreur de connexion');
  return j;
}
const toSession = (j, email) => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000, user: { email: j.user?.email || email } });

export async function signIn(email, password) {
  write(toSession(await call('/auth/v1/token?grant_type=password', { email, password }), email));
}
// Returns false when the project requires e-mail confirmation (no session yet).
export async function signUp(email, password) {
  const j = await call('/auth/v1/signup', { email, password });
  if (!j.access_token) return false;
  write(toSession(j, email));
  return true;
}

async function token() {
  let s = read();
  if (!s) throw new Error('Non connecté');
  if (s.expires_at - Date.now() < 60000) {
    s = toSession(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh_token }), s.user.email);
    write(s);
  }
  return s.access_token;
}
const authed = async () => ({ ...base, Authorization: `Bearer ${await token()}` });

export async function pull() {
  const r = await fetch(`${API}/rest/v1/backups?select=data`, { headers: await authed() });
  if (!r.ok) throw new Error('Lecture impossible');
  return (await r.json())[0]?.data ?? null;
}
export async function push(data) {
  const r = await fetch(`${API}/rest/v1/backups?on_conflict=user_id`, {
    method: 'POST',
    headers: { ...(await authed()), Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ data, updated_at: new Date().toISOString() }),
  });
  if (!r.ok) throw new Error('Envoi impossible');
}
