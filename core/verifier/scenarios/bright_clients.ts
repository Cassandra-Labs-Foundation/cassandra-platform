// Credentials stay in memory. Never put passwords, MFA seeds or sessions in facts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { TOTP } from "npm:otpauth@9.3.6";
import { API } from "../contract/helpers.ts";
import { Blocked, api, assert, assertEq } from "./support.ts";

function setting(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Blocked(`missing ${name} for Bright Labs test login`);
  return value;
}

export function brightProject() {
  const url = setting("SUPABASE_URL");
  assert(url === "https://jynsipdvrgqdkeqrlzcv.supabase.co" &&
    API === "https://jynsipdvrgqdkeqrlzcv.functions.supabase.co/api", "Bright test users are demo-only");
  return url;
}

export async function brightLogin(seat: string) {
  const url = brightProject();
  const options = { auth: { autoRefreshToken: false, persistSession: false } };
  const auth = createClient(url, setting("SUPABASE_ANON_KEY"), options).auth;
  const admin = createClient(url, setting("SUPABASE_SERVICE_ROLE_KEY"), options).auth.admin;
  const prefix = `BRIGHT_${seat.toUpperCase()}_`;
  const temporary = !Deno.env.get(prefix + "EMAIL");
  const email = temporary ? `dev+e2e-bright-${seat.toLowerCase()}-${crypto.randomUUID()}@cassandralabs.org` : setting(prefix + "EMAIL");
  assert(/\+e2e-.*@cassandralabs\.org$/i.test(email), "use a labeled test account");
  const password = temporary ? crypto.randomUUID() + "Aa1!" : setting(prefix + "PASSWORD");
  let created: string | undefined;
  const close = async () => {
    try {
      const out = await auth.signOut({ scope: "local" });
      assert(!out.error, `${seat} could not close the test session`);
    } finally {
      if (created) {
        const deleted = await admin.deleteUser(created);
        assert(!deleted.error, `${seat} temporary account cleanup failed`);
        created = undefined;
      }
    }
  };

  try {
    let secret: string;
    if (temporary) {
      const user = await admin.createUser({ email, password, email_confirm: true, user_metadata: { test: "bright-e2e" } });
      created = user.data.user?.id;
      assert(created && !user.error, `${seat} test user creation failed (${user.error?.status})`);
      const first = await auth.signInWithPassword({ email, password });
      assert(!first.error && first.data.user?.id === created, `${seat} enrollment login failed`);
      const enrollment = await auth.mfa.enroll({ factorType: "totp", friendlyName: "Bright E2E" });
      if (enrollment.error) throw new Error(`${seat} TOTP enrollment failed (${enrollment.error.status})`);
      secret = enrollment.data.totp.secret;
      const enrolled = await auth.mfa.challengeAndVerify({
        factorId: enrollment.data.id, code: new TOTP({ secret }).generate(),
      });
      assert(!enrolled.error, `${seat} could not confirm new factor (${enrolled.error?.status})`);
      assert(!(await auth.signOut({ scope: "local" })).error, `${seat} enrollment logout failed`);
      // Require a fresh challenge and fresh code on an independent password sign-in.
      await new Promise((resolve) => setTimeout(resolve, 31000 - Date.now() % 30000));
    } else {
      secret = setting(prefix + "TOTP_SECRET");
    }
    const signIn = await auth.signInWithPassword({ email, password });
    if (signIn.error) throw new Error(`${seat} could not sign in (${signIn.error.status})`);
    const aal1 = signIn.data.session.access_token;
    assertEq((await auth.mfa.getAuthenticatorAssuranceLevel()).data?.currentLevel, "aal1", `${seat} password only`);
    const { data } = await auth.mfa.listFactors();
    const factor = data?.totp.find((f) => f.status === "verified");
    if (!factor) throw new Error(`${seat} has no enrolled second factor`);
    const verified = await auth.mfa.challengeAndVerify({ factorId: factor.id, code: new TOTP({ secret }).generate() });
    if (verified.error) throw new Error(`${seat} failed MFA (${verified.error.status})`);
    const level = await auth.mfa.getAuthenticatorAssuranceLevel();
    assertEq(level.data?.currentLevel, "aal2", `${seat} assurance`);
    const bearer = verified.data.access_token;
    console.log(`${seat} signed in with password and TOTP at aal2`);
    return {
      user: signIn.data.user.id, bearer, aal1, close,
      bind: async (partner: string, business: string, person: string) => {
        const session = await api("POST", "/client-sessions", { entity_id: business }, {
          key: partner, headers: { "X-Client-Authorization": `Bearer ${bearer}` },
        });
        assertEq(session.status, 201, `${seat} client session`);
        assertEq(session.body.person_entity_id, person, `${seat} bound identity`);
        assert(session.body.token && session.body.token !== partner, `${seat} needs a personal token`);
        return String(session.body.token);
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
