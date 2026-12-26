// The one door to an outside identity or business verification provider.
//
// Persona checks people and is the only entry. It is written from Persona's
// published API, version 2026-09-29, and stays off until its settings exist.
// Until then every request for provider evidence is refused, and nothing here
// stands in for one. Settings are read from the environment:
//
//   VERIFICATION_<NAME>_ENVIRONMENT      test or live
//   VERIFICATION_<NAME>_KEY              the API key for that environment
//   VERIFICATION_PERSONA_PERSON_TEMPLATE the inquiry template for a person
//
// A missing setting, or a key that belongs to the other environment, leaves
// the provider off. To add another, write its entry from its documentation.
//
// Everything around the entry is shared: fixed https origins, a timeout on
// each attempt, repeats under one idempotency key, and a digest of the exact
// bytes returned. The raw answer is never stored or logged, because it can
// carry a person's details. The provider keeps it under its own reference.
import { sha256Hex } from "./lib.ts";

export type Environment = "test" | "live";

export interface VerificationSubject {
  id: string;
  type: string;
  name: string;
  date_of_birth: string | null;
  tin: string | null;
  address: string | null;
  jurisdiction: string | null;
  business_type: string | null;
}

export type Settings = Record<string, string>;

/** Our own record of one inquiry. Its id is what the provider holds as our reference. */
export interface Inquiry {
  id: string;
  attempt: number;
  provider_reference: string | null;
  /** When its final answer was filed. Null while it is open. */
  closed_at: string | null;
}

export interface VendorAnswer {
  /** The provider's own reference for this decision. */
  id: string;
  status: "approved" | "denied" | "pending" | "expired";
  /** When the provider decided, in its own words. While pending, when it last changed. */
  checked_at: string;
  /** Whether the person it decided on has our name and birth date. Null until it decides. */
  details_match: boolean | null;
}

/** One delivery to the provider's fixed address. Returns the raw answer or throws. */
type Send = (method: "GET" | "POST", path: string, key?: string, body?: unknown) => Promise<string>;

export interface Vendor {
  /** Entity types it can check: person, business or both. */
  kinds: string[];
  /** Details it cannot check without, and the form each must have. */
  needs: Partial<Record<keyof VerificationSubject, RegExp>>;
  origins: Record<Environment, string>;
  /** Every setting it needs besides the environment, and what each must look like. */
  settings: Record<string, Record<Environment, RegExp>>;
  headers(settings: Settings): Record<string, string>;
  /** True when the same key should be sent again, because its first use is still running. */
  busy(status: number, raw: string): boolean;
  /** True only when the provider itself says that what was asked for does not exist. */
  missing(status: number, raw: string): boolean;
  /**
   * Read this inquiry, or start it if it was never started. Throws InquiryMissing when the
   * provider no longer has it, and must throw on anything unexpected.
   */
  ask(send: Send, subject: VerificationSubject, inquiry: Inquiry, settings: Settings):
    Promise<{ raw: string; answer: VendorAnswer }>;
  /**
   * A one-time link to the person's form, or null when there is nothing left for them to fill in.
   * Throws InquiryMissing as above.
   */
  formLink(send: Send, inquiry: Inquiry): Promise<string | null>;
}

// ---------------------------------------------------------------- Persona

// deno-lint-ignore no-explicit-any
type Json = any;

/** A parser's own error quotes the text, which must not reach a log. */
function personaJson(raw: string): Json {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("persona: unreadable answer");
  }
}

// Each Persona status, what it means here, and the time that goes with it.
// `completed` only says the person finished the form. A status missing here
// is refused, because Persona may add new ones.
const PERSONA_STATUS: Record<string, [VendorAnswer["status"], string]> = {
  created: ["pending", "updated-at"],
  pending: ["pending", "updated-at"],
  completed: ["pending", "updated-at"],
  needs_review: ["pending", "updated-at"],
  approved: ["approved", "decisioned-at"],
  declined: ["denied", "decisioned-at"],
  failed: ["denied", "failed-at"],
  expired: ["expired", "expired-at"],
};

/** Letters and digits only, without case or accents. */
const plain = (name: string) =>
  name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "");

