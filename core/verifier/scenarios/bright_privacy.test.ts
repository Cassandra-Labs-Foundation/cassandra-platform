// Provisional Bright opening step 7. Only the demo core records these deliveries.
import { flow } from "../flows/helpers.ts";
import { brightLogin, brightProject } from "./bright_clients.ts";
import {
  actor, api, assert, assertEq, business, eventCodes, person, rowById, uid,
} from "./support.ts";

type Delivery = {
  key: string;
  path: string;
  fields: Record<string, string>;
  table: "privacy_notice_delivery" | "disclosure_delivery";
  id: string;
  events: string[];
};

function send(d: Delivery, channel: string, consent?: string) {
  return api("POST", d.path, {
    ...d.fields, channel, ...(consent ? { esign_consent_id: consent } : {}),
  }, { key: d.key });
}

async function refused(d: Delivery, channel: string, why: string, consent?: string) {
  const result = await send(d, channel, consent);
  const label = `${d.table} ${channel} with ${why}`;
  assertEq(result.status, 409, label);
  assertEq(result.body.type, consent ? "esign_consent_invalid" : "esign_consent_missing", label);
  assertEq(await rowById(d.table, d.id), null, label + " must leave no receipt");
  const codes = await eventCodes(`${d.table}:${d.id}`);
  for (const code of d.events) assert(!codes.includes(code), label + " must leave no " + code);
}

async function delivered(d: Delivery, channel: string, consent?: string) {
  const r = await send(d, channel, consent);
  assertEq(r.status, 201, d.table + " via " + channel);
  assertEq(r.body.data.id, d.id, "receipt for the requested document and recipient");
  const receipt = await rowById(d.table, d.id);
  assert(receipt && Number.isFinite(Date.parse(receipt.delivered_at)), "dated receipt");
  assertEq(receipt.channel, channel, "recorded delivery channel");
  for (const [field, expected] of Object.entries(d.fields)) {
    assertEq(receipt[field], expected, "filed " + field);
  }
  if (d.table === "privacy_notice_delivery") {
    assertEq(receipt.notice_id, d.path.split("/")[3], "published privacy notice");
    assertEq(receipt.esign_consent_id, consent ?? null, "privacy delivery authority");
  } else {
    assertEq(r.body.data.delivered, true, "separate deposit disclosure delivered");
    assertEq(receipt.entity_esign_consent_id, consent ?? null, "disclosure delivery authority");
  }
  const codes = await eventCodes(`${d.table}:${d.id}`);
  for (const code of d.events) {
    assertEq(codes.filter((c) => c === code).length, 1, "one " + code);
  }
}

