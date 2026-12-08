// The Call Report — the full form, as a downloadable PDF.
//
// Draws whichever form it is given: the NCUA 5300 (FORM_5300, the default) or
// the FFIEC 051 (FORM_051). Renders every subsection from its transcribed shell with
// the same value rule the screen uses: a cell the core sources shows a live
// figure, a cell the user keyed shows that, and everything else is blank — never
// a fabricated zero. Single-amount sections render as Code · Account · Amount;
// wide matrices (delinquency, RBC risk weights) render each line's account codes
// compactly beneath its label, so every code is present without a 15-column
// table that no letter-size page could hold.
//
// This is NOT the government's fillable form (that PDF has no form fields at
// all) — it is our own faithful rendering, and it is a DRAFT working copy: NCUA
// accepts 5300s only through CUOnline, and the FFIEC takes Call Reports through
// its Central Data Repository. pdf-lib is imported on demand.
import { FORM_5300 } from './ncua5300Form';
import { boxSources, describeSources, fieldKind, formatValue, isTextCode, lineLabel, noteQuarters, readKeyed } from './filingFields';

export { isTextCode };


function longDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
function quarterLabel(q) {
  const m = /^(\d{4})-Q(\d)$/.exec(q ?? '');
  return m ? `Q${m[2]} ${m[1]}` : (q ?? '');
}

// Standard-14 fonts are WinAnsi-only; normalise to what they can draw.
// Letters whose stroke is not an accent, so no decomposition removes it.
const STROKED = { 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd', 'Ħ': 'H', 'ħ': 'h', 'ı': 'i', 'Ŧ': 'T', 'ŧ': 't' };
function ascii(s) {
  return String(s ?? '')
    .replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≈/g, '~').replace(/×/g, 'x')
    .replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/→/g, '->').replace(/…/g, '...').replace(/[•·]/g, '-').replace(/ /g, ' ')
    // Latin-1 letters (é, ñ, ü ...) are in WinAnsi and print as typed. Other
    // accented letters lose only their accent (ł stays l, ő becomes o);
    // anything left that the font cannot draw prints as '?', never dropped.
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff€]/g, (ch) => {
      const base = (STROKED[ch] ?? ch).normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      return /^[\x20-\x7e\xa0-\xff]+$/.test(base) ? base : '?';
    });
}

/**
 * Build the full-form PDF bytes. Pure (no browser globals) so it can be tested
 * outside a headless browser — the layout is where bugs hide.
 */
