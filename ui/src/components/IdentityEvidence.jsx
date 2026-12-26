import React, { useEffect, useState } from 'react';
import { fetchIdentityReview, releaseIdentity } from '../lib/api';
import { useSession } from '../lib/context/SessionContext';

const PROBLEMS = {
  missing: 'No check on file',
  no_record_of_subject: 'No record of this owner',
  no_trustee: 'No trustee on file. Record who controls this trust',
  no_owners_on_file: 'No owners on file. Record who owns this company. A control person alone does not clear this',
  ownership_loop: 'Its recorded owners lead round in a loop or past ten layers',
  simulated: 'Simulated result. No provider was asked',
  partner_attested: 'The partner vouched. No provider was asked',
  no_provider: 'The check names no provider result',
  sanctions_stop: 'Stopped by the sanctions screen',
  denied: 'Denied',
  denied_since: 'A later check was denied',
  undecided: 'The provider has not decided',
  test_environment: 'A test result cannot support a production account',
  not_screened: 'No Treasury screen is tied to this check',
  sanctions_hold: 'A sanctions hold is open',
  stale: 'Out of date. Owners, roles or identity details changed after this check',
  check_too_old: 'Old check. Run it again',
  list_read_too_old: 'Old sanctions list read. Run the check again',
};
const BASIS = {
  business: 'the business',
  owner: 'owner',
  controlling_person: 'control person',
  trustee: 'trustee',
  administrator: 'administrator',
  approver: 'approver',
  viewer: 'viewer',
};

