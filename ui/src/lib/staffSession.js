// The signed-in staff session: a cookie holding who signed in and until when,
// signed with CONSOLE_SESSION_SECRET (HMAC-SHA256).
//
// Web Crypto only, so the same code runs in the middleware (edge runtime) and
// in the API routes (Node). The cookie names a person; it carries no core
// credential. The person's core token stays in the server's roster
// (lib/staff.js) and never reaches the browser.

export const SESSION_COOKIE = 'console_session';
export const SESSION_HOURS = 12;

const enc = new TextEncoder();

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function key(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function secret() {
  const s = process.env.CONSOLE_SESSION_SECRET;
  // A short or missing secret would let anyone mint a session. Refuse to run.
  if (!s || s.length < 32) throw new Error('CONSOLE_SESSION_SECRET is unset or shorter than 32 characters');
  return s;
}

/** A cookie value for `email`, valid for SESSION_HOURS. */
export async function signSession(email) {
  const payload = b64url(enc.encode(JSON.stringify({ e: email, x: Date.now() + SESSION_HOURS * 3600e3 })));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await key(secret()), enc.encode(payload)));
  return `${payload}.${b64url(sig)}`;
}

/** The email in a valid, unexpired cookie value, or null. */
export async function readSession(value) {
  if (!value || typeof value !== 'string') return null;
  const [payload, sig] = value.split('.');
  if (!payload || !sig) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await key(secret()), fromB64url(sig), enc.encode(payload));
    if (!ok) return null;
    const { e, x } = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    if (typeof e !== 'string' || typeof x !== 'number' || x <= Date.now()) return null;
    return e;
  } catch {
    return null;
  }
}

export function sessionCookie(value, { clear = false } = {}) {
  const parts = [
    `${SESSION_COOKIE}=${clear ? '' : value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${clear ? 0 : SESSION_HOURS * 3600}`,
  ];
  // Browsers accept a Secure cookie from http://localhost, so a local
  // production build signs in too.
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

/** The roster's emails, read from CONSOLE_STAFF; no secrets leave this function. */
export function rosterEmails() {
  try {
    const list = JSON.parse(process.env.CONSOLE_STAFF || '[]');
    return new Set(list.map((p) => String(p.email).toLowerCase()));
  } catch {
    return new Set();
  }
}
