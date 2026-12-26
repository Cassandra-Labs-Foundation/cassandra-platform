import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'identity.release', async (person, body) => {
    if (typeof body.id !== 'string' || typeof body.reason !== 'string' || !body.reason.trim() ||
        !Array.isArray(body.verification_ids) ||
        Object.keys(body).some(key => !['id', 'reason', 'verification_ids'].includes(key))) {
      return { status: 400, body: { detail: 'Provide the application, the checks relied on and a written reason.' } };
    }
    return coreStaffWrite(person, 'releaseIdentity', body.id, {
      reason: body.reason, verification_ids: body.verification_ids,
    });
  });
}
