// The UI's data layer — real records from the banking core.
//
// Replaces the hand-written fixtures this app shipped with. Every call goes to
// /api/core/*, the server-side proxy that holds the API key (lib/coreApi.js);
// nothing here talks to Supabase directly, and nothing here sees a credential.
//
// The proxy is READ-only, so this module has no create/update functions. The
// teller's transaction form is still a stub for that reason, and says so where
// it is rendered rather than pretending a write happened.

async function get(path, params = {}, { optionalResource, optionalType } = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null),
  );
  const res = await fetch(`/api/core/${path}${qs.toString() ? `?${qs}` : ""}`);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 404 && optionalResource && body?.resource_type === optionalResource) return null;
    if (res.status === 404 && optionalType && body?.type === optionalType) return null;
    // The core API's error envelope carries `detail`; surface it rather than a
    // bare status, because the useful cases (405 before the function is
    // deployed, 503 with no key configured) are diagnosable only from it.
    //
    // A 400 "validation_error" also carries a per-field `errors` array. Since
    // 2027-01-02 its `detail` lists the same fields in one line, so `detail`
    // is what shows. The flattening below stays for a core deployed before
    // that, whose 400 had no `detail`: "request failed (400)" would hide the
    // one thing the response was written to say — which field was wrong, e.g.
    // business_date is required on cash/aggregation.
    const fields = Array.isArray(body?.errors)
      ? body.errors.map((e) => [e.field, e.message].filter(Boolean).join(" ")).join("; ")
      : "";
    throw new Error(
      body?.detail || body?.title || fields || `request failed (${res.status})`,
    );
  }
  return body;
}

/**
 * Every page of a cursor-paginated list, not just the first.
 *
 * `limit` is a page size, not a result count — a caller that passes limit=200
 * and stops gets the first 200 rows and no indication that more exist. That is
 * survivable for a preview table and fatal for a search: "no member found" and
 * "that member is on page 2" render identically, and the operator cannot tell
 * which one they are looking at.
 *
 * `cap` exists so a pagination bug upstream cannot spin here forever. Hitting
 * it means the result is truncated, so callers that must not lie about
 * completeness should check `hitCap` rather than assume they saw everything.
 */
const BOOK_LISTS = new Set(["accounts", "entities", "transfers"]);

/**
 * A whole unfiltered list from /api/book, which walks the pages on the server
 * and is cached by the CDN (pages/api/book/[resource].js): one request from
 * here instead of thirty, and usually answered from the cache. `fresh` skips
 * the cache. The rows carry `readAt`, when the server read them, which can be
 * up to a few minutes ago for a cached answer.
 */
// One request per list for every caller on the page, kept for a minute:
// the dashboard and the teller ask for the same list from several places.
const BOOK_TTL_MS = 60_000;
const bookCache = new Map();

function getBook(path, { fresh = false } = {}) {
  const hit = bookCache.get(path);
  if (!fresh && hit && Date.now() - hit.at < BOOK_TTL_MS) return hit.promise;
  const promise = readBook(path, { fresh });
  bookCache.set(path, { at: Date.now(), promise });
  promise.catch(() => { if (bookCache.get(path)?.promise === promise) bookCache.delete(path); });
  return promise;
}

async function readBook(path, { fresh }) {
  const res = await fetch(`/api/book/${path}${fresh ? "?fresh=1" : ""}`);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.detail || body?.title || `request failed (${res.status})`);
  const rows = body.data ?? [];
  rows.hitCap = Boolean(body.truncated);
  rows.readAt = body.readAt ?? null;
  return rows;
}

async function getAll(path, params = {}, { pageSize = 200, cap = 5000, fresh = false } = {}) {
  const unfiltered = Object.values(params).every((v) => v === undefined || v === null || v === "");
  if (BOOK_LISTS.has(path) && unfiltered) return getBook(path, { fresh });
  const rows = [];
  const seen = new Set();
  let after;
  // hitCap: the read stopped before the end of the list, for any reason — the
  // cap, or a server that said there is more without saying where. Callers
  // treat it as "this is not the whole book".
  let hitCap = false;

  for (;;) {
    const body = await get(path, { ...params, limit: pageSize, after });
    rows.push(...(body.data ?? []));
    if (!body.pagination?.has_more) break;
    if (rows.length >= cap) { hitCap = true; break; }

    // A missing or repeated cursor would loop on the same page forever, and
    // stopping there silently would pass a partial list off as all of it.
    const next = body.pagination.next_after;
    if (!next || seen.has(next)) { hitCap = true; break; }
    seen.add(next);
    after = next;
  }

  rows.hitCap = hitCap;
  return rows;
}

// ---------------------------------------------------------------- formatting

const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/**
 * Cents -> "$1,234.56".
 *
 * The core serializes money as integer minor units and never as a float — the
 * division to a display string belongs here, at the last possible moment, and
 * nowhere upstream of it.
 */
export function formatCents(cents, { signed = false } = {}) {
  if (typeof cents !== "number") return "—";
  // The abs exists ONLY so the signed branch can hand-prefix +/-. It must not
  // touch the unsigned path: Intl renders a negative on its own, and eating it
  // here once showed a $50M debit-heavy Blnk net as a positive figure.
  if (!signed) return USD.format(cents / 100);
  const text = USD.format(Math.abs(cents) / 100);
  return cents < 0 ? `-${text}` : `+${text}`;
}

