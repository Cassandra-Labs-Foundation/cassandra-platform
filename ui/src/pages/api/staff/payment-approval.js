// The bank reviewer's approval of one signer's payment claim (core:
// POST /payment-access/{id}/approve, cu_admin only).
import { claimApproval } from '../../../lib/claimApproval';

export default claimApproval('payment.approve', 'paymentApprove');
