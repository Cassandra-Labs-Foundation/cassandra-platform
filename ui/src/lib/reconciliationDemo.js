export const RECONCILIATION_CASE_ID = 'missing-wire-posting';
export const RECONCILIATION_CASE_PATH = `/reconciliation/${RECONCILIATION_CASE_ID}`;

export function reconciliationDemoWireId() {
  const wireId = process.env.CONSOLE_RECONCILIATION_DEMO_WIRE_ID?.trim();
  return wireId && /^[a-z0-9_-]+$/i.test(wireId) ? wireId : null;
}

export function reconciliationStage(stage) {
  if (stage === 'escalated') return 'escalated';
  if (stage === 'closed') return 'closed';
  return 'open';
}

export const CASE_STATUS = {
  open: { label: 'Open', tone: 'warn' },
  escalated: { label: 'Awaiting RiverBank', tone: 'info' },
  closed: { label: 'Closed', tone: 'good' },
};

export const SAMPLE_ACKNOWLEDGMENT = 'Sample DCI acknowledgment 0042';
export const SAMPLE_POSTING = 'Sample DCI debit posting 0091';
