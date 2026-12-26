// The end-of-day sweep on a business record, for the bank reviewer: what the
// customer signed, the run, and each program bank's amount against one total
// (core: GET /accounts/{id}/sweep and POST /sweep/runs, cu_admin only).
//
// The core chooses the banks and amounts and posts each date once, however
// often it is submitted. So this screen sends only the account and date, and
// after every attempt it reads the record again and reports what that shows.
// Until the record can be read, it offers nothing but another read.
import React, { useId, useRef, useState } from 'react';
import Link from 'next/link';
import { Fact, Panel, Pill, buttonClass } from '../ui/Console';
import { fetchSweep, formatCents, runSweep } from '../../lib/api';
import { When } from './SweepAccess';

const NOTICE_TONE = { good: 'text-emerald-700', warn: 'text-amber-800', bad: 'text-rose-700' };

// The core dates a run by the UTC day.
const today = () => new Date().toISOString().slice(0, 10);
const dayAfter = (day) => new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);

const HELD = 'Held. The account is frozen or restricted, or another hold stops money from moving.';
const REFUSED = {
  sweep_not_signed: 'No signed instruction is on file for this account.',
  sweep_nothing_to_place: 'There is nothing above the target that the program banks can take.',
  sweep_date_not_today: 'The core starts a sweep only for the current UTC date, and that date has passed.',
  sweep_balance_changed: 'The available balance changed before posting, so nothing was posted. Run it again to use the new balance.',
};

/** Why the core refused, in words. An unfamiliar reason is shown as the core gave it. */
function refusal(err) {
  if (REFUSED[err.code]) return REFUSED[err.code];
  if (err.status === 401) return 'Your sign-in has ended. Sign in again.';
  return `${err.message.replace(/[.\s]*$/, '')}.`;
}

/** What the record, just read, says about one date. */
function recordNotice(record, date) {
  const { run } = record;
  if (run?.as_of === date && run.status === 'posted') {
    return { tone: 'good', text: `The record shows the sweep for ${date} is posted.` };
  }
  if (run?.status === 'posting') {
    return {
      tone: 'warn',
      text: `The sweep for ${run.as_of} is not finished. It may still be posting, so wait a minute and check the record again. If it has stopped, finish it here. Confirmed postings are kept and nothing is posted twice.`,
    };
  }
  return { tone: 'warn', text: `The record shows no sweep for ${date}.` };
}

/**
 * What to say after a run was submitted, from the core's answer and the record
 * read again. `locked` hides the figures and the action until the record has
 * been read, because what is on screen may be out of date.
 */
function runNotice({ err, result, date, record }) {
  const refused = err?.status >= 400 && err.status < 500;
  const held = err?.code === 'sweep_account_restricted';
  const working = ['sweep_run_in_progress', 'idempotency_request_in_progress'].includes(err?.code);

  if (!record) {
    const text = result ? `The core posted the sweep for ${date} as run ${result.id}.`
      : held ? HELD
        : working ? `Another request is still posting the sweep for ${date}.`
          : refused ? `Not run. ${refusal(err)}`
            : `We could not confirm what happened to the sweep for ${date}.`;
    return { tone: result || working ? 'warn' : 'bad', locked: true, text: `${text} The record could not be read afterwards. Check it before doing anything else.` };
  }

  const { run } = record;
  if (result) {
    if (run?.id !== result.id || run.status !== 'posted') {
      return { tone: 'warn', locked: true, text: `The core answered that run ${result.id} is posted, but the record does not show it yet. Check the record again.` };
    }
    return {
      tone: 'good',
      text: result.already_posted
        ? `The sweep for ${date} was already posted. Nothing was posted again.`
        : `Posted. ${formatCents(run.amount_cents)} left the operating account for the program banks below.`,
    };
  }
  if (run?.as_of === date && run.status === 'posted') return recordNotice(record, date);
  if (held) {
    return {
      tone: 'bad',
      text: run?.status === 'posting'
        ? `${HELD} The sweep for ${run.as_of} stopped before it was finished. Confirmed postings are kept. After the hold is released, finish it here.`
        : `${HELD} Nothing was posted for ${date}. After the hold is released, run it again.`,
    };
  }
  if (working) return { tone: 'warn', text: `Still in progress. Another request is posting the sweep for ${date}. Wait a minute, then check the record again.` };
  if (refused) return { tone: 'bad', text: `Not run. ${refusal(err)}` };
  const found = recordNotice(record, date);
  return {
    tone: 'bad',
    text: `We did not get a clear answer from the core. ${found.text}${run?.status === 'posting' ? '' : ' It may still be starting, so wait a minute and check again. The core never posts the same date twice.'}`,
  };
}

