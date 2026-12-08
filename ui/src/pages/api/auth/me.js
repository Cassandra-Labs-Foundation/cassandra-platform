// Who is signed in (the middleware has already refused anyone who is not),
// and the staff directory, so pages can name who acted on a record.
import { directory, publicPerson, staffFromRequest } from '../../../lib/staff';

export default async function handler(req, res) {
  const person = await staffFromRequest(req);
  if (!person) return res.status(401).json({ detail: 'sign in to the console first' });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ ...publicPerson(person), directory: directory() });
}
