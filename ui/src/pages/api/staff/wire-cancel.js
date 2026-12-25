// The bank stops a wire that got stuck, or undoes a release that stopped part
// way (core: POST /payments/wire/{id}/cancel). It never sends anything. The core
// decides whether it still can, and voids or returns every hold first.
import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction, str } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'wire.decide', async (person, b) => {
    if (!str(b.reason) || str(b.reason).length > 500) {
      return { status: 400, body: { detail: 'give a reason of up to 500 characters' } };
    }
    return coreStaffWrite(person, 'wireCancel', str(b.wire_id), { reason: str(b.reason) });
  });
}
