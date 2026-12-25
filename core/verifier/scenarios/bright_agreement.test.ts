// Provisional supplement to Bright opening, steps 1 and 7. Demo API only.
import { flow } from "../flows/helpers.ts";
import { brightLogin, brightProject } from "./bright_clients.ts";
import { actor, type Any, api, assert, assertEq, business, person, rowById, uid } from "./support.ts";

type Login = Awaited<ReturnType<typeof brightLogin>>;
function refused(r: { status: number }, why: string, codes = [401, 403, 404]) {
  assert(codes.includes(r.status), `${why}: HTTP ${r.status}`);
}
function time(stamp: string, why: string) {
  assert(typeof stamp === "string" && stamp.includes("T") && Number.isFinite(Date.parse(stamp)), why);
  return Date.parse(stamp);
}

flow("Bright agreement: disclose RiverBank, collect Ana's consent and reopen the signed terms", async () => {
  brightProject();
  const run = uid();
  const partner = await actor("partner");
  const bank = await actor("cu_admin");
  const ops = await actor("pynthia_ops");
  const notice = await api("GET", "/account-openings/disclosures", undefined, { key: partner });
  assertEq(notice.status, 200, "notice before application");
  assert(/\bTFE is not a bank\b/i.test(notice.body.statement), "TFE's role");
  assert(/\bRiverBank\b/i.test(notice.body.statement), "name the bank");

  const company = await business(partner, `E2E Bright Labs Inc. ${run}`);
  const other = await business(partner, `E2E unrelated company ${run}`);
  const owner = (await rowById("entity", company))?.partner_id;
  assert(owner, "expected submitting partner");
  const path = (id: string) => `/entities/${id}/account-agreement`;
  const post = (key: string, body: Any, idem = uid(), id = company) =>
    api("POST", path(id), body, { key, idem });
  const read = async (key: string) => {
    const r = await api("GET", path(company), undefined, { key });
    assertEq(r.status, 200, "reopen agreement");
    return r.body;
  };
  const logins: Login[] = [];
  const sessions = new Set<string>();
  const revoke = (key: string) => api("POST", "/client-sessions/current/revoke", {}, { key });
  const enroll = async (name: string, role: string) => {
    const id = await person(partner, `E2E ${name} ${run}`);
    const login = await brightLogin(name.split(" ")[0]);
    logins.push(login);
    const assigned = await api("POST", `/entities/${company}/roles`, {
      person_entity_id: id, role, auth_user_id: login.user,
    }, { key: partner, headers: { "X-Client-Authorization": `Bearer ${login.bearer}` } });
    assertEq(assigned.status, 201, "assign " + role);
    assertEq(assigned.body.status, "pending", "no activation");
    const key = await login.bind(partner, company, id);
    sessions.add(key);
    return { id, key };
  };

  try {
    const people = await Promise.allSettled([enroll("Ana Cruz", "administrator"), enroll("Kate Hall", "viewer")]);
    const [ana, kate] = people.map((r) => {
      if (r.status === "rejected") throw r.reason;
      return r.value;
    });
    assertEq(sessions.size, 2, "independent sessions");
    const pending = async () => {
      const session = await api("GET", "/client-sessions/current", undefined, { key: ana.key });
      assertEq(session.status, 200, "Ana can reopen her application");
      assertEq(session.body.entity_id, company, "Bright only");
      assertEq(session.body.person_entity_id, ana.id, "Ana only");
      assertEq(session.body.role, "administrator", "assigned role");
      assertEq(session.body.status, "pending", "no activation");
      const accounts = `/accounts?entity_id=${company}`;
      const list = await api("GET", accounts, undefined, { key: partner });
      assertEq(list.status, 200, "partner reopens accounts");
      assertEq(list.body.data.length, 0, "no account opened");
      refused(await api("GET", accounts, undefined, { key: ana.key }), "no account access", [403, 404]);
    };
    await pending();
    const before = await api("GET", path(company), undefined, { key: ana.key });
    if (before.status === 200) {
      assert(before.body.consented_at == null && before.body.delivered_at == null &&
        before.body.signed_at == null, "login alone records no consent");
    } else refused(before, "no agreement yet", [404]);
    assert(before.body.consent_text && before.body.access_reference, "read the electronic consent notice");
    const consent = { action: "consent", demonstrated_access: true, access_reference: before.body.access_reference };
    refused(await post(ana.key, { ...consent, demonstrated_access: false }), "no access confirmation", [400, 409]);
    refused(await post(ana.key, { ...consent, access_reference: "different" }), "changed notice", [400, 409]);
    const deliver = { action: "deliver" };
    const advance = async (input: Any, idem = uid()) => {
      const result = await post(ana.key, input, idem);
      assert([200, 201].includes(result.status), `${input.action}: HTTP ${result.status}`);
      return result.body;
    };
    const scoped = (file: Any) => {
      assertEq(file.entity_id, company, "Bright agreement");
      assertEq(file.partner_id, owner, "submitting partner");
      assertEq(file.person_entity_id, ana.id, "Ana's consent");
    };
    const outsiders = [partner, bank, ops, kate.key];
    for (const key of outsiders) refused(await post(key, consent), "cannot consent for Ana");
    refused(await post(ana.key, consent, uid(), other), "different company");
    refused(await post(ana.key, deliver), "no delivery before consent", [409, 422]);
    const consentKey = uid();
    const accepted = await advance(consent, consentKey);
    scoped(accepted);
    const start = time(accepted.consented_at, "consent time");
    assertEq((await advance(consent, consentKey)).consented_at, accepted.consented_at, "consent retry");
    const saved = await read(ana.key);
    scoped(saved);
    assertEq(saved.consented_at, accepted.consented_at, "consent persisted");
    assert(saved.delivered_at == null && saved.signed_at == null, "consent alone");
    refused(await post(ana.key, { action: "sign", version: "unseen", content_text: "unseen" }),
      "cannot sign before delivery", [409, 422]);

    refused(await post(ana.key, deliver, consentKey), "cannot reuse the consent key to deliver", [409]);
    const deliveryKey = uid();
    const received = await advance(deliver, deliveryKey);
    scoped(received);
    const { version, content_text, delivered_at } = received;
    assert(typeof version === "string" && version.trim(), "version of terms");
    assert(typeof content_text === "string" && content_text.trim(), "complete terms");
    assert(time(delivered_at, "delivery time") > start, "delivery follows consent");
    const compare = (file: Any) => {
      scoped(file);
      assertEq(file.version, version, "same version");
      assertEq(file.content_text, content_text, "exact delivered text");
      assertEq(file.consented_at, accepted.consented_at, "same consent time");
      assertEq(file.delivered_at, delivered_at, "same delivery time");
    };
    compare(await advance(deliver, deliveryKey));
    const opened = await read(ana.key);
    compare(opened);
    assert(opened.signed_at == null, "opening is not signing");
    const sign = { action: "sign", version, content_text };
    const upload = {
      type: "signed_agreement", subject_ref: company, attached: `agreement-${run}.txt`,
      content_text: content_text + " altered", signed_by: ana.id,
    };
    for (const key of [partner, ana.key]) {
      refused(await api("POST", "/documents", upload, { key }),
        "a file upload cannot substitute altered terms for the delivered agreement", [400, 403, 404, 409, 422]);
    }
    for (const key of outsiders) refused(await post(key, sign), "cannot sign for Ana");
    refused(await post(ana.key, sign, uid(), other), "cannot sign for different company");
    for (const change of [{ version: version + "-wrong" }, { content_text: content_text + " altered" }]) {
      refused(await post(ana.key, { ...sign, ...change }), "terms changed before signing", [400, 409, 422]);
    }
    refused(await post(ana.key, { ...sign, signed_by: kate.id }), "cannot choose signer", [400, 409]);
    refused(await api("GET", path(other), undefined, { key: ana.key }), "cannot read another application");
    refused(await api("GET", path(company), undefined, { key: kate.key }), "viewer cannot read private terms");
    assert((await read(ana.key)).signed_at == null, "invalid attempts left no signature");
    const idem = uid();
    const signed = await advance(sign, idem);
    assert(signed.document_id, "signed document saved");
    assert(time(signed.signed_at, "signature time") > time(delivered_at, "delivery time"),
      "signature follows delivery");
    const check = (file: Any) => {
      compare(file);
      assertEq(file.signed_by, ana.id, "signed by Ana");
      assertEq(file.document_id, signed.document_id, "original document");
      assertEq(file.signed_at, signed.signed_at, "original signature time");
    };
    check(signed);
    check(await advance(sign, idem));
    refused(await post(kate.key, sign, idem), "viewer cannot replay Ana's signature");
    refused(await post(ana.key, { ...sign, content_text: "replacement" }, idem),
      "same retry key with new terms", [400, 409, 422]);
    const again = await post(ana.key, sign);
    if (again.status === 200 || again.status === 201) check(again.body);
    else refused(again, "already signed", [409]);
    check(await read(ana.key));
    await pending();
    assert([200, 204].includes((await revoke(ana.key)).status), "Ana signs out");
    sessions.delete(ana.key);
    refused(await post(ana.key, sign, idem), "signed-out session replay", [401, 403]);
    check(await read(bank));
    const docs = await api("GET", `/documents?subject_ref=${company}`, undefined, { key: bank });
    assertEq(docs.status, 200, "bank retrieves signed documents");
    const copies = docs.body.data.filter((d: Any) => d.type === "signed_agreement");
    assertEq(copies.length, 1, "one signed copy after retries");
    const [copy] = copies;
    assertEq(copy.id, signed.document_id, "same signed file");
    assertEq(copy.agreement_version, version, "same filed version");
    assertEq(copy.subject_ref, company, "file belongs to Bright");
    assertEq(copy.signed_by, ana.id, "file names Ana");
    assertEq(copy.content_text, content_text, "bank retained exact terms");
    assertEq(time(copy.signed_at, "file signature"), time(signed.signed_at, "receipt signature"), "same signing time");
  } finally {
    const ended = await Promise.allSettled([...sessions].map(revoke));
    const closed = await Promise.allSettled(logins.map((login) => login.close()));
    assert(ended.every((r) => r.status === "fulfilled" && [200, 204].includes(r.value.status)), "session cleanup");
    assert(closed.every((r) => r.status === "fulfilled"), "login cleanup");
  }
});
