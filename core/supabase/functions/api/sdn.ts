// Narrow demo check only. No subject data is sent to Treasury. Neither a
// provider's adjudication nor a fuzzy, ownership or jurisdiction assessment.
const SLS = "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/";

function normalize(name: string) {
  return name.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Does this name leave anything to compare? One with no Latin letters or digits does not. */
export function searchable(name: string): boolean {
  return !!normalize(name);
}

/** Treasury answered, but its lists are older than this check accepts. */
export class StaleList extends Error {}
const MAX_AGE_MS = 30 * 86400000;

async function download(file: "SDN.CSV" | "ALT.CSV") {
  const url = SLS + file;
  const response = await fetch(url, { signal: AbortSignal.timeout(14000), headers: { "Cache-Control": "no-cache" } });
  const published = Date.parse(response.headers.get("last-modified") ?? "");
  const length = Number(response.headers.get("content-length"));
  const source = new URL(response.url);
  if (!response.ok || response.status !== 200 || source.protocol !== "https:" ||
    !["sanctionslistservice.ofac.treas.gov", "wc2h-sls-prod-public-published.s3.us-gov-west-1.amazonaws.com"]
      .includes(source.hostname) || !response.headers.get("content-type")?.startsWith("text/csv") ||
    !Number.isFinite(published) || published > Date.now() || length < 100000 || length > 16000000) {
    await response.body?.cancel();
    throw new Error("unusable publication metadata");
  }
  if (Date.now() - published > MAX_AGE_MS) {
    await response.body?.cancel();
    throw new StaleList(`publication of ${new Date(published).toISOString()} is too old`);
  }
  const bytes = await response.arrayBuffer();
  const csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (length !== bytes.byteLength || !csv.endsWith("\r\n\x1a")) throw new Error("incomplete publication");
  const lines = csv.slice(0, -3).split("\r\n");
  if (lines.length < 10000) throw new Error("unexpected publication size");
  const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
  return {
    lines,
    evidence: {
      url, publication: source.pathname.split("/").slice(0, -1).join("/"),
      modified: new Date(published).toISOString(), sha256, records: lines.length,
    },
  };
}

export async function screenSender(name: string) {
  const [main, alt] = await Promise.all([download("SDN.CSV"), download("ALT.CSV")]);
  if (main.evidence.publication !== alt.evidence.publication ||
    main.evidence.modified.slice(0, 10) !== alt.evidence.modified.slice(0, 10)) {
    throw new Error("mixed publications");
  }
  const query = normalize(name);
  if (!query) throw new Error("unsearchable subject");
  const matches: { uid: string; name: string; alias: boolean }[] = [];
  const ids = new Set<string>();
  for (const [file, alias] of [[main, false], [alt, true]] as const) {
    // Official CSV layout. Names can contain commas or doubled quotes.
    const fields = alias ? /^(\d+),\d+,"[^"]+","((?:[^"]|"")+)",/ : /^(\d+),"((?:[^"]|"")+)",/;
    for (const line of file.lines) {
      const row = fields.exec(line);
      if (!row || ids.has(row[1]) !== alias) throw new Error("malformed or unlinked SDN name");
      const uid = row[1];
      if (!alias) ids.add(uid);
      const full = row[2].replaceAll('""', '"');
      const comma = full.indexOf(",");
      if (normalize(full) === query || (comma >= 0 && normalize(full.slice(comma + 1) + full.slice(0, comma)) === query)) {
        matches.push({ uid, name: full, alias });
      }
    }
  }
  return {
    source: "US Treasury OFAC SDN", scope: "Exact normalized name and aliases only. No legal clearance.",
    checked_at: new Date().toISOString(), query, primary: main.evidence, aliases: alt.evidence, matches,
  };
}
