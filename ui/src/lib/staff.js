// Server-side staff roster. NEVER import this from a component.
//
// CONSOLE_STAFF is a JSON array, one entry per person:
//   { email, name, seat, password, core_token, core_token_id }
// - password: "scrypt:<salt b64>:<hash b64>" (no "$": Next expands $NAME in env files), never the password itself
// - core_token: the person's own core API token (actor type from their seat),
//   so the core records which person recommended or decided, not "the console"
// - core_token_id: that token's id, which is what the core writes as
//   recommended_by / decided_by; the console names the person from it
// scripts/staff.mjs adds and removes people and keeps this value current.
//
// The roster is an environment value, like CORE_API_KEY: set on the host,
// never committed.

import { scryptSync, timingSafeEqual } from 'node:crypto';
import { SEATS } from './seats';
import { readSession, SESSION_COOKIE } from './staffSession';

function roster() {
  try {
    const list = JSON.parse(process.env.CONSOLE_STAFF || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    console.error('CONSOLE_STAFF is not valid JSON');
    return [];
  }
}

export function findStaff(email) {
  const e = String(email ?? '').trim().toLowerCase();
  return roster().find((p) => String(p.email).toLowerCase() === e && SEATS[p.seat]) ?? null;
}

// Compared even when the person is unknown, so the time taken does not say
// whether an email is on the roster.
const DUMMY = `scrypt:${Buffer.alloc(16).toString("base64")}:${Buffer.alloc(32).toString("base64")}`;

export function checkPassword(person, password) {
  const [kind, salt, hash] = String(person?.password ?? DUMMY).split(":");
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const want = Buffer.from(hash, 'base64');
  const got = scryptSync(String(password ?? ''), Buffer.from(salt, 'base64'), want.length);
  return timingSafeEqual(want, got) && Boolean(person);
}

/** What the browser may know about a person: no password, no token. */
export function publicPerson(p) {
  const seat = SEATS[p.seat];
  return { email: p.email, name: p.name, seat: p.seat, seatLabel: seat.label, org: seat.org, can: seat.can };
}

/** The signed-in person for an API request, or null. */
export async function staffFromRequest(req) {
  const email = await readSession(req.cookies?.[SESSION_COOKIE]);
  return email ? findStaff(email) : null;
}

/** Everyone's token id -> name and seat, for naming who acted on a record. */
export function directory() {
  return roster()
    .filter((p) => SEATS[p.seat] && p.core_token_id)
    .map((p) => ({ token_id: p.core_token_id, name: p.name, seatLabel: SEATS[p.seat].label, org: SEATS[p.seat].org }));
}
