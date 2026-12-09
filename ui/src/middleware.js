// Staff sign-in gate: every page and every API route needs a signed-in person.
//
// Before this, the console served the whole book to anyone with the address:
// the core proxy answered an anonymous browser, and every page showed one
// fixed staff user. A bank needs to know who looked at a record and who acted
// on it, so nothing here is open except the sign-in page and its route.
//
// Pages without a session go to /login (and come back after); API routes
// answer 401. A person removed from the roster loses access at their next
// request, even with a cookie that has not expired.

import { NextResponse } from 'next/server';
import { readSession, rosterEmails, SESSION_COOKIE } from './lib/staffSession';
import { signInRequired } from './lib/signInMode';

const OPEN = ['/login', '/api/auth/login'];

export async function middleware(req) {
  const { pathname, search } = req.nextUrl;
  if (OPEN.includes(pathname)) return NextResponse.next();
  // Demo mode (lib/signInMode): open to all; staff routes still check a session.
  if (!signInRequired()) return NextResponse.next();

  let email = null;
  try {
    email = await readSession(req.cookies.get(SESSION_COOKIE)?.value);
  } catch (e) {
    // No session secret configured: closed, not open.
    console.error(`sign-in gate: ${e.message}`);
  }
  if (email && rosterEmails().has(email.toLowerCase())) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ detail: 'sign in to the console first' }, { status: 401 });
  }
  const login = req.nextUrl.clone();
  login.pathname = '/login';
  login.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(login);
}

export const config = {
  // Every API route, whatever its path ends in (an id can end in ".json"),
  // and every page but Next's own assets and the static files in public/.
  matcher: [
    '/api/:path*',
    '/((?!api/|_next/static|_next/image|favicon\\.ico|.*\\.(?:png|svg|ico|jpg|jpeg|webp|json|txt|woff2?)$).*)',
  ],
};