/** ISO timestamp -> "Today, 2:34 PM" / "Yesterday" / "Jul 3, 2026". */
export function formatWhen(iso) {
  if (!iso) return "—";
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "—";

  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((startOfDay(new Date()) - startOfDay(at)) / 86_400_000);

  if (days === 0) {
    return `Today, ${at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  }
  if (days === 1) return "Yesterday";
  return at.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

// ------------------------------------------------------------------- members

function toMember(entity) {
  return {
    id: entity.id,
    name: entity.name,
    email: entity.email,
    // core.entity holds no phone number. Left null rather than filled with a
    // placeholder, so the field renders as absent instead of as wrong.
    phone: null,
    joinDate: entity.created_at,
    status: entity.status,
    type: entity.type,
  };
}

export async function fetchMembers({ limit = 50, type } = {}) {
  const body = await get("entities", { limit, type });
  return body.data.map(toMember);
}

/**
 * Membership: the headcount AND the growth curve, from every entity's
 * created_at. `count` is a lower bound when `truncated` (the walk hit getAll's
 * cap). `growth` is the cumulative member count by month — a real trend, since
 * created_at is fixed history (unlike balances, which the core keeps no history
 * of). The core has no count endpoint, so this reads every entity, not a page.
 */
export async function fetchMembershipSummary({ fresh = false } = {}) {
  const entities = await getAll("entities", {}, { fresh });
  const byMonth = new Map();
  for (const e of entities) {
    const at = e.created_at;
    if (!at) continue;
    const k = String(at).slice(0, 7); // YYYY-MM
    byMonth.set(k, (byMonth.get(k) ?? 0) + 1);
  }
  let cum = 0;
  const growth = [...byMonth.keys()].sort().map((month) => {
    const added = byMonth.get(month);
    cum += added;
    return { month, added, cumulative: cum };
  });
  return { count: entities.length, truncated: Boolean(entities.hitCap), growth, readAt: entities.readAt ?? null };
}

export async function fetchMember(memberId) {
  return toMember(await get(`entities/${memberId}`));
}

/**
 * Everything the core will say about one member, for the profile view.
 *
 * Returns the raw entity alongside the mapped member, deliberately. toMember()
 * keeps the seven fields a list row needs and drops the rest; a profile page is
 * the one place that wants date_of_birth, tin, jurisdiction, address and
 * owners, and re-fetching to get them would be the same request twice.
 *
 * Accounts and their transfers are best-effort. A member with no accounts is
 * ordinary — 185 of 200 accounts in this instance carry no entity_id at all,
 * so an unlinked member is the common case here, not an error state. Failing
 * the whole profile because the transfer walk failed would hide the identity
 * fields that did load.
 */
/**
 * KYC posture from the verification history. The newest identity check decides
 * (the handler orders newest-first), so a document or biometric record filed
 * later cannot hide one that is still waiting; OFAC rides separately because the always-on
 * floor can deny before any provider runs, and a teller reading "denied"
 * needs to know which kind of denied.
 *
 * `rows === null` means the fetch itself failed and renders as "unavailable" —
 * distinct from an empty history, because "we could not check" and "nothing
 * was ever run" call for different conversations at the window.
 */
function toKycSummary(rows) {
  if (rows === null) return { status: "unavailable", count: 0 };
  if (rows.length === 0) return { status: "none", count: 0 };
  const latest = rows.find((row) => row.type === "kyc") ?? rows[0];
  return {
    status: latest.status, // "approved" | "denied" | "pending" | "expired"
    ofac: latest.ofac_result, // "clear" | "hit"
    environment: latest.environment ?? null, // "test" | "live", provider checks only
    detailsMatch: latest.details_match ?? null, // false: decided on another name or birth date
    result: latest.result ?? null, // "inquiry_missing": the provider no longer has the check
    provider: latest.provider ?? null,
    when: latest.created_at ?? null,
    count: rows.length,
  };
}

/**
 * One entity's verification posture alone, for lists that show whether a
 * verification record is on file without loading the whole profile.
 */
export async function fetchVerificationSummary(entityId) {
  const rows = await get(`entities/${entityId}/verifications`)
    .then((b) => b.verifications ?? [])
    .catch(() => null);
  return toKycSummary(rows);
}

export async function fetchMemberProfile(memberId, { staff = false, sweep = false, payments = false } = {}) {
  const entity = await get(`entities/${memberId}`);
  // A failed read is kept apart from an empty one: the insurance card must not
  // say "nothing to insure" when it could not see the accounts.
  let accountsError = null;
  const accounts = await getAll("accounts", { entity_id: memberId }, { cap: 50000 }).catch((err) => {
    accountsError = err.message || "could not read accounts";
    return [];
  });
  // Not getAll: the endpoint returns the full history in one body (no
  // pagination envelope), newest first.
  const verifications = await get(`entities/${memberId}/verifications`)
    .then((b) => b.verifications ?? [])
    .catch(() => null);
  // Due diligence: the CDD profile (risk rating, its reasons, expected
  // activity) and any EDD files. null means the read failed, never "none".
  const [cdd, edd, roles, documents, agreement, cashPermissions] = await Promise.all([
    get("records/cdd-profiles", { entity_id: memberId }).then((b) => b.data ?? []).catch(() => null),
    get("bsa/edd", { entity_ref: memberId }).then((b) => b.data ?? []).catch(() => null),
    entity.type === "person" ? [] : getAll(`entities/${memberId}/roles`).then(async (rows) => {
      if (rows.hitCap) return null;
      const names = await fetchEntityNames(rows.map((row) => row.person_entity_id));
      return rows.map((row) => ({ ...row, name: names[row.person_entity_id]?.name }));
    }).catch(() => null),
    entity.type !== "business" ? [] : getAll("documents", { subject_ref: memberId }, { pageSize: 25, fresh: true }).then(async (rows) => {
      if (rows.hitCap) return null;
      const names = await fetchEntityNames(rows.flatMap((row) => [
        row.parent_entity_id, row.owner_entity_id, row.certified_by, row.signed_by, ...(row.signer_ids || []),
      ].filter(Boolean)));
      return rows.map((row) => ({
        ...row,
        parent: names[row.parent_entity_id]?.name || row.parent_entity_id,
        holder: names[row.owner_entity_id]?.name || row.owner_entity_id,
        certifier: names[row.certified_by]?.name || row.certified_by,
        signedBy: names[row.signed_by]?.name || row.signed_by,
        signers: (row.signer_ids || []).map((id) => names[id]?.name || id),
      }));
    }).catch(() => null),
    staff && entity.type === "business"
      ? get(`entities/${memberId}/account-agreement`, {}, { optionalResource: "opening_agreement" })
        .then((receipt) => {
          if (receipt === null) return null;
          if (receipt?.entity_id !== memberId) throw new Error("Agreement does not match the business");
          return receipt;
        }).catch(() => ({ unavailable: true }))
      : null,
    // Staff only. undefined means not read, null a failed read, never "none".
    staff && entity.type === "business"
      ? get(`entities/${memberId}/cash-permissions`).then(async ({ data }) => {
        const names = await fetchEntityNames(data.flatMap((row) => [row.viewer_id, row.granted_by, row.revoked_by]));
        return data.map((row) => ({
          ...row,
          names: { viewer: names[row.viewer_id]?.name, granter: names[row.granted_by]?.name, revoker: names[row.revoked_by]?.name },
        }));
      }).catch(() => null)
      : undefined,
  ]);

  // Counterparties here are labelled by account id without the full table
  // walk: the profile already knows whose page it is, and the other side of a
  // member's transfer is almost surely one of the 1,794 holderless accounts.
  const acctTable = new Map(accounts.map((a) => [a.id, { label: a.id, entityId: null }]));
  const accessFile = (kind) => (entity.type === "business"
    ? findAccess(kind, memberId, accounts, accountsError || (accounts.hitCap ? "the account list was cut short" : null))
    : null);
  const accessRead = sweep ? accessFile("sweep") : null;
  const paymentRead = payments ? accessFile("payment") : null;
  // A sweep exists only on an account with a resolution on file.
  const sweepRead = accessRead?.then((access) => (access?.file
    ? fetchSweep(memberId, access.file.account_id).then((record) => ({ record }), (err) => ({ error: err.message }))
    : null));
  const perAccount = await Promise.all(
    accounts.map((a) =>
      get("transfers", { account_id: a.id, limit: 50 })
        .then((b) => (b.data ?? []).map((t) => toTransaction(t, { acctTable, accountId: a.id })))
        .catch(() => []),
    ),
  );

  // Kept PER ACCOUNT as well as flat: an on-us transfer between two of this
  // member's accounts is one row with two points of view — a debit under the
  // sending account and a credit under the receiving one. A deduped flat list
  // carries only whichever side arrived first, so any per-account rendering
  // must read its own side from here, not filter the flat list.
  const transactionsByAccount = Object.fromEntries(
    accounts.map((a, i) => [a.id, perAccount[i]]),
  );

  // One transfer touching two of this member's accounts arrives twice, once
  // per side. Deduped on id so the profile does not double-count it.
  const seen = new Set();
  const transactions = perAccount.flat().filter((t) => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });

  // Wires are their own core table; /transfers never returns them. Read per
  // account, apart, so a failed wire read does not hide the rest.
  const wireReads = await Promise.allSettled(accounts.map((a) => fetchWires({ accountId: a.id })));
  const failed = wireReads.filter((r) => r.status === "rejected");
  // Wires are read per account, so an unread or cut-off account list leaves
  // the wires unknown too: never "no wires" on the strength of no accounts.
  const wiresError = accountsError
    ? `the accounts could not be read (${accountsError})`
    : failed.length
      ? `${failed.length} of ${accounts.length} accounts: ${failed[0].reason?.message || "could not read wires"}`
      : null;
  const wiresTruncated = Boolean(accounts.hitCap) || wireReads.some((r) => r.status === "fulfilled" && r.value.hitCap);
  const wires = wireReads
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

  return {
    member: toMember(entity),
    entity,
    roles,
    documents,
    agreement,
    cashPermissions,
    wires,
    wiresError,
    wiresTruncated,
    // Every verification, newest first: provider, result, OFAC result, time.
    verifications,
    cdd,
    edd,
    // Bank reviewer only: null means no resolution on file, { error } a failed read.
    sweepAccess: await accessRead,
    paymentAccess: await paymentRead,
    // Bank reviewer only: null means no sweep to show, { error } a failed read.
    sweep: await sweepRead,
    accounts: accounts.map((a) => toAccount(a, new Map([[entity.id, entity.name]]))),
    transactions,
    transactionsByAccount,
    kyc: toKycSummary(verifications),
    accountsError,
    accountsTruncated: Boolean(accounts.hitCap),
  };
}

/**
 * One box, every road to a member. Client-side, because the core API has no
 * search endpoint; every entity is read, not the first page.
 *
 * What a term can be, tried in this order:
 *
 *   - tr_…      a transfer id. GET /transfers/{id}, then the holder of either
 *               side. A teller holding a transaction id is usually trying to
 *               find the person behind it — this is the road there.
 *   - a name    tokens, matched independently: "smith", "jane smith" and
 *               "smith jane" all work, because every token must appear in the
 *               name but in no particular order. Also matched against email.
 *   - ent_…     a member id, whole or fragment.
 *   - acct_…    an account id, whole or fragment, resolved acct -> entity_id
 *               -> member. Runs when nothing above matched: an account number
 *               is a property of an account, not of its holder.
 *
 * Returns members only, and only real ones — a transfer or account whose
 * holder is unlinked in the core resolves to nothing rather than to a fake
 * result row. In this instance that is common: 1,794 of 1,829 accounts carry
 * no entity_id at all.
 */
export async function searchMembers(term) {
  const raw = term.trim();
  const needle = raw.toLowerCase();
  if (!needle) return [];
  // The entity list is a cached copy that can be minutes old: a member opened
  // since then would be "not found". Nothing found means read it fresh once.
  const found = await searchMembersIn(raw, needle, (await getAll("entities")).map(toMember));
  if (found.length) return found;
  return searchMembersIn(raw, needle, (await getAll("entities", {}, { fresh: true })).map(toMember));
}

async function searchMembersIn(raw, needle, members) {

  // A transfer id is exact — a fragment of one matches nothing, by design:
  // hex fragments collide, and a wrong member presented confidently is worse
  // than no result.
  if (needle.startsWith("tr_")) {
    try {
      const [transfer, table] = await Promise.all([get(`transfers/${raw}`), accountTable()]);
      const sides = [transfer.originator?.account_id, transfer.beneficiary?.account_id];
      const holderIds = new Set(
        sides.map((id) => (id ? table.get(id)?.entityId : null)).filter(Boolean),
      );
      return members.filter((m) => holderIds.has(m.id));
    } catch {
      return [];
    }
  }

  const tokens = needle.split(/\s+/).filter(Boolean);
  const direct = members.filter((m) => {
    const name = (m.name ?? "").toLowerCase();
    const email = (m.email ?? "").toLowerCase();
    return (
      tokens.every((t) => name.includes(t)) ||
      tokens.every((t) => email.includes(t)) ||
      m.id.toLowerCase().includes(needle)
    );
  });
  if (direct.length > 0) return direct;

  const table = await accountTable();
  const holders = new Set();
  for (const [acctId, info] of table) {
    if (info.entityId && acctId.toLowerCase().includes(needle)) holders.add(info.entityId);
  }
  return members.filter((m) => holders.has(m.id));
}

// ------------------------------------------------------------------ accounts

function toAccount(account, nameByEntityId) {
  return {
    id: account.id,
    // core.account has no name column — an account is identified by its holder.
    // Falling back to the id rather than inventing a label keeps an unlinked
    // account visibly unlinked instead of looking like a named product.
    name: nameByEntityId?.get(account.entity_id) ?? account.id,
    balance: formatCents(account.balance),
    balanceCents: account.balance,
    type: account.account_type,
    status: account.status,
    // Staff only: true while a freeze stops money leaving. Undefined when not reported.
    held: account.held,
    entityId: account.entity_id,
  };
}

/**
 * Accounts, with holder names resolved.
 *
 * Two requests rather than one: the core API exposes no join, so the holder
 * name comes from entities matched on entity_id. The fallback to the account's
 * own id is still here and still correct for a genuinely unlinked account —
 * but it was firing constantly for a reason that had nothing to do with
 * linkage. The lookup read one page of 200 entities against 314, so only 15 of
 * 200 accounts found their holder and the other 185 rendered as acct_ ids.
 * Reading every entity turns the fallback back into the rare case it describes.
 */
export async function fetchAccounts({ limit = 50, entityId, status } = {}) {
  const accountsBody = await get("accounts", { limit, entity_id: entityId, status });
  // Only the holders of these accounts, one GET each: reading every entity
  // (5,000+ in the demo core) to name a dozen accounts made the dashboard
  // wait seconds for its first paint.
  const names = await fetchEntityNames(accountsBody.data.map((a) => a.entity_id)).catch(() => ({}));
  const nameByEntityId = new Map(
    Object.entries(names).filter(([, e]) => e?.name).map(([id, e]) => [id, e.name]),
  );
  return accountsBody.data.map((a) => toAccount(a, nameByEntityId));
}

export async function fetchAccount(accountId) {
  return toAccount(await get(`accounts/${accountId}`), null);
}

/**
 * Everything the core will say about one account, for its detail page.
 *
 * The raw row rides along for the fields toAccount() drops (created_at,
 * balance_synced_at) — a detail page is the one place that wants them.
 *
 * The holder comes from the account TABLE, not the detail row: GET
 * /accounts/{id} omits entity_id entirely (its select simply lacks the
 * column — see accounts.ts:291), so trusting it would report every account
 * as holderless, including the 35 that are not. `undefined` there means
 * "the endpoint didn't say", which is not the same fact as null's "no
 * holder", and conflating the two is how a page ends up asserting a data
 * condition the data does not have.
 */
export async function fetchAccountProfile(accountId) {
  const raw = await get(`accounts/${accountId}`);
  let holderUnknown = false;
  const [table, transactions] = await Promise.all([
    accountTable().catch(() => { holderUnknown = true; return new Map(); }),
    fetchAccountTransactions(accountId).catch(() => []),
  ]);
  const row = table.get(accountId);
  if (table.entitiesFailed || row?.entityMissing || (!row && table.incomplete)) holderUnknown = true;
  const entityId = raw.entity_id ?? row?.entityId ?? null;
  const holder = entityId ? await fetchMember(entityId).catch(() => { holderUnknown = true; return null; }) : null;
  // holderUnknown: the holder could not be read, which is not "no holder".
  return { raw, account: toAccount(raw, null), holder, holderUnknown: holderUnknown && !holder, transactions };
}

// -------------------------------------------------------------- transactions

const TRANSFER_STATUS_LABEL = {
  pending_approval: "pending",
  submitted: "pending",
  settled: "completed",
  returned: "returned",
  rejected: "rejected",
  canceled: "canceled",
};

/**
 * A transfer, seen from `accountId` if one is given.
 *
 * Sign is a point of view, not a property of the row: the same transfer is a
 * debit to its originator and a credit to its beneficiary. With no account in
 * hand there is NO point of view to sign from, so the amount renders unsigned
 * — the alternative (defaulting every row to the originator's side) painted
 * the teller journal and the dashboard as a wall of negatives, deposits
 * included.
 */
function toTransaction(transfer, { acctTable, accountId } = {}) {
  const fromId = transfer.originator?.account_id;
  const toId = transfer.beneficiary?.account_id;
  const isCredit = accountId ? toId === accountId : false;
  const counterpartyId = isCredit ? fromId : toId;
  const counterparty = counterpartyId ? acctTable?.get(counterpartyId) : null;

  return {
    id: transfer.id,
    member: counterparty?.label ?? counterpartyId ?? "—",
    // Null unless the counterparty account names a real, known holder. The
    // journal uses this to decide whether the member cell links to a member
    // profile; an id shown because no holder exists must not pretend to be one.
    memberEntityId: counterparty?.entityId ?? null,
    // The counterparty's account id, for linking to the account page when no
    // holder exists — the id itself is still a road somewhere real.
    counterpartyAccountId: counterpartyId ?? null,
    type: "Transfer",
    category: "Transfer",
    amount: accountId
      ? formatCents(isCredit ? transfer.amount_cents : -transfer.amount_cents, { signed: true })
      : formatCents(transfer.amount_cents),
    amountCents: transfer.amount_cents,
    date: formatWhen(transfer.created_at),
    // The raw timestamp, because the pretty string cannot be filtered on.
    createdAt: transfer.created_at ?? null,
    status: TRANSFER_STATUS_LABEL[transfer.status] ?? transfer.status,
    fromAccountId: fromId,
    toAccountId: toId,
  };
}

/**
 * Every account, holder resolved to BOTH a display label and an entity id.
 * The lookup table behind the two-hop walk transfer -> account -> entity,
 * kept whole rather than sampled: a partial table does not fail loudly, it
 * silently relabels rows with ids.
 *
 * entityId rides along so a caller can render the label as a link to the
 * holder's profile. It is null for the unlinked case — in this instance the
 * overwhelming one (1,794 of 1,829 accounts carry no entity_id) — and a null
 * here must stay null downstream: an unlinked account has no profile to open,
 * and a link to nowhere is the dead-button problem wearing a new hat.
 *
 * Cached for the life of the page. The walk is ~10 requests; a journal that
 * re-ran it per render would hammer the core to re-learn a table that does
 * not change under a teller's feet. Navigation (or refresh) naturally evicts.
 */
let acctTablePromise = null;
function accountTable() {
  if (acctTablePromise) return acctTablePromise;
  acctTablePromise = (async () => {
    let entitiesFailed = false;
    const [accounts, entities] = await Promise.all([
      getAll("accounts"),
      getAll("entities").catch(() => { entitiesFailed = true; return []; }),
    ]);
    const nameByEntityId = new Map(entities.map((e) => [e.id, e.name]));
    const table = new Map(
      accounts.map((a) => [
        a.id,
        {
          label: (a.entity_id && nameByEntityId.get(a.entity_id)) || a.id,
          entityId: a.entity_id && nameByEntityId.has(a.entity_id) ? a.entity_id : null,
          // Linked to an entity the list did not return: the holder exists
          // but could not be named, which is not "not linked".
          entityMissing: Boolean(a.entity_id) && !nameByEntityId.has(a.entity_id),
        },
      ]),
    );
    // Without the entity list an unlinked row and an unread name look alike:
    // callers that name holders must say they could not, not "not linked".
    table.entitiesFailed = entitiesFailed;
    // A cut-off read: an account missing from the table may simply be unread.
    table.incomplete = Boolean(accounts.hitCap || entities.hitCap);
    return table;
  })();
  // A failed or partial walk must not poison later calls: drop it from the
  // cache so the next caller reads again.
  acctTablePromise.then(
    (t) => {
      // A linked entity the list did not return is also a reason to read again.
      if (t.entitiesFailed || t.incomplete || [...t.values()].some((r) => r.entityMissing)) {
        acctTablePromise = null;
        // The book cache would hand the same cut-off list back for a minute.
        bookCache.delete("accounts");
        bookCache.delete("entities");
      }
    },
    () => { acctTablePromise = null; },
  );
  return acctTablePromise;
}

/**
 * Transfers, with the counterparty resolved to a holder name where possible.
 *
 * Three requests, because naming the other side of a transfer is a two-hop walk
 * the API cannot do in one call: transfer -> account -> entity. Both hops now
 * read every page; when they read only the first, the journal showed a column
 * of acct_ ids where member names belong. A counterparty genuinely absent from
 * the core still falls back to its account id.
 */
export async function fetchTransactions({ limit = 50, accountId, status, all = false } = {}) {
  const [rows, acctTable] = await Promise.all([
    all
      ? getAll("transfers", { account_id: accountId, status })
      : get("transfers", { limit, account_id: accountId, status }).then((b) => b.data ?? []),
    accountTable().catch(() => new Map()),
  ]);
  return rows.map((t) => toTransaction(t, { acctTable, accountId }));
}

export function fetchAccountTransactions(accountId, opts = {}) {
  return fetchTransactions({ ...opts, accountId });
}

/**
 * Every transfer's timestamp, amount and status — for the accounting activity
 * chart and the live tape. Deliberately leaner than fetchTransactions: it skips
 * the counterparty-name resolution (the two-hop account→entity walk), because
 * the activity view needs only WHEN money moved and HOW MUCH, not whose. Every
 * page, capped by getAll; `truncated` says whether the flow is a lower bound.
 */
export async function fetchTransferFlow({ fresh = false } = {}) {
  const rows = await getAll("transfers", {}, { fresh });
  const transfers = rows
    .map((t) => ({
      id: t.id,
      createdAt: t.created_at ?? null,
      amountCents: typeof t.amount_cents === "number" ? t.amount_cents : 0,
      status: TRANSFER_STATUS_LABEL[t.status] ?? t.status ?? "unknown",
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return { transfers, truncated: Boolean(rows.hitCap), readAt: rows.readAt ?? null };
}

// ---------------------------------------------------------------- accounting

/**
 * The member ledger, summed. Every account, not a page — a subtotal built from
 * the first 200 rows would be a figure that looks like a position and isn't.
 * `truncated` is the cap flag from getAll surfaced so the page can say "at
 * least" instead of presenting a floor as a total.
 */
export async function fetchLedgerSummary() {
  return summarizeAccounts(await getAll("accounts"));
}

/**
 * The ledger summary, from account rows the caller already has.
 *
 * Split out from the fetch because the accounting page needs BOTH this summary
 * and the raw rows (for the bln_ -> acct_ map the general ledger names its
 * accounts with). Calling two functions that each walked all 1,829 accounts
 * meant the page paid for the walk twice — four times under React StrictMode —
 * for one set of rows that had not changed in between.
 */
export function summarizeAccounts(accounts) {
  const byType = new Map();
  let totalCents = 0;
  for (const a of accounts) {
    const cents = typeof a.balance === "number" ? a.balance : 0;
    totalCents += cents;
    const key = a.account_type ?? "unknown";
    const row = byType.get(key) ?? { type: key, count: 0, open: 0, balanceCents: 0 };
    row.count += 1;
    if (a.status === "open") row.open += 1;
    row.balanceCents += cents;
    byType.set(key, row);
  }

  return {
    totalCents,
    accountCount: accounts.length,
    truncated: Boolean(accounts.hitCap),
    byType: [...byType.values()].sort((x, y) => y.balanceCents - x.balanceCents),
  };
}

/**
 * Transfer volume by the core's own status vocabulary, deliberately not the
 * display labels the teller journal uses: pending_approval and submitted are
 * different states of money (one is held by policy, one is in flight) and an
 * accounting view is exactly the place that difference matters.
 */
export async function fetchTransferSummary() {
  const transfers = await getAll("transfers");

  const byStatus = new Map();
  for (const t of transfers) {
    const key = t.status ?? "unknown";
    const row = byStatus.get(key) ?? { status: key, count: 0, amountCents: 0 };
    row.count += 1;
    row.amountCents += typeof t.amount_cents === "number" ? t.amount_cents : 0;
    byStatus.set(key, row);
  }

  return {
    transferCount: transfers.length,
    truncated: Boolean(transfers.hitCap),
    byStatus: [...byStatus.values()].sort((x, y) => y.amountCents - x.amountCents),
  };
}

// ----------------------------------------------------------------- admin

/**
 * One cheap read against every path the proxy allows, timed.
 *
 * This is the admin page's "is the core actually there" panel. Each probe asks
 * for as little as the endpoint will serve (limit=1 where a limit exists), and
 * a failure carries the endpoint's own error text — a 503 with "key unset" and
 * a 400 with "business_date required" are different problems and the page
 * should not flatten them into a red dot.
 */
export async function probeCoreEndpoints() {
  const today = new Date().toISOString().slice(0, 10);
  const probes = [
    { name: "Entities", path: "entities", params: { limit: 1 } },
    { name: "Accounts", path: "accounts", params: { limit: 1 } },
    { name: "Transfers", path: "transfers", params: { limit: 1 } },
    { name: "Control results", path: "control-results", params: { limit: 1 } },
    { name: "Governance obligations", path: "governance/obligations" },
    { name: "Pending approvals (EPS)", path: "eps/pending-approvals" },
    { name: "Cash aggregation", path: "cash/aggregation", params: { business_date: today } },
    { name: "Call report (5300)", path: "reports/5300" },
  ];

  return Promise.all(
    probes.map(async ({ name, path, params }) => {
      const started = Date.now();
      try {
        await get(path, params ?? {});
        return { name, path, ok: true, ms: Date.now() - started, error: null };
      } catch (e) {
        return { name, path, ok: false, ms: Date.now() - started, error: e.message };
      }
    }),
  );
}

/**
 * How much data the core is holding, counted by walking every page.
 *
 * Three full walks is not free, but a count taken from one page is not a
 * count. Each figure carries its own truncation flag for the same reason
 * fetchLedgerSummary does.
 */
export async function fetchCoreInventory() {
  const [entities, accounts, transfers] = await Promise.all([
    getAll("entities"),
    getAll("accounts"),
    getAll("transfers"),
  ]);
  const shape = (rows) => ({ count: rows.length, truncated: Boolean(rows.hitCap) });
  return {
    entities: shape(entities),
    accounts: shape(accounts),
    transfers: shape(transfers),
  };
}

// ------------------------------------------------------------ control results

/**
 * Control evidence, newest first.
 *
 * The only endpoint here with a real cursor: `next_after` is the created_at of
 * the page's last row and the core filters strictly older, so paging forward
 * cannot serve a row twice. Passed straight through rather than folded into a
 * page number, because that is the only token the core accepts.
 *
 * Rows are returned unmapped. `score` is nullable in core.control_result and a
 * null there means "this control does not score", not zero — the distinction
 * survives only if nothing in this layer defaults it.
 */
export async function fetchControlResults({
  control_id,
  decision,
  subject_ref,
  event,
  limit = 50,
  after,
} = {}) {
  const body = await get("control-results", {
    control_id,
    decision,
    subject_ref,
    event,
    limit,
    after,
  });
  return {
    results: body.data ?? [],
    limit: body.pagination?.limit ?? limit,
    hasMore: Boolean(body.pagination?.has_more),
    nextAfter: body.pagination?.next_after ?? null,
  };
}

/**
 * The gate decisions worth a reviewer's attention — everything the money-movement
 * gate did NOT let pass. The endpoint filters one decision at a time, so this
 * fans out per flag decision and merges the results newest-first. `pass`/`clear`
 * are excluded on purpose: a queue of things that were fine is not a queue.
 */
export const GATE_FLAG_DECISIONS = ["reject", "block", "hold"];

export async function fetchComplianceFlags({ perDecision = 50 } = {}) {
  const batches = await Promise.all(
    GATE_FLAG_DECISIONS.map((decision) =>
      fetchControlResults({ decision, limit: perDecision })
        .then((r) => r.results)
        .catch(() => []),
    ),
  );
  const flags = batches.flat();
  flags.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return flags;
}

// --------------------------------------------------------------- obligations

/**
 * The governance calendar's hard ceiling. The endpoint takes no limit param and
 * no cursor: it returns at most this many rows and says nothing about whether
 * there were more. A caller that renders `total` without this number cannot
 * tell a 500-obligation register from a truncated one.
 */
export const OBLIGATIONS_CAP = 500;

/**
 * Every obligation, ordered by next_due_at ascending.
 *
 * `scheduled`/`unscheduled` are the core's own counts, split on anchor_date:
 * an obligation with no anchor has next_due_at null and therefore no position
 * in the calendar at all. Kept as its own bucket rather than sorted to one end.
 */
export async function fetchObligations() {
  const body = await get("governance/obligations");
  return {
    obligations: body.obligations ?? [],
    total: body.total ?? 0,
    scheduled: body.scheduled ?? 0,
    unscheduled: body.unscheduled ?? 0,
  };
}

// ---------------------------------------------------------- dual-control (EPS)

/** Per-list ceiling on GET /eps/pending-approvals. Same blindness as above. */
export const APPROVALS_CAP = 200;

/**
 * The dual-control queue, and separately the payments nobody assessed.
 *
 * Two lists, never merged. `pending` is a payment_approval row awaiting a
 * second pair of eyes. `unassessed` is a payment for which no client limit was
 * configured, so it was neither held for approval nor found exempt — a gap in
 * the policy, not an item in a queue. The core's `warning` states that; it is
 * passed through verbatim rather than restated.
 */
export async function fetchPendingApprovals() {
  const body = await get("eps/pending-approvals");
  return {
    pending: body.pending ?? [],
    pendingCount: body.pending_count ?? 0,
    unassessed: body.unassessed ?? [],
    unassessedCount: body.unassessed_count ?? 0,
    warning: body.warning ?? null,
  };
}

// ---------------------------------------------------------------------- cash

/**
 * One business day of cash, aggregated per person.
 *
 * `businessDate` is required — the core 400s without it rather than defaulting
 * to today, so there is no such thing as "the current day" here.
 *
 * Two requests, for the same reason fetchAccounts makes two: the response
 * identifies people by entity_id only, and the API exposes no join. Every
 * entity is read, not the first page — this list names the people a CTR would
 * be filed on, and an unresolved name here is a bare entity_id on a currency
 * transaction report.
 *
 * Amounts are integer cents, and cash_in/cash_out are deliberately not summed:
 * the CTR threshold is assessed against each direction separately.
 */
export async function fetchCashAggregation(businessDate) {
  const [body, members] = await Promise.all([
    get("cash/aggregation", { business_date: businessDate }),
    getAll("entities")
      .then((rows) => rows.map(toMember))
      .catch(() => []),
  ]);
  const nameByEntityId = new Map(members.map((m) => [m.id, m.name]));

  return {
    businessDate: body.business_date,
    // false => the per-person totals below are a LOWER BOUND
    complete: Boolean(body.complete),
    people: (body.people ?? []).map((p) => ({
      entityId: p.entity_id,
      name: nameByEntityId.get(p.entity_id) ?? null,
      cashIn: p.cash_in,
      cashOut: p.cash_out,
      transactionCount: p.transaction_count,
      ctrRequired: Boolean(p.ctr_required),
    })),
    unattributable: {
      transactionCount: body.unattributable?.transaction_count ?? 0,
      cashIn: body.unattributable?.cash_in ?? 0,
      cashOut: body.unattributable?.cash_out ?? 0,
      transactionIds: body.unattributable?.transaction_ids ?? [],
    },
    warning: body.warning ?? null,
  };
}

// ------------------------------------------------------------- 5300 report

/**
 * The NCUA 5300 operator view.
 *
 * Returns two things that are NOT the same clock, and the caller has to keep
 * them apart:
 *
 *   - `current` is live, and exact at the moment of the read: the FBO position
 *     is a VIEW over open member share balances (migration 20260817000100),
 *     not a figure a consumer advances. `last_seq` alongside it is the core's
 *     ingest sequence (aggregator.event.sequence_id) — kept because a derived
 *     position cannot answer "did anything happen?" on its own: a deposit and
 *     an equal withdrawal leave the sum untouched.
 *   - `history` is a daily snapshot table written by a scheduled job. Its
 *     newest row can be a day old, and `stale` says whether today's run has
 *     landed at all.
 *
 * Both are passed through unflattened. Collapsing them into one "current
 * position" would show an operator a figure that stops moving at midnight with
 * nothing on screen explaining why.
 */
export async function fetchReport5300() {
  const body = await get("reports/5300");
  return {
    instanceId: body.instance_id,
    current: body.current ?? null,
    history: body.history ?? [],
    asOf: body.as_of ?? null,
    stale: Boolean(body.stale),
    cadence: body.cadence ?? null,
    chartOfAccountsNote: body.chart_of_accounts_note ?? null,
    // The FBO tie-out, already scoped by the core to THIS instance's partner
    // program. Taken from the response rather than re-summed here on purpose:
    // the browser sees whatever accounts its actor may list — for an ops actor
    // that is every partner — so summing client-side compares one program's
    // position against everybody's balances.
    memberShareCents: body.member_share_cents ?? null,
    fboDiffCents: body.fbo_reconciliation_diff_cents ?? null,
  };
}

/**
 * Raw account rows, every page.
 *
 * Unmapped on purpose: the general-ledger view needs `blnk_balance_id`, which
 * is how a Blnk balance (bln_…) is tied back to the account a human recognises
 * (acct_…). toAccount() drops it, and a GL that can only name its accounts by
 * opaque ledger ids is a GL nobody will read.
 */
export async function fetchRawAccounts({ fresh = false } = {}) {
  return getAll("accounts", {}, { fresh });
}

// ------------------------------------------------- compliance dashboard
//
// The monitoring surface's data, the same shapes the standalone dashboard
// reads. The four GET endpoints go through the read proxy (they are
// x-ui-surface: true in the spec); the manifest is a static build artifact
// (not an endpoint) served from public/; flagging is the one write, through
// its own single-purpose route (see below and pages/api/compliance/flag.js).

/**
 * The control catalogue — policy -> controls, watch codes, citations, test
 * verdicts, and the policy prose the dashboard renders in place. A static
 * artifact generated by scripts/build_dashboard.py from controls.json and
 * copied into public/, so it is fetched directly, not via the core proxy.
 */
export async function fetchDashboardManifest() {
  const res = await fetch("/compliance-manifest.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`compliance manifest ${res.status}`);
  return res.json();
}

/** Live evidence aggregates (control activity, open BSA alerts, ops health), by evidence origin. */
export function fetchDashboardData(provenance = "all") {
  return get("compliance/dashboard/data", { provenance });
}

/**
 * The heartbeat — every watched code and gate control, bucketed over time.
 *
 * `slim` sends ?last_seen=0 to skip the all-time census (~80KB) on refresh
 * polls; the model keeps the census from the first, non-slim load. `last_seen`
 * is 0 (a real value the proxy forwards) only when slim, undefined otherwise so
 * get() drops it and the core returns the full census.
 */
export function fetchDashboardHeartbeat({ hours = 168, bucket = 21600, slim = false } = {}) {
  return get("compliance/dashboard/heartbeat", { hours, bucket, last_seen: slim ? 0 : undefined });
}

/** One control's raw event stream, newest first. `before` is the created_at cursor from next_before. */
export function fetchDashboardEvents({ codes, limit = 50, before } = {}) {
  return get("compliance/dashboard/events", { codes: (codes ?? []).join(","), limit, before });
}

/** The full transaction cycle (events + gate decisions) of one resource. */
export function fetchDashboardTrace(resourceId) {
  return get(`compliance/dashboard/trace/${encodeURIComponent(resourceId)}`);
}

/**
 * Flag a monitored event -> route a real, acknowledgeable escalation.
 *
 * The ONLY write this UI makes. It reaches the core through a single-purpose
 * server route (pages/api/compliance/flag) rather than the read proxy — the
 * read proxy is GET-only by design, and this UI does not open a general write
 * door (POST /transfers moves real money). Demo posture: the escalation lands
 * in the sim/demo evidence scope, exactly as the standalone dashboard's flag.
 */
export async function flagEvent(payload) {
  const res = await fetch("/api/compliance/flag", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const fields = Array.isArray(body?.errors)
      ? body.errors.map((e) => [e.field, e.message].filter(Boolean).join(" ")).join("; ")
      : "";
    throw new Error(body?.detail || body?.title || fields || `flag failed (${res.status})`);
  }
  return body?.data ?? body;
}

/**
 * Everything the Statement of Financial Condition can be built from today.
 *
 * Deliberately returns RAW account rows rather than the toAccount() shape the
 * rest of this module uses: the 5300 buckets shares by `account_type` and has
 * to see `status` to exclude closed accounts, and toAccount() formats the
 * balance to a display string and drops both fields. A display shape is the
 * wrong input to a filing.
 *
 * Every account, not a page. A balance sheet assembled from the first 200 rows
 * of 1,829 is not a balance sheet, and unlike a preview table there is no
 * reading of it that is merely incomplete rather than wrong.
 */
export async function fetch5300Inputs({ fresh = false } = {}) {
  const [accounts, report] = await Promise.all([
    // Above the instance's size: the default 5,000 cap silently filed a
    // subset once the demo book passed 6,000 accounts. `truncated` still
    // reports a hit, and the page then sources nothing rather than a part.
    // `fresh` skips the server's cache (a Refresh, or the ledger moved).
    getAll("accounts", {}, { cap: 50000, fresh }),
    fetchReport5300().catch(() => null),
  ]);

  return {
    accounts,
    truncated: Boolean(accounts.hitCap),
    // When the accounts were read, which a cached answer puts in the past.
    readAt: accounts.readAt ?? new Date().toISOString(),
    // Read past the cache: never followed by another read for staleness,
    // whatever the clocks say.
    fresh,
    fboPositionCents: report?.current?.fbo_position_cents ?? null,
    memberShareCents: report?.memberShareCents ?? null,
    fboDiffCents: report?.fboDiffCents ?? null,
    lastSeq: report?.current?.last_seq ?? null,
    updatedAt: report?.current?.updated_at ?? null,
    instanceId: report?.instanceId ?? null,
    history: report?.history ?? [],
    stale: Boolean(report?.stale),
    asOf: report?.asOf ?? null,
    chartOfAccountsNote: report?.chartOfAccountsNote ?? null,
  };
}

/**
 * The deposit book: every entity and every account, read whole, for the
 * coverage and business-banking pages. Coverage is per depositor across all
 * of its accounts, so a first page is not enough: a depositor whose second
 * account sits on page 30 would look insured when it is not. The cap is set
 * above the instance's size, and `truncated` says if it was hit anyway.
 */
// One read shared by the pages that need the whole book, kept for a minute:
// it is ~60 sequential pages, and moving between Business banking and the
// coverage page should not repeat them.
let depositBookCache = null;
const DEPOSIT_BOOK_TTL_MS = 60_000;

export function fetchDepositBook({ fresh = false } = {}) {
  if (!fresh && depositBookCache && Date.now() - depositBookCache.at < DEPOSIT_BOOK_TTL_MS) {
    return depositBookCache.promise;
  }
  const promise = readDepositBook({ fresh });
  depositBookCache = { at: Date.now(), promise };
  promise.catch(() => { depositBookCache = null; });
  return promise;
}

async function readDepositBook({ fresh = false } = {}) {
  const [entities, accounts] = await Promise.all([
    getAll("entities", {}, { cap: 50000, fresh }),
    getAll("accounts", {}, { cap: 50000, fresh }),
  ]);
  // The older of the two reads: the book is as of then, at the latest.
  const times = [entities.readAt, accounts.readAt].filter(Boolean).sort();
  return {
    entities,
    accounts,
    truncated: Boolean(entities.hitCap || accounts.hitCap),
    readAt: times[0] ?? new Date().toISOString(),
  };
}

/** Names for a handful of entity ids (owners), one GET each. Missing ids stay missing. */
export async function fetchEntityNames(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  const pairs = await Promise.all(
    unique.map((id) =>
      get(`entities/${id}`)
        .then((e) => [id, { name: e.name, type: e.type, status: e.status }])
        .catch(() => [id, null]),
    ),
  );
  return Object.fromEntries(pairs);
}

// ---------------------------------------------------------------------- wires

/**
 * Wires, newest first, from GET /wire-transfers. `accountId` narrows to wires
 * sent from one account; `status: "in_review"` is the staff queue of wires
 * held for a limit exception. Each wire carries its account and, when it was
 * held, its limit exception (who recommended, who decided, the limit, the
 * reasons). Reads every page, so a list never stops quietly at the first 200.
 */
export async function fetchWires({ accountId, status } = {}) {
  return getAll("wire-transfers", { account_id: accountId, status }, { pageSize: 200, cap: 2000 });
}

export async function fetchIncomingWires(accountId, after) {
  const result = await get("inbound-wires", { account_id: accountId, after });
  if (!Array.isArray(result?.data) || typeof result.pagination?.has_more !== "boolean" ||
    (result.pagination.has_more && (!result.pagination.next_after || result.pagination.next_after === after))) {
    throw new Error("Incomplete incoming wire history");
  }
  return result;
}

// An already filed recommendation identifies an exact exhibit. Before review
// the typed wire filter limits the choice to the original for this order.
export async function fetchWireInvoice(subject, wire) {
  const cited = wire.limit_exception.document_id;
  let invoice;
  if (cited) {
    invoice = await get(`documents/${encodeURIComponent(cited)}`);
  } else {
    const { data, pagination } = await get("documents", { subject_ref: subject, wire_id: wire.id });
    if (data.length === 0 && !pagination?.has_more) return null;
    if (data.length !== 1 || pagination?.has_more) throw new Error("Ambiguous invoice");
    invoice = data[0];
  }
  if (invoice.type !== "invoice" || invoice.subject_ref !== subject || invoice.wire_id !== wire.id ||
      !invoice.id || (cited && invoice.id !== cited)) throw new Error("Invoice does not match the wire");
  return invoice;
}

export function fetchWire(wireId) {
  return get(`wire-transfers/${wireId}`);
}

/** A staff action through the console's server; the core's answer, as is. */
async function staffPost(path, payload, { timeoutMs } = {}) {
  const res = await fetch(`/api/staff/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const fields = Array.isArray(body?.errors) ? body.errors.map((e) => `${e.field} ${e.message}`).join("; ") : "";
    const err = new Error(body?.detail || body?.title || fields || `request failed (${res.status})`);
    // An answer from the server: 4xx means the action was refused. A network
    // failure carries no status, so whether it happened is unknown.
    err.status = res.status;
    err.code = body?.type ?? null;
    throw err;
  }
  return body;
}

