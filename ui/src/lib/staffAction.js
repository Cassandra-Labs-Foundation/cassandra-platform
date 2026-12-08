// Shared by the staff action routes: who is acting, whether their seat may,
// and passing the core's answer through unchanged.
import { CoreApiError } from './coreApi';
import { seatCan } from './seats';
import { staffFromRequest } from './staff';

/**
 * Runs `act(person)` for a POST from a signed-in person whose seat allows
 * `action`. JSON bodies only: a cross-site form cannot send one without the
 * browser asking first, which keeps another site from acting with a
 * signed-in person's cookie.
 */
export async function staffAction(req, res, action, act) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ detail: 'POST only' });
  }
  if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
    return res.status(415).json({ detail: 'send JSON' });
  }
  const person = await staffFromRequest(req);
  if (!person) return res.status(401).json({ detail: 'sign in to the console first' });
  if (!seatCan(person.seat, action)) {
    return res.status(403).json({ detail: `your seat (${person.seat}) cannot do this` });
  }
  try {
    const { status, body } = await act(person, req.body ?? {});
    return res.status(status).json(body);
  } catch (e) {
    if (e instanceof CoreApiError) return res.status(e.status).json(e.body ?? { detail: e.message });
    console.error(`staff action ${action} failed:`, e);
    return res.status(502).json({ detail: 'could not reach the core API' });
  }
}

export const str = (v) => (v === null || v === undefined ? '' : String(v).trim());
