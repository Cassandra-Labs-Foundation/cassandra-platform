import { isAllowedPath } from '../../../lib/coreApi';
import { seatCan } from '../../../lib/seats';
import { staffFromRequest } from '../../../lib/staff';

// Only this path may fetch an exam attachment. Keep the saved bytes intact
// and never fall back to a shared viewer credential.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }
  const person = await staffFromRequest(req);
  if (!person) return res.status(401).end();
  if (!seatCan(person.seat, 'exam.download') || !person.core_token) return res.status(403).end();
  const { id, subject_ref } = req.query;
  if (Object.keys(req.query).length !== 2 || typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(id) ||
      typeof subject_ref !== 'string' || !/^[A-Za-z0-9_:-]{1,200}$/.test(subject_ref)) {
    return res.status(400).end();
  }
  const path = `exam-requests/${id}/download`;
  if (!isAllowedPath(path)) return res.status(404).end();
  if (!process.env.CORE_API_URL) return res.status(503).end();
  try {
    const url = new URL(`${process.env.CORE_API_URL.replace(/\/$/, '')}/${path}`);
    url.searchParams.set('subject_ref', subject_ref);
    const file = await fetch(url, {
      cache: 'no-store', redirect: 'error',
      headers: { 'X-Api-Key': person.core_token, accept: 'application/json' },
    });
    if (!file.ok) return res.status(file.status).end();
    const attachment = `attachment; filename="${id}.json"`;
    if (file.status !== 200 || file.headers.get('content-disposition') !== attachment ||
        !file.headers.get('content-type')?.startsWith('application/json')) return res.status(502).end();
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!bytes.length) return res.status(502).end();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', attachment);
    return res.status(200).end(bytes);
  } catch {
    return res.status(502).end();
  }
}
