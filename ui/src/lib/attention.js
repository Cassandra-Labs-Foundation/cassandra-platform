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

const TEST_ONLY = 'This was the provider\u2019s test environment, so no real person was checked.';
const sentences = (...parts) => parts.filter(Boolean).join(' ');

/** An approval given to a name or birth date other than the one on file. */
const approvedOther = (kyc) => kyc.status === 'approved' && kyc.detailsMatch === false;

/**
 * The verification badge beside a customer's status. Green only for an approval
 * of this customer's own details outside a provider's test environment.
 */
export function verificationPill(kyc) {
  if (!kyc?.status) return null;
  if (kyc.status === 'none') return { tone: 'warn', label: 'No verification on file' };
  if (kyc.status === 'unavailable') return { tone: 'muted', label: 'Verification unavailable' };
  const test = kyc.environment === 'test';
  if (kyc.status === 'approved' && !approvedOther(kyc)) {
    return test ? { tone: 'warn', label: 'Verified in test only' } : { tone: 'good', label: 'Verified' };
  }
  const [tone, label] = approvedOther(kyc) ? ['warn', 'Not verified: details do not match']
    : kyc.status === 'denied' ? ['bad', 'Verification denied']
    : kyc.status === 'pending' ? ['warn', 'Verification waiting']
    : kyc.status === 'expired' ? ['warn', 'Verification expired']
    : ['muted', 'Verification result unknown'];
  return { tone, label: test ? `${label} \u00b7 test` : label };
}

/** What the latest verification leaves to do, or null when it is an approval of these details. */
function verificationItem(kyc, noun) {
  const test = kyc.environment === 'test' && TEST_ONLY;
  if (kyc.status === 'pending') {
    return {
      short: 'Verification waiting for a decision',
      title: 'Verification waiting for a decision',
      body: sentences(`Nobody has decided yet, so this ${noun} is not verified.`, test),
    };
  }
  if (kyc.status === 'expired') {
    return {
      short: 'Verification expired without a decision',
      title: 'Verification expired without a decision',
      body: sentences(kyc.result === 'inquiry_missing'
        ? 'The provider no longer has this check, so nobody will decide it.'
        : 'The time to finish the check ran out, so nobody decided.', `This ${noun} needs a new check.`, test),
    };
  }
  if (approvedOther(kyc)) {
    return {
      short: 'Verification is for other details',
      title: 'Verification does not match this record',
      body: sentences(`The provider approved a name or birth date that is not the one on file. It does not verify this ${noun}.`, test),
    };
  }
  if (kyc.status === 'denied') {
    return {
      short: kyc.ofac === 'hit' ? 'Verification denied · OFAC match' : 'Verification denied',
      title: 'Verification denied',
      body: sentences(`The latest verification was denied${kyc.ofac === 'hit' ? ' on an OFAC match' : ''}.`,
        kyc.detailsMatch === false && 'The name or birth date the provider decided on is not the one on file.',
        'Resolve it before relying on this record.', test),
    };
  }
  // A document or biometric record carries no decision of its own.
  if (kyc.status === 'approved' || !kyc.status) return null;
  return {
    short: 'Verification result unknown',
    title: 'Verification result unknown',
    body: `The latest verification has no result this page recognizes, so it does not show that this ${noun} is verified.`,
  };
}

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
  } else if (kyc.status === 'unavailable') {
    items.push({
      id: 'verification',
      short: 'Verification status unavailable',
      title: 'Verification status unavailable',
      body: 'The verification history could not be read, so whether a record is on file is unknown.',
    });
  } else {
    const item = verificationItem(kyc, noun);
    if (item) items.push({ id: 'verification', ...item });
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
