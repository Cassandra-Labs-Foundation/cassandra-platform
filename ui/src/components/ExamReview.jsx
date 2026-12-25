import React, { useState } from 'react';
import { confirmExamFile, downloadExamFile, formatCents, hasExamProof, inspectExamFile, readExamCopy } from '../lib/api';
import { useSession } from '../lib/context/SessionContext';
import { SupportHistory } from './Support';
import { Banner, Field, Pill, buttonClass } from './ui/Console';

function FileReference({ file }) {
  return (
    <dl className="space-y-2 rounded-lg bg-canvas p-3">
      <Field label="File ID" value={<code aria-label="File ID" className="break-all text-xs">{file.manifest_id}</code>} />
      <Field label="SHA-256" value={<code aria-label="SHA-256" className="break-all text-xs">{file.sha256}</code>} />
    </dl>
  );
}

const tones = { available: 'good', missing: 'warn', unavailable: 'muted', unchecked: 'info' };

function InspectionFindings({ sources }) {
  return (
    <section aria-label="Inspection findings" className="space-y-2">
      <h4 className="font-semibold">Inspection findings</h4>
      <p className="text-ink-muted">Counts cover available records at filing. A count alone cannot establish completeness.</p>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {sources.map(({ key, label, status, count }) => (
          <li key={key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
            <strong className="font-medium">{label}</strong>{' '}
            <Pill tone={tones[status]} className="tabular-nums">
              {status[0].toUpperCase() + status.slice(1)}{count !== null && ` · ${count}`}
            </Pill>
          </li>
        ))}
      </ul>
      <details>
        <summary className="cursor-pointer font-medium">What these counts cover</summary>
        <dl className="mt-2 space-y-3 rounded-lg bg-canvas p-3">
          {sources.map(({ key, label, detail }) => <Field key={key} label={label} value={detail} />)}
        </dl>
      </details>
    </section>
  );
}

const paymentTypes = {
  wire_transfer: 'Outgoing wire', inbound_wire: 'Incoming wire', ach_transfer: 'ACH transfer',
  transfer: 'Transfer', card_authorization: 'Card authorization',
};

function SourceReceipts({ title, records }) {
  if (!records?.length) return null;
  return (
    <div className="space-y-2">
      <h5 className="font-medium">{title}</h5>
      {records.map(record => (
        <details key={record.id}>
          <summary className="cursor-pointer break-words">
            <code className="break-all text-xs">{record.id}</code>
            {' · '}<time dateTime={record.created_at}>{new Date(record.created_at).toUTCString()}</time>
          </summary>
          <code className="mt-1 block whitespace-pre-wrap break-all rounded-lg bg-canvas p-3 text-xs">
            {JSON.stringify(record, null, 2)}
          </code>
        </details>
      ))}
    </div>
  );
}

function SourceCopy({ copy }) {
  const { client_file, account_decisions, payments, alerts, support_contacts, referrals, ai_conversations, complete } = copy.file;
  return (
    <section aria-label="Source copy" className="space-y-4">
      <div>
        <h4 className="font-semibold">Private source copy · {complete ? 'Matches inspected file' : 'Incomplete'}</h4>
        <p className="break-words">{client_file.name} <code className="break-all text-xs">{client_file.entity_id}</code></p>
        <p className="text-ink-muted">{complete
          ? 'Review every section before marking this file complete. Release is a separate step.'
          : 'These records are for your inspection only. The bank request stays pending.'}</p>
      </div>
      <FileReference file={copy} />
      <SourceReceipts title="Company verification" records={client_file.verifications} />
      <SourceReceipts title="Screening" records={client_file.screening} />
      {account_decisions.map(item => (
        <div className="space-y-1" key={item.account_id}>
          <h5 className="font-medium">Account opening · <code className="break-all text-xs">{item.account_id}</code></h5>
          <p className="whitespace-pre-wrap break-words">{item.reason}</p>
          <p className="text-ink-muted">Approved by <code className="break-all text-xs">{item.approved_by}</code>
            {' · '}<time dateTime={item.approved_at}>{new Date(item.approved_at).toUTCString()}</time></p>
        </div>
      ))}
      {payments.length > 0 && <div className="space-y-2">
        <h5 className="font-medium">Payments and linked alerts</h5>
        <ul className="divide-y divide-line rounded-lg border border-line">
          {payments.map(item => (
            <li className="space-y-1 p-3" key={`${item.kind}:${item.id}:${item.account_id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="tabular-nums">{formatCents(item.amount_cents)}</strong>
                <span>{paymentTypes[item.kind] || item.kind}</span>
                {!item.status || item.status_uncertain
                  ? <Pill tone="warn">Status unknown at filing</Pill>
                  : <Pill>{item.status}</Pill>}
                {item.older && <Pill>Before the requested period</Pill>}
              </div>
              <p className="text-xs text-ink-muted"><time dateTime={item.created_at}>{new Date(item.created_at).toUTCString()}</time>
                {' · '}<code className="break-all">{item.id}</code></p>
              <p className="text-xs text-ink-muted">Account <code className="break-all">{item.account_id}</code></p>
              {alerts.filter(alert => alert.kind === item.kind && alert.payment_id === item.id).map(alert => (
                <div key={alert.id} className="space-y-1 rounded-md bg-canvas p-2">
                  <p>Alert · {alert.alert_type === 'ctr_threshold' ? 'CTR threshold' : alert.alert_type} <Pill>{alert.status}</Pill></p>
                  <p className="text-xs text-ink-muted"><time dateTime={alert.created_at}>{new Date(alert.created_at).toUTCString()}</time>
                    {' · '}<code className="break-all">{alert.id}</code></p>
                </div>
              ))}
            </li>
          ))}
        </ul>
      </div>}
      {support_contacts.length > 0 && <SupportHistory title="Support contacts" items={support_contacts} />}
      {referrals.length > 0 && <SupportHistory title="Referrals" items={referrals} />}
      <SourceReceipts title="Win history" records={ai_conversations} />
      <div>
        <h5 className="font-medium">Original JSON · SHA-256 verified</h5>
        <pre tabIndex={0} aria-label="Original JSON" className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-canvas p-3 text-xs leading-relaxed">{copy.document}</pre>
      </div>
    </section>
  );
}

function Inspection({ file, disabled, onReview }) {
  if (!file.complete) return (
    <>
      <Banner title="Incomplete file" role="status">
        <p>This request stays pending. Compliance cannot release it.</p>
        {file.missing.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-4">
          {file.missing.map(key => <li key={key}>{file.findings[key]}</li>)}
        </ul>}
      </Banner>
      {file.sources && <InspectionFindings sources={file.sources} />}
    </>
  );
  if (file.workingCopyId) return (
    <>
      <InspectionFindings sources={file.sources} />
      <p>Open the source copy to check the full record against this inspection.</p>
    </>
  );
  return (
    <section aria-label="File preview" className="space-y-3">
      <h4 className="font-semibold">File preview</h4>
      <SupportHistory title="Support contacts" items={file.contacts} />
      <SupportHistory title="Referrals" items={file.referrals} empty="No referrals for these questions in this period." />
      <FileReference file={file} />
      <details>
        <summary className="cursor-pointer font-medium">Original JSON</summary>
        <pre className="mt-2 whitespace-pre-wrap break-all text-xs">{file.document}</pre>
      </details>
      <p className="text-ink-muted">Confirm that all requested questions and referrals are present. The bank must wait for a separate release.</p>
      <button type="button" className={buttonClass.primary} disabled={disabled} onClick={onReview}>Mark complete</button>
    </section>
  );
}

function Decision({ label, by, at }) {
  const { whoIs } = useSession();
  return <Field label={label} value={whoIs(by)?.name || by}
    hint={<time dateTime={at}>{new Date(at).toUTCString()}</time>} />;
}

export function ExamReview({ request, onChange }) {
  const { can, whoIs } = useSession();
  const [file, setFile] = useState(null);
  const [copy, setCopy] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const disabled = busy || Boolean(error);
  const pending = request.status === 'pending';
  const reviewed = request.status === 'reviewed';
  const released = request.status === 'released';
  const proof = hasExamProof(request);
  const download = new URLSearchParams({ id: request.id, subject_ref: request.subject_ref });

  async function act(action) {
    if (disabled) return;
    setBusy(true);
    try {
      if (action === 'inspect') setFile(await inspectExamFile(request));
      else if (action === 'working-copy') setCopy(await readExamCopy(request, file));
      else if (action === 'download') {
        const data = await downloadExamFile(request);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(data);
        link.download = `${request.id}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      } else {
        const receipt = await confirmExamFile(request, action, file, copy);
        setFile(null);
        setCopy(null);
        onChange(receipt);
      }
    } catch {
      setError('We could not confirm this action. Reload the request and check its status before taking another step.');
    } finally {
      setBusy(false);
    }
  }

  if (pending && !can('exam.review')) return null;
  return (
    <div className="space-y-3 border-t border-line pt-3 text-sm" aria-busy={busy}>
      {pending && !file && <button type="button" className={buttonClass.secondary} disabled={disabled}
        onClick={() => act('inspect')}>Inspect file</button>}
      {pending && file && <Inspection file={file} disabled={disabled} onReview={() => act('review')} />}
      {pending && file?.workingCopyId && <>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={buttonClass.secondary} disabled={disabled} aria-expanded={Boolean(copy)}
            onClick={() => copy ? setCopy(null) : act('working-copy')}>
            {copy ? 'Hide source copy' : 'View source copy'}
          </button>
          <p className="text-ink-muted">Each time you open the copy, the system logs your access.</p>
        </div>
        {copy && <SourceCopy copy={copy} />}
        {file.complete && copy?.file.complete && (
          <button type="button" className={buttonClass.primary} disabled={disabled}
            onClick={() => act('review')}>Mark complete</button>
        )}
      </>}
      {!pending && <dl className="grid gap-3 sm:grid-cols-2">
        <Decision label="Reviewed by" by={request.reviewed_by} at={request.reviewed_at} />
        {released && proof && <>
          <Decision label="Released by" by={request.released_by} at={request.released_at} />
          <Field label="Fulfilled at" value={<time aria-label="Fulfilled at" dateTime={request.fulfilled_at}>
            {new Date(request.fulfilled_at).toUTCString()}
          </time>} />
          <Field label="Time to fulfill" value={<span aria-label="Time to fulfill">{request.elapsed_ms} ms</span>}
            hint="From filing to availability in the console" />
        </>}
      </dl>}
      {proof && <FileReference file={request} />}
      {reviewed && (proof && can('exam.review') && request.can_release === true ? <>
        <p>Make this reviewed copy available here to {whoIs(request.requested_by)?.name || request.requested_by}.
          No message will be sent.</p>
        <button type="button" className={buttonClass.primary} disabled={disabled}
          onClick={() => act('release')}>Release to bank</button>
      </> : <p className="text-ink-muted">Awaiting release by the reviewer.</p>)}
      {released && proof && can('exam.download') && request.can_download === true &&
        <a className={buttonClass.primary} href={`/api/staff/exam-download?${download}`} download rel="noreferrer"
          aria-disabled={disabled} onClick={event => {
            event.preventDefault();
            act('download');
          }}>
          Download export (JSON)
        </a>}
      {busy && <p role="status">Checking the request…</p>}
      {error && <Banner tone="bad" title="Check the request">{error}</Banner>}
    </div>
  );
}