/** The bank stops a wire that got stuck, or undoes a release that stopped part way. */
export const cancelWire = (wire_id, reason) => staffPost("wire-cancel", { wire_id, reason });
export const recommendOpening = (id, reason) => staffPost("opening-recommendation", { id, reason });
export const approveOpening = (id, reason) => staffPost("opening-approval", { id, reason });
export const fetchOpenings = (status) => getAll("account-openings", { status });
export const releaseIdentity = (id, reason, verification_ids) =>
  staffPost("identity-release", { id, reason, verification_ids });
export const recommendSavings = (id, reason) => staffPost("savings-recommendation", { id, reason });
export const followUpSavings = (id, reason) => staffPost("savings-follow-up", { id, reason });

/** One application's identity evidence. Refuses a file for any other application. */
export async function fetchIdentityReview(id) {
  const file = await get(`account-openings/${id}/identity-review`);
  if (file?.opening_id !== id || !Array.isArray(file.subjects) || !Array.isArray(file.releases)) {
    throw new Error("The identity evidence is incomplete or belongs to another application.");
  }
  return file;
}

export const requestRecords = (subject_ref, requested_for, scope = "full") =>
  staffPost("exam-request", { subject_ref, requested_for, scope, window_days: 90, filing_key: crypto.randomUUID() });

