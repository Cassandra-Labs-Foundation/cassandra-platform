import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import MainLayout from '../../components/layout/MainLayout';
import { Banner, Field, LoadingPanel, Panel, Pill, buttonClass } from '../../components/ui/Console';
import { beneficiaryName, WireStatusPill } from '../../components/wires/WireParts';
import { fetchWire, formatCents } from '../../lib/api';
import {
  CASE_STATUS, RECONCILIATION_CASE_ID, RECONCILIATION_CASE_PATH,
  SAMPLE_ACKNOWLEDGMENT, SAMPLE_POSTING, reconciliationDemoWireId, reconciliationStage,
} from '../../lib/reconciliationDemo';

const linkClass = 'text-sm font-semibold text-accent hover:text-accent-deep';
const exceptionReason = 'No matching debit after cutoff';

const sampleEvents = [
  ['DCI acknowledged the instruction', 'Day 1, 10:05', SAMPLE_ACKNOWLEDGMENT],
  ['Bank check found no matching debit', 'Day 1, 16:05', 'The expected posting window had ended at 16:00. TFE Operations owns the exception.'],
  ['TFE escalated to RiverBank Operations', 'Day 1, 16:15', 'The handoff includes the instruction and acknowledgment references, amount, and last bank check.'],
  ['DCI returned the matching debit', 'Day 2, 09:10', 'The instruction reference, debit account, currency, and amount match.'],
  ['TFE closed the exception', 'Day 2, 09:15', SAMPLE_POSTING],
];

export function getServerSideProps({ params, query }) {
  const view = params?.view ?? [];
  const demoWireId = reconciliationDemoWireId();
  const isCase = view.length === 1 && view[0] === RECONCILIATION_CASE_ID;
  if (view.length && (!isCase || !demoWireId)) return { notFound: true };
  return { props: { demoWireId, isCase, stage: reconciliationStage(query.stage) } };
}

function useDemoWire(id) {
  const [state, setState] = useState({ id: null, wire: null, error: '' });

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchWire(id).then((wire) => {
      if (!active) return;
      if (wire.id !== id || wire.status !== 'completed') {
        setState({ id, wire: null, error: 'The sample requires a sent demo wire.' });
        return;
      }
      setState({ id, wire, error: '' });
    }).catch(() => {
      if (active) setState({ id, wire: null, error: 'Could not load the underlying demo wire.' });
    });
    return () => { active = false; };
  }, [id]);

  return state.id === id ? state : { wire: null, error: '' };
}

function ExceptionStatus({ stage }) {
  return <Pill tone={CASE_STATUS[stage].tone}>{CASE_STATUS[stage].label}</Pill>;
}

function ExceptionQueue({ wire, stage, caseHref }) {
  return (
    <Panel title="Exceptions" meta={stage === 'closed' ? '0 open · 1 closed' : '1 open'}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas text-xs text-ink-muted">
            <tr>
              {['Issue', 'Wire', 'Owner', 'Status'].map((label) => (
                <th scope="col" className="px-5 py-3 font-medium" key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-5 py-4"><Link href={caseHref} className={linkClass}>{exceptionReason}</Link></td>
              <td className="px-5 py-4">{formatCents(wire.amount_cents)} to {beneficiaryName(wire)}</td>
              <td className="px-5 py-4">TFE Operations</td>
              <td className="px-5 py-4"><ExceptionStatus stage={stage} /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function ExceptionCase({ wire, stage }) {
  const closed = stage === 'closed';
  const isOpen = stage === 'open';
  const events = sampleEvents.slice(0, closed ? 5 : isOpen ? 2 : 3);
  return (
    <>
      <Panel title={exceptionReason} action={<ExceptionStatus stage={stage} />}>
        <dl className="grid gap-4 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="Wire"
            value={<Link href={`/wires/${wire.id}`} className={linkClass}>{formatCents(wire.amount_cents)} to {beneficiaryName(wire)}</Link>}
          />
          <Field label="Instruction status" value={<WireStatusPill status={wire.status} />} />
          <Field label="Owner" value="TFE Operations" />
          <Field label="Bank acknowledgment" value={SAMPLE_ACKNOWLEDGMENT} />
          <Field label="Last successful bank check" value={closed ? 'Day 2, 09:10' : 'Day 1, 16:05'} />
          <Field label="RiverBank posting" value={closed ? SAMPLE_POSTING : 'Missing after cutoff'} />
          <Field label="TFE instruction reference" value={<span className="break-all font-mono text-xs">{wire.id}</span>} />
          <Field label="Expected posting by" value="Day 1, 16:00 (illustrative)" />
          {closed && <Field label="Posted debit" value={formatCents(wire.amount_cents)} />}
        </dl>
      </Panel>
      <Panel
        title="Case history"
        action={closed
          ? <Link href={RECONCILIATION_CASE_PATH} className={buttonClass.secondary}>Restart sample</Link>
          : <Link href={`${RECONCILIATION_CASE_PATH}?stage=${isOpen ? 'escalated' : 'closed'}`} className={buttonClass.primary}>
              {isOpen ? 'View sample escalation' : 'View matching posting and closure'}
            </Link>}
      >
        <ol className="divide-y divide-line">
          {events.map(([title, when, detail]) => (
            <li className="px-5 py-3 text-sm" key={title}>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                <span className="font-semibold text-ink">{title}</span>
                <span className="text-xs text-ink-muted">{when}</span>
              </div>
              <p className="mt-1 text-ink-muted">{detail}</p>
            </li>
          ))}
        </ol>
        {!closed && <p className="border-t border-line px-5 py-3 text-sm text-ink-muted">Wait for the bank outcome before considering a resend.</p>}
      </Panel>
    </>
  );
}

export default function Reconciliation({ demoWireId, isCase, stage }) {
  const { wire, error } = useDemoWire(demoWireId);
  const stageQuery = stage === 'open' ? '' : `?stage=${stage}`;
  const caseHref = RECONCILIATION_CASE_PATH + stageQuery;

  return (
    <MainLayout eyebrow="Operations / Payments" title={isCase ? 'Reconciliation case' : 'Reconciliation exceptions'}>
      <div className="space-y-4">
        {isCase && (
          <Link href={`/reconciliation${stageQuery}`} className={`inline-flex items-center gap-1 ${linkClass}`}>
            <ArrowLeft size={16} aria-hidden="true" /> Back to exceptions
          </Link>
        )}
        {demoWireId ? (
          <Banner tone="info" title="Illustrative DCI data">
            The wire comes from the demo core. The bank acknowledgment, timeline and posting are sample evidence.
          </Banner>
        ) : (
          <Panel title="Bank feed unavailable">
            <p className="px-5 py-4 text-sm text-ink-muted">Bank exceptions will appear when the RiverBank DCI feed is connected.</p>
          </Panel>
        )}
        {error && <Banner tone="bad" title={error} />}
        {demoWireId && !wire && !error && <LoadingPanel>Loading the demo wire…</LoadingPanel>}
        {wire && (isCase
          ? <ExceptionCase wire={wire} stage={stage} />
          : <ExceptionQueue wire={wire} stage={stage} caseHref={caseHref} />)}
      </div>
    </MainLayout>
  );
}
