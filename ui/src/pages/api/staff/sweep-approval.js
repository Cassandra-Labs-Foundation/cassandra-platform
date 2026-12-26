// The bank reviewer's approval of one signer's sweep claim (core:
// POST /sweep-access/{id}/approve, cu_admin only).
import { claimApproval } from '../../../lib/claimApproval';

export default claimApproval('sweep.approve', 'sweepApprove');
