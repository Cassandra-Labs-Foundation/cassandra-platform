// The bank's decision on a held wire's limit exception, after the analyst's
// recommendation (core: POST /payments/wire/{id}/limit-exception/decision,
// cu_admin only; the core refuses the recommender deciding).
import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction, str } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'wire.decide', async (person, b) => {
    if (!['approve', 'decline'].includes(b.outcome) || !str(b.reason)) {
      return { status: 400, body: { detail: 'choose approve or decline and give a reason' } };
    }
    return coreStaffWrite(person, 'wireDecide', str(b.wire_id), {
      outcome: b.outcome, reason: str(b.reason),
    });
  });
}
