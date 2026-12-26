// Where a wire's money comes from when the operating account cannot pay it
// alone: the operating part and each program bank placement being returned
// (core: `reservation` on GET /wire-transfers/{id}). Read only. The core picks
// the banks, and the client's own people approve, send or withdraw the wire.
import React, { useId } from 'react';
import { Fact, Panel, Pill } from '../ui/Console';
import { formatCents } from '../../lib/api';
import { When } from './ClientWireRecord';

const ENDED = {
  sent: 'The wire was sent. The program banks returned this money and it was paid out with the wire.',
  canceled: 'The wire was canceled. Everything set aside for it was given back.',
  declined: 'The approver declined the wire. Everything set aside for it was given back.',
  expired: 'The time limit passed before the wire was sent. Everything set aside for it was given back.',
  refused: 'The core could not set the money aside, so the wire was refused. Anything held for it was given back.',
  abandoned: 'The request to set the money aside was never finished. Anything held for it was given back.',
  interrupted: 'The bank stopped this wire after sending it had started. It was not paid. What had already come back went to the operating account, and the rest was given back where it was.',
};

/** What the reservation means now, from its own status and the wire's. */
function standing(wire, r, frozen) {
  if (r.status === 'released') return { text: ENDED[r.outcome] ?? `The core records the outcome as ${r.outcome ?? 'unknown'}.` };
  if (r.status !== 'held') return { warn: true, text: `The core reports the reservation as ${r.status ?? 'unknown'}.` };
  if (['canceled', 'rejected'].includes(wire.status) || wire.dual_control_status === 'rejected') {
    return { warn: true, text: 'The wire was stopped, but the core does not show this money as given back yet.' };
  }
  if (wire.status === 'pending_approval') {
    return { warn: true, text: 'The core has not confirmed that every source below is set aside yet.' };
  }
  if (Date.parse(r.expires_at) <= Date.now()) {
    return { warn: true, text: 'The time limit has passed. The core does not show this money as given back yet.' };
  }
  const freeze = 'The account is frozen, so this wire cannot be sent now.';
  if (r.returned_cents > 0) {
    return {
      warn: true,
      text: `Sending this wire has started but not finished. ${formatCents(r.returned_cents)} has come back from the sources below and is still set aside for it.${frozen ? ` ${freeze}` : ''}`,
    };
  }
  if (frozen) return { warn: true, text: `${freeze} The money stays set aside for it until it is sent, stopped or expires.` };
  return { text: 'Set aside for this wire until it is sent or stopped.' };
}

/** `frozen` is true, false, or undefined when the account could not be read. */
export default function FundingSources({ wire, frozen }) {
  const headingId = useId();
  const r = wire.reservation;
  if (!r) return null;
  const held = r.status === 'held';
  const frame = {
    title: 'Funding sources',
    'aria-label': 'Funding sources',
    action: <Pill tone={held ? 'info' : 'muted'}>{held ? 'Reserved' : r.status === 'released' ? 'Released' : 'Unknown'}</Pill>,
  };
  const { placements, operating_cents: operating, remainder_cents: remainder } = r;
  if (!Array.isArray(placements) || ![operating, remainder, ...placements.map((p) => p.amount_cents)].every(Number.isSafeInteger)) {
    return (
      <Panel {...frame}>
        <p role="alert" className="px-5 py-4 text-sm text-rose-700">The core&rsquo;s record of these sources is incomplete, so no amounts are shown.</p>
      </Panel>
    );
  }
  const placed = placements.reduce((sum, p) => sum + p.amount_cents, 0);
  const total = operating + placed - remainder;
  const matches = total === wire.amount_cents;
  const { warn, text } = standing(wire, r, frozen);
  // Newer placements go first, so one wire can draw on more than one sweep.
  const severalRuns = placements.some((p) => p.run_id !== r.run_id);
  return (
    <Panel {...frame} bodyClassName="divide-y divide-line text-sm [overflow-wrap:anywhere]">
      <div className="space-y-4 px-5 py-4">
        <p className={warn ? 'font-medium text-amber-800' : ''}>{text}</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          <Fact label="From operating" strong>{formatCents(operating)}</Fact>
          <Fact label="From program banks" strong>{formatCents(placed)}</Fact>
          {remainder > 0 && <Fact label="Back to operating" strong hint="Placements are returned whole">{formatCents(remainder)}</Fact>}
          <Fact label="Total" strong hint={remainder > 0 ? 'After the part going back' : null}>{formatCents(total)}</Fact>
        </dl>
        <p role={matches ? undefined : 'alert'} className={matches ? 'text-ink-muted' : 'text-rose-700'}>
          {matches ? 'This adds up to the wire amount.' : `This does not add up to the wire amount of ${formatCents(wire.amount_cents)}. Do not rely on these figures until the difference is explained.`}
        </p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          <Fact label="Reserved"><When at={r.reserved_at} /></Fact>
          {r.released_at ? <Fact label="Released"><When at={r.released_at} /></Fact>
            : <Fact label="Expires" hint="If the wire is not sent by then, the money is given back"><When at={r.expires_at} /></Fact>}
          <Fact label={severalRuns ? 'Latest sweep run' : 'Sweep run'}><span className="font-mono text-xs">{r.run_id}</span></Fact>
        </dl>
      </div>
      <div className="py-4">
        <h3 id={headingId} className="px-5 font-semibold">Program banks used</h3>
        <div className="mt-2 overflow-x-auto">
          <table aria-labelledby={headingId} className="w-full text-sm">
            <thead className="text-left text-xs text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="px-5 py-2.5 font-medium">Example program bank</th>
                {severalRuns && <th scope="col" className="px-5 py-2.5 font-medium">Sweep run</th>}
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-b border-line">
              {placements.map((p) => (
                <tr key={`${p.run_id}-${p.program_bank}`}>
                  <th scope="row" className="px-5 py-2.5 text-left font-normal [overflow-wrap:normal]">{p.name ?? p.program_bank}</th>
                  {severalRuns && <td className="px-5 py-2.5 font-mono text-xs">{p.run_id}</td>}
                  <td className="whitespace-nowrap px-5 py-2.5 text-right tabular-nums">{formatCents(p.amount_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}
