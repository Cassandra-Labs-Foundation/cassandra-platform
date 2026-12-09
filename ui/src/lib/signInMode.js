// Whether the console asks people to sign in. Off by default while the
// console holds only synthetic demo data (user decision 2026-12-09: "drop the
// login" for demos): every page opens without a sign-in, as a demo viewer who
// can read everything and act on nothing. Set CONSOLE_SIGN_IN=required in the
// host's environment to close it again; the sign-in page, the staff roster and
// the staff actions all stay in place, and anyone who signs in can still act.
export function signInRequired() {
  return process.env.CONSOLE_SIGN_IN === 'required';
}
