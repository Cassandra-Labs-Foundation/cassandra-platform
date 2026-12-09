// Metadata, live sourcing, and status for the full NCUA 5300 form shell.
//
// The line-item STRUCTURE (every section, column, label, and account code) lives
// in ncua5300Shell.js, transcribed straight from the official March-2025 form —
// 537 line items, 1,142 account codes across the 11 subsections. This file is
// the thin layer on top that a UI needs: where each subsection sits in the
// navigator, when it must be filed, which of its codes the core can actually
// source, and — computed live — how complete it is.
//
// The honesty rule is unchanged, now applied per code: a code the core cannot
// produce is never invented. Only the handful the core genuinely knows (member
// share balances and the totals derived from them) get a live value; everything
// else is a blank a person keys, or a line that does not apply.
import { SHELL_SECTIONS } from './ncua5300Shell';
import { bucketShares } from './ncua5300';
import { countKeyed, readKeyed } from './filingFields';

export const FORM_EDITION = 'NCUA 5300 · Version 2025.1 · effective March 31, 2025';

// Schedules H and I apply only above this asset threshold (cents).
export const RBC_THRESHOLD_CENTS = 500_000_000_00;

export const SCHEDULE_GROUPS = [
  'Financial Statements',
  'Loan Information',
  'Cash & Investments',
  'Other Schedules',
];

/**
 * The 11 subsections, in the form's own order. `kind` routes presentation:
 *   sofc      — the balance sheet; gets the totals tiles + FBO reconciliation.
 *   statement — the income statement (rendered generically).
 *   schedule  — a lettered schedule A–G (rendered generically).
 *   threshold — H / I, which only apply when quarter-end total assets (010)
 *               exceed $500M; H also needs a CCULR election (LR0001: Yes).
 * Everything renders its lines from SHELL_SECTIONS; `kind` only adds or gates
 * the extras around them.
 */
export const SCHEDULES = [
  { id: 'sofc', kind: 'sofc', group: 'Financial Statements',
    title: 'Statement of Financial Condition', short: 'Financial Condition',
    when: 'All credit unions, every reporting period.' },
  { id: 'income', kind: 'statement', group: 'Financial Statements',
    title: 'Statement of Income and Expense', short: 'Income & Expense',
    when: 'All credit unions, every reporting period.',
    needs: 'an income statement — the core has no income or expense accounts, so every line is unknown, not zero.' },
  { id: 'sched-a', kind: 'schedule', letter: 'A', group: 'Loan Information',
    title: 'Loans and Leases', short: 'Loans & Leases',
    when: 'If your credit union has any loans.',
    needs: 'loan balances — core.loan carries no balance or principal, so no loan schedule can be assembled.' },
  { id: 'sched-b', kind: 'schedule', letter: 'B', group: 'Cash & Investments',
    title: 'Investments', short: 'Investments',
    when: 'If you hold AFS/HTM, trading, or time-deposit investments.',
    needs: 'an investment portfolio posted to a GL — core.position/security hold caller-supplied values, not ledger balances.' },
  { id: 'sched-c', kind: 'schedule', letter: 'C', group: 'Other Schedules',
    title: 'Liquidity, Commitments & Contingent Liabilities', short: 'Liquidity',
    when: 'If you have unfunded commitments, off-balance-sheet exposures, contingent liabilities, or borrowings.',
    needs: 'a commitments/borrowings ledger with drawn balances — the core has none.' },
  { id: 'sched-d', kind: 'schedule', letter: 'D', group: 'Other Schedules',
    title: 'Shares and Supplemental Information', short: 'Shares',
    when: 'If your credit union has shares.',
    needs: 'the maturity split and member counts — share totals are sourced live; the split is not.' },
  { id: 'sched-e', kind: 'schedule', letter: 'E', group: 'Other Schedules',
    title: 'Supplemental Information', short: 'Supplemental',
    when: 'If you have grants, employees, branches, remittances, MSBs, or CUSOs.',
    needs: 'HR, branch, remittance and BSA reference data — none is modelled in the core.' },
  { id: 'sched-f', kind: 'schedule', letter: 'F', group: 'Other Schedules',
    title: 'Derivatives', short: 'Derivatives',
    when: 'If your credit union uses derivative contracts.',
    needs: 'a derivatives book — the core holds no derivative positions.' },
  { id: 'sched-g', kind: 'schedule', letter: 'G', group: 'Other Schedules',
    title: 'Capital Adequacy (Net Worth)', short: 'Capital Adequacy',
    when: 'If you completed a qualifying merger, use a total-assets election, or adopted CECL.',
    needs: 'equity accounts and an income statement — net worth rolls up 940/658/602, none of which exist as derived balances.' },
  { id: 'sched-h', kind: 'threshold', letter: 'H', group: 'Other Schedules',
    title: 'Complex CU Leverage Ratio (CCULR)', short: 'CCULR',
    when: 'Only if quarter-end assets exceed $500,000,000 and you opt in.' },
  { id: 'sched-i', kind: 'threshold', letter: 'I', group: 'Other Schedules',
    title: 'Risk-Based Capital (RBC) Ratio', short: 'Risk-Based Capital',
    when: 'Only if quarter-end assets exceed $500,000,000.' },
];

