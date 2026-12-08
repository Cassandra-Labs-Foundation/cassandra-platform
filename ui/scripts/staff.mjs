#!/usr/bin/env node
// The console's staff roster: add, remove and list the people who can sign in.
//
//   node ui/scripts/staff.mjs add --email a@b.org --name "Ana Ruiz" --seat tfe_analyst [--test]
//   node ui/scripts/staff.mjs remove --email a@b.org
//   node ui/scripts/staff.mjs list
//
// `add` mints the person's own core API token (actor type and roles from the
// seat, lib/seats.js) straight into core.api_token with the service role, the
// same way the E2E harness mints its actors, hashes a generated password with
// scrypt, and writes the roster to CONSOLE_STAFF in ui/.env.local (plus a
// CONSOLE_SESSION_SECRET if there is none). The password is printed once;
// with --test it goes to ui/.env.e2e instead, for the console walk to sign
// in with. --test tokens carry the cass_test prefix, so the core labels what
// they do as test evidence. `remove` revokes the token and drops the person.
//
// The deployed console needs the same CONSOLE_STAFF and CONSOLE_SESSION_SECRET
// values in its host's environment (ui/DEPLOY.md).
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the repo-root .env.local.

import { randomBytes, scryptSync, createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEATS } from '../src/lib/seats.js';

const UI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(UI, '..');
const UI_ENV = path.join(UI, '.env.local');
const E2E_ENV = path.join(UI, '.env.e2e');

function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^'(.*)'$/, '$1').replace(/^"(.*)"$/, '$1');
  }
  return out;
}

/** Set (or add) KEY='value' lines in an env file, leaving every other line alone. */
function writeEnv(file, values) {
  let lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : [];
  for (const [k, v] of Object.entries(values)) {
    const line = `${k}='${v}'`;
    const i = lines.findIndex((l) => l.startsWith(`${k}=`));
    if (v === null) { if (i >= 0) lines.splice(i, 1); continue; }
    if (i >= 0) lines[i] = line; else lines.push(line);
  }
  fs.writeFileSync(file, lines.join('\n').replace(/\n*$/, '\n'), { mode: 0o600 });
}

const rootEnv = readEnv(path.join(ROOT, '.env.local'));
const SB = rootEnv.SUPABASE_URL;
const SRK = rootEnv.SUPABASE_SERVICE_ROLE_KEY;

async function rest(method, table, { query = '', body } = {}) {
  if (!SB || !SRK) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing from the repo-root .env.local');
  const res = await fetch(`${SB}/rest/v1/${table}${query}`, {
    method,
    headers: {
      apikey: SRK, Authorization: `Bearer ${SRK}`,
      'Accept-Profile': 'core', 'Content-Profile': 'core',
      'content-type': 'application/json', Prefer: 'return=representation',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${table}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

function args() {
  const a = process.argv.slice(3);
  const out = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    out[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  }
  return out;
}

function roster() {
  try { return JSON.parse(readEnv(UI_ENV).CONSOLE_STAFF || '[]'); } catch { return []; }
}

function saveRoster(list) {
  const env = readEnv(UI_ENV);
  const extra = env.CONSOLE_SESSION_SECRET ? {} : { CONSOLE_SESSION_SECRET: randomBytes(32).toString('hex') };
  writeEnv(UI_ENV, { CONSOLE_STAFF: JSON.stringify(list), ...extra });
}

async function add({ email, name, seat, test }) {
  if (!email || !name || !SEATS[seat]) {
    throw new Error(`add needs --email, --name and --seat (one of ${Object.keys(SEATS).join(', ')})`);
  }
  const list = roster();
  if (list.some((p) => p.email.toLowerCase() === email.toLowerCase())) throw new Error(`${email} is already on the roster; remove first`);
  const [inst] = await rest('GET', 'instance', { query: '?select=id&limit=1' });
  const hex = randomBytes(32).toString('hex');
  const plaintext = test ? `cass_test_${hex}` : `cass_pt_${hex}`;
  const tokenId = `tok_staff_${seat}_${hex.slice(0, 12)}`;
  await rest('POST', 'api_token', {
    body: {
      id: tokenId,
      token_hash: createHash('sha256').update(plaintext).digest('hex'),
      token_prefix: test ? 'cass_test' : plaintext.slice(0, 16),
      actor_type: SEATS[seat].actor,
      roles: SEATS[seat].roles,
      partner_id: null,
      instance_id: inst.id,
      allowed_endpoints: ['*'],
      allowed_tiers: ['read', 'write'],
      status: 'active',
    },
  });
  const password = randomBytes(18).toString('base64url');
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  list.push({
    email, name, seat,
    password: `scrypt:${salt.toString("base64")}:${hash.toString("base64")}`,
    core_token: plaintext,
    core_token_id: tokenId,
  });
  saveRoster(list);
  if (test) {
    const key = seat.toUpperCase();
    writeEnv(E2E_ENV, { [`CONSOLE_E2E_${key}_EMAIL`]: email, [`CONSOLE_E2E_${key}_PASSWORD`]: password });
    console.log(`added ${email} (${SEATS[seat].label}, ${tokenId}); password in ui/.env.e2e`);
  } else {
    console.log(`added ${email} (${SEATS[seat].label}, ${tokenId})`);
    console.log(`password (shown once, give it to them privately): ${password}`);
  }
}

async function remove({ email }) {
  const list = roster();
  const p = list.find((x) => x.email.toLowerCase() === String(email).toLowerCase());
  if (!p) throw new Error(`${email} is not on the roster`);
  await rest('PATCH', 'api_token', { query: `?id=eq.${encodeURIComponent(p.core_token_id)}`, body: { status: 'revoked' } });
  saveRoster(list.filter((x) => x !== p));
  console.log(`removed ${email}; token ${p.core_token_id} revoked`);
}

const cmd = process.argv[2];
try {
  if (cmd === 'add') await add(args());
  else if (cmd === 'remove') await remove(args());
  else if (cmd === 'list') for (const p of roster()) console.log(`${p.email}\t${p.name}\t${p.seat}\t${p.core_token_id}`);
  else { console.error('usage: staff.mjs add|remove|list (see the top of this file)'); process.exit(2); }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
