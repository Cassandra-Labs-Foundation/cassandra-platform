// Provisional client transport for Bright Labs. Use three enrolled, labeled
// demo-only accounts. Never put passwords, MFA seeds or sessions in facts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { TOTP } from "npm:otpauth@9.3.6";
import { Blocked, api, assert, assertEq } from "./support.ts";

export async function brightLogin(seat: string) {
  function setting(name: string) {
    const value = Deno.env.get(name);
    if (!value) throw new Blocked(`missing ${name} for the enrolled Bright Labs test user`);
    return value;
  }
  const auth = createClient(setting("SUPABASE_URL"), setting("SUPABASE_ANON_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  }).auth;
  const prefix = `BRIGHT_${seat.toUpperCase()}_`;
  const email = setting(prefix + "EMAIL");
  assert(/\+e2e-/i.test(email), "use a labeled test account");
  const signIn = await auth.signInWithPassword({ email, password: setting(prefix + "PASSWORD") });
  assert(signIn.data.user?.id && !signIn.error, `${seat} could not sign in`);
  try {
    const { data } = await auth.mfa.listFactors();
    const factor = data?.totp.find((f) => f.status === "verified");
    if (!factor) throw new Error(`${seat} has no enrolled second factor`);
    const otp = new TOTP({ secret: setting(prefix + "TOTP_SECRET") });
    const verified = await auth.mfa.challengeAndVerify({ factorId: factor.id, code: otp.generate() });
    assert(!verified.error, `${seat} failed MFA`);
    const level = await auth.mfa.getAuthenticatorAssuranceLevel();
    assertEq(level.data?.currentLevel, "aal2", `${seat} assurance`);
    return {
      user: signIn.data.user!.id,
      bind: async (partner: string, business: string, person: string) => {
        const session = await api("POST", "/client-sessions", { entity_id: business }, {
          key: partner, headers: { "X-Client-Authorization": `Bearer ${verified.data!.access_token}` },
        });
        assertEq(session.status, 201, `${seat} client session`);
        assertEq(session.body.person_entity_id, person, `${seat} bound identity`);
        assert(session.body.token && session.body.token !== partner, `${seat} needs a personal token`);
        return String(session.body.token);
      },
      close: async () => {
        const out = await auth.signOut({ scope: "local" });
        assert(!out.error, `${seat} could not close the test session`);
      },
    };
  } catch (error) {
    await auth.signOut({ scope: "local" });
    throw error;
  }
}
