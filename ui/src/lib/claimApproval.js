// The bank's approval of one signer's claim, for sweep and payment access. The
// role, scope and account come from the resolution on file, so nothing but the
// reason is accepted here.
import { coreStaffWrite } from './coreWrite';
import { staffAction, str } from './staffAction';

export const claimApproval = (permission, write) => function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  return staffAction(req, res, permission, async (person, body) => {
    const { claim_id, reason } = body;
    if (typeof claim_id !== 'string' || typeof reason !== 'string' || !str(reason) ||
        Object.keys(body).some((key) => !['claim_id', 'reason'].includes(key))) {
      return { status: 400, body: { detail: 'Choose one claim and give a review reason.' } };
    }
    return coreStaffWrite(person, write, claim_id, { reason: str(reason) });
  });
};
