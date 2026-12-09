// The FFIEC 051 Call Report — the bank's quarterly filing — as a form the
// console can work on. The counterpart of ncua5300Form.js for the bank charter.
//
// The line-item STRUCTURE (every schedule, section, column, label and MDRM
// code) lives in ffiec051Shell.js, generated from the official FFIEC form PDF
// by ui/scripts/gen_ffiec051_shell.py. This file is the thin layer a UI needs on
// top: where each schedule sits in the navigator, who has to file it, which of
// its codes the core can source, and how complete it is.
//
// The FFIEC 051 is the form for a bank with domestic offices only and less than
// $5 billion in total assets. A larger bank files the 041, and a bank with
// foreign offices the 031; neither is modelled.
//
// The honesty rule is the 5300's, applied per MDRM code: a code the core cannot
// produce is never invented. What the core genuinely knows is the deposit book —
// every account's product and balance — so the deposit lines (Schedule RC item
// 13.a, Schedule RC-E, and the per-account size buckets on Schedule RC-O) are
// filled live. Everything else is a blank a person keys.
import { SHELL_SECTIONS, SHELL_COUNTS, SHELL_FORM, SHELL_KINDS, SHELL_CHOICES } from './ffiec051Shell';
import { countKeyed } from './filingFields';
import { keyedCents } from './ncua5300Form';

export const FORM_EDITION = `FFIEC 051 · ${SHELL_FORM.vintage}`;

export const SCHEDULE_GROUPS = ['Report of Income', 'Report of Condition', 'Insurance & Capital', 'Supplemental'];

/**
 * The 18 schedules, in the form's own order. `when` is who files it, in the
 * form's words where it has them; `needs` is what the core would have to hold
 * before it could fill the schedule itself.
 */
export const SCHEDULES = [
  { id: 'RI', group: 'Report of Income', title: 'Income Statement', short: 'Income Statement',
    when: 'All banks, every quarter (calendar year-to-date).',
    needs: 'an income statement — the core has no income or expense accounts, so every line is unknown, not zero.' },
  { id: 'RI-A', group: 'Report of Income', title: 'Changes in Bank Equity Capital', short: 'Equity Changes',
    when: 'All banks, every quarter.',
    needs: 'equity accounts and net income — neither exists as a derived balance.' },
  { id: 'RI-B', group: 'Report of Income', title: 'Charge-offs, Recoveries and Changes in Allowances for Credit Losses', short: 'Charge-offs & ACL',
    when: 'All banks, every quarter.',
    needs: 'loan balances, charge-off history and a CECL allowance — the core holds none.' },
  { id: 'RI-C', conditional: true, group: 'Report of Income', title: 'Disaggregated Data on the Allowances for Credit Losses', short: 'ACL Detail',
    when: 'June and December, only banks with $1 billion or more in total assets.',
    needs: 'a CECL allowance by loan category.' },
  { id: 'RI-E', group: 'Report of Income', title: 'Explanations', short: 'Explanations',
    when: 'All banks, for any significant item named on the schedule.',
    needs: 'itemized income and expense detail.' },
  { id: 'RC', group: 'Report of Condition', title: 'Balance Sheet', short: 'Balance Sheet', kind: 'balance',
    when: 'All banks, every quarter.' },
  { id: 'RC-B', conditional: true, group: 'Report of Condition', title: 'Securities', short: 'Securities',
    when: 'Banks holding held-to-maturity or available-for-sale securities.',
    needs: 'an investment portfolio posted to a ledger — core.position and core.security hold caller-supplied values.' },
  { id: 'RC-C', conditional: true, group: 'Report of Condition', title: 'Loans and Lease Financing Receivables', short: 'Loans & Leases',
    when: 'Banks with any loans or leases. Part II in June and December only.',
    needs: 'loan balances — core.loan carries no balance or principal.' },
  { id: 'RC-E', group: 'Report of Condition', title: 'Deposit Liabilities', short: 'Deposits',
    when: 'All banks, every quarter.',
    needs: 'the depositor type and interest terms of each product — balances are sourced live; the rest is keyed.' },
  { id: 'RC-F', group: 'Report of Condition', title: 'Other Assets', short: 'Other Assets',
    when: 'All banks, every quarter.',
    needs: 'accrued interest receivable and other asset accounts.' },
  { id: 'RC-G', group: 'Report of Condition', title: 'Other Liabilities', short: 'Other Liabilities',
    when: 'All banks, every quarter.',
    needs: 'accrued interest payable and other liability accounts.' },
  { id: 'RC-K', group: 'Report of Condition', title: 'Quarterly Averages', short: 'Quarterly Averages',
    when: 'All banks, every quarter.',
    needs: 'daily balance history by asset and deposit category.' },
  { id: 'RC-L', group: 'Report of Condition', title: 'Off-Balance-Sheet Items', short: 'Off-Balance-Sheet',
    when: 'All banks, every quarter.',
    needs: 'a commitments and letters-of-credit book.' },
  { id: 'RC-M', group: 'Report of Condition', title: 'Memoranda', short: 'Memoranda',
    when: 'All banks, every quarter.',
    needs: 'insider-lending, intangible, borrowing and website reference data.' },
  { id: 'RC-N', conditional: true, group: 'Report of Condition', title: 'Past Due and Nonaccrual Loans, Leases, and Other Assets', short: 'Past Due',
    when: 'Banks with any loans or leases.',
    needs: 'loan payment history — the core records no delinquency.' },
  { id: 'RC-O', group: 'Insurance & Capital', title: 'Other Data for Deposit Insurance Assessments', short: 'Deposit Insurance',
    when: 'All FDIC-insured banks, every quarter.',
    needs: 'accrued unpaid interest per account and the allowable exclusions. Memorandum item 1 sizes accounts by deposit liability including accrued interest, which the core does not hold, so its amounts and counts are keyed (balances per depositor are on the insurance page).' },
  { id: 'RC-R', group: 'Insurance & Capital', title: 'Regulatory Capital', short: 'Regulatory Capital',
    when: 'All banks. Part II only if the bank has not elected the community bank leverage ratio (Part I, item 31.a).',
    needs: 'equity and risk-weighted asset figures — the core has no capital accounts.' },
  { id: 'RC-T', conditional: true, group: 'Insurance & Capital', title: 'Fiduciary and Related Services', short: 'Fiduciary',
    when: 'Only banks with fiduciary powers (item 1). Frequency depends on fiduciary assets and income; the form\'s rule is shown at item 4.',
    needs: 'a trust and custody book — the core has none.' },
  { id: 'SU', group: 'Supplemental', title: 'Supplemental Information', short: 'Supplemental',
    when: 'All banks, every quarter: each indicator question is answered Yes or No, and a Yes means its items are filled.',
    needs: 'derivatives, mortgage banking, fair value option, servicing and securitization, VIE and credit card books — the core has none of them.' },
  { id: 'NARR', conditional: true, group: 'Supplemental', title: 'Optional Narrative Statement', short: 'Narrative',
    when: 'Optional. A bank may submit a short public statement on its reported amounts; one that does not answers Comments? No.',
    needs: 'nothing from the core: management writes it.' },
];

