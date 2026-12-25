import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Landmark } from 'lucide-react';
import {
  approveOpening, fetchOpenings, followUpSavings, formatCents, formatWhen, recommendOpening, recommendSavings,
} from '../lib/api';
import { useSession } from '../lib/context/SessionContext';
import IdentityEvidence from './IdentityEvidence';

const UNCONFIRMED = 'Could not confirm the update. Refresh the queue before retrying. It may already be recorded.';

/** A dated staff note, with its author. */
function StaffNote({ title, line, reason, by, at, seat }) {
  const { whoIs } = useSession();
  const author = whoIs(by);
  return (
    <div className="mt-3 border-l-2 border-blue-200 pl-3">
      <p className="font-medium">{title}</p>
      <p className="my-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{reason}</p>
      <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">
        {line} {author?.name || by} ({author?.seatLabel || seat}) · {' '}
        <time dateTime={at}>{new Date(at).toLocaleString('en-US', { timeZoneName: 'short' })}</time>
      </p>
    </div>
  );
}

/**
 * A savings request that follows the business's first bank decision. The
 * analyst advises once, the bank records once what is still needed, and the
 * request stays on hold.
 */
function SavingsReview({ row, onSaved }) {
  const { can } = useSession();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const review = row.savings_review;
  const recommend = review.can_recommend && can('savings.recommend');
  const follow = Boolean(review.recommended_by) && !review.follow_up_by && can('savings.follow_up');

  async function submit(event) {
    event.preventDefault();
    if (saving || !reason.trim()) return;
    setSaving(true);
    setError('');
    try {
      const saved = await (recommend ? recommendSavings : followUpSavings)(row.id, reason.trim());
      setReason('');
      onSaved({ id: row.id, entity_id: row.entity_id, savings_review: saved.savings_review });
    } catch (e) {
      setError(e.status && e.status < 500 ? e.message : UNCONFIRMED);
    } finally {
      setSaving(false);
    }
  }

  return <>
    <p data-savings-hold className="mt-2 rounded-md bg-amber-50 p-3 text-amber-900">
      On hold. This savings account needs independent identity evidence and its own signed savings terms. The checking approval does not cover it.
    </p>
    {review.recommended_by && <StaffNote title="TFE recommendation · Approval" line="Recommended by" seat="TFE analyst"
      reason={review.recommendation_reason} by={review.recommended_by} at={review.recommended_at} />}
    {review.follow_up_by && <StaffNote title="Bank follow-up · Still on hold" line="Follow-up requested by" seat="Bank reviewer"
      reason={review.follow_up_reason} by={review.follow_up_by} at={review.follow_up_at} />}
    {(recommend || follow) && (
      <form onSubmit={submit} className="mt-2">
        <label className="block text-slate-700">{recommend ? 'Recommendation reason' : 'Follow-up reason'}
          <textarea className="mt-1 block w-full border border-slate-300 rounded-md p-2" required rows={4} maxLength={2000}
            value={reason} onChange={(e) => setReason(e.target.value)} disabled={saving} />
        </label>
        <p className="mt-1 text-xs text-slate-600">
          {recommend ? 'The bank can read this permanent note. The request stays on hold.'
            : 'Staff can read this permanent note. It is not sent to the client and the request stays on hold.'}
        </p>
        <button type="submit" disabled={saving || !/\p{L}/u.test(reason)}
          className="mt-2 rounded-md px-3 py-2 bg-blue-700 text-white font-medium disabled:opacity-50">
          {saving ? 'Saving…' : recommend ? 'Recommend approval' : 'Request follow-up'}
        </button>
        {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
      </form>
    )}
  </>;
}

function Application({ row, onSaved }) {
  const { can, whoIs } = useSession();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const approved = row.status === 'approved';
  const open = row.status === 'open';
  const note = approved ? row.reason : reason;
  const savings = Boolean(row.savings_review);
  const recommend = row.status === 'pending' && !savings && !row.recommended_by && can('opening.recommend');
  // Missing read evidence (e.g. an old core deployment) also disables release.
  const approve = !open && !savings && row.identity_hold === false && can('opening.approve');
  const valid = note?.trim() && (!recommend || /\p{L}/u.test(note));

  async function submit(event) {
    event.preventDefault();
    if (saving || !valid || (!approve && !recommend)) return;
    setSaving(true);
    setError('');
    try {
      const write = recommend ? recommendOpening : approveOpening;
      const result = await write(row.id, note.trim());
      onSaved(result);
    } catch (e) {
      setError(e.status && e.status < 500 ? e.message :
        UNCONFIRMED);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li data-opening-id={row.id} className="p-4 grid md:grid-cols-2 gap-4 text-sm">
      <div>
        <Link className="font-semibold text-blue-700 hover:underline" href={`/members/${row.entity_id}`}>
          {row.entity_name}
        </Link>
        <p className="mt-1 text-slate-700">
          <span className="capitalize">{row.account_type.replaceAll('_', ' ')}</span>
          {' · '}{row.opening_deposit_cents ? formatCents(row.opening_deposit_cents) + ' opening deposit' : 'No opening deposit'}
        </p>
        <p className="mt-1 text-xs text-slate-500 break-all">{row.id}</p>
        <p className="text-xs text-slate-500">Requested {formatWhen(row.created_at)}</p>
      </div>
      <div>
        <p className={open ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-800'}>
          {open ? 'Open' : approved ? 'Approved · ledger setup incomplete' : 'Pending bank approval'}
        </p>
        {savings && <SavingsReview row={row} onSaved={onSaved} />}
        {open && row.identity_hold === true && (
          <p className="mt-2 rounded-md bg-amber-50 p-3 text-amber-900">
            Identity confirmation for this open account is missing or out of date.
          </p>
        )}
        {!open && !savings && row.identity_hold !== false && (
          <p className="mt-2 rounded-md bg-amber-50 p-3 text-amber-900">
            {row.identity_hold === true
              ? 'Independent identity checks and bank confirmation are required before any account can open for this business.'
              : 'Identity hold status unavailable. Refresh applications before deciding.'}
          </p>
        )}
        {row.recommended_by && (
          <StaffNote title="TFE recommendation · Approval" line="Recommended by" seat="TFE analyst"
            reason={row.recommendation_reason} by={row.recommended_by} at={row.recommended_at} />
        )}
        {row.approved_at && <>
          <p className="mt-1 whitespace-pre-wrap break-words">{row.reason}</p>
          <p className="text-xs text-slate-500 break-all">Approved {formatWhen(row.approved_at)} by {whoIs(row.approved_by)?.name ?? row.approved_by}</p>
        </>}
        {can('opening.review') && <IdentityEvidence row={row} onChanged={onSaved} />}
        {(recommend || approve) && (
          <form onSubmit={submit} className="mt-2">
            {approved ? <p className="mb-2">The original reviewer can retry this opening.</p> :
              <label className="block text-slate-700">{recommend ? 'Recommendation reason' : 'Approval reason'}
                <textarea className="mt-1 block w-full border border-slate-300 rounded-md p-2" required rows={4} maxLength={2000}
                  value={reason} onChange={(e) => setReason(e.target.value)} disabled={saving} />
              </label>}
            {recommend && <p className="mt-1 text-xs text-slate-600">
              The bank can read this permanent note. All applications for this business will wait for independent checks.
            </p>}
            <button type="submit" disabled={saving || !valid}
              className="mt-2 rounded-md px-3 py-2 bg-blue-700 text-white font-medium disabled:opacity-50">
              {saving ? 'Saving…' : recommend ? 'Recommend approval' : approved ? 'Retry opening' : 'Approve account'}
            </button>
            {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
          </form>
        )}
      </div>
    </li>
  );
}

export default function OpeningQueue() {
  const { user } = useSession();
  if (!user.seat) return <p className="mb-8 text-sm text-slate-600">Sign in to review account applications.</p>;
  return <StaffQueue />;
}

function StaffQueue() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [partial, setPartial] = useState(false);
  useEffect(() => {
    let current = true;
    setRows(null);
    setError('');
    Promise.all(['pending', 'approved', 'open'].map(fetchOpenings)).then((lists) => {
      if (!current) return;
      setPartial(lists.some((list) => list.hitCap));
      setRows([...new Map(lists.flat().map((row) => [row.id, row])).values()]);
    }).catch((e) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [version]);

  function updateApplication(result) {
    // POST returns a decision, not a fresh queue projection. A first note
    // puts every sibling on hold, including previously unmarked requests.
    setRows(current => current?.map(row => {
      if (row.entity_id !== result.entity_id) return row;
      const updated = row.id === result.id ? { ...row, ...result } : row;
      return result.recommended_by ? { ...updated, identity_hold: true } : updated;
    }));
  }

  return (
    <section aria-labelledby="account-openings" className="mb-8">
      <div className="flex items-center justify-between mb-1">
        <h2 id="account-openings" className="text-lg font-semibold flex items-center">
          <Landmark size={18} className="mr-2 text-blue-700" /> Account openings
        </h2>
        <button type="button" className="text-sm text-blue-700" onClick={() => setVersion(v => v + 1)}>Refresh applications</button>
      </div>
      <p className="text-sm text-slate-600 mb-4">Review the business file before approval. Approval opens the account and credits any opening deposit.</p>
      {partial && <p role="alert">Some applications could not be displayed.</p>}
      {error ? <p role="alert" className="text-red-700">{error}</p> : !rows ? <p>Loading applications…</p> :
        <ul className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
          {!rows.length && <li className="p-4 text-sm">No business applications.</li>}
          {rows.map(row => <Application key={row.id} row={row} onSaved={updateApplication} />)}
        </ul>}
    </section>
  );
}