const Id = ({ children }) => <span className="break-all font-mono text-xs">{children}</span>;
const Day = ({ value }) => <><time dateTime={value}>{value}</time> (UTC)</>;

/** What the core said, or that it did not say. Never a zero for an unknown. */
export const reported = (cents) => (cents === undefined ? 'Not reported' : formatCents(cents));

/** Where the money held for wires sits, when there is any. */
export function reservedSplit(sweep) {
  if (!sweep.reserved_cents || sweep.placements.some((p) => p.reserved_cents === undefined)) return null;
  const placed = sweep.placements.reduce((sum, p) => sum + p.reserved_cents, 0);
  return `${formatCents(placed)} at program banks, ${formatCents(sweep.reserved_cents - placed)} in the operating account`;
}

function Balances({ sweep, suspended }) {
  const transit = sweep.in_transit_cents;
  return (
    <div className="space-y-3 px-5 py-4">
      <h3 className="font-semibold">Balances</h3>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
        <Fact label="Total" strong hint="Operating plus sweep">{formatCents(sweep.total_balance_cents)}</Fact>
        <Fact label="Operating balance" strong>{formatCents(sweep.operating_balance_cents)}</Fact>
        <Fact label="Sweep balance" strong>{formatCents(sweep.sweep_balance_cents)}</Fact>
        <Fact label="Reserved for wires" strong hint={reservedSplit(sweep)}>{reported(sweep.reserved_cents)}</Fact>
        <Fact label="Available" strong hint={suspended ? 'The freeze stops it leaving now' : 'What a new wire could use now'}>{reported(sweep.available_cents)}</Fact>
        {transit !== 0 && (
          <Fact label="In transit" strong hint="Left the operating account, not yet recorded at a program bank. Counted in the sweep balance.">
            {formatCents(transit)}
          </Fact>
        )}
      </dl>
    </div>
  );
}

