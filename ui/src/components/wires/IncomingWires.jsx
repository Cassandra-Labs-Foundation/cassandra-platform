import React, { useEffect, useState } from 'react';
import { ArrowDownLeft } from 'lucide-react';
import { fetchIncomingWires, formatCents } from '../../lib/api';

const statuses = {
  credited: ['Credited', 'bg-green-100 text-green-800'],
  posting: ['Posting', 'bg-blue-100 text-blue-800'],
  in_review: ['Held for review', 'bg-amber-100 text-amber-900'],
  returned: ['Returned', 'bg-slate-100 text-slate-700'],
};
const screening = { clear: 'Clear', potential_match: 'Potential match' };
const activity = { within_expectation: 'Within expectation', above_expectation: 'Above expectation' };

function Receipt({ row }) {
  const [label, style] = statuses[row.status] ?? ['Unknown', 'bg-slate-100'];
  return (
    <tr data-inbound-id={row.id}>
      <th scope="row" className="px-6 py-3 text-left font-medium text-slate-900">
        {row.sender}
        <span className="block font-mono text-xs font-normal text-slate-500 break-all">{row.id}</span>
      </th>
      <td className="px-3 py-3 text-right tabular-nums">{formatCents(row.amount_cents)}</td>
      <td className="px-3 py-3">
        <span className={`inline-block whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${style}`}>{label}</span>
      </td>
      <td className="px-3 py-3">
        {screening[row.ofac_result] ?? 'Unknown'}
        <time dateTime={row.reviewed_at} className="block whitespace-nowrap text-xs text-slate-600">
          {row.reviewed_at.replace('T', ' ').replace(/(Z|\+00:00)$/, ' UTC')}
        </time>
      </td>
      <td className="px-6 py-3">{activity[row.activity_result] ?? 'Unknown'}</td>
    </tr>
  );
}

// Mounted by account ID. Neither a stale page nor a failed read is an empty history.
export default function IncomingWires({ accountId }) {
  const [after, setAfter] = useState(null);
  const [statement, setStatement] = useState(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchIncomingWires(accountId, after)
      .then(({ data, pagination, available_cents }) => {
        if (cancelled) return;
        setStatement(previous => ({
          rows: after ? [...previous.rows, ...data] : data,
          next: pagination.has_more ? pagination.next_after : null,
          balance: available_cents,
        }));
      })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [accountId, after]);

  return (
    <section aria-labelledby="incoming-heading" className="bg-white rounded-lg border border-slate-200">
      <div className="flex flex-wrap justify-between gap-4 p-6">
        <div>
          <h2 id="incoming-heading" className="text-lg font-semibold flex items-center">
            <ArrowDownLeft size={18} className="mr-2 text-slate-400" />
            Incoming wires
          </h2>
          <p className="text-xs text-slate-600 mt-1">Held and returned wires add nothing to available funds.</p>
        </div>
        {statement && (
          <div>
            <div className="text-xs text-slate-600">Available funds</div>
            <div className="text-lg font-semibold tabular-nums">
              {statement.balance == null ? 'Unavailable' : formatCents(statement.balance)}
            </div>
            <div className="text-xs text-slate-600">Ledger less pending debits. Account restrictions apply.</div>
          </div>
        )}
      </div>
      {statement?.rows.length === 0 && (
        <p className="px-6 pb-6 text-sm text-slate-600">No incoming wires on this account.</p>
      )}
      {statement?.rows.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" aria-labelledby="incoming-heading">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-6 py-2 font-medium">Sender and receipt</th>
                  <th className="px-3 py-2 font-medium text-right">Amount</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Sender check</th>
                  <th className="px-6 py-2 font-medium">Expected activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statement.rows.map(row => <Receipt key={row.id} row={row} />)}
              </tbody>
            </table>
          </div>
          <p className="px-6 py-4 text-xs text-slate-600">
            Clear means the sender had no exact normalized name or alias match on the Treasury SDN list.
          </p>
        </>
      )}
      {failed ? (
        <p role="alert" className="px-6 pb-6 text-sm text-rose-700">
          Could not load {after ? 'older ' : ''}incoming wires. Check your staff sign-in and reload this account.
        </p>
      ) : loading ? (
        <p role="status" className="px-6 pb-6 text-sm text-slate-600">Loading incoming wires…</p>
      ) : statement?.next && (
        <button type="button" className="mx-6 mb-6 text-sm font-medium text-blue-700 hover:underline"
          onClick={() => { setLoading(true); setAfter(statement.next); }}>
          Show older incoming wires
        </button>
      )}
    </section>
  );
}