export const STATE_META = {
  complete: { label: 'Complete', tone: 'good' },
  partial: { label: 'Partial', tone: 'info' },
  empty: { label: 'No source', tone: 'muted' },
  na: { label: 'Not required', tone: 'muted' },
  conditional: { label: 'To confirm', tone: 'muted' },
};

/** The transcribed sections for a subsection id. */
export function sectionsFor(id) {
  return SHELL_SECTIONS[id] || [];
}

/** Every non-null account code appearing in a set of sections. */
export function codesOf(sections) {
  const out = [];
  for (const s of sections) {
    for (const l of s.lines) {
      for (const c of (l.codes || [])) if (c) out.push(c);
    }
  }
  return out;
}

/**
 * The values the core can genuinely source, keyed by NCUA account code.
 *
 * This is the ENTIRETY of what a coreless-of-GL system can fill on a 5300: the
 * member share balances by product (bucketed from core.account), their total,
 * and the deposit totals derived from them (non-member deposits are zero by the
 * 2026-08-16 decision). Two places carry each — the balance sheet uses 013/018,
 * Schedule D's maturity table uses SH0013/SH0018 and the per-product codes — so
 * both are filled from the one reading.
 */
// Boxes that are not dollar amounts. The shell (generated) carries no kinds;
// AS0010 asks whether CECL has been adopted; LR0001 and LR0008 (Schedule H)
// whether a CCULR election is in effect and continued. Each is Yes or No.
const KINDS = { AS0010: 'yesno', LR0001: 'yesno', LR0008: 'yesno' };

// Boxes that hold a number of things (loans, members, accounts, employees),
// not dollars: every code in a column the form heads "Number", "Number of …"
// or "No. of …". Read from the shell's own headers, so it follows the form.
const isCountColumn = (h) => /\bnumber\b|\bno\. of\b/i.test(h ?? '') && !/amount|dollar/i.test(h ?? '');
export const COUNT_CODES = new Set(
  Object.values(SHELL_SECTIONS).flatMap((secs) => secs.flatMap((sec) =>
    sec.lines.flatMap((ln) => (ln.codes || []).filter((c, i) => c && isCountColumn(sec.columns?.[i]))))),
);
const FIELDS = { countCodes: COUNT_CODES, kinds: KINDS };

// Codes set to zero by the 2026-08-16 decision, not read from any account.
const ZERO_BY_RULE = new Set(['880', 'SH0880']);

export function computeSourced({ accounts = [] } = {}) {
  const { cents } = bucketShares(accounts); // { 902, 657, 911, 908C, 906C, 630 }
  const total = Object.values(cents).reduce((a, b) => a + b, 0);
  const map = { ...cents };
  map['013'] = total;   // Member Shares of All Types (balance sheet)
  map['SH0013'] = total; // Total Shares, Schedule D total-amount column
  map['880'] = 0;        // Non-member deposits — zero by decision
  map['SH0880'] = 0;
  map['018'] = total;    // Total Shares and Deposits (= 013 while 880 = 0)
  map['SH0018'] = total;
  return map;
}

