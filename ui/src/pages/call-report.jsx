// src/pages/call-report.jsx
//
// The quarterly Call Report as a working filing surface. The charter picks the
// form: a credit union files the NCUA 5300 (all 11 subsections, from
// lib/ncua5300Shell), a bank the FFIEC 051 (all 20 schedules, from
// lib/ffiec051Shell). Both are rendered as real form pages you navigate
// between, from one workspace driven by the form's descriptor (FORM_5300,
// FORM_051).
//
// Three honesty rules, one per level, all intact:
//   · Value level — a cell the core can source shows a live figure, read-only;
//                   every other cell is a blank a person keys. Nothing invented.
//   · Schedule level — a schedule with no source stays present and says what it
//                      needs; H and I say "not required" (under $500M), which is
//                      a different thing from missing.
//   · Filing level — this is a DRAFT working copy. NCUA filing is CUOnline only;
//                    the FFIEC's is the Central Data Repository.
//
// Keyed figures persist locally per quarter (lib/useFormValues); the live core
// reading always wins over a keyed value, so each number has exactly one source.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, Activity, Download, RefreshCw, Check,
  FileSpreadsheet, Landmark, Coins, Layers, CircleSlash, Circle, Info,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { AttentionList, Banner, Panel, Pill, SourceTag, buttonClass } from '../components/ui/Console';
import { TabRow } from '../components/coverage/CoverageParts';
import { useCharter } from '../lib/context/CharterContext';
import { fetch5300Inputs, formatCents, formatWhen } from '../lib/api';
import { LiveBadge, LiveValue } from '../components/live/Live';
import { useLiveCore } from '../lib/useLiveCore';
import { filingPeriod } from '../lib/ncua5300';
import { FORM_5300 } from '../lib/ncua5300Form';
import { FORM_051 } from '../lib/ffiec051Form';
import { useFormValues } from '../lib/useFormValues';
import { downloadFilingPdf } from '../lib/ncua5300Pdf';
import { countKeyed, fieldKind, kindHint, lineLabel, noteQuarters, readKeyed, boxSources, describeSources } from '../lib/filingFields';

const PREFS_KEY = 'callReport.myView.v1';
const INSTANCE_KEY = 'callReport.lastInstance.v1';
// A first read from the server's cache older than this is followed by a fresh one.
const FRESH_MS = 15_000;

function formatDay(iso) {
  if (!iso) return '—';
  const at = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(at.getTime())) return '—';
  return at.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

const GROUP_ICON = {
  'Financial Statements': FileSpreadsheet,
  'Loan Information': Landmark,
  'Cash & Investments': Coins,
  'Other Schedules': Layers,
  'Report of Income': FileSpreadsheet,
  'Report of Condition': Landmark,
  'Insurance & Capital': Coins,
};

// The form each charter files. A charter missing here gets the "not built" panel.
const FORMS = { credit_union: FORM_5300, bank: FORM_051 };

const TILES = [
  { id: 'fbo', label: 'FBO position' },
  { id: 'shares', label: 'Deposits by type' },
  { id: 'settled', label: 'Settled volume (daily)' },
  { id: 'alerts', label: 'CTR & structuring alerts' },
  { id: 'accounts', label: 'Account counts' },
];
const NO_SOURCE = Object.freeze({});
const DEFAULT_PREFS = { fbo: true, shares: true, settled: true, alerts: true, accounts: false };

// The charter decides the form. If a charter's form is not built, the page says
// so rather than showing another charter's lines.
export default function CallReport() {
  const { charter, charterId, resolved } = useCharter();
  if (!resolved) {
    return (
      <MainLayout title="Call Report" subtitle="Loading…">
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <div className="animate-spin inline-block w-6 h-6 border-2 border-accent border-t-transparent rounded-full mb-2" />
        </div>
      </MainLayout>
    );
  }
  const form = FORMS[charterId];
  if (charter.callReport.built && form) return <CallReportWorkspace key={form.id} form={form} />;
  return (
    <MainLayout title={charter.callReport.label} subtitle="Not built for this charter">
      <div className="bg-white rounded-lg border border-slate-200 p-6 max-w-2xl">
        <h2 className="text-lg font-semibold text-slate-800 mb-2">
          The {charter.callReport.form} Call Report is not built yet
        </h2>
        <p className="text-sm text-slate-600 mb-2">
          This console is set to the {charter.name.toLowerCase()} charter. A {charter.institutionKind} files
          the {charter.callReport.form} with {charter.callReport.regulator}, and that form has not been
          transcribed yet, so no draft is shown here.
        </p>
      </div>
    </MainLayout>
  );
}