/** The same name, however it is spaced or punctuated. */
function sameWords(a: string, b: string): boolean {
  const split = (at: RegExp) => [a, b].map((name) => name.split(at).map((word) => plain(word)).filter(Boolean));
  // "O Brien" is "O'Brien".
  const [x, y] = split(/[\s'\u2018\u2019`]+/);
  if (x.join(" ") === y.join(" ")) return true;
  // "Mary Ann" is "Maryann", but an initial is a word of its own: "Ana M." is not "Anam".
  const parts = split(/\s+/);
  return parts[0].join("") === parts[1].join("") && !parts.some((words) => words.length > 1 && words.some(initial));
}

const initial = (word: string) => /^\p{Ll}$/u.test(word);

/** Middle names, where an initial on either side stands for a name that starts with it. */
function sameMiddle(a: string[], b: string[]): boolean {
  const alike = (x: string, y: string) => x === y || (initial(x) && y.startsWith(x)) || (initial(y) && x.startsWith(y));
  const lone = (names: string[]) => names.length === 1 && initial(names[0]);
  return a.length > 0 && b.length > 0 && (a.length === b.length || lone(a) || lone(b)) &&
    a.slice(0, b.length).every((name, i) => alike(name, b[i]));
}

/** Whether our one-line name is the provider's first, middle and last name. */
function sameName(ours: string, first: string, middle: string, last: string): boolean {
  // A middle name we do not hold is no mismatch.
  if (!plain(ours)) return false;
  if (sameWords(ours, `${first} ${last}`) || sameWords(ours, `${first} ${middle} ${last}`)) return true;
  // The first and last names must still be the same. Only what is between them may be an initial.
  const words = ours.split(/\s+/).filter((word) => plain(word));
  const theirs = middle.split(/\s+/).map((word) => plain(word)).filter(Boolean);
  for (let from = 1; from < words.length; from++) {
    if (!sameWords(words.slice(0, from).join(" "), first)) continue;
    for (let to = from + 1; to < words.length; to++) {
      if (sameWords(words.slice(to).join(" "), last) &&
        sameMiddle(words.slice(from, to).map((word) => plain(word)), theirs)) return true;
    }
  }
  return false;
}

/** The inquiry's attributes, once it is proved to be the one we asked about. */
function personaInquiry(data: Json, inquiry: Inquiry): Json {
  if (data?.type !== "inquiry" || !/^inq_[A-Za-z0-9_-]+$/.test(data.id) ||
    data.attributes?.["reference-id"] !== inquiry.id ||
    (inquiry.provider_reference && data.id !== inquiry.provider_reference)) {
    throw new Error("persona: the inquiry is not the one on our record");
  }
  return data.attributes;
}

function personaAnswer(data: Json, inquiry: Inquiry, subject: VerificationSubject): VendorAnswer {
  const attributes = personaInquiry(data, inquiry);
  if (!Object.hasOwn(PERSONA_STATUS, attributes.status)) throw new Error("persona: unknown status");
  const [status, time] = PERSONA_STATUS[attributes.status];
  let match: boolean | null = null;
  if (status === "approved" || status === "denied") {
    // The person can change what we sent, so compare what Persona decided on.
    const field = (name: string) => String(attributes.fields?.[name]?.value ?? "");
    match = sameName(subject.name, field("name-first"), field("name-middle"), field("name-last")) &&
      field("birthdate") === subject.date_of_birth;
  }
  return { id: data.id, status, checked_at: attributes[time], details_match: match };
}

/** Statuses in which the person still has something to fill in. */
const PERSONA_WAITING = ["created", "pending"];

/** One request about the inquiry on our record. Only here can "not found" mean that inquiry. */
async function personaRecord(send: Send, inquiry: Inquiry, action?: string): Promise<string> {
  const path = `/api/v1/inquiries/${inquiry.provider_reference}`;
  try {
    return action ? await send("POST", `${path}/${action}`, crypto.randomUUID(), {}) : await send("GET", path);
  } catch (e) {
    if (e instanceof ProviderRefusal && e.missing) throw new InquiryMissing(e.message, e.raw_sha256);
    throw e;
  }
}

const persona: Vendor = {
  kinds: ["person"],
  needs: { name: /\p{L}/u, date_of_birth: /^\d{4}-\d{2}-\d{2}$/ },
  // One address for both. The key decides which environment answers.
  origins: { test: "https://api.withpersona.com", live: "https://api.withpersona.com" },
  settings: {
    KEY: { test: /^persona_sandbox_\S+$/, live: /^persona_production_\S+$/ },
    PERSON_TEMPLATE: { test: /^itmpl_\w+$/, live: /^itmpl_\w+$/ },
  },
  headers: ({ KEY }) => ({
    Authorization: `Bearer ${KEY}`, "Persona-Version": "2026-09-29", "Key-Inflection": "kebab",
  }),
  busy: (status, raw) => status === 400 && raw.includes("Idempotency error"),
  // A 404 from anything in between does not carry Persona's own error.
  missing(status, raw) {
    if (status !== 404) return false;
    try {
      return JSON.parse(raw).errors.some((error: Json) => /^record not found$/i.test(error?.title));
    } catch {
      return false;
    }
  },
  async ask(send, subject, inquiry, settings) {
    if (inquiry.provider_reference) {
      const raw = await personaRecord(send, inquiry);
      return { raw, answer: personaAnswer(personaJson(raw).data, inquiry, subject) };
    }
    // An earlier start may have worked without its answer reaching us. Persona
    // says to look by our reference before starting again.
    const found = await send("GET", `/api/v1/inquiries?filter[reference-id]=${encodeURIComponent(inquiry.id)}`);
    const known = personaJson(found).data;
    if (!Array.isArray(known)) throw new Error("persona: unexpected list");
    if (known.length) {
      known.sort((a, b) => Date.parse(a?.attributes?.["created-at"]) - Date.parse(b?.attributes?.["created-at"]));
      return { raw: found, answer: personaAnswer(known[0], inquiry, subject) };
    }
    // Only what the comparison needs. The person fills in the rest, and can
    // correct where this splits their name.
    const words = subject.name.trim().split(/\s+/);
    const last = words.length > 1 ? words.pop() : undefined;
    const raw = await send("POST", "/api/v1/inquiries", inquiry.attempt === 1 ? inquiry.id : `${inquiry.id}-${inquiry.attempt}`, {
      data: {
        attributes: {
          "inquiry-template-id": settings.PERSON_TEMPLATE,
          "reference-id": inquiry.id,
          fields: { "name-first": words.join(" "), "name-last": last, birthdate: subject.date_of_birth },
        },
      },
    });
    return { raw, answer: personaAnswer(personaJson(raw).data, inquiry, subject) };
  },
  async formLink(send, inquiry) {
    const waiting = (data: Json) => PERSONA_WAITING.includes(personaInquiry(data, inquiry).status);
    let raw: string;
    try {
      raw = await personaRecord(send, inquiry, "generate-one-time-link");
    } catch (e) {
      // Persona can refuse a link because nothing is left to fill in. Read the
      // inquiry to know that, instead of guessing it from the refusal.
      if (!(e instanceof ProviderRefusal) || !e.about_request) throw e;
      if (waiting(personaJson(await personaRecord(send, inquiry)).data)) throw e;
      return null;
    }
    const { data, meta } = personaJson(raw);
    if (!waiting(data)) return null;
    const link = URL.parse(meta?.["one-time-link"]);
    if (link?.protocol !== "https:" || !/^([a-z0-9-]+\.)?withpersona\.com$/.test(link.host)) {
      throw new Error("persona: unexpected link address");
    }
    return link.href;
  },
};

const VENDORS: Record<string, Vendor> = { persona };

// ---------------------------------------------------------------- shared

const ATTEMPTS = 3;
const TIMEOUT_MS = 9000;
const MAX_BYTES = 1_000_000;

export interface ConfiguredVendor {
  name: string;
  environment: Environment;
  vendor: Vendor;
  settings: Settings;
}

/** The provider by this name, only when it exists here and its settings are complete. */
export function configuredVendor(name: string): ConfiguredVendor | null {
  if (!Object.hasOwn(VENDORS, name)) return null;
  const vendor = VENDORS[name];
  const env = (field: string) => Deno.env.get(`VERIFICATION_${name.toUpperCase()}_${field}`)?.trim() ?? "";
  const environment = env("ENVIRONMENT");
  if (environment !== "test" && environment !== "live") return null;
  const settings: Settings = {};
  for (const [field, shape] of Object.entries(vendor.settings)) {
    settings[field] = env(field);
    if (!shape[environment].test(settings[field])) return null;
  }
  return { name, environment, vendor, settings };
}

/** The provider answered with an error. */
export class ProviderRefusal extends Error {
  constructor(
    message: string, readonly status: number,
    /** Sent under a key, so the provider would repeat this refusal for the same key. */
    readonly keyed: boolean,
    /** The provider says that what was asked for does not exist. */
    readonly missing: boolean, readonly raw_sha256: string,
  ) {
    super(message);
  }
  /** Refused for what was asked, not for our key, our rate or a fault on their side. */
  get about_request() {
    return [400, 409, 422].includes(this.status);
  }
}

/** The provider itself says it has no such inquiry. Silence, a bad key or an outage never means this. */
export class InquiryMissing extends Error {
  readonly checked_at = new Date().toISOString();
  constructor(message: string, readonly raw_sha256: string) {
    super(message);
  }
}

function sender({ name, vendor, settings, environment }: ConfiguredVendor): Send {
  const origin = new URL(vendor.origins[environment]);
  return async (method, path, key, body) => {
    const url = new URL(path, origin);
    if (url.protocol !== "https:" || url.origin !== origin.origin) throw new Error(`${name}: unexpected address`);
    const headers = {
      ...vendor.headers(settings), Accept: "application/json",
      ...(key ? { "Idempotency-Key": key, "Content-Type": "application/json" } : {}),
    };
    for (let attempt = 1; ; attempt++) {
      let response: Response;
      let raw: string;
      try {
        response = await fetch(url, {
          method, headers, body: body === undefined ? undefined : JSON.stringify(body),
          redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        raw = await response.text();
      } catch {
        // The provider may have acted. The same key makes the repeat safe.
        if (attempt < ATTEMPTS) { await pause(attempt); continue; }
        throw new Error(`${name}: no answer after ${ATTEMPTS} attempts`);
      }
      const wait = [408, 425, 429].includes(response.status) || vendor.busy(response.status, raw);
      if ((wait || response.status >= 500) && attempt < ATTEMPTS) { await pause(attempt); continue; }
      if (wait) throw new Error(`${name}: HTTP ${response.status}`);
      if (!response.ok) {
        throw new ProviderRefusal(`${name}: HTTP ${response.status}`, response.status, key !== undefined,
          vendor.missing(response.status, raw), await sha256Hex(raw));
      }
      if (raw.length > MAX_BYTES) throw new Error(`${name}: answer too large`);
      return raw;
    }
  };
}

export interface ProviderReceipt extends VendorAnswer {
  environment: Environment;
  /** Our record of the inquiry this answers. */
  inquiry: string;
  /** What the provider said, before the comparison with our details. */
  provider_status: VendorAnswer["status"];
  raw_sha256: string;
}

/** Read the provider's answer for this inquiry, starting it if needed. Throws when there is no usable answer. */
export async function askVendor(
  configured: ConfiguredVendor, subject: VerificationSubject, inquiry: Inquiry,
): Promise<ProviderReceipt> {
  const { name, vendor, settings, environment } = configured;
  const { raw, answer } = await vendor.ask(sender(configured), subject, inquiry, settings);
  if (!answer.id?.trim() || answer.id.length > 200 || !Number.isFinite(Date.parse(answer.checked_at))) {
    throw new Error(`${name}: incomplete answer`);
  }
  return {
    ...answer,
    // In live, approving someone who is not the person on our file is not an
    // approval of our person. A test environment may replace the details, so
    // there the mismatch is recorded beside the answer instead.
    status: environment === "live" && answer.status === "approved" && answer.details_match !== true
      ? "denied" : answer.status,
    provider_status: answer.status,
    checked_at: new Date(answer.checked_at).toISOString(),
    environment, inquiry: inquiry.id, raw_sha256: await sha256Hex(raw),
  };
}

/** A one-time link to the person's form. The caller must not store or log it. */
export const vendorFormLink = (configured: ConfiguredVendor, inquiry: Inquiry) =>
  configured.vendor.formLink(sender(configured), inquiry);

const pause = (attempt: number) => new Promise((done) => setTimeout(done, 500 * attempt));