export const referContact = (subject_ref, contact_id, reason) =>
  staffPost("support-referral", { subject_ref, contact_id, reason, referral_key: crypto.randomUUID() });

// The operational inbox includes current handoffs. Never use it to reconstruct
// a past filing, where a referral may fall after the cut-off for its contact.
function checkSupportRows(rows, subject, request) {
  const ids = new Set();
  const start = request && Date.parse(request.window_start);
  const end = request && Date.parse(request.window_end);
  if (rows.hitCap) throw new Error("Support history is incomplete.");
  for (const row of rows) {
    const time = Date.parse(row.created_at);
    if (!row.id || ids.has(row.id) || !row.created_by || row.subject_ref !== subject ||
        !Number.isFinite(time) || (request && !(start <= time && time <= end))) {
      throw new Error("Could not confirm these records for this business and period.");
    }
    ids.add(row.id);
  }
  rows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return ids;
}

async function supportContacts(path, params, request) {
  const contacts = await getAll(path, params);
  const ids = checkSupportRows(contacts, params.subject_ref, request);
  if (contacts.some(row => row.channel !== "in_app" || !row.message)) {
    throw new Error("Could not confirm the original in-app questions.");
  }
  return { contacts, ids };
}

export async function fetchSupportInbox(subject_ref) {
  const { contacts } = await supportContacts("support/inbox", { subject_ref });
  if (contacts.some(row => row.referral_id ? row.destination !== "tfe_compliance" :
      row.referral_id !== null || row.destination !== null)) {
    throw new Error("Could not confirm the referral receipts.");
  }
  return contacts;
}