export const STATE_META = {
  complete: { label: 'Complete', tone: 'good' },
  partial: { label: 'Partial', tone: 'info' },
  empty: { label: 'No source', tone: 'muted' },
  na: { label: 'Not required', tone: 'muted' },
  conditional: { label: 'Depends on the bank', tone: 'muted' },
};

// Column headings for the multi-column sections, from the form. The generator
// numbers columns A, B, C…; these give them the form's own words.
const COLUMN_TITLES = {
  'RI-B|Part I. Charge-offs and Recoveries on Loans and Leases': ['Charge-offs (YTD)', 'Recoveries (YTD)'],
  'RI-B|Part II. Changes in Allowances for Credit Losses': ['Loans & leases held for investment', 'Held-to-maturity debt securities', 'Available-for-sale debt securities'],
  'RI-C|Disaggregated Data on the Allowances for Credit Losses': ['Amortized cost', 'Allowance balance'],
  'RC-B|Securities': ['HTM amortized cost', 'HTM fair value', 'AFS amortized cost', 'AFS fair value'],
  'RC-C|Part II. Loans to Small Businesses and Small Farms': ['Number of loans', 'Amount outstanding'],
  'RC-E|Deposit Liabilities': ['Transaction accounts', 'Memo: demand deposits', 'Nontransaction accounts'],
  'RC-N|Past Due and Nonaccrual Loans, Leases, and Other Assets': ['Past due 30–89 days, accruing', 'Past due 90+ days, accruing', 'Nonaccrual'],
  'RC-N|Memoranda': ['Past due 30–89 days, accruing', 'Past due 90+ days, accruing', 'Nonaccrual'],
  'RC-T|Fiduciary and Related Services': ['Managed assets', 'Non-managed assets', 'Managed accounts (number)', 'Non-managed accounts (number)'],
};

/** Codes that hold a count, not an amount. */
export const COUNT_CODES = new Set(['RCONF050', 'RCONF052', 'RCONF046', 'RCONF048']);
// How each box reads (see lib/filingFields.js): counts, ratios, Yes/No.
const FIELDS = { countCodes: COUNT_CODES, kinds: SHELL_KINDS };