function Time({ at }) {
  return <time dateTime={at}>{new Date(at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</time>;
}

const Old = () => <strong className="font-medium text-amber-900"> (old)</strong>;

// A test environment may put its own sample person in the answer.
const Mismatch = () => <strong className="block font-medium text-amber-900">The name or birth date the provider decided on is not the one on file</strong>;

/** Clear is green only for a live approval of this party's own details. */
function verdict({ problem, verification: v }) {
  if (problem === 'undecided' && v?.status === 'expired') return ['text-amber-900', 'The check expired before anyone decided. It needs a new one'];
  if (problem) return ['text-amber-900', PROBLEMS[problem] ?? problem];
  if (v?.details_match === false) return ['text-amber-900', 'The provider approved other details than the ones on file. The Treasury screen is clear'];
  if (v?.environment === 'test') return ['text-amber-900', 'Approved in the provider\u2019s test environment only. The Treasury screen is clear'];
  return ['text-emerald-800', 'Provider check and Treasury screen clear, both inside the limits'];
}

/** One check: when, who decided, their reference, and the Treasury list behind it. */
function Check({ check }) {
  if (!check) return null;
  if (check.evidence_kind !== 'provider') {
    return <p className="text-xs text-slate-600">Recorded <Time at={check.checked_at} />{check.check_is_old && <Old />}</p>;
  }
  return (
    <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">
      {check.provider}{check.environment === 'test' ? ' test environment' : ''} · {check.status} · reference {check.provider_reference} · checked <Time at={check.checked_at} />{check.check_is_old && <Old />}
      {check.details_match === false ? <Mismatch /> : <br />}
      Treasury SDN list read <Time at={check.screened_at} />{check.list_read_is_old && <Old />}, published <Time at={check.list_published_at} />, no name match · {check.screening_reference}
    </p>
  );
}

const Subject = ({ item }) => (
  <p className="font-medium [overflow-wrap:anywhere]">
    {item.name || item.entity_id}
    <span className="font-normal text-slate-600"> · {(item.basis ?? []).map((b) => BASIS[b] ?? b).join(', ')}</span>
  </p>
);

/** Parties below 25% where the trace stops, with the reason. They hold nothing up. */
function Notes({ notes }) {
  if (!notes?.length) return null;
  return (
    <ul className="space-y-1 text-slate-700" data-ownership-notes>
      {notes.map((n) => <li key={n.entity_id} className="[overflow-wrap:anywhere]"><span className="font-medium">{n.name}</span> · trace stops here: {n.reason}</li>)}
    </ul>
  );
}

/**
 * The evidence behind one application, read when a reviewer asks for it. The
 * release form appears only when the core says this person could release now.
 */
export default function IdentityEvidence({ row, onChanged }) {
  const { can, whoIs } = useSession();
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let current = true;
    setFile(null);
    fetchIdentityReview(row.id)
      .then((read) => { if (current) setFile(read); })
      .catch((e) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [open, version, row.id]);

  async function release(event) {
    event.preventDefault();
    if (saving || !reason.trim()) return;
    setSaving(true);
    setError('');
    try {
      await releaseIdentity(row.id, reason.trim(), file.subjects.map((s) => s.verification.id));
      setReason('');
      const saved = await fetchIdentityReview(row.id);
      setFile(saved);
      onChanged({ id: row.id, entity_id: row.entity_id, identity_hold: saved.identity_hold });
    } catch (e) {
      setError(e.status && e.status < 500 ? e.message :
        'Could not confirm the release. Read the evidence again before retrying. It may already be recorded.');
    } finally {
      setSaving(false);
    }
  }

  const blockers = file && file.identity_hold ? [
    file.savings_terms_required && 'Signed savings terms are not on file, and there is no way to record them yet.',
    !file.control_person_recorded && 'No control person is recorded.',
    !file.ownership_complete && `Ownership is incomplete. ${(file.ownership_gaps ?? []).join('; ')}`,
    file.subjects.some((s) => s.problem) && 'Something below is missing or cannot be relied on.',
  ].filter(Boolean) : [];

  return (
    <div className="mt-3" data-identity-evidence>
      <button type="button" aria-expanded={open} className="text-sm font-medium text-blue-700 hover:underline"
        onClick={() => { setError(''); setOpen((v) => !v); }}>
        {open ? 'Hide identity evidence' : 'Review identity evidence'}
      </button>
      {open && error && (
        <p role="alert" className="mt-2 text-red-700">{error}{' '}
          <button type="button" className="underline" onClick={() => { setError(''); setVersion((v) => v + 1); }}>Read again</button>
        </p>
      )}
      {open && !file && !error && <p className="mt-2 text-slate-600">Reading identity evidence…</p>}
      {open && file && (
        <div className="mt-2 rounded-md border border-slate-200 p-3 space-y-3">
          {blockers.length > 0 && (
            <div>
              <p className="font-medium text-amber-900">Why this application is on hold</p>
              <ul className="list-disc pl-5 text-amber-900">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
          )}
          {file.owners_recorded === false && (
            <p className="rounded-md bg-amber-50 p-3 text-amber-900" data-no-owners>
              No owners are on file for this business, so nobody who owns it has been checked.
              A release will record that.
            </p>
          )}
          {file.provisional_limits && (
            <p className="text-xs text-slate-600">
              Checks count for {file.provisional_limits.identity_check_days} days and a sanctions list read
              for {file.provisional_limits.sanctions_list_days}, until the account opens. These limits are provisional
              until the bank confirms them.
            </p>
          )}
          <ul className="space-y-2">
            {file.subjects.map((s) => {
              const [tone, text] = verdict(s);
              return (
                <li key={`${s.entity_id ?? s.name} ${s.verification?.id ?? s.problem}`}>
                  <Subject item={s} />
                  <p className={tone}>{text}</p>
                  <Check check={s.verification} />
                </li>
              );
            })}
          </ul>
          <Notes notes={file.ownership_notes} />
          {file.releases.map((r) => (
            <div key={r.id} className="border-l-2 border-blue-200 pl-3">
              <p className="font-medium">{r.stands ? 'Identity hold released' : 'Earlier release, no longer in effect'}</p>
              {!r.stands && <p>The owners, roles, identity details or checks changed after it, or its checks grew old before the account opened.</p>}
              {r.owners_recorded === false && <p className="text-amber-900">No owners were on file at this release.</p>}
              <p className="my-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{r.reason}</p>
              <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">
                Released by {whoIs(r.released_by)?.name || r.released_by} · <Time at={r.released_at} />
              </p>
              <details className="mt-1">
                <summary className="cursor-pointer text-blue-700">Checks relied on ({r.evidence.length})</summary>
                <ul className="mt-1 space-y-2">
                  {r.evidence.map((e) => <li key={e.entity_id}><Subject item={e} /><Check check={e.verification} /></li>)}
                </ul>
                <Notes notes={r.ownership_notes} />
              </details>
            </div>
          ))}
          {file.can_release && can('identity.release') && (
            <form onSubmit={release}>
              <label className="block text-slate-700">Release reason
                <textarea className="mt-1 block w-full border border-slate-300 rounded-md p-2" required rows={3} maxLength={2000}
                  value={reason} onChange={(e) => setReason(e.target.value)} disabled={saving} />
              </label>
              <p className="mt-1 text-xs text-slate-600">
                This permanently records your decision and the {file.subjects.length} checks above. It does not open the account. You still approve it separately.
              </p>
              <button type="submit" disabled={saving || !/\p{L}/u.test(reason)}
                className="mt-2 rounded-md px-3 py-2 bg-blue-700 text-white font-medium disabled:opacity-50">
                {saving ? 'Saving…' : 'Release identity hold'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
