import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction } from '../../../lib/staffAction';

const actions = { inspect: 'examInspect', review: 'examReview', release: 'examRelease' };
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_:-]{1,200}$/.test(value);

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  return staffAction(req, res, 'exam.review', async (person, body) => {
    const { action, id, subject_ref, action_key, manifest_id, sha256 } = body;
    const inspect = action === 'inspect';
    if (typeof action !== 'string' || !Object.hasOwn(actions, action) ||
        !validId(id) || !validId(subject_ref) || typeof action_key !== 'string' ||
        !/^[a-f0-9-]{36}$/.test(action_key) || Object.keys(body).length !== (inspect ? 4 : 6) ||
        (!inspect && (!validId(manifest_id) || typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sha256)))) {
      return { status: 400, body: { detail: 'Choose one request and its exact file.' } };
    }
    return coreStaffWrite(person, actions[action], id, inspect ? {} : { manifest_id, sha256 }, action_key, subject_ref);
  });
}