/** The sections of one schedule, with the form's column headings where known. */
export function sectionsFor(id) {
  return (SHELL_SECTIONS[id] || []).map((sec) => {
    const titles = COLUMN_TITLES[`${id}|${sec.title}`];
    return titles && titles.length === sec.columns.length ? { ...sec, columns: titles } : sec;
  });
}

export function codesOf(sections) {
  const out = [];
  for (const s of sections) for (const l of s.lines) for (const c of (l.codes || [])) if (c) out.push(c);
  return out;
}

// ─────────────────────────────────────────────────────────────── sourcing
//
// Product → where it files. A bank's deposit products split two ways on RC-E:
// transaction accounts (column A) and nontransaction accounts (column C).
// Checking is a transaction account; savings, money market, certificates and
// retirement accounts are not. Memorandum item 2 splits the nontransaction
// side further, into money market deposit accounts, other savings, and time
// deposits by size.
//
// Two decisions this rests on, stated so they can be revisited:
//   · Every account in the core belongs to a partner program, and a program's
//     end users are individuals and businesses, so all deposits are reported on
//     RC-E item 1 (individuals, partnerships, and corporations). No account is
//     a government or another bank's. The same assertion the 5300 makes for
//     non-member deposits being zero.
//   · IRA and Keogh accounts are reported inside savings or time deposits
//     according to the product that holds them, which the core does not record.
//     So while any retirement balance exists, the savings and time-deposit
//     split (Memorandum item 2) is left for a person to key rather than filed
//     short.
// Codes set to zero by the first decision, not read from any account.
const ZERO_BY_RULE = new Set(['RCON2202', 'RCON2520', 'RCON2203', 'RCON2530', 'RCONB551', 'RCONB552', 'RCON2213', 'RCON2236', 'RCON2216', 'RCON2377']);
const TRANSACTION = new Set(['checking', 'share_draft']);
const RETIREMENT = new Set(['ira', 'keogh']);
const PRODUCT = { share: 'savings', share_certificate: 'certificate', share_draft: 'checking' };

const D100K = 100_000_00;
const D250K = 250_000_00;

/**
 * The values the core can source, keyed by MDRM code (cents, or a count for
 * COUNT_CODES). Closed accounts hold nothing to report.
 */
export function computeSourced({ accounts = [] } = {}) {
  let trans = 0; let nontrans = 0;
  let mmda = 0; let savings = 0; let retirement = 0; let other = 0;
  const time = { under100: 0, to250: 0, over250: 0 };

  for (const a of accounts) {
    if (a.status === 'closed') continue;
    const raw = (a.account_type ?? '').toLowerCase();
    const type = PRODUCT[raw] ?? raw;
    const bal = typeof a.balance === 'number' ? a.balance : 0;
    if (TRANSACTION.has(type)) trans += bal; else nontrans += bal;
    if (type === 'money_market') mmda += bal;
    else if (type === 'savings') savings += bal;
    else if (type === 'certificate') {
      if (bal < D100K) time.under100 += bal; else if (bal <= D250K) time.to250 += bal; else time.over250 += bal;
    } else if (RETIREMENT.has(type)) retirement += bal;
    else if (!TRANSACTION.has(type)) other += bal;

  }

  const map = {
    // Schedule RC, item 13.a — total deposits.
    RCON2200: trans + nontrans,
    // Schedule RC-E, item 1 and item 7 totals (columns A and C).
    RCONB549: trans, RCON2215: trans,
    RCONB550: nontrans, RCON2385: nontrans,
    // Memorandum 1.a — IRAs and Keogh plan accounts.
    RCON6835: retirement,
    // Schedule RC-O, Memorandum item 1 (accounts by size) is not sourced: it
    // measures each account's deposit liability including accrued unpaid
    // interest, less allowable exclusions, and the core holds neither. Raw
    // balances would be filed as if they were that figure.
  };
  // RC-E items 2-6 (government, banks, foreign) are zero by the decision above.
  for (const c of ZERO_BY_RULE) map[c] = 0;
  if (retirement === 0 && other === 0) {
    map.RCON6810 = mmda;
    map.RCON0352 = savings;
    map.RCON6648 = time.under100;
    map.RCONJ473 = time.to250;
    map.RCONJ474 = time.over250;
  }
  return map;
}

