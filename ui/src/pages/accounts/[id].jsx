// src/pages/accounts/[id].jsx
//
// One account: holder, standing, balance, and every transfer it touched.
//
// This page exists because most journal rows have nowhere else to go. The
// Member column links to a member profile when the account names a holder —
// but 1,794 of this instance's 1,829 accounts carry entity_id null, so for
// them the account itself is the deepest thing the core can show. Clicking
// an account id lands here rather than nowhere.
//
// Read-only, like everything the browser reaches; see pages/api/core/.
// Wires (from GET /wire-transfers?account_id=) have their own section: they
// are a separate core table, and the transfer list never showed them.
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { ArrowLeft, CreditCard, User, ArrowRightLeft } from 'lucide-react';
import MainLayout from '../../components/layout/MainLayout';
import { useCharter } from '../../lib/context/CharterContext';
import { useSession } from '../../lib/context/SessionContext';
import { fetchAccountProfile, fetchSweep, fetchWires, formatCents, formatWhen } from '../../lib/api';
import IncomingWires from '../../components/wires/IncomingWires';
import { WireTable } from '../../components/wires/WireParts';
import { reported, reservedSplit } from '../../components/members/Sweep';
import { Banner, Pill } from '../../components/ui/Console';

const STATUS_STYLE = {
  open: 'bg-green-100 text-green-800',
  frozen: 'bg-blue-100 text-blue-800',
  closed: 'bg-slate-200 text-slate-700',
};

// The core tells only signed-in staff whether a freeze is in place.
const freezeText = (held) => (held === true ? 'In place' : held === false ? 'None' : 'Not reported here');

/** What wires hold of this account and its swept money, for a seat that may see the sweep. */
function SweepFunds({ sweep, holderId, suspended }) {
  if (!sweep) return null;
  if (sweep.loading) return <p role="status" className="mt-5 border-t border-slate-200 pt-5 text-sm text-slate-500">Reading what is held for wires…</p>;
  if (sweep.error) {
    return (
      <p role="alert" className="mt-5 border-t border-slate-200 pt-5 text-sm text-rose-700">
        Could not read what is held for wires: {sweep.error.replace(/[.\s]*$/, '')}. This does not mean nothing is held.
      </p>
    );
  }
  const { record } = sweep;
  return (
    <div className="mt-5 grid grid-cols-1 gap-5 border-t border-slate-200 pt-5 md:grid-cols-3">
      <Field label="Reserved for wires" value={reported(record.reserved_cents)} hint={reservedSplit(record)} />
      <Field
        label="Available"
        value={reported(record.available_cents)}
        hint={suspended ? 'Includes swept money. The freeze stops it leaving now.' : 'What a new wire could use now, including swept money.'}
      />
      <div className="text-sm">
        <Link href={`/members/${holderId}`} className="text-blue-600 hover:text-blue-800">See the sweep and its program banks</Link>
      </div>
    </div>
  );
}

/** A labelled value that renders absence as absence rather than as blank. */
function Field({ label, value, hint }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className={value ? 'text-sm text-slate-900' : 'text-sm text-slate-400 italic'}>
        {value || 'Not on file'}
      </div>
      {hint && <div className="text-xs text-slate-400 mt-0.5">{hint}</div>}
    </div>
  );
}