export async function fetchExamSupport(request) {
  const { id: request_ref, subject_ref } = request;
  if (!request_ref || !subject_ref || request.scope !== "full" || request.status !== "pending") throw new Error("Choose a pending full request.");
  const params = { subject_ref, request_ref };
  const [{ contacts, ids }, referrals] = await Promise.all([
    supportContacts("support/contacts", params, request),
    getAll("referrals", params),
  ]);
  checkReferrals(referrals, ids, request);
  return { contacts, referrals };
}

function checkReferrals(referrals, ids, request) {
  checkSupportRows(referrals, request.subject_ref, request);
  for (const referral of referrals) {
    if (!ids.delete(referral.contact_id) || referral.destination !== "tfe_compliance" || !referral.reason) {
      throw new Error("Could not match a referral to its original support contact.");
    }
  }
}

function sameFiling(record, request) {
  return ["id", "scope", "subject_ref", "requested_for", "requested_by", "window_days"]
    .every(field => record[field] === request[field]) &&
    ["requested_at", "window_start", "window_end"]
      .every(field => Date.parse(record[field]) === Date.parse(request[field]));
}

// Keep the evidence in filing order. A source we cannot check has no
// count. Reporting zero there would assert that the record is absent.
const examSources = {
  entity: "Business record",
  identity: "Independent company verification",
  screening: "Screening",
  account_decisions: "Account opening",
  payments: "Payments",
  alerts: "Linked alerts",
  support_contacts: "Support contacts",
  referrals: "Referrals",
  ai_conversations: "Win history",
  older_activity: "Older open or connected activity",
};

