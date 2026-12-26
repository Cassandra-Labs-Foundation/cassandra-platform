import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction, str } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'opening.approve', async (person, body) =>
    coreStaffWrite(person, 'approveOpening', str(body.id), { reason: str(body.reason) }));
}
