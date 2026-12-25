// The client's own people on a wire (EPS-06) and the callback to its payee
// (PAY-2). The core returns both only to signed-in staff. A business whose
// people do not sign in personally has no client record, and says nothing here.
import React from 'react';
import { Field, Panel } from '../ui/Console';
import { Who } from './WireParts';

/** To the second and in UTC: these times are compared with each other. */
export function When({ at }) {
  if (!at) return null;
  return <time dateTime={at}>{at.replace('T', ' ').replace(/(\.\d+)?(Z|\+00:00)$/, ' UTC')}</time>;
}

function Person({ name, role, at, session }) {
  return (
    <span>
      <span className="font-medium text-ink">{name}</span> <span className="text-ink-muted">({role})</span>
      <span className="block text-ink-muted"><When at={at} /></span>
      <span className="block text-xs text-ink-muted [overflow-wrap:anywhere]">Session <span className="font-mono">{session}</span></span>
    </span>
  );
}

const SCREENED = {
  clear: ['Clear', 'No exact name match on the Treasury SDN list'],
  potential_match: ['Potential match', 'Exact name match on the Treasury SDN list'],
};

/** The sanctions check of this wire's payee. Only staff receive it, and only for our own clients' wires. */
export function PayeeScreening({ wire }) {
  const s = wire.beneficiary_screening;
  const [result, meaning] = SCREENED[s?.result] ?? [s?.result ?? null, null];
  return (
    <Field
      label="Payee sanctions screening"
      value={result && <span className={s.result === 'clear' ? '' : 'font-medium text-rose-700'}>{result}</span>}
      empty={s === undefined ? 'Not reported here' : 'No result on file'}
      hint={result && <>{meaning}{s.checked_at && <>{meaning && ' · '}<When at={s.checked_at} /></>}</>}
    />
  );
}

const STOPPED = ['rejected', 'canceled'];

export function ClientApproval({ wire }) {
  const a = wire.client_approval;
  if (!a) return null;
  const waiting = wire.status === 'in_review' ? 'After the limit review'
    : STOPPED.includes(wire.status) ? 'None: the wire was stopped first' : 'Waiting for an approver at the business';
  return (
    <Panel title="Client approval" aria-label="Client approval">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-2">
        <Field label="Prepared by" value={<Person name={a.prepared_by} role={a.prepared_role} at={a.prepared_at} session={a.prepared_session} />} />
        <Field
          label={a.outcome === 'declined' ? 'Declined by' : 'Approved by'}
          value={a.outcome ? <Person name={a.decided_by} role={a.decided_role} at={a.decided_at} session={a.decided_session} /> : null}
          empty={waiting}
          hint={a.note ? `Note: ${a.note}` : null}
        />
      </dl>
    </Panel>
  );
}

const OUTCOME = {
  confirmed: 'Payee details confirmed',
  not_confirmed: 'Payee details not confirmed',
  no_answer: 'No answer',
};

export function PayeeCallback({ wire }) {
  const c = wire.payee_callback;
  const missing = wire.callback;
  if (!c && !missing && !(wire.callback_required && wire.status === 'submitted')) return null;
  return (
    <Panel title="Payee callback" aria-label="Payee callback">
      {c ? (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-3">
          <Field label="Outcome" value={OUTCOME[c.outcome] ?? c.outcome} />
          <Field label="Contact called" value={c.contact_name} hint={`Phone ending ${String(c.contact_phone ?? '').slice(-4)}`} />
          <Field label="Contact verified" value={<When at={c.contact_verified_at} />} hint={c.verification_method} />
          <Field label="Call placed by" value={c.performed_by} />
          <Field label="Call placed" value={<When at={c.performed_at} />} />
          <Field label="Filed by TFE operations" value={<><Who tokenId={c.recorded_by} /><span className="block"><When at={c.recorded_at} /></span></>} />
          <div className="sm:col-span-3">
            <Field
              label="Evidence on file"
              value={(
                <details>
                  <summary className="cursor-pointer text-accent">Reference {c.reference}</summary>
                  <p className="my-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{c.evidence_text}</p>
                  <p className="text-xs text-ink-muted [overflow-wrap:anywhere]">SHA-256 <span className="font-mono">{c.evidence_sha256}</span></p>
                </details>
              )}
            />
          </div>
        </dl>
      ) : (
        <p className="px-5 py-4 text-sm text-ink-muted">
          {missing && <>No verified contact was available. <Who tokenId={missing.recorded_by} /> recorded this <When at={missing.recorded_at} />. </>}
          {wire.callback_required && 'No completed call is on file. The approver cannot approve this wire until operations confirm the payee.'}
        </p>
      )}
    </Panel>
  );
}
