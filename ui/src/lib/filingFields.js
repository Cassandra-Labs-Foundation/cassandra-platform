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
//   date:F   a date in the form's layout F (CCYYMMDD, or MMDD for a fiscal year-end)
//   choice:a|b  one code from the list the form gives (1 or 2; 1a, 2b ...)
//   digits:N a number that identifies something, at most N digits (an FDIC certificate number)
//   yesonly  "enter 1 for Yes; leave blank for No": Yes, or an empty box
//   text     a description box (TEXTnnnn, TEnnnnnn); text:N when the form caps it at N characters

/** A line's label as the form prints it: its item number first ("5.a. Residential ..."). */
export function lineLabel(ln) {
  return ln?.item ? `${ln.item} ${ln.label}` : ln?.label ?? '';
}

/** An FFIEC text box (TEXTnnnn, or a numbered one, TE01nnnn), not an amount. */
export function isTextCode(code) {
  return /^(TEXT|TE\d\d)/.test(code ?? '');
}

export function fieldKind(form, code) {
  // A text box is 'text', or 'text:N' where the form caps its length.
  if (isTextCode(code)) return form?.kinds?.[code]?.startsWith('text') ? form.kinds[code] : 'text';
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
  if (kind.startsWith('text')) {
    const max = Number(kind.split(':')[1]);
    return max && Array.from(s).length > max ? { invalid: true } : { value: s };
  }
  if (kind.startsWith('date:')) {
    const d = s.replace(/[-/\s]/g, '');
    const layout = kind.slice(5);
    if (d.length !== layout.length || !/^\d+$/.test(d)) return { invalid: true };
    const y = layout === 'CCYYMMDD' ? Number(d.slice(0, 4)) : 2000; // a leap year, so 0229 passes as MMDD
    const m = Number(d.slice(-4, -2)), day = Number(d.slice(-2));
    const dt = new Date(Date.UTC(y, m - 1, day));
    const real = m >= 1 && m <= 12 && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === day && (layout !== 'CCYYMMDD' || y >= 1900);
    return real ? { value: d } : { invalid: true };
  }
  if (kind.startsWith('choice:')) {
    const options = kind.slice(7).split('|');
    const hit = options.find((o) => o.toLowerCase() === s.toLowerCase());
    return hit ? { value: hit } : { invalid: true };
  }
  if (kind.startsWith('digits')) {
    // digits:N: at most N digits, the boxes the form prints for it.
    const max = Number(kind.split(':')[1]) || 10;
    return new RegExp(`^\\d{1,${max}}$`).test(s) ? { value: s } : { invalid: true };
  }
  if (kind === 'yesonly') {
    // "Enter 1 for Yes; leave blank for No": No is an empty box, not an answer.
    return /^(y|yes|1|true)$/i.test(s) ? { value: 'Yes' } : { invalid: true };
  }
  if (kind === 'yesno') {
    if (/^(y|yes|1|true)$/i.test(s)) return { value: 'Yes' };
    if (/^(n|no|0|false)$/i.test(s)) return { value: 'No' };
    return { invalid: true };
  }
  // A plain number, optionally negative or in parentheses: 1,234.56, -12,
  // (12), $1,000. Commas only between groups of three; no inner spaces; a
  // percent sign only in a percentage box. "12%" in a dollar box, or "1 2",
  // is a typing mistake, not 12.
  // A count is a whole number of things: digits, with commas between groups
  // of three, and nothing else (no sign, no decimals, no dollar sign).
  if (kind === 'count') {
    if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)$/.test(s)) return { invalid: true };
    const n = Number(s.replace(/,/g, ''));
    return Number.isSafeInteger(n) ? { value: n } : { invalid: true };
  }
  const unit = kind === 'percent' ? s.replace(/\s*%$/, '') : s.replace(/^\$\s*/, '').replace(/^(-|\()\$/, '$1');
  const m = /^(\()?(-)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)(\))?$/.exec(unit);
  if (!m || (!!m[1] !== !!m[4]) || (m[1] && m[2])) return { invalid: true };
  const n = Number(m[3].replace(/,/g, '')) * (m[1] || m[2] ? -1 : 1);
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
export function kindHint(kind) {
  if (kind.startsWith('date:')) return `a date as ${kind.slice(5)}`;
  if (kind.startsWith('choice:')) return `one of ${kind.slice(7).split('|').join(', ')}`;
  if (kind.startsWith('digits:')) return `up to ${kind.slice(7)} digits`;
  if (kind.startsWith('text:')) return `text of at most ${kind.slice(5)} characters`;
  return KIND_HINT[kind] ?? 'a value';
}

export const KIND_HINT = {
  money: 'a dollar amount, like 1,234.56',
  count: 'a whole number',
  percent: 'a percentage, like 5.25',
  yesno: 'Yes or No',
  digits: 'digits only',
  yesonly: 'Yes, or leave blank for No',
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

/**
 * Which quarters a form instruction asks for, read from its words: "in the
 * December report only" (Q4), "in the June and December reports only" (Q2,
 * Q4), "with the March Report of Condition" (Q1). Null when it says nothing
 * about frequency ("to be completed by banks with ..."), which is a condition
 * on the bank, not on the quarter, and is left to the preparer.
 */
export function noteQuarters(note) {
  if (!note) return null;
  // A general rule the same note then overrides ("each quarter ..., unless
  // otherwise noted. Items 1.a ... December report only") gives way to it.
  const specific = note.replace(/[^.]*unless otherwise noted\.?/gi, '');
  const text = /\S/.test(specific) ? specific : note;
  // "in the June and December reports only", "with the June and December
  // reports"; "in the December report only", "with the December report".
  const semi = /June and December reports?/i.test(text);
  const rest = text.replace(/June and December reports?/gi, '');
  const found = [
    semi && [2, 4],
    /December report\b/i.test(rest) && [4],
    /March Report of Condition|March report only/i.test(rest) && [1],
    /quarterly|each quarter/i.test(rest) && [1, 2, 3, 4],
  ].filter(Boolean);
  // An instruction that names two frequencies (1.a-1.f semiannual, 1.g
  // quarterly) applies one way to some items and another to the rest; it is
  // left for the preparer to read rather than marked one way.
  return found.length === 1 ? found[0] : null;
}

/**
 * Where the draft's filled boxes come from, each box counted once across the
 * form: read from the core, set to zero by a mapping rule, or keyed (accepted
 * entries only). The page's summary and the PDF cover both read this.
 */
export function boxSources(form, { sourcedByCode = {}, keyed = {} } = {}) {
  const codes = [...new Set(form.schedules.flatMap((s) => form.sectionsFor(s.id)
    .flatMap((sec) => sec.lines.flatMap((l) => (l.codes || []).filter(Boolean)))))];
  const inCore = codes.filter((c) => c in sourcedByCode);
  const byRule = inCore.filter((c) => form.zeroByRule?.has(c)).length;
  const { valid } = countKeyed(form, codes, keyed, sourcedByCode);
  return { live: inCore.length - byRule, byRule, keyed: valid };
}

/** "N from the core · N zero by rule · N keyed", leaving out the zeros. */
export function describeSources({ live, byRule, keyed }) {
  const parts = [live && `${live} from the core`, byRule && `${byRule} zero by rule`, keyed && `${keyed} keyed`].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'none';
}
