// The bank reviewer's end-of-day sweep for one account and date (core:
// POST /sweep/runs, cu_admin only). The core chooses the program banks and
// amounts from the signed instruction, so none are accepted here.
import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction } from '../../../lib/staffAction';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  return staffAction(req, res, 'sweep.run', async (person, body) => {
    const { account_id, as_of, run_key } = body;
    if (typeof account_id !== 'string' || typeof as_of !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(as_of) ||
        typeof run_key !== 'string' || !/^[a-f0-9-]{36}$/.test(run_key) ||
        Object.keys(body).some((key) => !['account_id', 'as_of', 'run_key'].includes(key))) {
      return { status: 400, body: { detail: 'Choose one account and date. The core chooses the program banks and amounts.' } };
    }
    const answer = await coreStaffWrite(person, 'sweepRun', account_id, { account_id, as_of }, run_key);
    // The core says 200, not 201, when this date was posted before this request.
    return answer.status === 200 ? { ...answer, body: { ...answer.body, already_posted: true } } : answer;
  });
}