/** Status of one schedule, given what is sourced and what has been keyed. */
export function subsectionStatus(sched, { sourcedByCode = {}, keyed = {} } = {}) {
  const uniq = [...new Set(codesOf(sectionsFor(sched.id)))];
  const sourced = uniq.filter((c) => c in sourcedByCode).length;
  const byRule = uniq.filter((c) => c in sourcedByCode && ZERO_BY_RULE.has(c)).length;
  const { valid: keyedN, invalid } = countKeyed(FIELDS, uniq, keyed, sourcedByCode);
  const filled = sourced + keyedN;
  // A schedule only some banks file (RI-C, RC-B, RC-C, RC-N, RC-T) is not
  // claimed as applying: the core cannot tell whether this bank files it.
  const state = filled === 0 ? (sched.conditional ? 'conditional' : 'empty')
    : filled >= uniq.length ? 'complete' : 'partial';
  const detail = filled === 0
    ? `${uniq.length} items · no source`
    : `${filled} of ${uniq.length} filled${sourced - byRule ? ` · ${sourced - byRule} live` : ''}${byRule ? ` · ${byRule} zero by rule` : ''}${keyedN ? ` · ${keyedN} keyed` : ''}`;
  return { state, detail: invalid ? `${detail} · ${invalid} to fix` : detail, total: uniq.length, sourced, keyed: keyedN, invalid };
}

export function formReadiness(ctx) {
  const all = SCHEDULES.map((s) => subsectionStatus(s, ctx));
  const states = all.map((st) => st.state);
  // Data means an accepted figure, from the core or keyed; a rejected entry is not.
  const withData = all.filter((st) => st.sourced + st.keyed > 0).length;
  const complete = states.filter((s) => s === 'complete').length;
  const notRequired = states.filter((s) => s === 'na').length;
  const conditional = SCHEDULES.filter((s) => s.conditional).length;
  return {
    total: SCHEDULES.length, withData, complete, notRequired, conditional,
    applicable: SCHEDULES.length - notRequired - conditional,
  };
}

/** Everything the Call Report page and its PDF need to know about this form. */
export const FORM_051 = {
  // The FFIEC moves a deadline on a weekend to the next business day.
  dueRollsWeekend: true,
  id: 'ffiec051',
  name: 'FFIEC 051',
  heading: 'FFIEC 051 · Call Report',
  pageTitle: 'Call Report (FFIEC 051)',
  edition: FORM_EDITION,
  summary: `Report of Income and Report of Condition · ${SCHEDULES.length} schedules · ${SHELL_COUNTS.lines} items`,
  appliesTo: 'apply to this bank',
  scheduleNoun: 'Schedules',
  zeroByRule: ZERO_BY_RULE,
  zeroRule: 'Zero by rule: every account belongs to a partner program for individuals and businesses, so no deposit is a government’s, another bank’s or foreign. Not read from the core.',
  firstSchedule: 'RC',
  groups: SCHEDULE_GROUPS,
  schedules: SCHEDULES,
  stateMeta: STATE_META,
  sectionsFor,
  computeSourced,
  subsectionStatus,
  formReadiness,
  keyedCents,
  countCodes: COUNT_CODES,
  kinds: SHELL_KINDS,
  choiceLabels: SHELL_CHOICES,
  scheduleLabel: (s) => `Schedule ${s.id} — ${s.title}`,
  badge: (s) => s.id,
  balance: {
    scheduleId: 'RC',
    assets: { code: 'RCON2170', label: 'Total assets' },
    liabEq: { code: 'RCON3300', label: 'Total liabilities & equity capital' },
    check: '2170 = 3300',
  },
  deposits: {
    prefLabel: 'Deposits by type',
    heading: 'Deposits by type',
    total: { code: 'RCON2200', label: 'Total deposits (RC 13.a)' },
    breakdown: [
      ['RCON2215', 'Transaction accounts'], ['RCON6810', 'Money market deposit accounts'],
      ['RCON0352', 'Other savings'], ['RCON6648', 'Time deposits under $100,000'],
      ['RCONJ473', 'Time deposits $100,000–$250,000'], ['RCONJ474', 'Time deposits over $250,000'],
      ['RCON6835', 'IRA and Keogh accounts'],
    ],
  },
  amountsNote: 'Amounts are shown in dollars; the FFIEC filing reports them in thousands.',
  submission: 'Banks file the Call Report through the FFIEC Central Data Repository.',
  conditionalNote: 'Most apply only if the institution holds that kind of business; the narrative statement is optional. Nobody has confirmed either in this console.',
  conditionalOn: 'the bank',
  pdf: {
    title: 'FFIEC 051 Call Report',
    subject: 'FFIEC 051 Call Report (draft, partial)',
    filePrefix: 'FFIEC-051',
    footer: 'Draft — not for submission to the CDR',
  },
  storagePrefix: 'ffiec051',
};
