// GATE: every internal route really refuses a partner, in the running code.
//
// scripts/check_access.py proves, from the spec's x-audience / x-actors, who
// may reach each route — and writes access.json, which says for each route
// HOW a partner is kept out: by the router's class check (x-actors), or by the
// handler refusing on its own (an internal route with no x-actors, the
// designed "404, this route does not exist for you" posture).
//
// The second kind is a promise about code the spec cannot see. This runs it:
// for every such route the real handler is called as a partner whose token is
// scoped to everything, with network access denied. The only acceptable
// outcome is a 404 returned before the handler touches the database. A handler
// that reaches for the database first, throws, or answers anything else fails.
//
// The first kind is checked against the real authenticate(): each actor class
// is run through it for every route, on the in-memory drill database, and must
// be let in or turned away exactly as the spec declares.
//
// Covers the generated route table (routes.gen.ts). The hand-wired routes in
// index.ts cannot be imported (it serves on import); route_gating.test.ts
// keeps covering those by static analysis.
//
//   deno run --allow-read --allow-env --allow-net=esm.sh core/verifier/access/access_diff.ts
Deno.env.set("SUPABASE_URL", "http://db.unreachable.invalid");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "not-a-key");

const { generatedRoutes } = await import("../../supabase/functions/api/routes.gen.ts");
const { authenticate } = await import("../../supabase/functions/api/auth.ts");
const { sha256Hex } = await import("../../supabase/functions/api/lib.ts");
const { makeDrillDb } = await import("../../supabase/functions/drill/drill.ts");

interface Declared {
  endpoint: string;
  audience: "partner" | "internal" | "public";
  actors: string[] | null;
  tier: string;
  wiring: "generated" | "hand";
  partner_kept_out_by: "class_check" | "handler" | null;
}
const ACTORS = ["partner", "cu_admin", "pynthia_ops"] as const;
const INSTANCE = "inst_access_diff";

if (import.meta.main) {
  const declared: Declared[] = JSON.parse(await Deno.readTextFile(new URL("./access.json", import.meta.url))).routes;
  const byEndpoint = new Map(declared.map((d) => [d.endpoint, d]));
  const problems: string[] = [];

  // the route table the router serves must be the one the proof was about
  const generated = declared.filter((d) => d.wiring === "generated");
  const served = new Set(generatedRoutes.map((r) => r.endpoint));
  for (const d of generated) if (!served.has(d.endpoint)) problems.push(`${d.endpoint}: in the spec, not in routes.gen.ts`);

  // one token per actor class, each scoped to every endpoint and every tier
  const dbx = makeDrillDb();
  (dbx.rows["core.partner"] ??= []).push({ id: "p_access", status: "active", instance_id: INSTANCE });
  const token: Record<string, string> = {};
  for (const a of ACTORS) {
    token[a] = `cass_test_access_${a}`;
    (dbx.rows["core.api_token"] ??= []).push({
      id: `tok_${a}`, token_prefix: "cass_test", token_hash: await sha256Hex(token[a]), actor_type: a, roles: [],
      partner_id: a === "partner" ? "p_access" : null, instance_id: INSTANCE,
      allowed_endpoints: ["*"], allowed_tiers: ["read", "write", "realtime", "bulk"], status: "active", expires_at: null,
    });
  }

  let classChecks = 0, handlerChecks = 0;
  for (const r of generatedRoutes) {
    const d = byEndpoint.get(r.endpoint);
    if (!d) { problems.push(`${r.endpoint}: served by routes.gen.ts but absent from access.json`); continue; }
    if (r.public) {
      if (d.audience !== "public") problems.push(`${r.endpoint}: served without authentication, spec says ${d.audience}`);
      continue;
    }
    if (d.audience === "public") { problems.push(`${r.endpoint}: spec says public, route authenticates`); continue; }

    // 1. the router's class check, through the real authenticate()
    for (const a of ACTORS) {
      const req = new Request("http://core.local/x", { headers: { Authorization: `Bearer ${token[a]}` } });
      const out = await authenticate(req, dbx.client, r, INSTANCE, "req_access_diff");
      const want = !d.actors || d.actors.includes(a);
      classChecks++;
      if (out.ok !== want) {
        problems.push(`${r.endpoint}: ${a} is ${want ? "declared allowed" : "declared refused"} by class, authenticate() ${out.ok ? "let it in" : "refused it"}`);
      }
    }
    // no token at all is never let in
    const anon = await authenticate(new Request("http://core.local/x"), dbx.client, r, INSTANCE, "req_access_diff");
    if (anon.ok) problems.push(`${r.endpoint}: a request with no token was authenticated`);

    // 2. the handler's own refusal, where that is what keeps a partner out
    if (d.partner_kept_out_by !== "handler") continue;
    handlerChecks++;
    const [method, path] = r.endpoint.split(" ");
    const url = "http://core.local" + path.replace(/\{[^}]+\}/g, "x");
    const req = new Request(url, {
      method, headers: { "content-type": "application/json", Authorization: `Bearer ${token.partner}` },
      body: method === "GET" ? undefined : "{}",
    });
    const params = Object.fromEntries(r.paramNames.map((n: string) => [n, "x"]));
    const ctx = {
      tokenId: "tok_partner", tokenPrefix: "cass_test", actorType: "partner" as const, roles: [],
      partnerId: "p_access", instanceId: INSTANCE, idempotencyScope: "p_access", ownerPartnerId: "p_access",
      evidenceProvenance: "demo" as const,
    };
    try {
      const res = await r.handler(req, params, "req_access_diff", ctx);
      if (res.status !== 404) problems.push(`${r.endpoint}: a partner got ${res.status} from the handler, not 404`);
    } catch (e) {
      const msg = String(e).split("\n")[0].slice(0, 160);
      problems.push(`${r.endpoint}: the handler did not refuse a partner before doing work (${msg})`);
    }
  }

  console.log(
    `access: ${generatedRoutes.length} generated routes; ${classChecks} class decisions matched authenticate(); ` +
      `${handlerChecks} handler-gated routes called as a partner`,
  );
  if (problems.length) {
    console.error(`\nACCESS DIFF FAILED (${problems.length}):\n  ` + problems.join("\n  "));
    Deno.exit(1);
  }
  console.log("every internal route refused the partner, and every class decision matched the spec");
}
