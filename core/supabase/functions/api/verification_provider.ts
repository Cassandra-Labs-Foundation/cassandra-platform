// The one door to an outside identity or business verification provider.
//
// No provider has been chosen, so VENDORS is empty and every request for
// provider evidence is refused. Nothing here stands in for one. To add one,
// write its entry from its own documentation, then set its credentials:
//
//   VERIFICATION_<NAME>_ENVIRONMENT   test or live
//   VERIFICATION_<NAME>_KEY           the API key for that environment
//   VERIFICATION_<NAME>_SECRET        only if the provider signs or needs a pair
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

export interface Credential {
  key: string;
  secret: string | null;
}

export interface VendorAnswer {
  /** The provider's own reference for this decision. */
  id: string;
  status: "approved" | "denied" | "pending";
  /** When the provider decided, in its own words. */
  checked_at: string;
}

export interface Vendor {
  /** Entity types it can check: person, business or both. */
  kinds: string[];
  origins: Record<Environment, string>;
  needsSecret: boolean;
  /** Must carry the idempotency key the way this provider expects it. */
  request(subject: VerificationSubject, idempotencyKey: string, credential: Credential):
    Promise<{ path: string; headers: Record<string, string>; body: string }>;
  /** Must check the provider's signature first when it signs, and throw on anything unexpected. */
  read(raw: string, headers: Headers, credential: Credential): Promise<VendorAnswer>;
}

const VENDORS: Record<string, Vendor> = {};

const ATTEMPTS = 3;
const TIMEOUT_MS = 9000;
const MAX_BYTES = 1_000_000;

export interface ConfiguredVendor {
  name: string;
  environment: Environment;
  vendor: Vendor;
  credential: Credential;
}

/** The provider by this name, only when it exists here and its credentials are complete. */
export function configuredVendor(name: string): ConfiguredVendor | null {
  if (!Object.hasOwn(VENDORS, name)) return null;
  const vendor = VENDORS[name];
  const env = (field: string) => Deno.env.get(`VERIFICATION_${name.toUpperCase()}_${field}`)?.trim() || null;
  const environment = env("ENVIRONMENT");
  const key = env("KEY");
  const secret = env("SECRET");
  if ((environment !== "test" && environment !== "live") || !key || (vendor.needsSecret && !secret)) return null;
  return { name, environment, vendor, credential: { key, secret } };
}

export interface ProviderReceipt extends VendorAnswer {
  environment: Environment;
  raw_sha256: string;
}

/** Ask the provider once, however many deliveries that takes. Throws when there is no usable answer. */
export async function askVendor(
  configured: ConfiguredVendor, subject: VerificationSubject, idempotencyKey: string,
): Promise<ProviderReceipt> {
  const { name, vendor, credential, environment } = configured;
  const origin = new URL(vendor.origins[environment]);
  const { path, headers, body } = await vendor.request(subject, idempotencyKey, credential);
  const url = new URL(path, origin);
  if (url.protocol !== "https:" || url.origin !== origin.origin) throw new Error(`${name}: unexpected address`);

  for (let attempt = 1; ; attempt++) {
    let response: Response;
    let raw: string;
    try {
      response = await fetch(url, {
        method: "POST", headers, body, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      raw = await response.text();
    } catch {
      // The provider may have acted. The same key makes the repeat safe.
      if (attempt < ATTEMPTS) { await pause(attempt); continue; }
      throw new Error(`${name}: no answer after ${ATTEMPTS} attempts`);
    }
    if ([408, 425, 429].includes(response.status) || response.status >= 500) {
      if (attempt < ATTEMPTS) { await pause(attempt); continue; }
    }
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    if (raw.length > MAX_BYTES) throw new Error(`${name}: answer too large`);
    const answer = await vendor.read(raw, response.headers, credential);
    if (!answer.id?.trim() || answer.id.length > 200 || !["approved", "denied", "pending"].includes(answer.status) ||
      !Number.isFinite(Date.parse(answer.checked_at))) throw new Error(`${name}: incomplete answer`);
    return {
      id: answer.id, status: answer.status, checked_at: new Date(answer.checked_at).toISOString(),
      environment, raw_sha256: await sha256Hex(raw),
    };
  }
}

const pause = (attempt: number) => new Promise((done) => setTimeout(done, 500 * attempt));
