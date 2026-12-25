import React, { useState } from 'react';
import { confirmExamFile, inspectExamFile } from '../lib/api';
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
      <p className="text-ink-muted">Counts cover the records listed below as of the filing date.</p>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {sources.map(({ key, label, status, count, detail }) => (
          <li key={key} className="space-y-1 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-medium">{label}</strong>
              <Pill tone={tones[status]} className="tabular-nums">
                {status[0].toUpperCase() + status.slice(1)}{count !== null && ` · ${count}`}
              </Pill>
            </div>
            <p className="text-ink-muted">{detail}</p>
          </li>
        ))}
      </ul>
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const disabled = busy || Boolean(error);
  const pending = request.status === 'pending';
  const reviewed = request.status === 'reviewed';
  const released = request.status === 'released';
  const limited = request.scope === 'written_support';
  const proof = limited && request.manifest_id && /^[a-f0-9]{64}$/.test(request.sha256);
  const download = new URLSearchParams({ id: request.id, subject_ref: request.subject_ref });

  async function act(action) {
    if (disabled) return;
    setBusy(true);
    try {
      if (action === 'inspect') setFile(await inspectExamFile(request));
      else {
        const receipt = await confirmExamFile(request, action, action === 'review' ? file : request);
        setFile(null);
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
      {!pending && <dl className="grid gap-3 sm:grid-cols-2">
        <Decision label="Reviewed by" by={request.reviewed_by} at={request.reviewed_at} />
        {released && <>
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
        <a className={buttonClass.primary} href={`/api/staff/exam-download?${download}`} download rel="noreferrer">
          Download export (JSON)
        </a>}
      {busy && <p role="status">Checking the request…</p>}
      {error && <Banner tone="bad" title="Check the request">{error}</Banner>}
    </div>
  );
}