export default function AccountDetail() {
  const router = useRouter();
  const { productLabel, t: terms } = useCharter();
  const { id } = router.query;

  const { can } = useSession();
  const seesSweep = can('sweep.run');

  const [profile, setProfile] = useState(null);
  // null when there is none, or for a seat that may not see it.
  const [sweep, setSweep] = useState(null);
  // Wires live in their own core table, not in /transfers; read apart so a
  // failure here does not hide the account.
  const [wires, setWires] = useState(null);
  const [wireError, setWireError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // router.query is empty on the first render of a dynamic route; waiting
    // for the id avoids firing GET /accounts/undefined and rendering its 404.
    if (!id) return;

    let cancelled = false;
    setIsLoading(true);
    setError('');

    setWires(null);
    setWireError('');
    fetchWires({ accountId: id })
      .then((rows) => { if (!cancelled) setWires(rows); })
      .catch((err) => { if (!cancelled) setWireError(err.message); });

    fetchAccountProfile(id)
      .then((result) => {
        if (!cancelled) setProfile(result);
      })
      .catch((err) => {
        console.error('Error loading account:', err);
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const raw = profile?.raw;
  // The account status alone stays open during a fraud or legal freeze.
  const suspended = raw?.held === true || raw?.status === 'frozen';
  const holderId = raw?.id === id && raw?.account_type === 'checking' && profile.holder?.type === 'business' ? profile.holder.id : null;

  useEffect(() => {
    setSweep(seesSweep && holderId ? { loading: true } : null);
    if (!seesSweep || !holderId) return undefined;
    let cancelled = false;
    fetchSweep(holderId, id, { optional: true })
      .then((record) => { if (!cancelled) setSweep(record && { record }); })
      .catch((err) => { if (!cancelled) setSweep({ error: err.message }); });
    return () => { cancelled = true; };
  }, [id, holderId, seesSweep]);

  return (
    <MainLayout
      title="Account"
      subtitle={id ? String(id) : 'Loading account'}
    >
      <Link
        href="/teller"
        className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800 mb-6"
      >
        <ArrowLeft size={16} className="mr-1" />
        Back to Teller
      </Link>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6">
          <h3 className="font-medium text-red-800">Could not load this account</h3>
          <p className="text-sm text-red-700 mt-1">{error}</p>
        </div>
      )}

      {isLoading && !error && (
        <div className="bg-white rounded-lg p-6 border border-slate-200 text-slate-500">
          Loading account…
        </div>
      )}

      {profile && raw.id === id && !isLoading && !error && (
        <div className="space-y-6">
          {suspended && (
            <Banner tone="bad" title="Suspended">
              A freeze stops money leaving this account now. The core does not give the reason here.
            </Banner>
          )}
          {/* Standing */}
          <div className="bg-white rounded-lg p-6 border border-slate-200">
            <div className="flex items-start justify-between mb-5">
              <h2 className="text-lg font-semibold flex items-center">
                <CreditCard size={18} className="mr-2 text-slate-400" />
                Standing
              </h2>
              <span className="flex items-center gap-2">
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                    STATUS_STYLE[raw.status] ?? 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {raw.status}
                </span>
                {suspended && <Pill tone="bad">Suspended</Pill>}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <Field label="Product" value={productLabel(raw.account_type)} hint={raw.account_type ? `account_type: ${raw.account_type}` : undefined} />
              <Field label="Balance" value={formatCents(raw.balance)} />
              <Field
                label="Balance synced"
                value={formatWhen(raw.balance_synced_at)}
                hint="The ledger position is advanced by the Payment Hub; this is the last sync."
              />
              <Field label="Opened" value={formatWhen(raw.created_at)} />
              <Field label="Account ID" value={raw.id} />
              <Field label="Freeze" value={freezeText(raw.held)} />
            </div>
            <SweepFunds sweep={sweep} holderId={holderId} suspended={suspended} />
          </div>

          {/* Holder */}
          <div className="bg-white rounded-lg p-6 border border-slate-200">
            <h2 className="text-lg font-semibold mb-4 flex items-center">
              <User size={18} className="mr-2 text-slate-400" />
              Holder
            </h2>
            {profile.holder ? (
              <Link
                href={`/members/${profile.holder.id}`}
                className="text-blue-600 hover:text-blue-800 font-medium"
              >
                {profile.holder.name}
                <span className="ml-2 font-mono text-xs text-slate-400">{profile.holder.id}</span>
              </Link>
            ) : profile.holderUnknown ? (
              <p className="text-sm text-rose-700" role="alert">
                Could not load this account&rsquo;s {terms.customer}. Reload to try again.
              </p>
            ) : (
              <p className="text-sm text-slate-500">
                No {terms.customer} is linked to this account — its <code>entity_id</code> is null in the
                core. That is a data condition, not a display gap: the core offers no write to
                link an existing account to a {terms.customer} after creation.
              </p>
            )}
          </div>

          <IncomingWires key={id} accountId={id} />

          {/* Outgoing wires */}
          <div className="bg-white rounded-lg border border-slate-200">
            <div className="p-6 pb-3">
              <h2 className="text-lg font-semibold flex items-center">
                <ArrowRightLeft size={18} className="mr-2 text-slate-400" />
                Outgoing wires
                <span className="ml-2 text-sm font-normal text-slate-500">{wires ? `${wires.hitCap ? 'at least ' : ''}${wires.length}` : '…'}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">Newest first. Open a wire for its approvals and any limit exception.</p>
            </div>
            {wireError ? (
              <p className="px-6 pb-6 text-sm text-rose-700">Could not read the wires: {wireError}</p>
            ) : !wires ? (
              <p className="px-6 pb-6 text-sm text-slate-500">Loading wires…</p>
            ) : wires.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-slate-500">No wires sent from this account.</p>
            ) : (
              <WireTable wires={wires} />
            )}
          </div>

          {/* Transfers */}
          <div className="bg-white rounded-lg border border-slate-200">
            <div className="p-6 pb-3">
              <h2 className="text-lg font-semibold flex items-center">
                <ArrowRightLeft size={18} className="mr-2 text-slate-400" />
                Transfers
                <span className="ml-2 text-sm font-normal text-slate-500">
                  {profile.transactions.length}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Newest first. Sign is from this account&rsquo;s side.
              </p>
            </div>

            {profile.transactions.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-slate-500">
                No transfers recorded against this account.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-slate-500">
                    <tr>
                      <th className="px-6 py-2 font-medium">Counterparty</th>
                      <th className="px-6 py-2 font-medium">Date</th>
                      <th className="px-6 py-2 font-medium">Status</th>
                      <th className="px-6 py-2 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {profile.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="px-6 py-3">
                          {t.memberEntityId ? (
                            <Link
                              href={`/members/${t.memberEntityId}`}
                              className="text-blue-600 hover:text-blue-800"
                            >
                              {t.member}
                            </Link>
                          ) : t.counterpartyAccountId ? (
                            <Link
                              href={`/accounts/${t.counterpartyAccountId}`}
                              className="font-mono text-xs text-blue-600 hover:text-blue-800"
                            >
                              {t.counterpartyAccountId}
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-6 py-3">{t.date}</td>
                        <td className="px-6 py-3">{t.status}</td>
                        <td className="px-6 py-3 text-right tabular-nums">{t.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </MainLayout>
  );
}
