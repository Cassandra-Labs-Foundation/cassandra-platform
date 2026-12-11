import Link from 'next/link';
import { Field, Panel, Pill } from '../ui/Console';
import { WireStatusPill } from './WireParts';
import { RECONCILIATION_CASE_PATH, SAMPLE_ACKNOWLEDGMENT } from '../../lib/reconciliationDemo';

export default function WireReconciliation({ wire, showSample }) {
  return (
    <Panel
      title="Wire reconciliation"
      action={showSample && <Pill tone="info">Illustrative DCI data</Pill>}
    >
      <div className="space-y-4 px-5 py-4">
        <dl className="grid gap-4 sm:grid-cols-3">
          <Field label="Instruction status" value={<WireStatusPill status={wire.status} />} />
          <Field
            label="RiverBank posting"
            value={showSample ? <Pill tone="warn">Missing after cutoff</Pill> : 'Bank feed unavailable'}
          />
          {showSample && <Field label="Bank acknowledgment" value={SAMPLE_ACKNOWLEDGMENT} />}
        </dl>
        {showSample ? (
          <>
            <p className="text-sm text-ink-muted">
              In this example, the bank check completed after the expected posting window with no matching debit.
            </p>
            <Link href={RECONCILIATION_CASE_PATH} className="text-sm font-semibold text-accent hover:text-accent-deep">
              Open sample exception
            </Link>
          </>
        ) : (
          <p className="text-sm text-ink-muted">A RiverBank posting requires evidence from DCI.</p>
        )}
      </div>
    </Panel>
  );
}