function inspectionRows({ sources, missing }) {
  return Object.entries(examSources).map(([key, label]) => {
    const { status, count, detail } = sources[key] ?? {};
    const valid = status === "available" ? Number.isSafeInteger(count) && count > 0
      : status === "missing" ? count === 0
      : (status === "unavailable" || status === "unchecked") && count === null;
    if (!valid || typeof detail !== "string" || !detail.trim() || missing.includes(key) !== (status !== "available")) {
      throw new Error("Unconfirmed evidence for " + label);
    }
    return { key, label, status, count, detail };
  });
}

async function checkedExamDocument({ document, sha256 }) {
  if (typeof document !== "string") throw new Error("Missing file contents");
  const bytes = new TextEncoder().encode(document);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("") !== sha256) {
    throw new Error("File digest mismatch");
  }
  return JSON.parse(document);
}

const examText = value => typeof value === "string" && value.trim().length > 0;
const examVersion = ({ manifest_id, sha256 }) =>
  examText(manifest_id) && /^[A-Za-z0-9_:-]{1,200}$/.test(manifest_id) &&
  typeof sha256 === "string" && /^[a-f0-9]{64}$/.test(sha256);

function fixedFiling(request) {
  const end = Date.parse(request.window_end);
  return [request.id, request.subject_ref, request.requested_by, request.requested_for].every(examText) &&
    request.window_days === 90 && end === Date.parse(request.requested_at) &&
    end - Date.parse(request.window_start) === 90 * 86400000;
}

// Reopened receipts carry the server's own reviewer and requester permissions.
// Only the reviewer and, after release, the requester receive a file reference.
export function hasExamProof(request) {
  const reviewed = Date.parse(request.reviewed_at);
  if (!["full", "written_support"].includes(request.scope) || !fixedFiling(request) ||
      !examVersion(request) || !examText(request.reviewed_by) || request.reviewed_by === request.requested_by ||
      !(reviewed >= Date.parse(request.requested_at))) return false;
  if (request.status === "reviewed") {
    return request.can_release === true && request.can_download === false &&
      [request.released_by, request.released_at, request.fulfilled_at, request.elapsed_ms].every(v => v === null);
  }
  const released = Date.parse(request.released_at);
  return request.status === "released" && request.can_release === false &&
    request.released_by === request.reviewed_by && released >= reviewed &&
    Date.parse(request.fulfilled_at) === released && request.elapsed_ms === released - Date.parse(request.requested_at);
}

