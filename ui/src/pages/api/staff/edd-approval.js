// The bank BSA officer's sign-off on an EDD file (core: POST /bsa/edd/{id}/complete).
// The core keeps senior files (PEP, correspondent, layered ownership) for the
// bsa_officer role and records the signing token; the name sent here is the
// signed-in person's from the roster, never one typed in the browser.
import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction, str } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'edd.approve', async (person, b) => {
    if (!str(b.findings)) {
      return { status: 400, body: { detail: 'write the findings the sign-off rests on' } };
    }
    return coreStaffWrite(person, 'eddComplete', str(b.edd_id), {
      findings: str(b.findings), approved_by: person.name,
    });
  });
}