function CallReportWorkspace({ form }) {
  const { institution, t } = useCharter();
  const [tab, setTab] = useState('filing');
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PREFS_KEY);
      if (saved) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(saved) });
    } catch { /* corrupt pref must not take the page down */ }
  }, []);

  const toggle = (id) => {
    setPrefs((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  };

  // The first read may come from the server's cache (a few seconds to a few
  // minutes old) so the page opens at once; a stale one is then replaced by a
  // fresh read. A Refresh, or the ledger moving, always reads fresh.
  const load = useCallback(async (isPoll, fresh = isPoll) => {
    if (isPoll) setIsRefreshing(true);
    try {
      let next = await fetch5300Inputs({ fresh });
      // The instance comes from the report read, which can fail on its own
      // while the accounts load. Without it the drafts would open under a
      // different key, so fall back to the instance last read here.
      if (!next?.instanceId) {
        let remembered = null;
        try { remembered = window.localStorage.getItem(INSTANCE_KEY); } catch { /* private mode */ }
        if (remembered) next = { ...next, instanceId: remembered };
      }
      setData(next);
      setError('');
      // The draft is keyed by instance; remember it so a later failed read
      // still opens the same draft.
      if (next?.instanceId) { try { window.localStorage.setItem(INSTANCE_KEY, next.instanceId); } catch { /* private mode */ } }
    } catch (err) {
      console.error('Error loading 5300 inputs:', err);
      setError(err.message);
      // A failed refresh must not leave the last read standing as live
      // figures: keep it for My view's context, but fill nothing from it.
      setData((prev) => (prev ? { ...prev, readFailed: true } : prev));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => { load(false); }, [load]);
  // A cached first read older than FRESH_MS is followed by a fresh one.
  useEffect(() => {
    if (!data?.readAt || data.readFailed || data.fresh) return;
    if (Date.now() - Date.parse(data.readAt) > FRESH_MS) load(true, true);
  }, [data, load]);

  const { live, polledAt, lastAdvanceAt, error: liveError } = useLiveCore({
    onAdvance: () => load(true),
  });

  // When the read fails the drafts are still on this device: open them, with
  // nothing live and every line keyable, under the instance last read here.
  const fallback = useMemo(() => {
    if (data || !error) return null;
    let instanceId = null;
    try { instanceId = window.localStorage.getItem(INSTANCE_KEY); } catch { /* private mode */ }
    return { instanceId, accounts: [], history: [], truncated: true, unreadable: true };
  }, [data, error]);

  const merged = useMemo(
    () =>
      !data ? fallback : data && live
        ? { ...data, fboPositionCents: live.fboCents, lastSeq: live.seq, updatedAt: live.eventAt, history: live.history.length ? live.history : data.history, stale: live.stale }
        : data,
    [data, live, fallback],
  );

  // Live figures only from a complete read: a capped account list would file
  // a subset as if it were the whole book.
  const liveSourced = useMemo(
    () => (merged && !merged.truncated && !merged.readFailed ? form.computeSourced({ accounts: merged.accounts }) : {}),
    [merged, form],
  );

  // The open quarter, and the one before it, which is still inside its filing
  // window for the first month of the next quarter. The core keeps no balance
  // history, so a closed quarter's figures are keyed: today's balances are not
  // its quarter-end balances.
  const periods = useMemo(() => {
    const now = new Date();
    const opts = { rollWeekend: !!form.dueRollsWeekend };
    const current = filingPeriod(now, opts);
    const q = Math.floor(now.getUTCMonth() / 3);
    const previous = filingPeriod(new Date(Date.UTC(now.getUTCFullYear(), q * 3 - 2, 15)), opts);
    return { current, previous };
  }, [form]);
  const [periodKey, setPeriodKey] = useState('current');
  const period = periodKey === 'current' ? periods.current : { ...periods.previous, closed: true };
  const isOpenPeriod = periodKey === 'current';
  const sourcedByCode = isOpenPeriod ? liveSourced : NO_SOURCE;

  const lead = `${t.callReport.form} · ${period.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1')} · ${institution.name}`;
  const subtitle = isOpenPeriod && (error || merged?.truncated)
    ? `${lead} · the core could not be read in full, so nothing is filled live`
    : isOpenPeriod
    ? `${lead} · figures as of ${data?.readAt ? formatWhen(data.readAt) : '—'}`
    : `${lead} · closed, keyed figures only`;

  const handleDownloadPdf = useCallback(async (keyed) => {
    setPdfBusy(true);
    setPdfError('');
    try {
      await downloadFilingPdf({
        form,
        period,
        instanceId: merged?.instanceId,
        institution: institution.name,
        sourcedByCode,
        keyed,
        generatedAt: new Date(),
        sourcedAt: Object.keys(sourcedByCode).length ? merged?.readAt : null,
      });
    } catch (err) {
      console.error('PDF export failed:', err);
      setPdfError(err.message || 'Could not build the PDF.');
    } finally {
      setPdfBusy(false);
    }
  }, [form, period, merged, sourcedByCode, institution.name]);

  return (
    <MainLayout
      eyebrow="Reporting / Call Report"
      title="Call Report"
      subtitle={subtitle}
      actions={
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-sm text-slate-500">
            Quarter
            <select
              value={periodKey}
              onChange={(e) => setPeriodKey(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700"
            >
              <option value="current">{periods.current.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1')} (open)</option>
              <option value="previous">{periods.previous.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1')} (closed)</option>
            </select>
          </label>
          <LiveBadge live={live} polledAt={polledAt} lastAdvanceAt={lastAdvanceAt} error={liveError} />
          <button
            onClick={() => load(true)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      }
    >
      <div className="mb-6">
        <TabRow label="Call Report view" tabs={[{ id: 'filing', label: 'Filing' }, { id: 'myview', label: 'My view' }]} value={tab} onChange={setTab} />
      </div>

      {error && (
        <Banner tone="bad" className="mb-4" title="Could not load the call report">{error}</Banner>
      )}

      {merged?.truncated && !merged.unreadable && (
        <Banner tone="bad" className="mb-4" title="The account read was cut short">
          <p>
            The core returned more accounts than this page reads, or stopped paging before the end, so no figure is filled from it: a part of the book would
            file as if it were all of it. Every line is keyable.
          </p>
        </Banner>
      )}

      {!isOpenPeriod && merged && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4 text-sm text-amber-900">
          {period.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1')} has closed. The core keeps no balance history, so its
          quarter-end figures cannot be read today; every line of this draft is keyed. Live figures fill only the open quarter.
        </div>
      )}

      {isLoading ? (
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <div className="animate-spin inline-block w-6 h-6 border-2 border-accent border-t-transparent rounded-full mb-2" />
          <div className="text-slate-500 text-sm">Loading call report…</div>
        </div>
      ) : !merged ? null : tab === 'filing' ? (
        <FilingWorkspace
          key={period.quarter}
          form={form}
          terms={t}
          data={merged}
          period={period}
          sourcedByCode={sourcedByCode}
          onDownloadPdf={handleDownloadPdf}
          pdfBusy={pdfBusy}
          pdfError={pdfError}
        />
      ) : (
        <MyViewTab
          form={form}
          data={merged}
          sourcedByCode={liveSourced}
          prefs={prefs}
          toggle={toggle}
          note={merged.unreadable
            ? 'The core could not be read, so there is nothing live to show.'
            : merged.readFailed
              ? `The last refresh failed. Every count and balance here is from the read before it, ${formatWhen(merged.readAt)}, and may be out of date.`
              : !isOpenPeriod
              ? `My view shows the core as it is today, in the open quarter (${periods.current.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1')}). None of it is ${period.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1')}'s quarter-end figures, which are keyed on the Filing tab.`
              : null}
        />
      )}
    </MainLayout>
  );
}

// ─────────────────────────────────────────────────────────── shared UI atoms

function StatusChip({ form, state, className = '' }) {
  const meta = form.stateMeta[state] ?? form.stateMeta.empty;
  const tone = {
    good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    info: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    muted: 'bg-slate-100 text-slate-500 border-slate-200',
  }[meta.tone];
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${tone} ${className}`}>
      {meta.label}
    </span>
  );
}

function StatusDot({ state }) {
  const cls = {
    complete: 'bg-emerald-500', partial: 'bg-indigo-500', empty: 'bg-slate-300', na: 'bg-slate-200 ring-1 ring-slate-300',
    conditional: 'bg-white ring-1 ring-slate-300',
  }[state] ?? 'bg-slate-300';
  return <span className={`h-2 w-2 shrink-0 rounded-full ${cls}`} />;
}

// ───────────────────────────────────────────────────── the filing workspace

/** What stands between this draft and a filing, one line each. */
function readinessItems({ form, ctx, readiness, keyedCount, toFixCount, period, regulator }) {
  const items = [];
  // Count from each schedule's own state, so a figure keyed in a conditional or
  // optional schedule never makes an applicable one look filled.
  const states = form.schedules.map((s) => form.subsectionStatus(s, ctx).state);
  const empty = states.filter((st) => st === 'empty').length;
  const partial = states.filter((st) => st === 'partial').length;
  if (empty > 0) {
    items.push({ id: 'empty', title: `${empty} applicable ${form.scheduleNoun.toLowerCase()} have no data yet`,
      body: `The core does not source them, so the draft PDF prints their boxes with no figure (a dash, or the code alone; an entry waiting to be fixed prints as NOT VALID). Open them from “Show all ${readiness.total}” and key their figures.` });
  }
  if (partial > 0) {
    // Say where the filled boxes came from, and give advice that fits those sources.
    const src = boxSources(form, ctx);
    const advice = [
      src.live ? 'A figure from the core is a live reading, not a reviewed quarter-end balance: check each against the general ledger.' : '',
      src.byRule ? 'A zero by rule is set by a mapping decision, not read from an account.' : '',
      src.keyed ? 'A keyed figure has no reviewer: check it against its source.' : '',
    ].filter(Boolean).join(' ');
    items.push({ id: 'partial', title: `${partial} ${form.scheduleNoun.toLowerCase()} ${partial === 1 ? 'is' : 'are'} only partly filled`,
      body: `Filled boxes: ${describeSources(src)}. ${advice}` });
  }
  if (readiness.conditional > 0) {
    items.push({ id: 'conditional', title: readiness.conditional === 1
        ? `Confirm whether 1 conditional or optional ${form.scheduleNoun.toLowerCase().replace(/s$/, '')} applies`
        : `Confirm whether ${readiness.conditional} conditional or optional ${form.scheduleNoun.toLowerCase()} apply`,
      body: typeof form.conditionalNote === 'function' ? form.conditionalNote(ctx) : form.conditionalNote });
  }
  items.push(keyedCount > 0
    ? { id: 'keyed', title: `${keyedCount} keyed figure${keyedCount === 1 ? ' is' : 's are'} saved only in this browser`,
      body: 'They are not in the core, have no reviewer and would be lost with this browser\'s data.' }
    : { id: 'keyed', title: 'Keyed figures are saved only in this browser',
      body: 'Anything keyed here is not in the core, has no reviewer and would be lost with this browser\'s data.' });
  if (toFixCount > 0) {
    items.push({ id: 'fix', title: `${toFixCount} entr${toFixCount === 1 ? 'y needs' : 'ies need'} fixing`,
      body: 'They were not accepted, so they count as no data and print as NOT VALID in the draft PDF. Correct or clear them.' });
  }
  if (form.amountsNote) items.push({ id: 'units', title: 'Amounts are in dollars', body: form.amountsNote + ' Convert before filing.' });
  items.push({ id: 'file', title: 'Filing happens outside this console',
    body: `This page builds a draft for ${period.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1')} only. The return is filed with ${regulator ?? 'the regulator'}.` });
  return items;
}

function FilingWorkspace({ form, terms, data, period, sourcedByCode, onDownloadPdf, pdfBusy, pdfError }) {
  const [selectedId, setSelectedId] = useState(form.firstSchedule);
  const selected = form.schedules.find((s) => s.id === selectedId) ?? form.schedules[0];

  // Each form keeps its own working draft; the 5300's keeps its original key.
  const namespace = [form.storagePrefix, data.instanceId || 'inst', period.quarter].filter(Boolean).join('.');
  const { values: keyed, setValue, clearAll, keyedCount: savedCount } = useFormValues(namespace);

  const ctx = { sourcedByCode, keyed };
  const readiness = form.formReadiness(ctx);
  // Accepted figures and entries waiting to be fixed, each box counted once.
  const allCodes = useMemo(() => [...new Set(form.schedules.flatMap((s) => form.sectionsFor(s.id).flatMap((sec) => sec.lines.flatMap((l) => (l.codes || []).filter(Boolean)))))], [form]);
  const { valid: keyedCount, invalid: toFixCount } = countKeyed(form, allCodes, keyed, sourcedByCode);
  const quarterLabel = period.quarter.replace(/(\d{4})-Q(\d)/, 'Q$2 $1');
  const noun = form.scheduleNoun.toLowerCase();
  // The form decides what holds data (an accepted figure, from the core or
  // keyed, whatever the schedule's applicability), so the page and the PDF agree.
  const withData = form.schedules.filter((s) => { const st = form.subsectionStatus(s, ctx); return st.sourced + st.keyed > 0; });
  const completeCount = readiness.complete;
  const tabs = withData.length ? withData : [form.schedules.find((s) => s.id === form.firstSchedule) ?? form.schedules[0]];
  const allRef = useRef(null);
  const pickFromAll = (id) => {
    setSelectedId(id);
    if (allRef.current) allRef.current.open = false;
    requestAnimationFrame(() => {
      const pane = document.getElementById('schedule-pane');
      pane?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      pane?.focus({ preventScroll: true });
    });
  };
  const hasCoreFigures = Object.keys(sourcedByCode).length > 0;
  const allPartial = withData.length > 0 && withData.every((s) => form.subsectionStatus(s, ctx).state === 'partial');

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <AlertTriangle size={18} className="text-amber-700" aria-hidden="true" /> Partial draft · Not ready to file
        </h2>
        <p className="mt-1 text-sm">
          {withData.length === 0 ? `No ${noun} contain data yet.` : `${withData.length} ${withData.length === 1 ? form.scheduleNoun.toLowerCase().replace(/s$/, '') + ' contains' : noun + ' contain'} data${completeCount ? `, ${completeCount} of them complete` : ''}.`}{' '}
          {readiness.conditional ? 'Missing amounts, applicability decisions and report checks remain unresolved.' : 'Missing amounts and report checks remain unresolved.'}
        </p>
        {savedCount > 0 && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <SourceTag source="manual" />
            <span>
              {keyedCount} figure{keyedCount === 1 ? '' : 's'} keyed{toFixCount ? `, ${toFixCount} entr${toFixCount === 1 ? 'y' : 'ies'} to fix` : ''}, saved only in this browser.
            </span>
            <button onClick={clearAll} className="font-medium text-accent hover:text-accent-deep">Clear keyed figures</button>
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">
          {period.closed ? 'Closed quarter' : 'Open quarter'} · {period.closed ? 'Ended' : 'Ends'} {formatDay(period.asOf)} · Due {formatDay(period.dueAt)}
          {data.instanceId && <span className="ml-2 font-mono text-xs text-slate-400">{data.instanceId}</span>}
        </p>
        <div className="flex flex-col items-stretch gap-1 sm:items-end">
          <button onClick={() => onDownloadPdf(keyed)} disabled={pdfBusy} className={buttonClass.primary}>
            {pdfBusy ? <RefreshCw size={16} className="animate-spin" /> : <Download size={16} />}
            {pdfBusy ? 'Building PDF…' : 'Download draft PDF'}
          </button>
          {pdfError && <span className="text-xs text-rose-600">{pdfError}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <CountTile value={readiness.total} label={form.scheduleNoun} />
        <CountTile value={readiness.applicable} label="Shown as applicable" />
        <CountTile value={withData.length} label={completeCount ? `Contain data · ${completeCount} complete` : withData.length ? 'Contain data · partial' : 'Contain data'} />
        {readiness.conditional ? (
          <CountTile value={readiness.conditional} label="Applicability to confirm" />
        ) : (
          <CountTile value={readiness.notRequired} label="Not required" />
        )}
      </div>

      <Panel title="Before this report is ready" meta="This draft cannot be filed until each of these is settled." action={<Pill tone="warn">Review needed</Pill>}>
        <AttentionList items={readinessItems({ form, ctx, readiness, keyedCount, toFixCount, period, regulator: terms.callReport?.regulator })} />
      </Panel>

      <Panel
        title={withData.length ? `${form.scheduleNoun} with data` : `No ${noun} with data yet`}
        action={withData.length > 0 ? <span className="text-sm text-ink-muted">{allPartial ? (withData.length === 2 ? 'Both remain partial' : 'All remain partial') : `${withData.length} with data`}</span> : null}
      >
        <div className="border-b border-line px-5 py-3">
          <TabRow
            label={withData.length ? `${form.scheduleNoun} with data` : `Suggested ${noun.replace(/s$/, '')} to start with`}
            tabs={tabs.map((s) => ({ id: s.id, label: `${form.badge(s) ? `${form.badge(s)} · ` : ''}${s.short}` }))}
            value={tabs.some((s) => s.id === selected.id) ? selected.id : null}
            onChange={setSelectedId}
          />
        </div>
        <details ref={allRef} className="group px-5 py-3">
          <summary className="cursor-pointer list-none text-sm text-ink-muted">
            <span className="inline-block transition-transform group-open:rotate-90" aria-hidden="true">▸</span>{' '}
            {readiness.total - withData.length} other {noun} contain no data. {readiness.conditional ? 'Their applicability and completion still need review.' : 'Those that apply still need their figures.'}{' '}
            <span className="font-medium text-accent">Show all {readiness.total}</span>
          </summary>
          <div className="mt-3">
            <ScheduleRail form={form} ctx={ctx} selectedId={selected.id} onSelect={pickFromAll} />
          </div>
        </details>
      </Panel>

      <div id="schedule-pane" role="region" tabIndex={-1} aria-label={`${form.scheduleLabel(selected)}, selected`} className="scroll-mt-4 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4">
      <SchedulePane
        key={selected.id}
        quarter={period.quarter}
        periodClosed={!!period.closed}
        form={form}
        terms={terms}
        selected={selected}
        data={data}
        sourcedByCode={sourcedByCode}
        keyed={keyed}
        setValue={setValue}
        ctx={ctx}
      />
      </div>

      <FboReconciliation terms={terms} data={data} periodClosed={!!period.closed} totalLine={form.deposits?.total?.label} />

      <Disclosure title="Draft export and source details">
        <p>
          &ldquo;Download draft PDF&rdquo; builds the whole {terms.callReport?.form ?? 'report'} for {quarterLabel}. Its first
          page carries &ldquo;Partial draft — not ready to file&rdquo;, the reporting period
          {hasCoreFigures ? ' and the time the core was read' : ' and a line saying no core figures are included'}
          {form.amountsNote ? ', and says the amounts are in dollars' : ''}; the schedules start below that on the
          same page and run on to the later pages, each of which repeats only a numbered draft footer with the time it was built (not the period or the source line), so keep
          the pages together. It stays available while work continues and is never
          a filing; the return is filed with {terms.callReport?.regulator ?? 'the regulator'}.
        </p>
        {hasCoreFigures ? (
          <p>
            Sources: figures marked &ldquo;Source: core&rdquo; are read from the core
            {data.readAt ? `, last read ${formatWhen(data.readAt)}` : ''}. Figures marked &ldquo;Zero by rule&rdquo; are
            not read: {form.zeroRule?.replace(/^Zero by rule: /, '').replace(/ Not read from the core\.$/, '')} Everything
            else is keyed in this browser. In the PDF every filled figure is marked &ldquo;(core)&rdquo;,
            &ldquo;(keyed)&rdquo; or &ldquo;(by rule)&rdquo;. The
            read time is not the quarter end ({formatDay(period.asOf)}), and keyed figures are not saved anywhere shared.
          </p>
        ) : (
          <p>
            Sources: {period.closed ? 'the core keeps no quarter-end balances, so for a closed quarter' : 'for now'} every
            figure is keyed in this browser and nothing is read from the core; in the PDF they are marked
            &ldquo;(keyed)&rdquo;. Keyed figures are not saved anywhere shared.
          </p>
        )}
        <p>
          The PDF can change keyed text: it collapses spacing, may print a letter its fonts lack as a plainer one
          (&ldquo;Ł&rdquo; as &ldquo;L&rdquo;) or as &ldquo;?&rdquo;, and prints an entry that was not accepted as
          &ldquo;NOT VALID&rdquo; with only its first 40 characters. Review keyed text and rejected entries on this page,
          not in the PDF.
        </p>
      </Disclosure>
    </div>
  );
}

function CountTile({ value, label }) {
  return (
    <div className="rounded-xl border border-line bg-white px-5 py-4 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
      <div className="text-2xl font-semibold tabular-nums text-ink">{value}</div>
      <div className="text-xs text-ink-muted">{label}</div>
    </div>
  );
}

function ScheduleRail({ form, ctx, selectedId, onSelect }) {
  return (
    <nav aria-label={`All ${form.scheduleNoun.toLowerCase()}`} className="grid gap-x-4 sm:grid-cols-2 xl:grid-cols-4">
      {form.groups.map((group) => {
        const items = form.schedules.filter((s) => s.group === group);
        if (items.length === 0) return null;
        const Icon = GROUP_ICON[group] ?? Layers;
        return (
          <div key={group} className="mb-1.5 last:mb-0">
            <div className="flex items-center gap-1.5 px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <Icon size={12} /> {group}
            </div>
            {items.map((s) => {
              const st = form.subsectionStatus(s, ctx);
              const active = s.id === selectedId;
              const badge = form.badge(s);
              return (
                <button
                  key={s.id}
                  onClick={() => onSelect(s.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  {badge ? (
                    <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded px-1 text-[11px] font-semibold ${active ? 'bg-accent text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'}`}>{badge}</span>
                  ) : (
                    <span className="h-5 w-5 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium">{s.short}</span>
                  <StatusDot state={st.state} />
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

// ───────────────────────────────────────────────────────────── pane

function SchedulePane({ form, terms, selected, data, sourcedByCode, keyed, setValue, ctx, quarter, periodClosed }) {
  const st = form.subsectionStatus(selected, ctx);
  const sections = form.sectionsFor(selected.id);
  const badge = form.badge(selected);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {badge && (
                <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-accent px-1.5 text-xs font-semibold text-white">{badge}</span>
              )}
              <h2 className="text-lg font-semibold text-ink">
                {form.scheduleLabel(selected)}
              </h2>
            </div>
            <p className="mt-1.5 text-sm text-slate-500">
              <span className="font-medium text-slate-600">When:</span> {selected.when}
            </p>
          </div>
          <StatusChip form={form} state={st.state} />
        </div>
        {selected.needs && st.state !== 'na' && st.sourced === 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
            <CircleSlash size={14} className="mt-0.5 shrink-0 text-slate-400" />
            <span><span className="font-medium text-slate-600">Needs:</span> {selected.needs} You can key figures below in the meantime.</span>
          </div>
        )}
        {st.total > 0 && (
          <div className="mt-3 text-xs text-slate-400">
            {st.detail}{form.amountsNote ? ` · ${form.amountsNote}` : ''}
          </div>
        )}
        {st.total > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <SourceTag source="core" /> <span>read-only, filled from the core</span>
            <SourceTag source="manual" /> <span>blank cells you key; they are not saved to the core and another browser will not see them</span>
          </div>
        )}
      </div>

      {selected.id === form.balance.scheduleId && (
        <BalanceTiles form={form} sourcedByCode={sourcedByCode} keyed={keyed} />
      )}

      {st.gate && (
        <div className="rounded-xl border border-line bg-white p-5 text-center shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
            {st.gate.required ? <Info size={18} className="text-slate-500" /> : <CircleSlash size={18} className="text-slate-400" />}
          </div>
          <h3 className="text-sm font-semibold text-slate-800">{st.gate.title}</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {st.gate.body}{st.state === 'na' ? ' The full schedule is shown below for reference; figures keyed here still print.' : st.state === 'conditional' ? ' Its boxes are below, ready for figures if it applies.' : ''}
          </p>
        </div>
      )}

      <div className={st.gate && st.state === 'na' ? 'opacity-60' : ''}>
        {sections.map((sec, i) => (
          <SectionTable key={i} form={form} sec={sec} sourcedByCode={sourcedByCode} keyed={keyed} setValue={setValue} quarter={quarter}
            missingHint={!['na', 'conditional'].includes(st.state)} />
        ))}
      </div>
    </div>
  );
}

function BalanceTiles({ form, sourcedByCode, keyed }) {
  // The same reading as the boxes and the PDF: an entry flagged as not valid
  // is no figure, so the check says it cannot tell rather than balancing on it.
  const val = (code) => {
    if (code in sourcedByCode) return sourcedByCode[code];
    const r = readKeyed(fieldKind(form, code), keyed[code]);
    return r && !r.invalid ? r.value : null;
  };
  const { assets: assetsLine, liabEq: liabEqLine, check } = form.balance;
  const assets = val(assetsLine.code);
  const liabEq = val(liabEqLine.code);
  const balances = assets != null && liabEq != null ? assets === liabEq : null;
  const Tile = ({ label, code, cents }) => (
    <div className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
      <div className="text-xs font-medium text-slate-500">{label} <span className="font-mono text-[11px] text-slate-400">({code})</span></div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
        {cents == null ? <span className="text-lg text-slate-400">Not computable</span> : formatCents(cents)}
      </div>
    </div>
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Tile label={assetsLine.label} code={assetsLine.code} cents={assets} />
        <Tile label={liabEqLine.label} code={liabEqLine.code} cents={liabEq} />
        <div className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
          <div className="text-xs font-medium text-slate-500">Balance check <span className="font-mono text-[11px] text-slate-400">({check})</span></div>
          <div className={`mt-1.5 text-2xl font-semibold ${balances === null ? 'text-slate-400' : balances ? 'text-emerald-700' : 'text-rose-700'}`}>
            {balances === null ? <span className="text-lg">Cannot tell</span> : balances ? <span className="inline-flex items-center gap-1.5"><Check size={20} /> Balances</span> : 'Out of balance'}
          </div>
        </div>
      </div>
    </>
  );
}

/** A collapsible section, in the page's own card. */
function Disclosure({ title, children }) {
  return (
    <details className="group rounded-xl border border-line bg-white px-5 py-4 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
      <summary className="cursor-pointer list-none text-sm font-semibold text-ink">
        <span className="inline-block text-ink-muted transition-transform group-open:rotate-90" aria-hidden="true">▸</span>{' '}
        {title}
      </summary>
      <div className="mt-3 space-y-2 text-sm text-ink-muted">{children}</div>
    </details>
  );
}

/**
 * The FBO reconciliation: today's control, read from the core now. It belongs
 * to the open quarter only, and only after a read that worked.
 */
function FboReconciliation({ terms, data, periodClosed, totalLine }) {
  const fboPos = data.fboPositionCents;
  const memberShare = data.memberShareCents;
  const current = !periodClosed && !data.readFailed && !data.truncated;
  const fbo = current && typeof fboPos === 'number' && typeof memberShare === 'number'
    ? { fboPos, memberShare, diff: fboPos - memberShare, ties: fboPos === memberShare }
    : null;
  return (
    <Disclosure title="FBO control reconciliation">
      {fbo ? (
        <>
          <p>
            FBO position (one modelled total for all partner programs of this instance, not a single custodian
            account): <span className="font-medium text-ink tabular-nums">{formatCents(fbo.fboPos)}</span>. Compared{' '}
            {terms.customer} {terms.depositsShort} control total: <span className="font-medium text-ink tabular-nums">{formatCents(fbo.memberShare)}</span>.
            Difference: <span className={`font-medium tabular-nums ${fbo.ties ? 'text-ink' : 'text-rose-700'}`}>{formatCents(Math.abs(fbo.diff))}</span>
            {fbo.ties ? '.' : '. Expected until an inbound funding rail emits.'}
            {data.updatedAt ? ` Position last updated ${formatWhen(data.updatedAt)}.` : ''}
          </p>
          <p>
            Scope: {terms.customer} accounts that are not closed, held through the partner programs of this
            instance{data.instanceId ? <> (<span className="font-mono">{data.instanceId}</span>)</> : ''}. The core has no
            separate custody balance yet: it models the FBO position from those same accounts, so for now the two figures
            tie by construction and a tie does not confirm a custodian&rsquo;s statement. {totalLine ? <>The report&rsquo;s
            line &ldquo;{totalLine}&rdquo;</> : 'The report’s deposit total'} counts every held account in the core,
            so it can be larger. This is a control total, not a filed line, and a tie does not show that the balance
            sheet is complete or balanced.
          </p>
        </>
      ) : (
        <p>
          The FBO reconciliation is a live control, read from the core as it is now, so it is not shown
          {periodClosed ? ' for a closed quarter' : data.readFailed ? ' after a failed refresh' : ' until the whole book reads'}.
        </p>
      )}
    </Disclosure>
  );
}

// ───────────────────────────────────────────────── one section as a table

function SectionTable({ form, sec, sourcedByCode, keyed, setValue, quarter, missingHint }) {
  const columns = sec.columns && sec.columns.length ? sec.columns : ['Amount'];
  const multi = columns.length > 1;

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-slate-800">
          {sec.n != null && <span className="mr-1.5 font-mono text-[11px] font-normal text-slate-400">§{sec.n}</span>}
          {sec.title}
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            {multi ? (
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                <th className="py-2 pl-5 pr-3 text-left">Account</th>
                {columns.map((c, i) => <th key={i} className="whitespace-nowrap px-3 py-2 text-right">{c}</th>)}
              </tr>
            ) : (
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                <th className="w-20 py-2 pl-5 text-left">Code</th>
                <th className="py-2 pr-3 text-left">Account</th>
                <th className="w-44 py-2 pr-5 text-right">{columns[0]}</th>
              </tr>
            )}
          </thead>
          <tbody>
            {sec.lines.map((ln, i) => (
              <React.Fragment key={i}>
                {ln.note && <FormNote note={ln.note} quarter={quarter} span={multi ? columns.length + 1 : 3} />}
                {multi
                  ? <MultiRow form={form} ln={ln} columns={columns} sourcedByCode={sourcedByCode} keyed={keyed} setValue={setValue} missingHint={missingHint} />
                  : <SingleRow form={form} ln={ln} sourcedByCode={sourcedByCode} keyed={keyed} setValue={setValue} missingHint={missingHint} />}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * The form's own instruction on when, or by whom, the lines below it are
 * completed, as the form words it, with whether this quarter is one it names.
 */
function FormNote({ note, quarter, span }) {
  const qs = noteQuarters(note);
  const q = Number(String(quarter ?? '').slice(-1));
  const label = (quarter ?? '').replace(/(\d{4})-Q(\d)/, 'Q$2 $1');
  const due = qs && q ? qs.includes(q) : null;
  return (
    <tr className="border-b border-slate-50">
      <td colSpan={span} className="px-5 pb-1.5 pt-3">
        <div className="flex flex-wrap items-start gap-2 text-xs text-slate-600">
          {due != null && (
            <span className={`shrink-0 rounded-full px-2 py-0.5 font-medium ring-1 ring-inset ${due ? 'bg-sky-50 text-sky-800 ring-sky-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}`}>
              {due ? `Due in ${label}` : `Not due in ${label}`}
            </span>
          )}
          <span><span className="font-medium text-slate-700">Form instruction:</span> {note}</span>
        </div>
      </td>
    </tr>
  );
}

function AmountInput({ form, code, keyed, setValue, missingHint = false }) {
  const kind = fieldKind(form, code);
  const stored = keyed[code] ?? '';
  // Controlled, and kept in step with the saved draft, so Clear empties it.
  const [draft, setDraft] = useState(stored);
  useEffect(() => { setDraft(stored); }, [stored]);
  const read = readKeyed(kind, draft);
  const invalid = !!read?.invalid;
  // Boxes with a fixed set of answers are pickers. The form's meaning of each
  // code is shown with it (RC M.1's statements), and a saved entry that is not
  // one of the answers is flagged rather than silently shown as blank.
  const options = kind.startsWith('choice:') ? kind.slice(7).split('|').map((o) => [o, form.choiceLabels?.[code]?.[o]])
    : kind === 'yesno' ? [['Yes'], ['No']]
    : kind === 'yesonly' ? [['Yes']]
    : null;
  if (options) {
    return (
      <span className="inline-flex flex-col items-end">
        <select
          aria-label={`${code} (${kindHint(kind)})`}
          aria-invalid={invalid || undefined}
          value={read && !invalid ? read.value : ''}
          onChange={(e) => { setDraft(e.target.value); setValue(code, e.target.value); }}
          className={`max-w-[16rem] rounded-md border bg-white px-2 py-1 text-sm text-ink focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-200 ${invalid ? 'border-rose-300' : 'border-slate-200'}`}
        >
          <option value="">{kind === 'yesonly' ? '— (blank is No)' : '—'}</option>
          {options.map(([o, meaning]) => <option key={o} value={o}>{meaning ? `${o} — ${meaning}` : o}</option>)}
        </select>
        {invalid && <span className="mt-0.5 text-[11px] text-rose-700">Saved &ldquo;{String(draft).slice(0, 20)}&rdquo; is not an answer: pick {kindHint(kind)}</span>}
      </span>
    );
  }
  const text = kind.startsWith('text');
  const cap = kind.startsWith('text:') ? Number(kind.slice(5)) : null;
  return (
    <span className="inline-flex flex-col items-end">
      <span className="inline-flex items-center">
        <input
          type="text"
          inputMode={text ? 'text' : kind.startsWith('digits') || kind.startsWith('date:') ? 'numeric' : 'decimal'}
          aria-label={code}
          aria-invalid={invalid || undefined}
          title={invalid ? `Not read: enter ${kindHint(kind)}` : undefined}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => setValue(code, e.target.value)}
          placeholder={text ? 'text' : missingHint && kind === 'money' ? '' : '—'}
          className={`w-28 rounded-md border px-2 py-1 text-right text-sm tabular-nums text-ink placeholder:text-slate-300 focus:bg-white focus:outline-none focus:ring-1 ${invalid ? 'border-rose-300 bg-rose-50 focus:border-rose-400 focus:ring-rose-200' : 'border-transparent bg-transparent hover:border-slate-200 focus:border-indigo-400 focus:ring-indigo-200'}`}
        />
        {kind === 'percent' && <span className="ml-1 text-xs text-slate-400">%</span>}
      </span>
      {cap && <span className={`mt-0.5 text-[11px] tabular-nums ${invalid ? 'text-rose-700' : 'text-slate-400'}`}>{Array.from(String(draft)).length} / {cap} characters</span>}
      {invalid && <span className="mt-0.5 text-[11px] text-rose-700">Enter {kindHint(kind)}</span>}
      {/* A blank box is a missing amount, never a zero. */}
      {missingHint && kind === 'money' && String(draft).trim() === '' && (
        <span className="mt-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">Missing amount · not zero</span>
      )}
    </span>
  );
}

// Where a filled figure came from: read from the core, or zero by a stated rule.
function SourceNote({ form, code }) {
  return form.zeroByRule?.has(code)
    ? <span className="mt-0.5 text-[11px] text-ink-muted" title={form.zeroRule}>Zero by rule</span>
    : <span className="mt-0.5 text-[11px] text-ink-muted">Source: core</span>;
}

function SourcedValue({ cents, count = false, byRule = false }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${byRule ? 'bg-slate-400' : 'bg-emerald-500'}`} title={byRule ? 'zero by rule' : 'live from core'} />
      <LiveValue value={cents}>
        <span className="tabular-nums font-medium text-ink">{count ? cents.toLocaleString() : formatCents(cents)}</span>
      </LiveValue>
    </span>
  );
}

function SingleRow({ form, ln, sourcedByCode, keyed, setValue, missingHint }) {
  const isTotal = !!ln.total;
  const code = (ln.codes || [])[0] || null;
  const isHeader = !code; // grouping / sub-header row with no box
  const sourced = code && code in sourcedByCode;

  return (
    <tr className={`border-b border-slate-100 last:border-b-0 ${isTotal ? 'bg-slate-50/70' : ''}`}>
      <td className="w-20 py-2 pl-5 pr-2 align-top">
        {code && <span className={`font-mono text-[11px] ${isTotal ? 'text-slate-600' : 'text-slate-400'}`}>{code}</span>}
      </td>
      <td className="py-2 pr-3 align-top" style={{ paddingLeft: `${(ln.level || 0) * 14}px` }}>
        <span className={`${isTotal ? 'font-semibold text-slate-800' : isHeader ? 'font-medium text-slate-600' : 'text-slate-700'}`}>{lineLabel(ln)}</span>
      </td>
      <td className="w-44 py-2 pr-5 text-right align-top">
        {isHeader ? null : sourced ? (
          <span className="inline-flex flex-col items-end">
            <SourcedValue cents={sourcedByCode[code]} count={form.countCodes.has(code)} byRule={!!form.zeroByRule?.has(code)} />
            <SourceNote form={form} code={code} />
          </span>
        ) : <AmountInput form={form} code={code} keyed={keyed} setValue={setValue} missingHint={missingHint} />}
      </td>
    </tr>
  );
}

function MultiRow({ form, ln, columns, sourcedByCode, keyed, setValue, missingHint }) {
  const isTotal = !!ln.total;
  const codes = ln.codes || [];
  const isHeader = codes.every((c) => !c);

  return (
    <tr className={`border-b border-slate-100 last:border-b-0 ${isTotal ? 'bg-slate-50/70' : ''}`}>
      <td className="py-2 pl-5 pr-3 align-top" style={{ paddingLeft: `${12 + (ln.level || 0) * 14}px` }}>
        <span className={`${isTotal ? 'font-semibold text-slate-800' : isHeader ? 'font-medium text-slate-600' : 'text-slate-700'}`}>{lineLabel(ln)}</span>
      </td>
      {columns.map((_, i) => {
        const code = codes[i] || null;
        const sourced = code && code in sourcedByCode;
        return (
          <td key={i} className="px-3 py-2 text-right align-top">
            {!code ? <span className="text-slate-200">·</span> : (
              <div className="flex flex-col items-end">
                <span className="font-mono text-[9px] leading-none text-slate-300">{code}</span>
                {sourced ? (
                  <>
                    <SourcedValue cents={sourcedByCode[code]} count={form.countCodes.has(code)} byRule={!!form.zeroByRule?.has(code)} />
                    <SourceNote form={form} code={code} />
                  </>
                ) : <AmountInput form={form} code={code} keyed={keyed} setValue={setValue} missingHint={missingHint} />}
              </div>
            )}
          </td>
        );
      })}
    </tr>
  );
}

// ──────────────────────────────────────────────────────────── my view tab

function MyViewTab({ form, data, sourcedByCode, prefs, toggle, note }) {
  const rows = data.history ?? [];
  const shareCodes = form.deposits.breakdown.filter(([c]) => (sourcedByCode[c] ?? 0) > 0);
  const open = data.accounts.filter((a) => a.status === 'open').length;

  if (data.unreadable) {
    return <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{note}</div>;
  }

  return (
    <div className="space-y-5">
      {note && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{note}</div>
      )}
      <div className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
        <div className="mb-2 text-sm font-medium text-slate-700">Show</div>
        <div className="flex flex-wrap gap-2">
          {TILES.map((t) => (
            <button key={t.id} onClick={() => toggle(t.id)} aria-pressed={Boolean(prefs[t.id])}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${prefs[t.id] ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}>
              {t.id === 'shares' ? form.deposits.prefLabel : t.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Loan growth and delinquency aren&rsquo;t offered here because the core holds no loan balances or budget.
          They become tiles the day those exist — the Filing tab&rsquo;s loan schedules name what is missing.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {prefs.fbo && (
          <div className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
            <div className="flex items-center text-sm font-medium text-slate-500">
              <Activity size={15} className={`mr-1.5 ${data.readFailed ? 'text-slate-400' : 'text-emerald-600'}`} />
              {data.readFailed ? `FBO position — last read ${formatWhen(data.readAt)}, refresh failed` : 'FBO position — live'}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums">
              <LiveValue value={data.fboPositionCents}>
                {typeof data.fboPositionCents === 'number' ? formatCents(data.fboPositionCents) : <span className="text-lg text-slate-400">not reported</span>}
              </LiveValue>
            </div>
            {data.lastSeq !== null && (
              <div className="mt-1.5 text-xs text-slate-500">event seq {String(data.lastSeq)} · advanced {formatWhen(data.updatedAt)}</div>
            )}
          </div>
        )}
        {prefs.accounts && (
          <div className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
            <div className="text-sm font-medium text-slate-500">Accounts</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums">{data.accounts.length}</div>
            <div className="mt-1.5 text-xs text-slate-500">{open} open</div>
          </div>
        )}
        {prefs.shares && (
          <div className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
            <div className="text-sm font-medium text-slate-500">{form.deposits.total.label}</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums">{formatCents(sourcedByCode[form.deposits.total.code])}</div>
            <div className="mt-1.5 text-xs text-slate-500">{shareCodes.map(([c]) => c).join(', ') || 'no balances'}</div>
          </div>
        )}
      </div>

      {prefs.shares && shareCodes.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
          <div className="border-b border-slate-100 px-5 py-3"><h3 className="text-sm font-semibold text-slate-800">{form.deposits.heading}</h3></div>
          <table className="w-full">
            <tbody>
              {shareCodes.map(([c, label]) => (
                <tr key={c} className="border-b border-slate-100 last:border-b-0">
                  <td className="w-16 py-2.5 pl-5 font-mono text-[11px] text-slate-400">{c}</td>
                  <td className="py-2.5 text-sm text-slate-800">{label}</td>
                  <td className="w-48 py-2.5 pr-5 text-right text-sm tabular-nums text-ink">{formatCents(sourcedByCode[c])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(prefs.settled || prefs.alerts) && (
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgb(11_31_58/0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h3 className="text-sm font-semibold text-slate-800">Daily aggregation</h3>
            <span className="text-xs text-slate-400">{rows.length} day(s){data.stale ? ` · today's run has not landed` : ''}</span>
          </div>
          {rows.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">No aggregation rows for this instance yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60">
                    <th className="py-2.5 pl-5 text-left text-xs font-medium text-slate-500">Date</th>
                    {prefs.settled && <th className="py-2.5 px-4 text-right text-xs font-medium text-slate-500">Settled</th>}
                    {prefs.settled && <th className="py-2.5 px-4 text-right text-xs font-medium text-slate-500">Count</th>}
                    {prefs.alerts && <th className="py-2.5 px-4 text-right text-xs font-medium text-slate-500">CTR alerts</th>}
                    {prefs.alerts && <th className="py-2.5 pr-5 text-right text-xs font-medium text-slate-500">Structuring</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.instance_id}-${r.as_of}`} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50">
                      <td className="py-2.5 pl-5 text-sm font-medium text-slate-700">{formatDay(r.as_of)}</td>
                      {prefs.settled && <td className="py-2.5 px-4 text-right text-sm tabular-nums">{formatCents(r.settled_cents)}</td>}
                      {prefs.settled && <td className="py-2.5 px-4 text-right text-sm tabular-nums text-slate-500">{r.settled_count}</td>}
                      {prefs.alerts && (
                        <td className="py-2.5 px-4 text-right text-sm tabular-nums">
                          {r.ctr_alerts > 0 ? <span className="text-amber-700">{r.ctr_alerts}</span> : <span className="text-slate-400">0</span>}
                        </td>
                      )}
                      {prefs.alerts && (
                        <td className="py-2.5 pr-5 text-right text-sm tabular-nums">
                          {r.structuring_alerts > 0 ? <span className="text-amber-700">{r.structuring_alerts}</span> : <span className="text-slate-400">0</span>}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