// Coverage comes from the inspection, never from the number of records alone.
// Reconcile the inventory with the original document, including older links.
function checkFullFile(file, request, sources) {
  const { client_file: client, account_decisions, payments, alerts, support_contacts, referrals, ai_conversations } = file;
  const start = Date.parse(request.window_start);
  const end = Date.parse(request.window_end);
  const byFiling = row => Date.parse(row.created_at) <= end;
  const inPeriod = row => byFiling(row) && Date.parse(row.created_at) >= start;
  const sections = {
    identity: client?.verifications, screening: client?.screening,
    account_decisions, payments, alerts, support_contacts, referrals, ai_conversations,
  };
  if (!sameFiling(file.request, request) || file.complete !== true || !Array.isArray(file.missing) || file.missing.length ||
      client?.entity_id !== request.subject_ref || !examText(client.name)) throw new Error("Unconfirmed full filing");

  for (const [section, rows] of Object.entries(sections)) {
    const ids = new Set();
    if (!Array.isArray(rows) || !rows.length) throw new Error("Missing " + section);
    for (const row of rows) {
      const id = section === "account_decisions" ? row.account_id : row.id;
      const key = section === "payments" ? JSON.stringify([row.kind, id, row.account_id]) : id;
      if (!examText(id) || ids.has(key) || (row.subject_ref !== undefined && row.subject_ref !== request.subject_ref)) {
        throw new Error("Unconfirmed " + section);
      }
      ids.add(key);
    }
  }
  if (sources) {
    for (const { key, count, status } of sources) {
      if (status !== "available" || (key !== "older_activity" && count !== (key === "entity" ? 1 : sections[key].length))) {
        throw new Error("Unconfirmed coverage for " + key);
      }
    }
  }
  if (!client.verifications.every(row => byFiling(row) && row.status === "approved" && examText(row.provider_reference)) ||
      !client.screening.every(row => byFiling(row) && row.ofac_result === "clear" && examText(row.screening_ref)) ||
      !account_decisions.every(row => examText(row.approved_by) && examText(row.reason) && Date.parse(row.approved_at) <= end)) {
    throw new Error("Unconfirmed client evidence");
  }
  const accounts = new Set(account_decisions.map(row => row.account_id));
  const movements = new Set();
  for (const row of payments) {
    if (!accounts.has(row.account_id) || !examText(row.kind) || !byFiling(row) ||
        !Number.isSafeInteger(row.amount_cents) || row.amount_cents <= 0 ||
        !examText(row.status) || (row.status_uncertain !== undefined && row.status_uncertain !== false)) {
      throw new Error("Unconfirmed payment at filing");
    }
    movements.add(JSON.stringify([row.kind, row.id]));
  }
  if (!alerts.every(row => byFiling(row) && examText(row.status) && examText(row.alert_type) &&
      movements.has(JSON.stringify([row.kind, row.payment_id])) &&
      (!["wire_transfer", "inbound_wire"].includes(row.kind) || row.wire_id === row.payment_id))) {
    throw new Error("Unconfirmed alert linkage");
  }

  const contacts = new Map(support_contacts.map(row => [row.id, row]));
  const referred = new Set();
  for (const row of referrals) {
    const contact = contacts.get(row.contact_id);
    if (!contact || !inPeriod(row) || Date.parse(contact.created_at) > Date.parse(row.created_at) ||
        row.subject_ref !== request.subject_ref || !examText(row.created_by) || !examText(row.reason) ||
        row.destination !== "tfe_compliance") throw new Error("Unconfirmed referral");
    referred.add(row.contact_id);
  }
  if (!support_contacts.every(row => row.subject_ref === request.subject_ref && examText(row.created_by) &&
      examText(row.message) && row.channel === "in_app" && byFiling(row) && (inPeriod(row) || referred.has(row.id))) ||
      !ai_conversations.every(row => row.subject_ref === request.subject_ref && inPeriod(row) &&
        !contacts.has(row.id) && !referrals.some(referral => referral.id === row.id))) {
    throw new Error("Unconfirmed support or Win history");
  }
}

// On incomplete requests the inspection digest only covers the inventory.
// On complete requests the two private reads must agree byte for byte.
export async function readExamCopy(request, inspection) {
  const { id, subject_ref } = request;
  const manifest_id = inspection.workingCopyId;
  if (request.scope !== "full" || request.status !== "pending" || !manifest_id || inspection.manifest_id !== manifest_id) {
    throw new Error("Choose an inspected full request.");
  }
  const copy = await staffPost("exam-review", {
    action: "working-copy", id, subject_ref, manifest_id, action_key: crypto.randomUUID(),
  });
  if (copy.request_id !== id || copy.manifest_id !== manifest_id) throw new Error("Unconfirmed copy");
  const file = await checkedExamDocument(copy);
  if (!sameFiling(file.request, request) || file.client_file?.entity_id !== subject_ref ||
      file.complete !== inspection.complete || !Array.isArray(file.missing) ||
      JSON.stringify(file.missing) !== JSON.stringify(inspection.originalMissing) ||
      ![file.account_decisions, file.payments, file.alerts, file.support_contacts, file.referrals].every(Array.isArray) ||
      [...file.support_contacts, ...file.referrals].some(row => row.subject_ref !== subject_ref)) {
    throw new Error("Unconfirmed source records");
  }
  if (file.complete && (copy.sha256 !== inspection.sha256 || copy.document !== inspection.document)) {
    throw new Error("The copy differs from the inspection");
  }
  return { manifest_id, sha256: copy.sha256, document: copy.document, file };
}

export async function inspectExamFile(request) {
  const { id, subject_ref } = request;
  if (request.status !== "pending" || !fixedFiling(request)) throw new Error("Choose a pending filing.");
  const result = await staffPost("exam-review", { action: "inspect", id, subject_ref, action_key: crypto.randomUUID() });
  const { request_id, manifest_id, sha256, complete, missing, findings, document } = result;
  if (request_id !== id || !examVersion(result) || !Array.isArray(missing)) throw new Error("Unconfirmed inspection");
  const incomplete = complete === false && document === null && missing.length && missing.every(key => examText(findings[key]));
  if (request.scope === "full" && result.sources) {
    const sources = inspectionRows(result);
    const workingCopyId = result.has_working_copy === true ? manifest_id : null;
    const inspection = { complete, manifest_id, sources, workingCopyId, originalMissing: missing };
    if (incomplete) {
      return { ...inspection, missing: missing.filter(key => !Object.hasOwn(examSources, key)), findings };
    }
    if (!workingCopyId || complete !== true || missing.length || Object.keys(result.sources).length !== sources.length) {
      throw new Error("Unconfirmed full inspection");
    }
    checkFullFile(await checkedExamDocument(result), request, sources);
    return { ...inspection, document, sha256 };
  }
  if (incomplete) return { complete, missing, findings };
  if (request.scope !== "written_support" || complete !== true || missing.length || typeof document !== "string") {
    throw new Error("Unconfirmed file scope");
  }
  const file = await checkedExamDocument(result);
  const { support_contacts: contacts, referrals } = file;
  if (Object.keys(file).sort().join() !== "referrals,request,support_contacts" || !sameFiling(file.request, request) ||
      !Array.isArray(contacts) || !contacts.length || !Array.isArray(referrals) ||
      contacts.some(row => row.channel !== "in_app" || !row.message)) {
    throw new Error("Unconfirmed file contents");
  }
  const ids = checkSupportRows(contacts, subject_ref, request);
  checkReferrals(referrals, ids, request);
  return { complete, manifest_id, sha256, contacts, referrals, document };
}

export async function confirmExamFile(request, action, inspection, copy) {
  const { id, subject_ref } = request;
  const review = action === "review";
  const { manifest_id, sha256 } = review ? inspection : request;
  if (review) {
    if (request.status !== "pending" || !inspection.complete || !examVersion(inspection) ||
        (request.scope === "full" && (copy?.manifest_id !== manifest_id || copy.sha256 !== sha256 ||
          copy.document !== inspection.document || !copy.file.complete || !sameFiling(copy.file.request, request)))) {
      throw new Error("Open the exact inspected file before review.");
    }
  } else if (action !== "release" || request.status !== "reviewed" || !hasExamProof(request)) {
    throw new Error("Choose a reviewed file.");
  }
  const status = review ? "reviewed" : "released";
  const result = await staffPost("exam-review", {
    action, id, subject_ref, manifest_id, sha256, action_key: crypto.randomUUID(),
  });
  const matches = row => row.status === status && row.manifest_id === manifest_id && row.sha256 === sha256;
  if (result.request_id !== id || !matches(result)) throw new Error("Unconfirmed file action");
  const saved = await get(`exam-requests/${encodeURIComponent(id)}`, { subject_ref });
  if (!sameFiling(saved, request) || !matches(saved) || !hasExamProof(saved) ||
      Date.parse(result.created_at) !== Date.parse(review ? saved.reviewed_at : saved.released_at) ||
      (!review && (saved.reviewed_by !== request.reviewed_by || saved.reviewed_at !== request.reviewed_at))) {
    throw new Error("Unconfirmed receipt");
  }
  return saved;
}

