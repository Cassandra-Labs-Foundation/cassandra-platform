// Export a client's records with a stated purpose
// (core: POST /members/{id}/records/export, internal actors only).
import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction, str } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'records.export', async (person, b) => {
    if (!str(b.purpose)) return { status: 400, body: { detail: 'state the purpose of the export' } };
    return coreStaffWrite(person, 'recordExport', str(b.member_id), {
      purpose: str(b.purpose),
    });
  });
}
