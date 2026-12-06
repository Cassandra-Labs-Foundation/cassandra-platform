// src/lib/filingFields.js
//
// What kind of box a Call Report code is, and what a keyed entry in it means.
// One rule for the screen, the schedule counts and the PDF, so a box the page
// counts as filled is always a box the PDF prints, and an entry that does not
// parse is flagged instead of counted.
//
//   money    a dollar amount (the default)
//   count    a number of accounts (the form's count codes)
//   percent  a ratio (RC-R's capital ratios), keyed as 5.25 for 5.25%
//   yesno    an indicator question, Yes or No
//   date     a date the form asks for (CCYYMMDD, or MMDD for a fiscal year-end)
//   code     a short code from a list the form gives (1, 2, 1a, 2b ...)
//   text     a description box (TEXTnnnn, TEnnnnnn)

/** An FFIEC text box (TEXTnnnn, or a numbered one, TE01nnnn), not an amount. */
export function isTextCode(code) {
  return /^(TEXT|TE\d\d)/.test(code ?? '');
}

export function fieldKind(form, code) {
  if (isTextCode(code)) return 'text';
  if (form?.countCodes?.has(code)) return 'count';
  return form?.kinds?.[code] ?? 'money';
}

const blank = (raw) => raw == null || String(raw).trim() === '';

/**
 * A keyed entry, read. Returns null for an empty box, { invalid: true } for
 * an entry that is not a value of this kind, else { value } where value is
 * cents (money), a number (count, percent), 'Yes'/'No' (yesno) or a string.
 */
export function readKeyed(kind, raw) {
  if (blank(raw)) return null;
  const s = String(raw).trim();
  if (kind === 'text') return { value: s };
  if (kind === 'date') {
    const d = s.replace(/[-/\s]/g, '');
    return /^(\d{4}|\d{8})$/.test(d) ? { value: d } : { invalid: true };
  }
  if (kind === 'code') return /^[0-9][0-9a-z]{0,3}$/i.test(s) ? { value: s } : { invalid: true };
  if (kind === 'yesno') {
    if (/^(y|yes|1|true)$/i.test(s)) return { value: 'Yes' };
    if (/^(n|no|0|false)$/i.test(s)) return { value: 'No' };
    return { invalid: true };
  }
  const cleaned = s.replace(/[$,\s%]/g, '');
  // A plain number, optionally negative or in parentheses: 1,234.56 or (12).
  const m = /^(\()?(-)?(\d+(?:\.\d*)?|\.\d+)(\))?$/.exec(cleaned);
  if (!m || (!!m[1] !== !!m[4])) return { invalid: true };
  const n = Number(m[3]) * (m[1] || m[2] ? -1 : 1);
  if (!Number.isFinite(n)) return { invalid: true };
  if (kind === 'money') return { value: Math.round(n * 100) };
  if (kind === 'count') return Number.isInteger(n) && n >= 0 ? { value: n } : { invalid: true };
  return { value: n }; // percent
}

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });

/** A read value as the form prints it. */
export function formatValue(kind, value) {
  if (value == null) return '';
  if (kind === 'money') return USD.format(value / 100);
  if (kind === 'count') return value.toLocaleString('en-US');
  if (kind === 'percent') return `${value}%`;
  return String(value);
}

/** What a kind of box asks for, said to the person keying it. */
export const KIND_HINT = {
  money: 'a dollar amount, like 1,234.56',
  count: 'a whole number',
  percent: 'a percentage, like 5.25',
  yesno: 'Yes or No',
  date: 'the date as the form asks (CCYYMMDD, or MMDD)',
  code: 'the code from the form’s list, like 1 or 2a',
  text: 'text',
};

/** How many of `codes` hold a valid keyed entry, and how many need fixing. */
export function countKeyed(form, codes, keyed, sourcedByCode = {}) {
  let valid = 0, invalid = 0;
  for (const c of codes) {
    if (c in sourcedByCode) continue;
    const r = readKeyed(fieldKind(form, c), keyed[c]);
    if (!r) continue;
    if (r.invalid) invalid += 1; else valid += 1;
  }
  return { valid, invalid };
}
