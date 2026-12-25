import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction } from '../../../lib/staffAction';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  return staffAction(req, res, 'support.refer', async (person, body) => {
    const { subject_ref, contact_id, reason, referral_key } = body;
    if (typeof subject_ref !== 'string' || typeof contact_id !== 'string' ||
        typeof reason !== 'string' || typeof referral_key !== 'string' ||
        !/^[a-f0-9-]{36}$/.test(referral_key) ||
        Object.keys(body).some(key => !['subject_ref', 'contact_id', 'reason', 'referral_key'].includes(key))) {
      return { status: 400, body: { detail: 'Provide a business, a support contact and a referral reason.' } };
    }
    return coreStaffWrite(person, 'supportReferral', subject_ref, { subject_ref, contact_id, reason }, referral_key);
  });
}