export async function buildFilingPdfBytes({
  form = FORM_5300,
  period, instanceId, institution = 'Pynthia Banking',
  sourcedByCode = {}, keyed = {}, generatedAt = new Date(),
  // When the core figures were read; printed beside the generation time.
  sourcedAt = null,
  // { regular, bold }: TrueType bytes of a Unicode font (Noto Sans, from
  // /fonts). With them, every letter prints as keyed (Ł, ę, ễ, ș); without,
  // the standard WinAnsi fonts are used and other letters are transliterated.
  fonts = null,
} = {}) {
  const { schedules, sectionsFor, subsectionStatus, stateMeta, formReadiness } = form;
  // A live figure is money or a count; a keyed one is read by its box's kind,
  // the same rule the page counts with. An entry that does not read is printed
  // as needing a fix, never dropped.
  // Every filled figure names its source, so the PDF holds up printed in black.
  const markOf = (code, v) => (v.invalid ? '' : v.byRule ? ' (by rule)' : v.live ? ' (core)' : ' (keyed)');
  const shown = (code, v) => (v.invalid ? `NOT VALID: ${v.raw}` : formatValue(fieldKind(form, code), v.value));
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

  const doc = await PDFDocument.create();
  doc.setTitle(`${form.pdf.title} — ${quarterLabel(period?.quarter)} — ${institution}`);
  doc.setAuthor(institution);
  doc.setSubject(form.pdf.subject);
  doc.setCreator('Pynthia Banking · Call Report');

  let font, bold;
  const unicode = !!(fonts?.regular && fonts?.bold);
  if (unicode) {
    const fontkit = (await import('@pdf-lib/fontkit')).default;
    doc.registerFontkit(fontkit);
    font = await doc.embedFont(fonts.regular, { subset: true });
    bold = await doc.embedFont(fonts.bold, { subset: true });
  } else {
    font = await doc.embedFont(StandardFonts.Helvetica);
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  }
  const mono = await doc.embedFont(StandardFonts.Courier);
  // What a font can draw: the standard fonts take the WinAnsi subset; an
  // embedded font takes every character it has a glyph for, and prints '?'
  // for one it lacks rather than failing the whole PDF.
  const glyphs = new Map();
  const txt = (s, f) => {
    if (!unicode || f === mono) return ascii(s);
    if (!glyphs.has(f)) glyphs.set(f, new Set(f.getCharacterSet()));
    const have = glyphs.get(f);
    return Array.from(String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''))
      .map((ch) => (have.has(ch.codePointAt(0)) || ch === '\n' || ch === '\t' ? ch : '?')).join('');
  };

  const ink = rgb(0.106, 0.114, 0.137);
  const muted = rgb(0.42, 0.447, 0.502);
  const faint = rgb(0.61, 0.639, 0.686);
  const accent = rgb(0.31, 0.275, 0.898);
  const green = rgb(0.02, 0.5, 0.32);
  const hair = rgb(0.898, 0.906, 0.922);
  const band = rgb(0.965, 0.969, 0.98);
  const amberBg = rgb(1, 0.973, 0.914);
  const amberInk = rgb(0.573, 0.4, 0.05);

  const W = 612, H = 792, ML = 54, MR = 54, MT = 52, MB = 52;
  const RIGHT = W - MR, AMT_X = RIGHT, CODE_X = ML, LABEL_X = ML + 52;

  let page = doc.addPage([W, H]);
  const pages = [page];
  let y = H - MT;

  const widthOf = (s, f, size) => f.widthOfTextAtSize(txt(s, f), size);
  const draw = (s, x, size, f, color) => page.drawText(txt(s, f), { x, y, size, font: f, color });
  const drawAt = (s, x, yy, size, f, color) => page.drawText(txt(s, f), { x, y: yy, size, font: f, color });
  const right = (s, xr, size, f, color) => page.drawText(txt(s, f), { x: xr - widthOf(s, f, size), y, size, font: f, color });
  const line = (x1, x2, yy, color = hair, t = 0.75) => page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: t, color });
  const rect = (x, yy, w, h, color) => page.drawRectangle({ x, y: yy, width: w, height: h, color });
  const down = (dy) => { y -= dy; };
  const newPageIfNeeded = (need) => {
    if (y - need < MB) { page = doc.addPage([W, H]); pages.push(page); y = H - MT; return true; }
    return false;
  };
  const wrap = (s, f, size, maxW) => {
    // A word wider than the line (a long URL, a run with no spaces) is cut
    // into pieces that fit, so nothing runs off the page.
    const words = [];
    for (const w0 of txt(s, f).split(/\s+/)) {
      let w = w0;
      while (w && f.widthOfTextAtSize(w, size) > maxW) {
        let n = w.length - 1;
        while (n > 1 && f.widthOfTextAtSize(w.slice(0, n), size) > maxW) n -= 1;
        words.push(w.slice(0, n)); w = w.slice(n);
      }
      if (w) words.push(w);
    }
    const out = []; let cur = '';
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (f.widthOfTextAtSize(t, size) > maxW && cur) { out.push(cur); cur = w; } else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  };

  const valueFor = (code) => {
    if (!code) return null;
    if (code in sourcedByCode) {
      return form.zeroByRule?.has(code)
        ? { value: sourcedByCode[code], live: false, byRule: true }
        : { value: sourcedByCode[code], live: true };
    }
    const r = readKeyed(fieldKind(form, code), keyed[code]);
    if (!r) return null;
    return r.invalid ? { invalid: true, raw: Array.from(String(keyed[code])).slice(0, 40).join(""), live: false } : { value: r.value, live: false };
  };

  const ctx = { sourcedByCode, keyed };

  // ── header ──────────────────────────────────────────────────────────────
  rect(0, H - 6, W, 6, accent);
  draw(institution, ML, 17, bold, ink);
  down(20);
  draw(form.heading.replace(' · ', '  ·  '), ML, 10.5, font, muted);

  let my = H - MT;
  const metaRight = (labelStr, valStr, color = ink) => {
    const size = 9, gap = 6, vW = widthOf(valStr, bold, size);
    drawAt(valStr, RIGHT - vW, my, size, bold, color);
    drawAt(labelStr, RIGHT - vW - gap - widthOf(labelStr, font, size), my, size, font, faint);
    my -= 13;
  };
  metaRight('Reporting period', `${quarterLabel(period?.quarter)} · ${period?.closed ? 'closed' : 'in progress'}`);
  metaRight('Period ends', longDate(period?.asOf));
  metaRight('Filing due', longDate(period?.dueAt));
  if (instanceId) metaRight('Instance', String(instanceId), muted);

  down(20);
  const chip = 'PARTIAL DRAFT · NOT READY TO FILE';
  const chipW = widthOf(chip, bold, 8.5) + 16;
  rect(ML, y - 3, chipW, 16, amberBg);
  drawAt(chip, ML + 8, y + 1, 8.5, bold, amberInk);
  down(22);
  line(ML, RIGHT, y, hair, 1);
  down(15);

  const fr = formReadiness(ctx);
  for (const ln of wrap(
    `${form.edition}. ${fr.total} ${form.scheduleNoun.toLowerCase()} · ${fr.applicable} ${form.appliesTo} · `
    + `${fr.withData} with data (filled boxes: ${describeSources(boxSources(form, ctx))}) · `
    + [fr.conditional ? `${fr.conditional} ${fr.conditional === 1 ? 'depends' : 'depend'} on ${form.conditionalOn ?? 'the bank'}` : '', fr.notRequired || !fr.conditional ? `${fr.notRequired} not required` : ''].filter(Boolean).join(' · ') + '.',
    font, 9, RIGHT - ML,
  )) { draw(ln, ML, 9, font, muted); down(12); }
  for (const ln of wrap(
    'Each filled figure is marked "(core)" if read from the core (in green on a single-amount line) or "(keyed)" if the preparer keyed it; keyed text may differ from what was typed (spacing collapsed; a letter these fonts lack prints plainer or as ?), so check it on the console page; an entry that was not accepted prints as NOT VALID with its first 40 characters; a box with no figure prints a dash or its code alone — unknown, not zero.'
    + (sourcedAt && form.zeroRule ? ` A figure marked "(by rule)" is not read from the core. ${form.zeroRule.replace(/ Not read from the core\.$/, '')}` : '')
    + (sourcedAt ? ` Core figures read ${new Date(sourcedAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.` : ' No core figures are included.')
    + (form.amountsNote ? ` ${form.amountsNote}` : ''),
    font, 8.5, RIGHT - ML,
  )) { draw(ln, ML, 8.5, font, faint); down(11); }
  down(8);

  // ── per-subsection rendering ──────────────────────────────────────────────

  const toneColor = { good: green, info: accent, muted: faint };

  const subsectionHeader = (sched, first) => {
    const st = subsectionStatus(sched, ctx);
    if (!first) { newPageIfNeeded(70); down(6); } else { newPageIfNeeded(70); }
    const titleStr = form.scheduleLabel(sched);
    const meta = stateMeta[st.state] ?? stateMeta.empty;
    // The title wraps short of the status label, so a long schedule name
    // never runs under it.
    right(meta.label, RIGHT, 9, bold, toneColor[meta.tone] ?? muted);
    const titleW = RIGHT - ML - widthOf(meta.label, bold, 9) - 16;
    for (const ln of wrap(titleStr, bold, 13, titleW)) { draw(ln, ML, 13, bold, ink); down(15); }
    for (const ln of wrap(`When: ${sched.when}`, font, 8.5, RIGHT - ML)) { draw(ln, ML, 8.5, font, muted); down(11); }
    // A schedule whose applicability turns on the preparer's figures (5300 H
    // and I) prints the decision the page shows, not just the rule.
    if (st.gate) {
      for (const ln of wrap(`Applicability: ${st.gate.title}. ${st.gate.body}`, bold, 8.5, RIGHT - ML)) { draw(ln, ML, 8.5, bold, ink); down(11); }
    }
    line(ML, RIGHT, y + 2, hair, 0.75);
    down(12);
  };

  const singleColLine = (ln) => {
    const code = (ln.codes || [])[0] || null;
    const isTotal = !!ln.total;
    const v = valueFor(code);
    const indent = LABEL_X + (ln.level || 0) * 12;
    const labelFont = isTotal ? bold : font;
    const maxLabelW = AMT_X - indent - 92;
    const labelLines = wrap(lineLabel(ln), labelFont, 9.5, maxLabelW);
    const valueStr = code && v ? `${shown(code, v)}${markOf(code, v)}` : null;
    const valueColor = v?.invalid ? amberInk : v?.live ? green : ink;
    // A value too long for the amount column (a narrative, a long name) is
    // printed in full below the label, wrapped, instead of being cut off.
    const long = valueStr != null && widthOf(valueStr, font, 9.5) > 88;
    const valueLines = long ? wrap(valueStr, font, 9.5, RIGHT - (indent + 12)) : [];
    // The whole line (code, every label line, value) goes on one page, so a
    // code is never left behind at the foot of the previous page.
    newPageIfNeeded(12 * (labelLines.length + valueLines.length) + (isTotal ? 10 : 4));
    if (isTotal) { down(2); line(ML, RIGHT, y + 11, hair, 0.6); }
    if (code) draw(code, CODE_X, code.length > 6 ? 6.5 : 8, mono, isTotal ? ink : faint);
    draw(labelLines[0] ?? '', indent, 9.5, labelFont, isTotal ? ink : (code ? ink : muted));
    if (code) {
      if (valueStr != null && !long) right(valueStr, AMT_X, 9.5, isTotal ? bold : font, valueColor);
      else if (valueStr == null) right('—', AMT_X, 9.5, font, faint);
    }
    for (const more of labelLines.slice(1)) { down(12); draw(more, indent, 9.5, labelFont, isTotal ? ink : (code ? ink : muted)); }
    for (const vl of valueLines) { down(12); draw(vl, indent + 12, 9.5, font, valueColor); }
    down(isTotal ? 16 : 14);
  };

  // The form's instruction on when (or by whom) the lines below it are
  // completed, with whether this report's quarter is one it names.
  const formNote = (note) => {
    const qs = noteQuarters(note);
    const q = Number(String(period?.quarter ?? '').slice(-1));
    const tag = qs && q ? (qs.includes(q) ? `Due in ${quarterLabel(period.quarter)}. ` : `Not due in ${quarterLabel(period.quarter)}. `) : '';
    const lines = wrap(`${tag}Form instruction: ${note}`, font, 8, RIGHT - LABEL_X);
    newPageIfNeeded(10 * lines.length + 30);
    down(2);
    for (const l of lines) { draw(l, LABEL_X, 8, font, muted); down(10); }
    down(3);
  };

  const multiColLine = (ln, columns) => {
    const isTotal = !!ln.total;
    const indent = LABEL_X - 40 + (ln.level || 0) * 12;
    const labelLines = wrap(lineLabel(ln), isTotal ? bold : font, 9.5, RIGHT - indent);
    // Compact token line of every non-null code, with value if filled.
    const tokens = [];
    (ln.codes || []).forEach((code, i) => {
      if (!code) return;
      const v = valueFor(code);
      const col = columns[i] ? `${columns[i]}:` : '';
      tokens.push(v ? `${col}${code}=${shown(code, v)}${markOf(code, v)}` : `${col}${code}`);
    });
    const tokenLines = tokens.length ? wrap(tokens.join('   '), mono, 7, RIGHT - (indent + 12)) : [];
    // The label and every one of its codes go on one page: a row is never
    // split, so no code sits on a page apart from the line it belongs to.
    newPageIfNeeded(12 * labelLines.length + 10 * tokenLines.length + 3);
    for (const lbl of labelLines) {
      draw(lbl, indent, 9.5, isTotal ? bold : font, ink);
      down(12);
    }
    for (const lnw of tokenLines) {
      draw(lnw, indent + 12, 7, mono, faint);
      down(10);
    }
    down(3);
  };

  schedules.forEach((sched, si) => {
    subsectionHeader(sched, si === 0);
    const sections = sectionsFor(sched.id);
    for (const sec of sections) {
      const columns = sec.columns && sec.columns.length ? sec.columns : ['Amount'];
      const multi = columns.length > 1;
      newPageIfNeeded(30);
      // section title band
      rect(ML, y - 5, RIGHT - ML, 16, band);
      const secLabel = (sec.n != null ? `§${sec.n}  ` : '') + sec.title;
      drawAt(secLabel, ML + 6, y, 8.5, bold, ink);
      down(20);
      if (!multi) {
        draw('CODE', CODE_X, 6.5, bold, faint);
        draw('ACCOUNT', LABEL_X, 6.5, bold, faint);
        right(columns[0] || 'AMOUNT', AMT_X, 6.5, bold, faint);
        down(10);
      }
      for (const ln of sec.lines) {
        if (ln.note) formNote(ln.note);
        if (multi) multiColLine(ln, columns);
        else singleColLine(ln);
      }
      down(6);
    }
  });

  // ── footers ───────────────────────────────────────────────────────────────
  const stampedAt = generatedAt.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: ML, y: MB - 8 }, end: { x: RIGHT, y: MB - 8 }, thickness: 0.75, color: hair });
    p.drawText(txt(`${institution} · Call Report · Generated ${stampedAt} · ${form.pdf.footer}`, font), { x: ML, y: MB - 20, size: 7.5, font, color: faint });
    const pageStr = `Page ${i + 1} of ${pages.length}`;
    p.drawText(txt(pageStr, font), { x: RIGHT - font.widthOfTextAtSize(txt(pageStr, font), 7.5), y: MB - 20, size: 7.5, font, color: faint });
  });

  return doc.save();
}

/** Build the PDF and hand the browser a download. */
export async function downloadFilingPdf(opts = {}) {
  // Noto Sans (SIL OFL, public/fonts) so names print as keyed. If it cannot
  // be fetched, the PDF still builds with the standard fonts.
  let fonts = opts.fonts ?? null;
  if (!fonts) {
    try {
      const get = async (f) => { const r = await fetch(`/fonts/${f}`); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
      const [regular, bold] = await Promise.all([get('NotoSans-Regular.ttf'), get('NotoSans-Bold.ttf')]);
      fonts = { regular, bold };
    } catch { fonts = null; }
  }
  const bytes = await buildFilingPdfBytes({ ...opts, fonts });
  const { period, institution = 'Pynthia Banking', form = FORM_5300 } = opts;
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${form.pdf.filePrefix}-${period?.quarter ?? 'draft'}-${institution.replace(/\s+/g, '-')}-draft.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