flow("Bright privacy: Ana's checking consent cannot authorize other documents or businesses", async () => {
  brightProject();
  const run = uid();
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  const bank = await actor("cu_admin");
  const bright = await business(partner, `E2E Bright Labs Inc. ${run}`);
  const other = await business(partner, `E2E separate business ${run}`);
  const ana = await person(partner, `E2E Ana Cruz ${run}`);
  const login = await brightLogin("Ana");
  let session: string | undefined;
  try {
    const role = await api("POST", `/entities/${bright}/roles`, {
      person_entity_id: ana, role: "administrator", auth_user_id: login.user,
    }, { key: partner, headers: { "X-Client-Authorization": `Bearer ${login.bearer}` } });
    assertEq(role.status, 201, "assign Ana");
    assertEq(role.body.status, "pending", "application pending");
    session = await login.bind(partner, bright, ana);
    const key = session;
    const agreement = `/entities/${bright}/account-agreement`;
    const terms = await api("GET", agreement, undefined, { key });
    assertEq(terms.status, 200, "read the electronic consent terms");
    assert(terms.body.consent_text && terms.body.access_reference, "readable checking notice");
    const consent = await api("POST", agreement, {
      action: "consent", demonstrated_access: true, access_reference: terms.body.access_reference,
    }, { key });
    assertEq(consent.status, 200, "Ana agrees to receive checking terms");
    const checking = consent.body.consent_id;
    assert(checking && consent.body.consented_at, "checking consent on file");
    assertEq(consent.body.person_entity_id, ana, "Ana's consent");
    assertEq(consent.body.entity_id, bright, "Bright only");
    const received = await api("POST", agreement, { action: "deliver" }, { key });
    assertEq(received.status, 200, "the consent works for its own agreement");
    const { version, content_text } = received.body;
    assert(version && /checking/i.test(content_text), "checking terms delivered");
    const signed = await api("POST", agreement, { action: "sign", version, content_text }, { key });
    assertEq(signed.status, 200, "sign the delivered terms");
    assert(signed.body.document_id && signed.body.signed_at, "signed document filed");

    // Membership eligibility and the application decision are separate. No account is opened.
    const join = async (entity: string): Promise<string> => {
      const result = await api("POST", "/members", {
        entity_ref: entity, eligible: true, eligibility_basis: `E2E business group ${run}`,
      }, { key: bank });
      assertEq(result.status, 201, "demo membership");
      const id = result.body.data.id;
      assertEq((await rowById("membership", id))?.entity_ref, entity, "member belongs to business");
      return id;
    };
    const member = await join(bright);
    const notice = await api("POST", "/privacy/notices", {
      version: `e2e_${run}`, template_ref: `e2e_privacy_${run}`,
    }, { key: ops });
    assertEq(notice.status, 201, "publish demo privacy notice");
    const noticeId = notice.body.data.id;
    const template = await api("POST", "/deposits/disclosure-templates", {
      kind: "account_opening", version: `e2e_${run}`, content_ref: `doc://e2e/${run}`,
      approved_by: "E2E compliance officer",
    }, { key: bank });
    assertEq(template.status, 201, "publish separate demo deposit terms");
    const privacy = (reason: string): Delivery => ({
      key: ops, path: `/privacy/notices/${noticeId}/deliver`,
      fields: { entity_ref: bright, reason },
      table: "privacy_notice_delivery", id: `pdeliv_${noticeId}_${bright}_${reason}`,
      events: reason === "member_request"
        ? ["privacy.notice.delivered", "privacy.notice_copy.delivered"]
        : ["privacy.notice.delivered"],
    });
    const deposit = (id: string): Delivery => ({
      key: bank, path: "/deposits/disclosures/deliver",
      fields: {
        kind: "account_opening", member_ref: id, template_id: template.body.data.id,
        trigger_event: "member.activated",
      },
      table: "disclosure_delivery", id: `ddel_account_opening_${id}_na`,
      events: ["disclosure.account_opening.delivered"],
    });
    const capture = async (entity: string): Promise<string> => {
      const recorded = await api("POST", "/privacy/esign-consents", {
        entity_ref: entity, demonstrated_access: true,
      }, { key: ops });
      assertEq(recorded.status, 201, "record electronic consent for notices");
      assertEq(recorded.body.data.captured, true, "access demonstrated");
      const id = recorded.body.data.id;
      assert(id && id !== checking, "notice authority separate from checking");
      const saved = await rowById("esign_consent", id);
      assertEq(saved?.entity_ref, entity, "consenting business");
      assert(Number.isFinite(Date.parse(saved.captured_at)), "dated notice consent");
      return id;
    };

    const unrelated = await capture(other);
    const requested = privacy("member_request");
    const opening = deposit(member);
    for (const d of [requested, opening]) {
      for (const channel of ["esign", "email"]) {
        await refused(d, channel, "checking-only consent", checking);
        await refused(d, channel, "another business's notice consent", unrelated);
        await refused(d, channel, "no consent");
      }
    }

    // Paper evidence is separate. There is no address or outward dispatch in this demo.
    await delivered(privacy("initial"), "mail");
    const paper = await business(partner, `E2E paper only ${run}`);
    await delivered(deposit(await join(paper)), "mail");

    const right = await capture(bright);
    assert(right !== unrelated, "distinct consents for the two businesses");
    for (const d of [requested, opening]) {
      await refused(d, "esign", "checking consent despite valid consent elsewhere on file", checking);
      await refused(d, "email", "wrong consent despite valid consent on file", unrelated);
    }
    await delivered(requested, "esign", right);
    await delivered(opening, "esign", right);
    await delivered(privacy("annual"), "email", right);
    await delivered(deposit(await join(other)), "email", unrelated);

    const closed = await api("GET", agreement, undefined, { key: bank });
    assertEq(closed.status, 200, "bank reopens the signed file");
    assertEq(closed.body.consent_id, checking, "original consent retained");
    assertEq(closed.body.consented_at, consent.body.consented_at, "original consent time");
    assertEq(closed.body.document_id, signed.body.document_id, "same signed copy");
    assertEq(closed.body.content_text, content_text, "unchanged terms");
    assertEq(closed.body.signed_by, ana, "signed by Ana");
    assertEq(closed.body.signed_at, signed.body.signed_at, "same signature time");
    const current = await api("GET", "/client-sessions/current", undefined, { key });
    assertEq(current.status, 200, "Ana can still reopen the application");
    assertEq(current.body.entity_id, bright, "same business");
    assertEq(current.body.status, "pending", "delivery grants no account approval");
    const accounts = await api("GET", `/accounts?entity_id=${bright}`, undefined, { key: partner });
    assertEq(accounts.status, 200, "partner checks accounts");
    assertEq(accounts.body.data.length, 0, "no account opened");
  } finally {
    try {
      if (session) {
        const revoked = await api("POST", "/client-sessions/current/revoke", {}, { key: session });
        assert([200, 204].includes(revoked.status), "close Ana's session");
      }
    } finally {
      await login.close();
    }
  }
});
