import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Landmark } from 'lucide-react';
import { approveOpening, fetchOpenings, formatCents, formatWhen } from '../lib/api';
import { useSession } from '../lib/context/SessionContext';

function Application({ row, onOpened }) {
  const { can, whoIs } = useSession();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const approved = row.status === 'approved';
  const open = row.status === 'open';
  const note = approved ? row.reason : reason;

  async function submit(event) {
    event.preventDefault();
    if (saving || !note?.trim()) return;
    setSaving(true);
    setError('');
    try {
      const result = await approveOpening(row.id, note.trim());
      onOpened(result);
    } catch (e) {
      setError(e.status && e.status < 500 ? e.message :
        'Could not confirm opening. Refresh the queue before retrying. The decision may already be recorded.');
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
        {row.approved_at && <>
          <p className="mt-1 whitespace-pre-wrap break-words">{row.reason}</p>
          <p className="text-xs text-slate-500 break-all">Approved {formatWhen(row.approved_at)} by {whoIs(row.approved_by)?.name ?? row.approved_by}</p>
        </>}
        {!open && can('opening.approve') && (
          <form onSubmit={submit} className="mt-2">
            {approved ? <p className="mb-2">The original reviewer can retry this opening.</p> :
              <label className="block text-slate-700">Approval reason
                <textarea className="mt-1 block w-full border border-slate-300 rounded-md p-2" required maxLength={2000}
                  value={reason} onChange={(e) => setReason(e.target.value)} disabled={saving} />
              </label>}
            <button type="submit" disabled={saving || !note?.trim()}
              className="mt-2 rounded-md px-3 py-2 bg-blue-700 text-white font-medium disabled:opacity-50">
              {saving ? 'Opening…' : approved ? 'Retry opening' : 'Approve account'}
            </button>
            {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
          </form>
        )}
      </div>
    </li>
  );
}

export default function OpeningQueue() {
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
          {rows.map(row => <Application key={row.id} row={row}
            onOpened={result => setRows(current => current?.map(r => r.id === row.id ? result : r))} />)}
        </ul>}
    </section>
  );
}
