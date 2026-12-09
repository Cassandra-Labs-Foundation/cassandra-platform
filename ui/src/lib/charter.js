// src/lib/charter.js
//
// The console's charter setting. The core's product vocabulary has been
// charter-neutral since 2026-08-21 (TODO.md §3): storage says `checking`, and a
// credit union may send `share_draft` on the wire. This file does the same at
// the edge staff see: one console, and the charter decides the words, the
// product names, and which charter-only pages exist.
//
// Keep this generic. Anything specific to one institution (its name, brand,
// data) does not belong here; the institution card below is a placeholder that
// a deployment overrides with NEXT_PUBLIC_INSTITUTION_NAME.
//
// Not yet server-side: the charter is an institution parameter and should come
// from the core (TODO.md §9). Until it does, a deployment picks its default
// with NEXT_PUBLIC_CHARTER, and Admin (or `?charter=bank`) switches it in the
// browser for review.

export const CHARTER_IDS = ['credit_union', 'bank'];

export const CHARTERS = {
  credit_union: {
    id: 'credit_union',
    name: 'Credit union',
    institutionKind: 'credit union',
    defaultInstitution: { name: 'Pynthia Credit Union', detail: 'Narrow bank · NCUA', mark: 'P' },
    customer: 'member',
    customers: 'members',
    Customer: 'Member',
    Customers: 'Members',
    customerServices: 'Member Services',
    customerSince: 'Member since',
    // "Find a member" etc. read as `Find a ${customer}`.
    deposits: 'Member shares and deposits',
    depositsShort: 'shares',
    payout: 'dividends',
    products: {
      checking: 'Share draft',
      savings: 'Share savings',
      money_market: 'Money market shares',
      certificate: 'Share certificate',
      ira: 'IRA',
      keogh: 'Keogh',
    },
    // Share insurance: the NCUSIF, run by the NCUA. Same $250,000 standard
    // maximum and the same ownership categories as the FDIC.
    insurance: {
      insurer: 'NCUSIF',
      kind: 'share insurance',
      Kind: 'Share insurance',
      coverageNav: 'Share coverage',
      fund: 'National Credit Union Share Insurance Fund',
    },
    callReport: {
      label: 'Call Report (5300)',
      form: 'NCUA 5300',
      regulator: 'NCUA',
      built: true,
    },
  },
  bank: {
    id: 'bank',
    name: 'Bank',
    institutionKind: 'bank',
    defaultInstitution: { name: 'Demo Bank', detail: 'Bank charter · demo', mark: 'B' },
    customer: 'customer',
    customers: 'customers',
    Customer: 'Customer',
    Customers: 'Customers',
    customerServices: 'Customer Services',
    customerSince: 'Customer since',
    deposits: 'Customer deposits',
    depositsShort: 'deposits',
    payout: 'interest',
    products: {
      checking: 'Checking',
      savings: 'Savings',
      money_market: 'Money market',
      certificate: 'Certificate of deposit',
      ira: 'IRA',
      keogh: 'Keogh',
    },
    insurance: {
      insurer: 'FDIC',
      kind: 'deposit insurance',
      Kind: 'Deposit insurance',
      coverageNav: 'Deposit coverage',
      fund: 'Deposit Insurance Fund',
    },
    // FFIEC 051: domestic offices only, under $5 billion in total assets. A
    // larger bank files the 041, one with foreign offices the 031.
    callReport: {
      label: 'Call Report (FFIEC 051)',
      form: 'FFIEC 051',
      regulator: 'the FFIEC Central Data Repository',
      built: true,
    },
  },
};

export const DEFAULT_CHARTER = CHARTER_IDS.includes(process.env.NEXT_PUBLIC_CHARTER)
  ? process.env.NEXT_PUBLIC_CHARTER
  : 'credit_union';

export const STORAGE_KEY = 'cassandra.console.charter';

export function charterFor(id) {
  return CHARTERS[id] ?? CHARTERS[DEFAULT_CHARTER];
}

// The institution shown in the rail. A deployment names its own; otherwise
// the charter's placeholder.
export function institutionFor(charter) {
  const name = process.env.NEXT_PUBLIC_INSTITUTION_NAME;
  if (!name) return charter.defaultInstitution;
  return {
    name,
    detail: process.env.NEXT_PUBLIC_INSTITUTION_DETAIL || charter.name,
    mark: name.trim()[0]?.toUpperCase() ?? '·',
  };
}

// Product label for a canonical account_type (or a credit-union wire alias).
const ALIASES = { share_draft: 'checking', share: 'savings', share_certificate: 'certificate' };
export function productLabel(charter, accountType) {
  if (!accountType) return 'Unspecified product';
  const canonical = ALIASES[accountType] ?? accountType;
  return charter.products[canonical] ?? accountType;
}
