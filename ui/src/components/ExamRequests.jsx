import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchExamRequests, fetchExamWires, formatCents, requestRecords } from '../lib/api';
import { useSession } from '../lib/context/SessionContext';
import { ExamReview } from './ExamReview';
import { ExamSupport } from './Support';
import { Banner, Field, LoadingPanel, Panel, Pill, buttonClass } from './ui/Console';

const scopes = { full: 'Full record', written_support: 'Written support and referrals only' };

function FilingTime({ value }) {
  return <time dateTime={value}>{new Date(value).toUTCString()}</time>;
}

function WireHistory({ request }) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchExamWires(request)
      .then(data => { if (active) setRecords(data); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [open, request]);

  return (
    <div className="space-y-3 border-t border-line pt-3 text-sm">
      <button type="button" className={buttonClass.secondary} aria-expanded={open}
        onClick={() => { setOpen(!open); setRecords(null); setError(''); }}>
        {open ? 'Hide wires and alerts' : 'View wires and alerts'}
      </button>
      {open && error && <Banner tone="bad" role="alert" title="Could not load wire history">{error}</Banner>}
      {open && !records && !error && <LoadingPanel>Loading wires and alerts…</LoadingPanel>}
      {open && records && <>
        <p className="text-ink-muted">Outgoing orders and linked alerts created during the request period. Statuses are current.</p>
        {!records.length && <p>No accounts on file at the time of this request.</p>}
        {records.map(({ account, wires }) => (
          <section key={account} className="space-y-2">
            <h4 className="font-medium">Account <span className="break-all font-mono text-xs">{account}</span></h4>
            {!wires.length && <p className="text-ink-muted">No outgoing wires in this period.</p>}
            {wires.length > 0 && <ul className="divide-y divide-line rounded-lg border border-line">
              {wires.map(wire => (
                <li key={wire.id} className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="tabular-nums">{formatCents(wire.amount_cents)}</strong>
                    <Pill>{wire.status}</Pill>
                    <span className="text-xs text-ink-muted"><FilingTime value={wire.created_at} /></span>
                  </div>
                  <p>Wire <span className="break-all font-mono text-xs">{wire.id}</span></p>
                  {!wire.alerts.length && <p className="text-ink-muted">No linked alerts in this period.</p>}
                  {wire.alerts.map(alert => (
                    <div key={alert.id} className="space-y-1 rounded-md bg-canvas p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{alert.alert_type === 'ctr_threshold' ? 'CTR threshold' : alert.alert_type}</span>
                        <Pill>{alert.status}</Pill>
                        <span className="text-xs text-ink-muted"><FilingTime value={alert.created_at} /></span>
                      </div>
                      <p>Alert <span className="break-all font-mono text-xs">{alert.id}</span></p>
                    </div>
                  ))}
                </li>
              ))}
            </ul>}
          </section>
        ))}
      </>}
    </div>
  );
}

function Receipt({ business, request: initial, review = false }) {
  const [request, setRequest] = useState(initial);
  const { whoIs } = useSession();
  const officer = whoIs(request.requested_by);
  return (
    <article className="space-y-3 px-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="break-words font-semibold text-ink">{business.name}</h3>
        <Pill tone={request.status === 'released' ? 'good' : request.status === 'reviewed' ? 'info' : 'warn'}>{request.status}</Pill>
      </header>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Scope" value={scopes[request.scope]} /></div>
        <Field label="Request ID" value={<span aria-label="Request ID" className="font-mono">{request.id}</span>} />
        <Field label="Filed" value={<FilingTime value={request.requested_at} />} />
        <Field label="Requested by" value={officer?.name || request.requested_by}
          hint={officer ? request.requested_by : null} />
        <Field label={`Record period · ${request.window_days} days`} value={<>
          <FilingTime value={request.window_start} /> to <FilingTime value={request.window_end} />
        </>} />
        <div className="sm:col-span-2">
          <dt className="text-xs font-medium text-ink-muted">Purpose</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">{request.requested_for}</dd>
        </div>
      </dl>
      {review && request.scope === 'full' && request.status === 'pending' && <>
        <WireHistory request={request} />
        <ExamSupport request={request} />
      </>}
      {review && <ExamReview request={request} onChange={setRequest} />}
    </article>
  );
}

