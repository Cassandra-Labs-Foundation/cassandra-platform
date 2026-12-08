// Sign out: clear the session cookie.
import { sessionCookie } from '../../../lib/staffSession';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ detail: 'POST only' });
  }
  res.setHeader('Set-Cookie', sessionCookie('', { clear: true }));
  return res.status(200).json({ ok: true });
}
