// Who is signed in (the middleware has already refused anyone who is not),
// and the staff directory, so pages can name who acted on a record.
import { directory, publicPerson, staffFromRequest } from '../../../lib/staff';
import { signInRequired } from '../../../lib/signInMode';

export default async function handler(req, res) {
  const person = await staffFromRequest(req);
  res.setHeader('Cache-Control', 'no-store');
  if (!person && !signInRequired()) {
    // Demo mode: an open viewer who can read everything and take no staff action.
    return res.status(200).json({ guest: true, name: 'Demo viewer', seat: null, seatLabel: 'No sign-in needed', org: null, can: [], directory: directory() });
  }
  if (!person) return res.status(401).json({ detail: 'sign in to the console first' });
  return res.status(200).json({ ...publicPerson(person), directory: directory() });
}