function FilingForm({ business }) {
  const [scope, setScope] = useState('full');
  const [purpose, setPurpose] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const disabled = pending || uncertain;

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    setPending(true);
    setError('');
    try {
      const saved = await requestRecords(business.id, purpose.trim(), scope);
      if (!saved?.id || saved.subject_ref !== business.id || saved.requested_for !== purpose.trim() ||
          saved.scope !== scope || saved.window_days !== 90 || saved.status !== 'pending') {
        throw new Error('Unconfirmed filing');
      }
      setReceipt(saved);
    } catch (err) {
      if (err.status >= 400 && err.status < 500 && err.status !== 409) {
        setError(err.message);
      } else {
        setUncertain(true);
        setError('We could not confirm this filing. View exam requests to check for a receipt before filing again.');
      }
    } finally {
      setPending(false);
    }
  }

  if (receipt) return <div role="status"><Receipt business={business} request={receipt} /></div>;
  return (
    <form className="space-y-3 px-5 py-4 text-sm" onSubmit={submit}>
      <label className="block font-medium text-ink">
        Request scope
        <select value={scope} disabled={disabled} onChange={event => setScope(event.target.value)}
          className="mt-1 block w-full rounded-lg border border-line bg-white p-3 font-normal focus:border-accent">
          {Object.entries(scopes).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
      {scope === 'written_support' && <p className="text-ink-muted">
        Demo only. This separate request covers in-app questions and their referrals within the period.
        Any full request stays open.
      </p>}
      <label className="block font-medium text-ink">
        Purpose of the request
        <textarea required maxLength={2000} rows={3} value={purpose} disabled={disabled}
          className="mt-1 block w-full rounded-lg border border-line p-3 font-normal focus:border-accent"
          onChange={event => setPurpose(event.target.value)} />
      </label>
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonClass.primary} disabled={disabled || !/\p{L}/u.test(purpose)}>
          {pending ? 'Filing…' : 'Request records'}
        </button>
        <p className="text-ink-muted">Compliance will see this request. Filing does not share any records.</p>
      </div>
    </form>
  );
}

export function ExamRequestPanel({ business }) {
  const { can } = useSession();
  if (!can('exam.read')) return null;
  return (
    <Panel title="Exam request" aria-label="Exam request"
      meta={`Records for ${business.name} covering the 90 days before filing.`}
      action={<Link className={buttonClass.secondary} href={{ pathname: '/compliance', query: { subject_ref: business.id } }}>
        View exam requests
      </Link>}>
      {can('exam.file') && <FilingForm business={business} />}
    </Panel>
  );
}

export function ExamRequestQueue({ subject }) {
  const { can } = useSession();
  const allowed = can('exam.read');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!allowed || typeof subject !== 'string') return;
    let active = true;
    fetchExamRequests(subject)
      .then(data => { if (active) setResult(data); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [allowed, subject]);

  if (!allowed) return <Banner tone="bad" title="Your seat cannot view exam requests." />;
  if (typeof subject !== 'string') return <Banner tone="bad" title="Choose one business." />;
  if (error) return <Banner tone="bad" title="Could not load exam requests">{error}</Banner>;
  if (result?.business.id !== subject) return <LoadingPanel>Loading exam requests…</LoadingPanel>;
  const { business, requests } = result;
  return (
    <Panel aria-label="Exam requests" title={business.name} meta={business.id}
      action={<Link href={`/members/${encodeURIComponent(subject)}`} className={buttonClass.secondary}>
        Back to business
      </Link>} bodyClassName="divide-y divide-line">
      {!requests.length && <p className="px-5 py-4 text-sm text-ink-muted">No exam requests on file.</p>}
      {requests.map(request => <Receipt key={request.id} business={business} request={request} review />)}
      {requests.hitCap && <p role="alert" className="px-5 py-4 text-sm text-amber-800">Earlier requests may be missing.</p>}
    </Panel>
  );
}
