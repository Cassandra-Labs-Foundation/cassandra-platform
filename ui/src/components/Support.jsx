import React, { useEffect, useState } from 'react';
import { fetchExamSupport, fetchSupportInbox, referContact } from '../lib/api';
import { useSession } from '../lib/context/SessionContext';
import { Banner, LoadingPanel, Panel, Pill, buttonClass } from './ui/Console';

function Reference({ children, label }) {
  return <span aria-label={label} className="break-all font-mono text-xs">{children}</span>;
}

function Record({ item, children }) {
  const { whoIs } = useSession();
  const author = whoIs(item.created_by);
  const referral = Boolean(item.contact_id);
  return (
    <li className="space-y-2 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Pill>{referral ? 'Referred to TFE compliance' : 'In-app question'}</Pill>
        <time dateTime={item.created_at} className="text-xs text-ink-muted">{new Date(item.created_at).toUTCString()}</time>
      </div>
      <p className="whitespace-pre-wrap break-words text-ink">{referral ? item.reason : item.message}</p>
      <div className="space-y-1 text-xs text-ink-muted">
        {referral && <p>Referral <Reference>{item.id}</Reference></p>}
        <p>Contact <Reference>{referral ? item.contact_id : item.id}</Reference></p>
        <p>{referral ? 'Referred by' : 'Submitted by'} {author?.name} <Reference>{item.created_by}</Reference></p>
      </div>
      {children}
    </li>
  );
}

function Handoff({ contact }) {
  const [reason, setReason] = useState('');
  const [receipt, setReceipt] = useState(contact.referral_id);
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState('');
  const disabled = saving || uncertain || !/[\p{L}\p{N}]/u.test(reason);

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    setSaving(true);
    setError('');
    try {
      const saved = await referContact(contact.subject_ref, contact.id, reason);
      if (!saved?.id || !Number.isFinite(Date.parse(saved.created_at))) throw new Error('Unconfirmed receipt');
      setReceipt(saved.id);
    } catch (err) {
      if ([400, 401, 403, 404, 422].includes(err.status)) {
        setError(err.message);
      } else {
        setUncertain(true);
        setError('We could not confirm the referral. Reload this business and check for a receipt before trying again.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (receipt) return (
    <p role="status" className="rounded-md bg-canvas p-3">
      Referred to TFE compliance · <Reference label="Referral ID">{receipt}</Reference>
    </p>
  );
  return (
    <form className="space-y-2 pt-1" onSubmit={submit}>
      <label className="block font-medium text-ink">
        Reason for referral
        <textarea required maxLength={4000} rows={2} value={reason} disabled={saving || uncertain}
          className="mt-1 block w-full rounded-lg border border-line p-3 font-normal focus:border-accent"
          onChange={event => setReason(event.target.value)} />
      </label>
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      <button type="submit" className={buttonClass.primary} disabled={disabled}>
        {saving ? 'Referring…' : 'Refer to TFE compliance'}
      </button>
    </form>
  );
}

export function SupportInbox({ subject }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchSupportInbox(subject)
      .then(data => { if (active) setItems(data); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [subject]);

  return (
    <Panel title="Support inbox" aria-label="Support inbox" bodyClassName="text-sm"
      meta="Refer a question for internal review. The customer will receive no message.">
      {error && <Banner tone="bad" title="Could not load support inbox">{error}</Banner>}
      {!items && !error && <LoadingPanel>Loading questions…</LoadingPanel>}
      {items?.length === 0 && <p className="px-5 py-4 text-ink-muted">No in-app questions for this business.</p>}
      {items?.length > 0 && <ul className="divide-y divide-line">
        {items.map(item => <Record key={item.id} item={item}><Handoff contact={item} /></Record>)}
      </ul>}
    </Panel>
  );
}

export function SupportHistory({ title, items, empty }) {
  return (
    <section aria-label={title} className="space-y-2">
      <h4 className="font-medium">{title} · {items.length}</h4>
      {!items.length ? <p className="text-ink-muted">{empty}</p> :
        <ul className="divide-y divide-line rounded-lg border border-line">
          {items.map(item => <Record key={item.id} item={item} />)}
        </ul>}
    </section>
  );
}

export function ExamSupport({ request }) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchExamSupport(request)
      .then(data => { if (active) setRecords(data); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [open, request]);

  return (
    <div className="space-y-3 border-t border-line pt-3 text-sm">
      <button type="button" className={buttonClass.secondary} aria-expanded={open}
        onClick={() => { setOpen(!open); setRecords(null); setError(''); }}>
        {open ? 'Hide support contacts and referrals' : 'View support contacts and referrals'}
      </button>
      {open && error && <Banner tone="bad" title="Could not load support history">{error}</Banner>}
      {open && !records && !error && <LoadingPanel>Loading support history…</LoadingPanel>}
      {open && records && <>
        <p className="text-ink-muted">In-app questions and their internal referrals recorded during this request period.</p>
        <SupportHistory title="Support contacts" items={records.contacts} empty="No in-app questions in this period." />
        <SupportHistory title="Referrals" items={records.referrals} empty="No referrals for these questions in this period." />
      </>}
    </div>
  );
}
