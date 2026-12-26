// One wire: who sent it, to whom, how much, where it stands, the second
// approver, the swept money set aside for it, the payee's screening, the
// client's own people and the payee callback, and, when it was
// held for review, the limit exception with the staff decisions on it.
import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import MainLayout from '../../components/layout/MainLayout';
import FundingSources from '../../components/wires/FundingSources';
import { ClientApproval, PayeeCallback, PayeeScreening } from '../../components/wires/ClientWireRecord';
import WireReconciliation from '../../components/wires/WireReconciliation';
import { Banner, Field, LoadingPanel, Panel } from '../../components/ui/Console';
import {
  InterruptedRelease, LimitException, WireActions, WireStatusPill, beneficiaryName, dualControlText, heldReason, stoppedBy,
} from '../../components/wires/WireParts';
import { fetchAccountProfile, fetchWire, fetchWireInvoice, formatCents, formatWhen } from '../../lib/api';

import { useSession } from '../../lib/context/SessionContext';
import { reconciliationDemoWireId } from '../../lib/reconciliationDemo';

export function getServerSideProps({ params }) {
  return { props: { demoEnabled: params.id === reconciliationDemoWireId() } };
}

export default function WireDetail({ demoEnabled }) {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useSession();
  const staff = Boolean(user.seat);
  const [wire, setWire] = useState(null);
  const [holder, setHolder] = useState(null);
  const [holderRead, setHolderRead] = useState(false);
  const [frozen, setFrozen] = useState(undefined);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!id) return false;
    try {
      const w = await fetchWire(id);
      const p = w.account_id ? await fetchAccountProfile(w.account_id).catch(() => undefined) : null;
      const owner = p === undefined || p?.holderUnknown ? undefined : (p?.holder ?? null);
      const review = w.limit_exception;
      const needsInvoice = staff && review && (review.document_id || !review.recommendation);
      if (needsInvoice) {
        w.invoice = owner?.id ? await fetchWireInvoice(owner.id, w).catch(() => undefined) : undefined;
        w.invoiceUnavailable = w.invoice === undefined;
      }
      setWire(w);
      setError('');
      setHolder(owner);
      setHolderRead(true);
      setFrozen(p?.raw ? p.raw.held === true || p.raw.status === 'frozen' : undefined);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }, [id, staff]);

  useEffect(() => { load(); }, [load]);

  const b = wire?.beneficiary ?? {};
  return (
    <MainLayout
      eyebrow="Payments / Wire"
      title={wire ? `${formatCents(wire.amount_cents)} prepared to ${beneficiaryName(wire)}` : 'Wire'}
      subtitle={wire ? <span>Ref. <span className="font-mono">{wire.id}</span></span> : null}
    >
      <Link href={wire?.status !== 'in_review' && wire?.account_id ? `/accounts/${wire.account_id}` : '/approvals'} className="mb-4 inline-flex items-center text-sm font-medium text-accent hover:text-accent-deep">
        <ArrowLeft size={16} className="mr-1" aria-hidden="true" />
        {wire?.status !== 'in_review' && wire?.account_id ? 'Back to the account' : 'Back to Approvals'}
      </Link>
      {error && <Banner tone="bad" title="Could not load this wire">{error}</Banner>}
      {!wire && !error && <LoadingPanel>Loading the wire…</LoadingPanel>}
      {wire && (
        <div className="space-y-4">
          <Panel title="Wire" action={<WireStatusPill status={wire.status} />}>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-3">
              <Field label="Amount prepared" value={formatCents(wire.amount_cents)} hint="A partial settlement can move less than this." />
              <Field label="Payee" value={beneficiaryName(wire)} hint={b.routing_number ? `Routing ${b.routing_number}${b.account_number ? ` · account ending ${String(b.account_number).slice(-4)}` : ''}` : null} />
              <Field label="Purpose" value={wire.purpose} />
              <Field
                label="From"
                value={holder ? <Link href={`/members/${holder.id}`} className="text-accent hover:text-accent-deep">{holder.name}</Link> : null}
                empty={!holderRead ? 'Loading…' : holder === undefined ? 'Could not load the client' : 'Holder not linked'}
              />
              <Field label="From account" value={wire.account_id ? <Link href={`/accounts/${wire.account_id}`} className="font-mono text-accent">{wire.account_id}</Link> : null} />
              <Field label="Prepared" value={formatWhen(wire.created_at)} />
              {stoppedBy(wire) && <Field label="Stopped by" value={stoppedBy(wire)} />}
              {['canceled', 'rejected'].includes(wire.status) && wire.return_reason && <Field label="Why it was stopped" value={wire.return_reason} />}
              {!wire.limit_exception && wire.per_wire_limit_cents != null && (
                <Field label="Per-wire limit" value={formatCents(wire.per_wire_limit_cents)} />
              )}
              <PayeeScreening wire={wire} />
              {!wire.reservation && <Field label="Program bank money" value={wire.reservation === null ? 'None set aside' : null} empty="Not reported here" />}
              <Field label="Second approver" value={dualControlText(wire)} />
              <Field label="Fed reference (IMAD)" value={wire.imad} empty={['completed', 'returned', 'return_requested'].includes(wire.status) ? 'Not recorded' : ['rejected', 'canceled'].includes(wire.status) ? 'None: the wire was not sent' : 'Not sent yet'} />
            </dl>
          </Panel>
          <InterruptedRelease wire={wire} onDone={load} />
          <FundingSources wire={wire} frozen={frozen} />
          <ClientApproval wire={wire} />
          <PayeeCallback wire={wire} />
          <WireReconciliation wire={wire} showSample={demoEnabled && wire.id === id && wire.status === 'completed'} />
          {wire.limit_exception && (
            <Panel title={wire.status === 'in_review' ? 'Wire held for review' : 'Limit exception record'} meta={heldReason(wire)}>
              <div className="space-y-4 px-5 py-4">
                <LimitException wire={wire} />
                {wire.invoiceUnavailable
                  ? <p role="alert" className="text-sm text-rose-700">Could not verify the invoice file. Reload before acting.</p>
                  : <WireActions key={wire.id} wire={wire} onDone={load} />}
              </div>
            </Panel>
          )}
        </div>
      )}
    </MainLayout>
  );
}