/** cents from a raw keyed string, or null. Kept here so status and totals agree. */
export function keyedCents(raw) {
  if (raw == null) return null;
  const cleaned = String(raw).replace(/[$,\s]/g, '').trim();
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/**
 * Status of one subsection given what is sourced and what the user has keyed.
 * Four distinct states — the schedule-level echo of the line-level
 * sourced/derived/unsourced discipline, plus a genuine "not required".
 */
export function subsectionStatus(sched, { sourcedByCode = {}, keyed = {} } = {}) {
  const uniq = [...new Set(codesOf(sectionsFor(sched.id)))];
  if (sched.kind === 'threshold') {
    // Whether H and I apply turns on quarter-end total assets (010), which the
    // core cannot compute. Shares settle nothing either way, so until a
    // preparer keys 010 the answer is open, not "not required".
    const gate = thresholdGate(sched, { sourcedByCode, keyed });
    if (!gate.required) {
      // Not (yet) required, but a preparer can still key it; those figures count as data.
      const { valid: keyedN, invalid } = countKeyed(FIELDS, uniq, keyed, sourcedByCode);
      const detail = `${gate.short}${keyedN ? ` · ${keyedN} keyed` : ''}${invalid ? ` · ${invalid} to fix` : ''}`;
      return { state: gate.state, detail, total: uniq.length, sourced: 0, keyed: keyedN, invalid, gate };
    }
    return { ...fillStatus(uniq, { sourcedByCode, keyed }), gate };
  }
  return fillStatus(uniq, { sourcedByCode, keyed });
}

/** Total assets (010) as an accepted figure, from the core or keyed, else null. */
export function totalAssetsCents({ sourcedByCode = {}, keyed = {} } = {}) {
  if ('010' in sourcedByCode) return sourcedByCode['010'];
  const r = readKeyed('money', keyed['010']);
  return r && !r.invalid ? r.value : null;
}

const fmtUsd = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** Whether a threshold schedule applies, and the words that say why. */
export function thresholdGate(sched, ctx) {
  const assets = totalAssetsCents(ctx);
  const optIn = sched.id === 'sched-h';
  if (assets == null) {
    return {
      state: 'conditional', required: false, short: 'Depends on total assets (010)',
      title: 'Depends on total assets',
      body: `Applies only if quarter-end total assets exceed $500,000,000${optIn ? ' and a CCULR election is in effect (LR0001, on this schedule)' : ''}. `
        + 'The core cannot compute total assets (Account 010). Key it on the Statement of Financial Condition to settle this.',
      todo: 'Key total assets (Account 010) on the Statement of Financial Condition: Schedules H and I apply only above $500,000,000, and H only with a CCULR election. The core cannot compute total assets.',
    };
  }
  if (assets <= RBC_THRESHOLD_CENTS) {
    return {
      state: 'na', required: false, short: 'Not required — total assets (010) not over $500M',
      title: 'Not required this period',
      body: `Total assets (Account 010) are keyed at ${fmtUsd(assets)}, not over $500,000,000.`,
    };
  }
  if (optIn) {
    // LR0001, on this schedule: is a CCULR election in effect at quarter-end?
    const r = readKeyed('yesno', ctx.keyed?.LR0001);
    const election = r && !r.invalid ? r.value : null;
    if (election === 'No') {
      return {
        state: 'na', required: false, short: 'Not required — no CCULR election (LR0001: No)',
        title: 'Not required this period',
        body: `Total assets (Account 010) are keyed at ${fmtUsd(assets)}, over $500,000,000, but LR0001 says no CCULR election is in effect.`,
      };
    }
    if (election === 'Yes') {
      return {
        state: 'required', required: true, short: 'Required — CCULR election in effect (LR0001: Yes)',
        title: 'Required this period',
        body: `Total assets (Account 010) are keyed at ${fmtUsd(assets)}, over $500,000,000, and LR0001 says a CCULR election is in effect. Key this schedule's figures below.`,
      };
    }
    return {
      state: 'conditional', required: false, short: 'Assets over $500M · answer LR0001 (CCULR election)',
      title: 'Answer the election question',
      body: `Total assets (Account 010) are keyed at ${fmtUsd(assets)}, over $500,000,000. Answer LR0001 below, Yes or No: a CCULR election in effect makes this schedule required; No means it is not.`,
      todo: 'Answer LR0001 on Schedule H (is a CCULR election in effect?): Yes makes Schedule H required; No means it is not.',
    };
  }
  return {
    state: 'required', required: true, short: 'Required — total assets (010) over $500M',
    title: 'Required this period',
    body: `Total assets (Account 010) are keyed at ${fmtUsd(assets)}, over $500,000,000. Key this schedule's figures below.`,
  };
}

/** Fill state of a set of codes: how many the core or the preparer has filled. */
function fillStatus(uniq, { sourcedByCode, keyed }) {
  const sourced = uniq.filter((c) => c in sourcedByCode).length;
  const byRule = uniq.filter((c) => c in sourcedByCode && ZERO_BY_RULE.has(c)).length;
  const { valid: keyedN, invalid } = countKeyed(FIELDS, uniq, keyed, sourcedByCode);
  const filled = sourced + keyedN;
  const state = filled === 0 ? 'empty' : filled >= uniq.length ? 'complete' : 'partial';
  const detail = filled === 0
    ? `${uniq.length} lines · no source`
    : `${filled} of ${uniq.length} filled${sourced - byRule ? ` · ${sourced - byRule} live` : ''}${byRule ? ` · ${byRule} zero by rule` : ''}${keyedN ? ` · ${keyedN} keyed` : ''}`;
  return { state, detail: invalid ? `${detail} · ${invalid} to fix` : detail, total: uniq.length, sourced, keyed: keyedN, invalid };
}

/** Roll the per-subsection states into one headline for the whole form. */
export function formReadiness(ctx) {
  const all = SCHEDULES.map((s) => subsectionStatus(s, ctx));
  const states = all.map((st) => st.state);
  // Data means an accepted figure, from the core or keyed; a rejected entry is not.
  const withData = all.filter((st) => st.sourced + st.keyed > 0).length;
  const complete = states.filter((s) => s === 'complete').length;
  const notRequired = states.filter((s) => s === 'na').length;
  const conditional = states.filter((s) => s === 'conditional').length;
  return { total: SCHEDULES.length, withData, complete, notRequired, conditional, applicable: SCHEDULES.length - notRequired - conditional };
}

/** Everything the Call Report page and its PDF need to know about this form. */
export const FORM_5300 = {
  id: 'ncua5300',
  name: 'NCUA 5300',
  heading: 'NCUA Form 5300 · Call Report',
  pageTitle: 'Call Report (5300)',
  edition: FORM_EDITION,
  summary: 'Quarterly financial statement + 9 schedules · 537 lines',
  appliesTo: 'apply to this credit union',
  scheduleNoun: 'Subsections',
  zeroByRule: ZERO_BY_RULE,
  zeroRule: 'Zero by rule: the credit union takes no non-member deposits (decision of 2026-08-16). Not read from the core.',
  firstSchedule: 'sofc',
  groups: SCHEDULE_GROUPS,
  schedules: SCHEDULES,
  stateMeta: STATE_META,
  sectionsFor,
  computeSourced,
  subsectionStatus,
  formReadiness,
  // What is still open, from the gates themselves, so the list never asks for a step already taken.
  conditionalNote: (ctx) => [...new Set(SCHEDULES.map((s) => subsectionStatus(s, ctx).gate?.todo).filter(Boolean))].join(' '),
  conditionalOn: 'total assets or the CCULR election',
  keyedCents,
  countCodes: COUNT_CODES,
  kinds: KINDS,
  scheduleLabel: (s) => (s.letter ? `Schedule ${s.letter} — ` : '') + s.title,
  badge: (s) => s.letter ?? null,
  balance: {
    scheduleId: 'sofc',
    assets: { code: '010', label: 'Total assets' },
    liabEq: { code: '014', label: 'Total liabilities, shares & equity' },
    check: '010 = 014',
  },
  deposits: {
    prefLabel: 'Total shares by type',
    heading: 'Shares by type',
    total: { code: '013', label: 'Total shares (013)' },
    breakdown: [
      ['902', 'Share Drafts'], ['657', 'Regular Shares'], ['911', 'Money Market Shares'],
      ['908C', 'Share Certificates'], ['906C', 'IRA/KEOGH'], ['630', 'All Other Shares'],
    ],
  },
  amountsNote: null,
  submission: 'NCUA accepts the 5300 only through CUOnline.',
  pdf: {
    title: 'NCUA 5300',
    subject: 'NCUA Form 5300 — full form (draft, partial)',
    filePrefix: 'NCUA-5300',
    footer: 'Draft — not for NCUA submission',
  },
  storagePrefix: null,
};
