import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'savings.recommend', async (person, body) => {
    if (typeof body.id !== 'string' || typeof body.reason !== 'string' || !body.reason.trim() ||
        Object.keys(body).some(key => key !== 'id' && key !== 'reason')) {
      return { status: 400, body: { detail: 'Provide the application and a written reason.' } };
    }
    return coreStaffWrite(person, 'recommendSavings', body.id, { reason: body.reason });
  });
}