function Instruction({ sweep }) {
  const { enrollment, disclosure } = sweep;
  const nameOf = (person) => (person === enrollment.signed_by ? enrollment.signed_by_name : null) ?? person;
  const bankName = (id) => disclosure.program_banks.find((b) => b.program_bank === id)?.name ?? id;
  return (
    <div className="space-y-3 px-5 py-4">
      <h3 className="font-semibold">Signed instruction</h3>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        <Fact label="Signed by">{nameOf(enrollment.signed_by)}</Fact>
        <Fact label="Signed"><When value={enrollment.signed_at} /></Fact>
        <Fact label="Target balance" hint="Kept in the operating account">{formatCents(enrollment.target_balance_cents)}</Fact>
        <Fact label="Terms version"><Id>{enrollment.disclosure_version}</Id></Fact>
      </dl>
      {enrollment.exclusions.length === 0 ? <p className="text-ink-muted">The customer has excluded no program bank.</p> : (
        <ul className="space-y-2">
          {enrollment.exclusions.map((x) => (
            <li key={x.program_bank}>
              <p className="font-medium">{bankName(x.program_bank)} excluded</p>
              <p className="whitespace-pre-wrap">{x.reason}</p>
              <p className="text-xs text-ink-muted">{nameOf(x.excluded_by)} · <When value={x.excluded_at} /></p>
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary className="cursor-pointer font-medium text-accent">Read the signed terms</summary>
        <p className="mt-2 whitespace-pre-wrap leading-relaxed">{disclosure.text}</p>
      </details>
    </div>
  );
}

function LatestRun({ run }) {
  const posted = run.status === 'posted';
  return (
    <div className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Latest run</h3>
        <Pill tone={posted ? 'good' : 'warn'}>{posted ? 'Posted' : 'Not finished'}</Pill>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        <Fact label="Run ID"><Id>{run.id}</Id></Fact>
        <Fact label="Sweep date"><Day value={run.as_of} /></Fact>
        <Fact label={posted ? 'Amount swept' : 'Amount planned'}>{formatCents(run.amount_cents)}</Fact>
        {run.posted_at && <Fact label="Posted"><When value={run.posted_at} /></Fact>}
      </dl>
    </div>
  );
}

/** Every program bank's amount, and whether they add up to the sweep balance. */
function Placements({ sweep }) {
  const headingId = useId();
  const { placements, in_transit_cents: transit, sweep_balance_cents: swept } = sweep;
  const placed = placements.reduce((sum, p) => sum + p.amount_cents, 0);
  const anyReserved = placements.some((p) => p.reserved_cents > 0);
  const matches = placed + transit === swept && swept + sweep.operating_balance_cents === sweep.total_balance_cents;
  return (
    <div className="py-4">
      <h3 id={headingId} className="px-5 font-semibold">Program bank placements</h3>
      {placements.length === 0 ? <p className="mt-2 px-5 text-ink-muted">No money is recorded at a program bank.</p> : (
        <div className="mt-2 overflow-x-auto">
          <table aria-labelledby={headingId} className="w-full text-sm [overflow-wrap:normal]">
            <thead className="text-left text-xs text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2.5 pl-5 pr-3 font-medium sm:pr-5">Example program bank</th>
                <th scope="col" className="px-3 py-2.5 text-right sm:px-5 font-medium">Amount</th>
                {anyReserved && <th scope="col" className="px-3 py-2.5 font-medium sm:px-5">Held for a wire</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-b border-line">
              {placements.map((p) => (
                <tr key={p.program_bank}>
                  <th scope="row" className="py-2.5 pl-5 pr-3 text-left font-normal sm:pr-5">{p.name}</th>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right sm:px-5 tabular-nums">{formatCents(p.amount_cents)}</td>
                  {anyReserved && (
                    <td className="px-3 py-2.5 sm:px-5">
                      {p.reserved_cents > 0 ? (
                        <>
                          <span className="font-medium tabular-nums">{formatCents(p.reserved_cents)} reserved</span>{' '}
                          {p.wires.map((id) => (
                            <Link key={id} href={`/wires/${id}`} title={id} className="whitespace-nowrap text-accent hover:text-accent-deep">
                              Wire <span className="font-mono text-xs">{id.slice(0, 8)}</span>{' '}
                            </Link>
                          ))}
                        </>
                      ) : <span className="text-ink-soft">None</span>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(placements.length > 0 || !matches) && (
        <p role={matches ? undefined : 'alert'} className={`mt-3 px-5 tabular-nums ${matches ? '' : 'text-rose-700'}`}>
          {placements.length} program {placements.length === 1 ? 'bank holds' : 'banks hold'} {formatCents(placed)}
          {transit !== 0 && `, with ${formatCents(transit)} in transit`}.{' '}
          {matches ? 'This adds up to the sweep balance.' : `This does not add up to the balances shown above. Do not rely on these figures until the difference is explained.`}
        </p>
      )}
    </div>
  );
}

function Receipts({ rows, accountId }) {
  return (
    <div className="space-y-2 px-5 py-4">
      <h3 className="font-semibold">Latest incoming wires credited to this account</h3>
      {rows === null ? <p role="alert" className="text-rose-700">Could not read the incoming wires. This does not mean there are none.</p>
        : rows.length === 0 ? <p className="text-ink-muted">None among the latest incoming wires.</p> : (
          <ul className="space-y-2">
            {rows.map((w) => (
              <li key={w.id}>
                <p><span className="tabular-nums">{formatCents(w.amount_cents)}</span> from {w.sender}</p>
                <p className="text-xs text-ink-muted">Receipt <Id>{w.id}</Id></p>
              </li>
            ))}
          </ul>
        )}
      <Link href={`/accounts/${accountId}`} className="inline-block text-accent hover:text-accent-deep">See every wire on the account</Link>
    </div>
  );
}

/** What the reviewer can do now: run today's sweep, finish an earlier one, or nothing, and why. */
function Action({ sweep, accountStatus, busy, onRun, onCheck }) {
  const { run, enrollment } = sweep;
  const now = today();
  const check = <button type="button" disabled={busy} onClick={onCheck} className={buttonClass.secondary}>Check the record again</button>;
  if (run?.status === 'posting') {
    return (
      <>
        <p>The sweep for <Day value={run.as_of} /> is not finished. Finishing it posts only what is missing.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => onRun(run.as_of)} className={buttonClass.primary}>Finish the sweep for {run.as_of}</button>
          {check}
        </div>
      </>
    );
  }
  if (run?.as_of >= now) return <p>The sweep for <Day value={run.as_of} /> is posted. The next one can run on <Day value={dayAfter(run.as_of)} />.</p>;
  if (accountStatus && accountStatus !== 'open') {
    return <p className="text-amber-800">This account is {accountStatus}, so the sweep cannot run. If that changes, reload this page.</p>;
  }
  if (sweep.operating_balance_cents <= enrollment.target_balance_cents) {
    return <p>The operating balance is not above the target, so there is nothing to sweep for <Day value={now} />.</p>;
  }
  return (
    <>
      <p>
        For <Day value={now} />. This moves the available balance above the target to the example program banks, up to each bank&rsquo;s limit and skipping excluded banks. The core sets the amounts.
      </p>
      <button type="button" disabled={busy} onClick={() => onRun(now)} className={buttonClass.primary}>Run end-of-day sweep</button>
    </>
  );
}

/**
 * `sweep` is null when this business has no sweep, { record } when it has, and
 * { error } when the read failed. `onChange` receives the record as read again
 * and whether the core has just refused because of a hold (undefined if that
 * was not tested).
 */
export function SweepPanel({ sweep, accountStatus, onChange }) {
  const [busy, setBusy] = useState(null); // null | 'posting' | 'reading'
  const [notice, setNotice] = useState(null);
  // State changes only at the next render; this stops a double click at once.
  const inFlight = useRef(false);
  if (!sweep) return null;
  const { record, error } = sweep;
  const frame = { id: 'sweep', title: 'Sweep', 'aria-label': 'Sweep', className: 'scroll-mt-4' };
  if (!record) {
    return (
      <Panel {...frame}>
        <p role="alert" className="px-5 py-4 text-sm text-rose-700">
          Could not read the sweep: {error.replace(/[.\s]*$/, '')}. Reload to try again; this does not mean there is none.
        </p>
      </Panel>
    );
  }

  const read = () => fetchSweep(record.entity_id, record.account_id).catch(() => null);

  async function submit(date) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy('posting');
    setNotice(null);
    let result = null;
    let err = null;
    try {
      result = await runSweep(record.account_id, date);
    } catch (caught) {
      err = caught;
    }
    setBusy('reading');
    const fresh = await read();
    if (fresh) onChange(fresh, result ? false : err.code === 'sweep_account_restricted' ? true : undefined);
    setNotice({ ...runNotice({ err, result, date, record: fresh }), date });
    setBusy(null);
    inFlight.current = false;
  }

  async function check() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy('reading');
    const date = notice?.date ?? record.run?.as_of ?? today();
    const fresh = await read();
    if (fresh) onChange(fresh);
    setNotice(fresh
      ? { ...recordNotice(fresh, date), date }
      : { tone: 'bad', locked: true, date, text: `The record still could not be read, so what happened to the sweep for ${date} is not confirmed here.` });
    setBusy(null);
    inFlight.current = false;
  }

  const locked = Boolean(notice?.locked);
  return (
    <Panel
      {...frame}
      bodyClassName="divide-y divide-line text-sm [overflow-wrap:anywhere]"
      meta="Post-pilot demo with demo money. The program banks are invented examples. No bank has agreed to take part, no money leaves the demo ledger, and nothing here says a deposit is insured."
    >
      <div className="space-y-3 px-5 py-4">
        <p className="text-xs text-ink-muted">
          Account <Link href={`/accounts/${record.account_id}`} className="font-mono text-accent hover:text-accent-deep">{record.account_id}</Link>
        </p>
        {notice && !busy && <p role={notice.tone === 'good' ? 'status' : 'alert'} className={NOTICE_TONE[notice.tone]}>{notice.text}</p>}
        {busy && (
          <p role="status">
            {busy === 'posting' ? 'Posting the sweep. This can take a minute or more. Keep this page open.' : 'Reading the record…'}
          </p>
        )}
        {locked ? <button type="button" disabled={Boolean(busy)} onClick={check} className={buttonClass.secondary}>Check the record again</button>
          : !record.enrollment ? <p>The customer has not signed a sweep instruction, so there is nothing to run.</p>
            : <Action sweep={record} accountStatus={accountStatus} busy={Boolean(busy)} onRun={submit} onCheck={check} />}
      </div>
      {record.enrollment && !locked && (
        <>
          <Balances sweep={record} suspended={['suspended', 'frozen'].includes(accountStatus)} />
          <Instruction sweep={record} />
          {record.run && <LatestRun run={record.run} />}
          <Placements sweep={record} />
          <Receipts rows={record.receipts} accountId={record.account_id} />
        </>
      )}
    </Panel>
  );
}
