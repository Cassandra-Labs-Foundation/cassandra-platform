import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction } from '../../../lib/staffAction';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  return staffAction(req, res, 'exam.file', async (person, body) => {
    const { subject_ref, requested_for, window_days, scope = 'full', filing_key } = body;
    if (typeof subject_ref !== 'string' || typeof requested_for !== 'string' ||
        typeof filing_key !== 'string' || !/^[a-f0-9-]{36}$/.test(filing_key) ||
        !['full', 'written_support'].includes(scope) || window_days !== 90 || Object.keys(body).some(key =>
          !['subject_ref', 'requested_for', 'window_days', 'scope', 'filing_key'].includes(key))) {
      return { status: 400, body: { detail: 'Provide a business, purpose and 90-day period.' } };
    }
    return coreStaffWrite(person, 'examRequest', subject_ref, {
      subject_ref, requested_for, window_days, scope,
    }, filing_key);
  });
}
