// src/lib/attention.js
//
// What needs a person on one customer's record, worked out from what the core
// actually holds. Shared by the Business banking list (short lines) and the
// customer record (a title, a sentence and where to go).
//
// Three sources, each said plainly when it is missing rather than guessed:
//   - verification: the entity's verification history (GET /entities/{id}/verifications);
//   - who can act: the Business banking list does not read signers, so there the
//     authority data is unavailable. The customer record passes the places where
//     it shows signers, and the item then points to them;
//   - insurance coverage: lib/coverage.js, which leaves a depositor
//     "not determined" when a review or record it needs is not on file.

export const TYPE_LABEL = { business: 'Business', trust: 'Trust', joint: 'Joint', person: 'Person' };

/** The short reference staff read aloud: the id without its prefix, eight characters. */
export const shortRef = (id) => (id ?? '').replace(/^ent_/, '').slice(0, 8);

/** Tone of an entity's own status word. */
export function statusTone(status) {
  if (status === 'active') return 'good';
  if (status === 'pending') return 'warn';
  if (status === 'closed' || status === 'suspended' || status === 'frozen') return 'bad';
  return 'muted';
}

export const statusLabel = (status) => (status ? status[0].toUpperCase() + status.slice(1) : 'No status');

const COVERAGE_TEXT = {
  needs_independent_activity_review: {
    short: 'Coverage review needed',
    body: 'The independent-activity review is not on file. Confirm that review before insured and uninsured amounts are shown.',
  },
  needs_beneficiaries: {
    short: 'Beneficiaries not on file',
    body: 'A trust is insured per eligible beneficiary, and no beneficiaries are on file. Insured and uninsured amounts stay undetermined.',
  },
  needs_co_owners: {
    short: 'Co-owners not on file',
    body: 'Each co-owner is insured separately, and no co-owners are on file. Insured and uninsured amounts stay undetermined.',
  },
  needs_co_owner_aggregation: {
    short: 'Co-owner totals needed',
    body: 'Each co-owner is insured across all of their joint accounts here. Those totals are not computed yet.',
  },
  unknown_category: {
    short: 'Ownership category unknown',
    body: 'This record has no type on file, so its ownership category and coverage are unknown.',
  },
};

/**
 * The items needing attention for one customer.
 *
 * `kyc` is the verification summary (undefined while it is being read);
 * `coverageStatus` is lib/coverage's worst status for the customer (null when
 * it holds no open accounts); `insuranceKind` is the charter's word for the
 * insurance ("deposit insurance" or "share insurance"); `signerSources` names
 * each place on the page that shows signers on file.
 */
export function attentionFor({ entity, kyc, coverageStatus, insuranceKind = 'deposit insurance', signerSources = [] }) {
  const items = [];
  const noun = entity?.type === 'person' ? 'person' : (TYPE_LABEL[entity?.type] ?? 'record').toLowerCase();

  if (kyc === undefined) {
    items.push({ id: 'verification', pending: true, short: 'Checking verification…', title: 'Verification', body: 'Reading the verification history.' });
  } else if (kyc.status === 'none') {
    items.push({
      id: 'verification',
      short: 'Verification record missing',
      title: entity?.type === 'business' ? 'Business verification' : 'Identity verification',
      body: `No verification record is on file. Confirm the ${noun}'s verification record and the supporting information it requires.`,
    });
  } else if (kyc.status === 'denied') {
    items.push({
      id: 'verification',
      short: kyc.ofac === 'hit' ? 'Verification denied · OFAC match' : 'Verification denied',
      title: 'Verification denied',
      body: `The latest verification was denied${kyc.ofac === 'hit' ? ' on an OFAC match' : ''}. Resolve it before relying on this record.`,
    });
  } else if (kyc.status === 'unavailable') {
    items.push({
      id: 'verification',
      short: 'Verification status unavailable',
      title: 'Verification status unavailable',
      body: 'The verification history could not be read, so whether a record is on file is unknown.',
    });
  }

  if (entity && entity.type !== 'person' && signerSources.length) {
    items.push({
      id: 'authority',
      short: 'Signing authority to check',
      title: 'Check signing authority',
      body: `Signers are on file in ${signerSources.join(' and ')}. Each record covers only what it says. This page cannot confirm any other authority to act for this ${noun}.`,
    });
  } else if (entity && entity.type !== 'person') {
    items.push({
      id: 'authority',
      short: 'Authority data unavailable',
      title: 'Authority data unavailable',
      body: `Signer and authorized-user records are not connected. This page cannot confirm who may act for this ${noun}.`,
    });
  }

  if (coverageStatus && coverageStatus !== 'determined') {
    const c = COVERAGE_TEXT[coverageStatus] ?? { short: 'Coverage not determined', body: 'Coverage cannot be settled from the records on file.' };
    items.push({ id: 'coverage', short: c.short, title: `${insuranceKind[0].toUpperCase()}${insuranceKind.slice(1)} not determined`, body: c.body });
  }
  return items;
}

/**
 * How to describe a customer's held accounts (every status but closed). The
 * balance and coverage figures count frozen and other non-closed accounts too,
 * so the words say "open" only when every one of them is open, and otherwise
 * name the others: "10 accounts (9 open, 1 frozen)".
 */
export function heldAccountsPhrase(accounts) {
  const n = accounts.length;
  const byStatus = {};
  for (const a of accounts) {
    const s = a.status || 'no status';
    byStatus[s] = (byStatus[s] ?? 0) + 1;
  }
  const others = Object.entries(byStatus).filter(([s]) => s !== 'open');
  if (!others.length) return { allOpen: true, label: `${n} open account${n === 1 ? '' : 's'}`, detail: null };
  const parts = [];
  if (byStatus.open) parts.push(`${byStatus.open} open`);
  for (const [s, c] of others) parts.push(`${c} ${s}`);
  return { allOpen: false, label: `${n} account${n === 1 ? '' : 's'} (${parts.join(', ')})`, detail: parts.join(', ') };
}
