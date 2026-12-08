// src/lib/coverage.js
//
// Deposit insurance per depositor, computed in the browser from the core's
// entities and accounts until the core answers it itself
// (GET /deposit-insurance/coverage, proposed in core/core-api.yaml).
//
// The rules, the same for the FDIC (a bank) and the NCUSIF (a credit union):
//
//   - Insurance attaches to the depositor, the legal entity. Never to an
//     account. Every account of one depositor in one ownership category adds
//     up against one standard maximum amount ($250,000).
//   - It never pools across depositors: each entity is capped on its own.
//     Summing balances first and capping after is the classic wrong answer.
//   - Some categories cannot be settled from what the core holds today, and
//     say so instead of guessing:
//       business  insured as its own depositor only if it is engaged in an
//                 "independent activity"; otherwise its deposits count toward
//                 its owners' single-ownership coverage. The core records no
//                 such review, so a business is never shown as determined.
//       trust     $250,000 per eligible beneficiary, up to five. The core
//                 holds no beneficiaries.
//       joint     $250,000 per co-owner, across every joint account that
//                 co-owner holds here, in any joint entity. Settling it needs
//                 each co-owner's interests added up across entities, which
//                 is the core endpoint's job; here it stays undetermined and
//                 shows only the most it could be.
//
// Closed accounts are left out, as the Call Report leaves them out: a closed
// account holds no deposit to insure. Any balance a closed account still
// shows is counted apart and disclosed, never silently dropped.
//
// Every row is either determined (insured and uninsured are final) or carries
// a status and a reason; an undetermined row never shows an insured figure,
// only the most it could be. That is the same honesty rule as the Call Report:
// sourced, or visibly not.

export const STANDARD_MAX_CENTS = 25_000_000; // $250,000
const TRUST_BENEFICIARY_CAP = 5;

// Account types that sit in the retirement category rather than the holder's
// single-ownership category. Self-directed IRAs and Keogh accounts.
const RETIREMENT_TYPES = new Set(['ira', 'keogh']);

export const CATEGORY_LABEL = {
  single: 'Single ownership',
  retirement: 'Certain retirement accounts',
  joint: 'Joint ownership',
  trust: 'Trust (revocable or irrevocable not on file)',
  corporation_partnership_association: 'Corporation, partnership or association',
  unknown: 'Ownership category unknown',
};

// The statuses GET /deposit-insurance/coverage declares (core-api.yaml,
// x-proposed-paths), less not_eligible, which nothing here can tell yet.
export const STATUS = {
  determined: { label: 'Determined', tone: 'ok' },
  needs_independent_activity_review: { label: 'Needs independent-activity review', tone: 'warn' },
  needs_beneficiaries: { label: 'Beneficiaries not on file', tone: 'warn' },
  needs_co_owners: { label: 'Co-owners not on file', tone: 'warn' },
  needs_co_owner_aggregation: { label: 'Needs co-owner totals', tone: 'warn' },
  unknown_category: { label: 'Entity type not on file', tone: 'muted' },
};

/** The accounts that hold deposits: everything but closed ones. */
export const isHeld = (a) => a.status !== 'closed';

const sum = (accounts) => accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);

function determined(category, accounts, limitCents, reason) {
  const balanceCents = sum(accounts);
  const insuredCents = Math.min(balanceCents, limitCents);
  return {
    category,
    accounts,
    balanceCents,
    limitCents,
    insuredCents,
    uninsuredCents: balanceCents - insuredCents,
    upToCents: insuredCents,
    status: 'determined',
    reason,
  };
}

function pending(category, accounts, status, reason, maxLimitCents) {
  const balanceCents = sum(accounts);
  return {
    category,
    accounts,
    balanceCents,
    limitCents: null,
    insuredCents: null,
    uninsuredCents: null,
    // The most this row could be insured for, never a claim that it is.
    upToCents: maxLimitCents == null ? null : Math.min(balanceCents, maxLimitCents),
    status,
    reason,
  };
}

/**
 * One depositor's coverage, one row per ownership category it has money in.
 * `accounts` are core account rows (balance in cents) whose entity_id is
 * this entity; closed ones are left out. Returns [] for an entity with no
 * open accounts.
 */