// Keep the original UTF-8 bytes intact. Do not offer a save if the authenticated
// download and the released receipt disagree, even on a newly opened page.
export async function downloadExamFile(request) {
  if (!hasExamProof(request) || request.status !== "released" || request.can_download !== true) {
    throw new Error("Choose a released file.");
  }
  const params = new URLSearchParams({ id: request.id, subject_ref: request.subject_ref });
  const result = await fetch(`/api/staff/exam-download?${params}`, { cache: "no-store", redirect: "error" });
  if (result.status !== 200 || result.headers.get("content-disposition") !== `attachment; filename="${request.id}.json"`) {
    throw new Error("Unconfirmed download");
  }
  const bytes = await result.arrayBuffer();
  const document = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  const file = await checkedExamDocument({ document, sha256: request.sha256 });
  if (!sameFiling(file.request, request)) throw new Error("Wrong filing");
  if (request.scope === "full") checkFullFile(file, request);
  return new Blob([bytes], { type: "application/json" });
}

export async function fetchExamRequests(subject_ref) {
  if (!/^[A-Za-z0-9_:-]{1,200}$/.test(subject_ref)) throw new Error("Choose a business.");
  const [business, requests] = await Promise.all([
    get(`entities/${encodeURIComponent(subject_ref)}`),
    getAll("exam-requests", { subject_ref }),
  ]);
  if (business?.id !== subject_ref || business.type !== "business" ||
      requests.some((row) => row.subject_ref !== subject_ref)) {
    throw new Error("Could not confirm the business for these requests.");
  }
  return { business, requests };
}

// Only the pending case can authorize these reads. The ordinary account wire
// list includes later instructions and must never serve as a fallback here.
export async function fetchExamWires(request) {
  const { id: request_ref, subject_ref, window_start, window_end } = request;
  if (!request_ref || !subject_ref || request.scope !== "full" || request.status !== "pending") throw new Error("Choose a pending full request.");
  const accounts = await getAll("accounts", { entity_id: subject_ref });
  const start = Date.parse(window_start);
  const end = Date.parse(window_end);
  const inPeriod = row => Date.parse(row.created_at) >= start && Date.parse(row.created_at) <= end;
  if (accounts.hitCap || accounts.some(a => a.entity_id !== subject_ref || !a.id || !Number.isFinite(Date.parse(a.created_at)))) {
    throw new Error("Could not confirm all accounts for this business.");
  }

  const records = [];
  for (const account of accounts) {
    if (Date.parse(account.created_at) > end) continue;
    const [wires, alerts] = await Promise.all([
      getAll("wire-transfers", { account_id: account.id, request_ref }),
      getAll("bsa/alerts", { subject_ref: account.id, request_ref }),
    ]);
    if (wires.hitCap || alerts.hitCap) throw new Error("The wire or alert list is incomplete.");
    const byId = new Map();
    for (const wire of wires) {
      if (!wire.id || byId.has(wire.id) || wire.account_id !== account.id || !inPeriod(wire)) {
        throw new Error("Could not confirm the orders for this request.");
      }
      byId.set(wire.id, { ...wire, alerts: [] });
    }
    for (const alert of alerts) {
      const wire = byId.get(alert.wire_id);
      if (!wire || !inPeriod(alert)) throw new Error("Could not match an alert to its original wire.");
      wire.alerts.push(alert);
    }
    records.push({ account: account.id, wires: [...byId.values()] });
  }
  return records;
}

export const recommendWire = (wireId, recommendation, reason, document_id) =>
  staffPost("wire-review", { wire_id: wireId, recommendation, reason, document_id });
export const decideWire = (wireId, outcome, reason) =>
  staffPost("wire-decision", { wire_id: wireId, outcome, reason });
export const approveEdd = (eddId, findings) =>
  staffPost("edd-approval", { edd_id: eddId, findings });

export const approveSweepAccess = (claim_id, reason) =>
  staffPost("sweep-approval", { claim_id, reason });
export const approvePaymentAccess = (claim_id, reason) =>
  staffPost("payment-approval", { claim_id, reason });

/**
 * One account's sweep or payment access file (`kind`): the bank-held
 * resolution, the signers it names, and each signer's claim (null until they
 * make one). null when the account has no resolution. A claim that does not
 * match a named signer and role fails the read rather than being shown under
 * someone's name.
 */
export async function fetchAccess(kind, entityId, accountId) {
  const file = await get(`accounts/${accountId}/${kind}-access`, {}, { optionalType: `${kind}_access_unavailable` });
  if (file === null) return null;
  const { mandate, claims } = file;
  if (file.account_id !== accountId || file.entity_id !== entityId || !mandate?.id || !mandate.content_text ||
      !Number.isFinite(Date.parse(mandate.signed_at)) || !mandate.signers?.length || !Array.isArray(claims)) {
    throw new Error("the file is incomplete or belongs to another account");
  }
  const signers = mandate.signers.map((signer) => ({
    ...signer,
    claim: claims.find((c) => c.person_entity_id === signer.person_entity_id && c.role === signer.role) ?? null,
  }));
  if (signers.filter((s) => s.claim).length !== claims.length || claims.some((c) => !c.id || c.mandate_id !== mandate.id ||
      (c.status === "active" && !(c.approved_by && c.reason && Number.isFinite(Date.parse(c.approved_at)))))) {
    throw new Error("a claim does not match the resolution");
  }
  return { ...file, signers };
}

/**
 * The business's access file of one kind, looked for on each of its checking
 * accounts (the core keeps at most one per business). null when every account
 * was read and none has one; { error } when that could not be established.
 */
async function findAccess(kind, entityId, accounts, accountsProblem) {
  const checking = accounts.filter((a) => a.account_type === "checking");
  const reads = await Promise.allSettled(checking.map((a) => fetchAccess(kind, entityId, a.id)));
  const file = reads.find((r) => r.status === "fulfilled" && r.value)?.value;
  if (file) return { file };
  const failed = reads.find((r) => r.status === "rejected");
  if (failed) return { error: failed.reason?.message || "the core did not answer" };
  return accountsProblem ? { error: accountsProblem } : null;
}

// Longer than the core may take to answer, so giving up early is rare.
const SWEEP_TIMEOUT_MS = 150_000;

/**
 * Post the end-of-day sweep for one account and date, or finish an interrupted
 * one. The core posts a date once however often it is submitted, so every
 * submission carries a new key. Anything but a matching posted run throws; an
 * error with no 4xx status means the outcome is unknown, so read the sweep again.
 */
export async function runSweep(account_id, as_of) {
  const run = await staffPost("sweep-run", { account_id, as_of, run_key: crypto.randomUUID() }, { timeoutMs: SWEEP_TIMEOUT_MS });
  if (!run?.id || run.account_id !== account_id || run.as_of !== as_of || run.status !== "posted") {
    throw new Error("the answer did not match this sweep");
  }
  return run;
}

/**
 * One account's sweep: the signed instruction, the latest run, the balances and
 * each program bank's amount, with the latest incoming wires credited to the
 * account. `receipts` is null when those could not be read. `optional` returns
 * null for an account that has no sweep. What is held for wires stays undefined
 * when the core does not report it.
 */
export async function fetchSweep(entityId, accountId, { optional = false } = {}) {
  const [sweep, receipts] = await Promise.all([
    get(`accounts/${accountId}/sweep`, {}, optional ? { optionalType: "sweep_access_unavailable" } : {}),
    fetchIncomingWires(accountId).then(({ data }) => data.filter((w) => w.status === "credited").slice(0, 3)).catch(() => null),
  ]);
  if (optional && sweep === null) return null;
  const { run, enrollment, placements, disclosure } = sweep ?? {};
  const known = (cents) => cents === undefined || Number.isSafeInteger(cents);
  const cents = [sweep?.total_balance_cents, sweep?.operating_balance_cents, sweep?.sweep_balance_cents, sweep?.in_transit_cents];
  if (sweep?.account_id !== accountId || sweep.entity_id !== entityId || !cents.every(Number.isSafeInteger) ||
      !Array.isArray(placements) || placements.some((p) => !p.name || !Number.isSafeInteger(p.amount_cents) ||
        !known(p.reserved_cents) || (p.reserved_cents > 0 && !p.wires?.length)) ||
      !known(sweep.reserved_cents) || !known(sweep.available_cents) ||
      !Array.isArray(disclosure?.program_banks) || (sweep.run_id ?? null) !== (run?.id ?? null) ||
      (run && !(run.as_of && ["posting", "posted"].includes(run.status) && Number.isSafeInteger(run.amount_cents))) ||
      (enrollment && !(enrollment.signed_by && enrollment.disclosure_version === disclosure.version &&
        Number.isSafeInteger(enrollment.target_balance_cents) && Number.isFinite(Date.parse(enrollment.signed_at)) &&
        Array.isArray(enrollment.exclusions)))) {
    throw new Error("the record is incomplete or belongs to another account");
  }
  return { ...sweep, receipts };
}

/** One EDD file, read again after a sign-off, so the screen shows what the core recorded. */
export async function fetchEddFiles(entityId) {
  return get("bsa/edd", { entity_ref: entityId }).then((b) => b.data ?? []);
}

/**
 * account id -> its holder, for a handful of accounts: { name, entityId } when
 * known, null when the account has no holder, { unknown: true } when the read
 * could not tell (a cut-off list, or a linked entity it did not return).
 */
export async function fetchAccountHolders(accountIds) {
  const table = await accountTable();
  if (table.entitiesFailed) return { failed: true };
  return Object.fromEntries(
    [...new Set(accountIds.filter(Boolean))].map((id) => {
      const row = table.get(id);
      if (row?.entityId) return [id, { name: row.label, entityId: row.entityId }];
      if (row?.entityMissing || (!row && table.incomplete)) return [id, { unknown: true }];
      return [id, null];
    }),
  );
}
