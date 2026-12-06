#!/usr/bin/env python3
"""Fetch the regulation sections the BSA prompt names, and split each into its
paragraphs with plain code. Run with: python3 -I fetch.py"""
import gzip, html, json, pathlib, re, urllib.request

HERE = pathlib.Path(__file__).resolve().parent
LAW = HERE / "law"
AS_OF = "2026-11-01"
# Named in section 2 of compliance/policies/bsa/prompt.md. The prompt names
# "Part 501" and "Part 594" whole; which sections of a part matter is a person's
# call. For this experiment the agent took the three record and report sections
# of Part 501 and left Part 594 out.
SECTIONS = [(12, "748.2"), (31, "1020.210"), (31, "1020.220"), (31, "1010.311"), (31, "1010.306"),
            (31, "1020.320"), (31, "1010.415"), (31, "1010.410"), (31, "1010.520"), (31, "1010.540"),
            (31, "1010.430"), (31, "1010.340"), (31, "1010.350"),
            (31, "501.601"), (31, "501.603"), (31, "501.604")]
MARK = re.compile(r"^((?:\([a-zA-Z0-9]+\)\s*)+)")

def get(title, section):
    url = f"https://www.ecfr.gov/api/versioner/v1/full/{AS_OF}/title-{title}.xml?section={section}"
    req = urllib.request.Request(url, headers={"Accept-Encoding": "gzip", "User-Agent": "regulation-text-fetch"})
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read()
        return gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw

def clean(x):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", x))).strip()

index = []
for title, section in SECTIONS:
    xml = get(title, section)
    (LAW / f"{title}-cfr-{section}.xml").write_bytes(xml)
    text = xml.decode("utf-8")
    head = clean(re.search(r"<HEAD>(.*?)</HEAD>", text, re.S).group(1))
    paras = []
    for n, body in enumerate(re.findall(r"<(?:P|FP)(?:\s[^>]*)?>(.*?)</(?:P|FP)>", text, re.S), 1):
        t = clean(body)
        if not t:
            continue
        m = MARK.match(t)
        paras.append({"id": f"{title} CFR {section} p{n}", "marker": re.sub(r"\s+", "", m.group(1)) if m else "",
                      "text": t})
    doc = {"citation": f"{title} CFR {section}", "heading": head, "as_of": AS_OF,
           "url": f"https://www.ecfr.gov/on/{AS_OF}/title-{title}/section-{section}", "paragraphs": paras}
    (LAW / f"{title}-cfr-{section}.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    index.append((doc["citation"], len(xml), len(paras)))
    print(f"{doc['citation']:18} {len(xml):7} bytes {len(paras):4} paragraphs  {head[:60]}")
print(f"total {sum(b for _, b, _ in index)} bytes, {sum(p for _, _, p in index)} paragraphs")