export function coverageForEntity(entity, allAccounts) {
  const accounts = allAccounts.filter(isHeld);
  if (!accounts.length) return [];
  const owners = Array.isArray(entity?.owners) ? entity.owners : [];

  switch (entity?.type) {
    case 'person': {
      const retirement = accounts.filter((a) => RETIREMENT_TYPES.has(a.account_type));
      const single = accounts.filter((a) => !RETIREMENT_TYPES.has(a.account_type));
      const rows = [];
      if (single.length) rows.push(determined('single', single, STANDARD_MAX_CENTS,
        'Every single-ownership account of this person adds up against one limit.'));
      if (retirement.length) rows.push(determined('retirement', retirement, STANDARD_MAX_CENTS,
        'IRA and Keogh balances have their own limit, separate from single ownership.'));
      return rows;
    }
    case 'joint': {
      if (owners.length >= 2) {
        return [pending('joint', accounts, 'needs_co_owner_aggregation',
          `${owners.length} co-owners on file. Each is insured to $250,000 across all their joint accounts here, in any joint entity; that sum is not computed yet.`,
          STANDARD_MAX_CENTS * owners.length)];
      }
      return [pending('joint', accounts, 'needs_co_owners',
        'Each co-owner is insured to $250,000 across all their joint accounts here. The core holds no co-owners for this entity.',
        null)];
    }
    case 'trust':
      return [pending('trust', accounts, 'needs_beneficiaries',
        'A trust is insured to $250,000 per eligible beneficiary, up to five. The core holds no beneficiaries.',
        STANDARD_MAX_CENTS * TRUST_BENEFICIARY_CAP)];
    case 'business':
      return [pending('corporation_partnership_association', accounts, 'needs_independent_activity_review',
        'Insured as its own depositor only if it is engaged in an independent activity. Until that is reviewed, it adds no coverage of its own.',
        STANDARD_MAX_CENTS)];
    default:
      return [pending('unknown', accounts, 'unknown_category',
        'The entity has no type, so its ownership category is unknown.', null)];
  }
}

/**
 * The whole book: every depositor's rows, plus the accounts no depositor
 * holds. `entities` and `accounts` are the core's full lists.
 */
export function coverageBook(entities, accounts) {
  const byEntity = new Map();
  const holderless = [];
  const closed = [];
  for (const a of accounts) {
    if (!isHeld(a)) { closed.push(a); continue; }
    if (!a.entity_id) { holderless.push(a); continue; }
    if (!byEntity.has(a.entity_id)) byEntity.set(a.entity_id, []);
    byEntity.get(a.entity_id).push(a);
  }
  const entityById = new Map(entities.map((e) => [e.id, e]));

  const depositors = [];
  for (const [entityId, accts] of byEntity) {
    const entity = entityById.get(entityId) ?? { id: entityId, type: null, name: null, missing: true };
    const rows = coverageForEntity(entity, accts);
    depositors.push(summarizeDepositor(entity, rows));
  }

  const totals = {
    depositors: depositors.length,
    balanceCents: 0,
    insuredCents: 0,
    uninsuredCents: 0,
    pendingCents: 0,
    pendingDepositors: 0,
    overLimitDepositors: 0,
    holderlessCents: sum(holderless),
    holderlessAccounts: holderless.length,
    closedAccounts: closed.length,
    closedWithBalance: closed.filter((a) => Number(a.balance) !== 0).length,
    closedCents: sum(closed),
  };
  for (const d of depositors) {
    totals.balanceCents += d.balanceCents;
    totals.insuredCents += d.insuredCents;
    totals.uninsuredCents += d.uninsuredCents;
    totals.pendingCents += d.pendingCents;
    // Counted by status, like the page's "Review needed" filter: a depositor whose
    // held accounts are at zero still waits on its review.
    if (d.status !== 'determined') totals.pendingDepositors += 1;
    if (d.uninsuredCents > 0) totals.overLimitDepositors += 1;
  }
  totals.balanceCents += totals.holderlessCents;
  return { depositors, holderless, closed, totals };
}

/** Roll one depositor's rows up: determined money and pending money kept apart. */
export function summarizeDepositor(entity, rows) {
  let balanceCents = 0, insuredCents = 0, uninsuredCents = 0, pendingCents = 0;
  for (const r of rows) {
    balanceCents += r.balanceCents;
    if (r.status === 'determined') {
      insuredCents += r.insuredCents;
      uninsuredCents += r.uninsuredCents;
    } else {
      pendingCents += r.balanceCents;
    }
  }
  // No rows (no open accounts) is no status at all, not "determined".
  const worst = rows.length === 0 ? null : (rows.find((r) => r.status !== 'determined')?.status ?? 'determined');
  return {
    entity,
    rows,
    accountCount: rows.reduce((n, r) => n + r.accounts.length, 0),
    balanceCents,
    insuredCents,
    uninsuredCents,
    pendingCents,
    status: worst,
  };
}
