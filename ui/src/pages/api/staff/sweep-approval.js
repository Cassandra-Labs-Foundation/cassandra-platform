// The bank reviewer's approval of one signer's sweep claim (core:
// POST /sweep-access/{id}/approve, cu_admin only). The role and account come
// from the resolution on file, so nothing but the reason is accepted here.
import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction, str } from '../../../lib/staffAction';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  return staffAction(req, res, 'sweep.approve', async (person, body) => {
    const { claim_id, reason } = body;
    if (typeof claim_id !== 'string' || typeof reason !== 'string' || !str(reason) ||
        Object.keys(body).some((key) => !['claim_id', 'reason'].includes(key))) {
      return { status: 400, body: { detail: 'Choose one claim and give a review reason.' } };
    }
    return coreStaffWrite(person, 'sweepApprove', claim_id, { reason: str(reason) });
  });
}
