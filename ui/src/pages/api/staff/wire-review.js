// The TFE analyst's recommendation on a wire held for a limit exception
// (core: POST /payments/wire/{id}/limit-exception, pynthia_ops only).
import { coreStaffWrite } from '../../../lib/coreWrite';
import { staffAction, str } from '../../../lib/staffAction';

export default function handler(req, res) {
  return staffAction(req, res, 'wire.recommend', async (person, b) => {
    if (!['release', 'decline'].includes(b.recommendation) || !str(b.reason)) {
      return { status: 400, body: { detail: 'choose release or decline and give a reason' } };
    }
    return coreStaffWrite(person, 'wireRecommend', str(b.wire_id), {
      recommendation: b.recommendation, reason: str(b.reason), document_id: b.document_id,
    });
  });
}
