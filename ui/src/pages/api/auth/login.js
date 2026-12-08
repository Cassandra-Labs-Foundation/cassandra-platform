// Sign in: email and password against the staff roster (lib/staff.js).
// One answer for every failure, so the route does not say which emails exist.
import { checkPassword, findStaff, publicPerson } from '../../../lib/staff';
import { sessionCookie, signSession } from '../../../lib/staffSession';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ detail: 'POST only' });
  }
  const { email, password } = req.body ?? {};
  const person = findStaff(email);
  if (!checkPassword(person, password)) {
    return res.status(401).json({ detail: 'That email and password do not match a staff account.' });
  }
  try {
    res.setHeader('Set-Cookie', sessionCookie(await signSession(person.email.toLowerCase())));
  } catch (e) {
    console.error(`sign-in: ${e.message}`);
    return res.status(503).json({ detail: 'Sign-in is not configured on this server.' });
  }
  return res.status(200).json(publicPerson(person));
}
