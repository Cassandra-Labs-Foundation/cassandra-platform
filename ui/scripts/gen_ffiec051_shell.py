#!/usr/bin/env python3
"""Generate ui/src/lib/ffiec051Shell.js from the official FFIEC 051 form.

The FFIEC publishes the Call Report form for banks with domestic offices only
and under $5 billion in assets (FFIEC 051) as a PDF. This script reads the
`pdftotext -layout` rendering of that PDF and transcribes every line item:
its item number, label, indent level, and the MDRM code in each column
(prefix + four characters, e.g. RCON2170 = total assets).

It is a layout parser, not an OCR: the PDF is born-digital, and pdftotext keeps
each code under its column header, so a code's column is the header it sits
nearest to. Run it against the form vintage named in FORM below; when the FFIEC
publishes a new quarter's form, download it, re-run, and diff the output.

    pdftotext -layout FFIEC051_202609_f.pdf ffiec051.txt
    python3 -I ui/scripts/gen_ffiec051_shell.py ffiec051.txt > ui/src/lib/ffiec051Shell.js

Source: https://www.ffiec.gov/resources/reporting-forms/ffiec051
"""
import json
import os
import re
import sys

FORM = {
    "name": "FFIEC 051",
    "vintage": "September 30, 2026 (form revised 09/2026, approval expires January 31, 2027)",
    "file": "FFIEC051_202609_f.pdf",
    "sha256": "5e0f19d9347d5ca2386a958616c4f88efc4d746f8b5130ff622156c28fa1e3bd",
}

# Schedule id -> (title, group). The order is the form's own.
SCHEDULES = {
    "RI": "Income Statement",
    "RI-A": "Changes in Bank Equity Capital",
    "RI-B": "Charge-offs and Recoveries on Loans and Leases and Changes in Allowances for Credit Losses",
    "RI-C": "Disaggregated Data on the Allowances for Credit Losses",
    "RI-E": "Explanations",
    "RC": "Balance Sheet",
    "RC-B": "Securities",
    "RC-C": "Loans and Lease Financing Receivables",
    "RC-E": "Deposit Liabilities",
    "RC-F": "Other Assets",
    "RC-G": "Other Liabilities",
    "RC-K": "Quarterly Averages",
    "RC-L": "Off-Balance-Sheet Items",
    "RC-M": "Memoranda",
    "RC-N": "Past Due and Nonaccrual Loans, Leases, and Other Assets",
    "RC-O": "Other Data for Deposit Insurance Assessments",
    "RC-R": "Regulatory Capital",
    "RC-T": "Fiduciary and Related Services",
    "SU": "Supplemental Information",
}

# Schedule SU (form pages 64-65). Its Yes/No indicator layout does not survive
# the text extraction (the RCON/RIAD column heads float between items), so it
# is transcribed here item by item from the form, prefix included. A "Yes"
# answer to an indicator question means its lettered items must be filled.
SU_SECTIONS = [
    ("Derivatives", [
        ("1.", "Does the institution have any derivative contracts?", "RCONFT00"),
        ("1.a.", "Total gross notional amount of interest rate derivatives held for trading", "RCONA126"),
        ("1.b.", "Total gross notional amount of all other derivatives held for trading", "RCONFT01"),
        ("1.c.", "Total gross notional amount of interest rate derivatives not held for trading", "RCON8725"),
        ("1.d.", "Total gross notional amount of all other derivatives not held for trading", "RCONFT02"),
    ]),
    ("1–4 Family Residential Mortgage Banking Activities", [
        ("2.", "For the two calendar quarters preceding the current calendar quarter, did the institution meet one or both of the mortgage banking activity thresholds (quarterly sales of 1–4 family residential mortgage loans, or such loans held for sale or trading at quarter-end, over $10 million)?", "RCONFT03"),
        ("2.a.", "Principal amount of 1–4 family residential mortgage loans sold during the quarter", "RCONFT04"),
        ("2.b.", "Quarter-end amount of 1–4 family residential mortgage loans held for sale or trading", "RCONFT05"),
    ]),
    ("Assets and Liabilities Measured at Fair Value on a Recurring Basis", [
        ("3.", "Does the institution use the fair value option to measure any of its assets or liabilities?", "RCONFT06"),
        ("3.a.", "Aggregate amount of fair value option assets", "RCONHK18"),
        ("3.b.", "Aggregate amount of fair value option liabilities", "RCONHK19"),
        ("3.c.", "Year-to-date net gains (losses) recognized in earnings on fair value option assets", "RIADF551"),
        ("3.d.", "Year-to-date net gains (losses) recognized in earnings on fair value option liabilities", "RIADF553"),
    ]),
    ("Servicing, Securitization and Asset Sale Activities", [
        ("4.", "Does the institution have any assets it has sold and securitized with servicing retained or with recourse or other seller-provided credit enhancements?", "RCONFT07"),
        ("4.a.", "Total outstanding principal balance of assets sold and securitized by the reporting institution with servicing retained or with recourse or other seller-provided credit enhancements", "RCONFT08"),
        ("5.", "Does the institution have any assets it has sold with recourse or other seller-provided credit enhancements but has not securitized?", "RCONFT09"),
        ("5.a.", "Total outstanding principal balance of assets sold by the reporting institution with recourse or other seller-provided credit enhancements, but not securitized by the reporting institution", "RCONFT10"),
        ("6.", "Does the institution service any closed-end 1–4 family residential mortgage loans for others or does it service more than $10 million of other financial assets for others?", "RCONFT11"),
        ("6.a.", "Total outstanding principal balance of closed-end 1–4 family residential mortgage loans serviced for others plus the total outstanding principal balance of other financial assets serviced for others if more than $10 million", "RCONFT12"),
    ]),
    ("Variable Interest Entities", [
        ("7.", "Does the institution have any consolidated variable interest entities?", "RCONFT13"),
        ("7.a.", "Total assets of consolidated variable interest entities", "RCONFT14"),
        ("7.b.", "Total liabilities of consolidated variable interest entities", "RCONFT15"),
    ]),
    ("Credit Card Lending Specialized Items", [
        ("8.", "Does the institution, together with affiliated institutions, have outstanding credit card receivables that exceed $500 million as of the report date, or is the institution a credit card specialty bank as defined for Uniform Bank Performance Report purposes?", "RCONFT16"),
        ("8.a.", "Outstanding credit card fees and finance charges included in credit cards to individuals for household, family, and other personal expenditures (retail credit cards)", "RCONC391"),
        ("8.b.", "Separate valuation allowance for uncollectible retail credit card fees and finance charges", "RIADC389"),
        ("8.c.", "Amount of allowance for credit losses on loans and leases attributable to retail credit card fees and finance charges", "RIADC390"),
        ("8.d.", "Uncollectible retail credit card fees and finance charges reversed against year-to-date income", "RIADC388"),
    ]),
]

# Boxes that are not dollar amounts. Ratios on RC-R are percentages; an
# indicator question is a Yes or a No; a "number of" box is a count. SU 8.b and
# 8.c are RIAD on the form (page 65) and in the FFIEC mapping.
PERCENT_CODES = {"RCOA7204", "RCOAP793", "RCOA7206", "RCOA7205", "RCOAH311"}
QUESTION_RE = re.compile(r"\b(Does|Did|Has|Is|Do)\b[^?]*\?|enter .1. for Yes|^Indicate in the appropriate box", re.I)
# Boxes whose format the form states. "choice:a|b" is a code from the form's
# list; "date:..." a date in the form's layout; "digits" a number that is an
# identifier, not an amount.
KIND_OVERRIDES = {
    "RIAD9106": "date:CCYYMMDD",                 # RI M.7: date of the acquisition
    "RCON8678": "date:MMDD",                     # RC M.2: fiscal year-end
    "RCON6724": "choice:1a|1b|2a|2b|4|5|6|7|8|9",  # RC M.1: audit statement (3 is not used)
    "RCONL133": "choice:1|2",                    # RC-M 15.a: 1 HOLA QTL, 2 IRS DBLA
    "RCONK653": "choice:1|2",                    # RC-O 4.a: 1 daily, 2 weekly averaging
    "RCOAJJ29": "choice:0|1|2",                  # RC-R 2.a: 0 no, 1 three-year, 2 five-year CECL transition
    "RCOAKX78": "percent",                       # RC-R 33 column B: percentage of total assets
    "RCOAKX83": "percent",                       # RC-R 34.d column B: percentage of total assets
    "RCONA545": "digits:6",                      # RC-O M.3: parent's FDIC certificate number (six boxes)
    "RCOANC99": "yesonly",                       # RC-R 31.b: enter 1 for Yes; leave blank for No
    "TEXT6980": "text:750",                      # Optional narrative: 750 characters (longer is truncated on submission)
}
# What each code means, where the form lists them, shown with the picker.
CHOICE_LABELS = {
    "RCON6724": {
        "1a": "integrated audit of the bank (financial statements and internal control)",
        "1b": "audit of the bank's financial statements only",
        "2a": "integrated audit of the parent holding company, not the bank separately",
        "2b": "audit of the parent holding company's statements only",
        "4": "directors' examination by a CPA firm",
        "5": "directors' examination by other external auditors",
        "6": "review of the financial statements by external auditors",
        "7": "compilation of the financial statements by external auditors",
        "8": "other audit procedures (not tax preparation)",
        "9": "no external audit work",
    },
    "RCONL133": {"1": "HOLA QTL test", "2": "IRS DBLA test"},
    "RCONK653": {"1": "daily averaging", "2": "weekly averaging"},
    "RCOAJJ29": {"0": "No", "1": "Yes, 3-year CECL transition", "2": "Yes, 5-year 2020 CECL transition"},
}
# The form's instructions on when, or by whom, items are completed ("Items 1.a
# through 1.j ... are to be completed annually ... in the December report
# only"). Kept as written, on the first line they precede.
NOTE_START_RE = re.compile(r"^((Schedule|Item|Items|Memorandum|Memoranda)\b.*\b(is|are) to be (completed|reported)|To be reported with the)")
COUNT_LABEL_RE = re.compile(r"^(Estimated )?number of\b|^Indicate in the box at the right the number", re.I)
# Multi-column sections where a whole column counts something, by column
# index (0 = A), from the form's column headings.
COUNT_COLUMNS = {
    ("RC-T", "Fiduciary and Related Services"): {2, 3},   # number of managed / non-managed accounts
    ("RC-C", "Part II. Loans to Small Businesses and Small Farms"): {0},  # number of loans
}
COUNT_ITEM_COLUMNS = {
    ("RC-T", "Memoranda", "M.1.q."): {1},  # column B, number of managed accounts (1.a-1.p are all dollars)
    ("RC-T", "Memoranda", "M.2."): {0},  # column A, number of issues
    ("RC-T", "Memoranda", "M.3."): {0},  # column A, number of funds
}

PREFIXES = ("RCON", "RIAD", "RCOA", "RCOW", "RCFD", "TEXT")
SCHED_RE = re.compile(r"^Schedule (R[CI](?:-[A-Z])?)—(.*)$")
PART_RE = re.compile(r"^Part (I{1,3}|IV)\.\s+(.*)$")
PAGE_RE = re.compile(r"Page \d+ of \d+")
# The item reference printed at the right edge: 12. / 4.a. / 1.a.(1)(a) / M.8.a.
REF_RE = re.compile(r"\s((?:M\.)?\d+\.(?:[a-z]\.)?(?:\(\d+\))?(?:\([a-z]\))?(?:\(\d+\))?)\s*$")
MARK_RE = re.compile(r"^\s*(\d+\.|[a-z]\.|\(\d+\)|\([a-z]\))\s+\S")
CODE_RE = re.compile(r"(?<![\w(=])([A-Z0-9]{4})(?![\w)])")
LEADER_RE = re.compile(r"(?:\.{2,}|(?:\. ){2,}\.?)")


def is_code(tok):
    return any(ch.isdigit() for ch in tok) and not re.fullmatch(r"(19|20)\d\d", tok)


def ref_level(ref):
    r = ref[2:] if ref.startswith("M.") else ref
    depth = 1 + len(re.findall(r"\.[a-z]\.", "." + r)) + len(re.findall(r"\(", r))
    return min(depth, 4)


def clean_label(text):
    text = LEADER_RE.sub(" ", text)
    text = re.sub(r"\s+", " ", text).strip()
    # Footnote markers glued to the label end ("balances2", "agencies2").
    text = re.sub(r"(?<=[a-z\)])\d(?:, \d)*$", "", text).strip()
    while True:
        nxt = re.sub(r"^(\d+\.|[a-z]\.|\(\d+\)|\([a-z]\))\s+", "", text)
        if nxt == text:
            break
        text = nxt
    return text.rstrip(" .:")


def parse(lines):
    out = {}  # schedule -> list of sections
    sched = None
    part = None
    memo = False
    cols = []  # [(pos, prefix)] of the current header row
    pending = []  # label lines since the last emitted item
    section = None
    letters = []  # [(center, "A")] from a "(Column A) (Column B)" heading row
    staged = []  # [(pos, "RCONB868")] codes printed on a line of their own
    note_buf = None  # an instruction being read, line by line
    held_note = None  # a read instruction, waiting for the line it precedes

    def add(line_obj):
        nonlocal held_note
        if held_note:
            line_obj["note"] = held_note
            held_note = None
        section["lines"].append(line_obj)

    def align(items):
        """Codes, left to right, onto the column headings, left to right: the
        order-preserving match with the least total distance. A code is never
        put left of one printed before it, so two codes never share a column."""
        items = sorted(items)
        heads = sorted(letters)
        n, m = len(items), len(heads)
        if n > m:
            items = items[:m]
            n = m
        inf = float("inf")
        best = [[inf] * (m + 1) for _ in range(n + 1)]
        best[0] = [0] * (m + 1)
        for i in range(1, n + 1):
            for j in range(i, m + 1):
                best[i][j] = min(best[i][j - 1], best[i - 1][j - 1] + abs(items[i - 1][0] - heads[j - 1][0]))
        out, i, j = {}, n, m
        while i > 0:
            if best[i][j] == best[i][j - 1] and j > i:
                j -= 1
            else:
                out[heads[j - 1][1]] = items[i - 1][1]
                i, j = i - 1, j - 1
        return out

    def new_section(title):
        nonlocal section
        nonlocal letters, staged
        section = {"title": title, "columns": [], "lines": []}
        letters, staged = [], []
        out.setdefault(sched, []).append(section)

    def flush_header():
        # A marked line with no code ("1. Cash and balances due from ...:") is a
        # grouping row on the form; keep it as a header line with no box.
        if pending and MARK_RE.match(pending[0]) and section is not None and " ".join(pending).rstrip().endswith(":"):
            label = clean_label(" ".join(pending))
            if label and not label.lower().startswith("not applicable"):
                m = re.match(r"^\s*(\d+\.|[a-z]\.|\(\d+\)|\([a-z]\))", pending[0])
                add({"item": None, "label": label, "level": _mark_level(m.group(1)), "codes": []})

    started = False
    letters_at = -99
    for idx, raw in enumerate(lines):
        line = raw.rstrip("\n")
        # A reference that wrapped mid-way ("M.1. f.") is one reference.
        line = re.sub(r"((?:M\.)?\d+\.)\s([a-z]\.(?:\(\w+\))*)\s*$", r"\1\2", line)
        stripped = line.strip()
        if line.startswith("Schedule RI—Income Statement") and not started:
            # The table of contents also names schedules; the form starts here.
            if "...." in line:
                continue
            started = True
        if not started:
            continue
        m = SCHED_RE.match(line)
        if m:
            sid = m.group(1)
            if "Continued" in m.group(2):
                pending = []
                continue
            if sid in SCHEDULES:
                sched, part, memo, cols, pending = sid, None, False, [], []
                new_section(SCHEDULES[sid])
            continue
        if sched is None:
            continue
        if stripped.startswith("Schedule SU") or stripped.startswith("Optional Narrative"):
            sched = None
            continue
        if PAGE_RE.search(line) or re.fullmatch(r"\d\d/\d{4}", stripped) or stripped == "FFIEC 051":
            pending = []
            continue
        # An instruction on when items are completed. Its text runs to the end
        # of the sentence; whatever sits right of it (a column heading) is
        # still read as usual.
        head = re.split(r"\s{3,}", stripped)[0]
        if note_buf is not None and (MARK_RE.match(line) or LEADER_RE.search(line) or len(note_buf) >= 8):
            # The instruction's list of who completes it ends where items begin.
            held_note = ((held_note + " ") if held_note else "") + re.sub(r"([a-z])- ([a-z])", r"\1\2", " ".join(note_buf).replace("  ", " "))
            note_buf = None
        elif note_buf is not None or NOTE_START_RE.match(head):
            if note_buf is None:
                note_buf = []
            if head:
                note_buf.append(head)
            so_far = " ".join(note_buf)
            # A blank line ends it, unless it is introducing a list ("by:").
            if head.endswith(".") or (not head and not re.search(r":\s*\d?$", so_far)):
                held_note = ((held_note + " ") if held_note else "") + re.sub(r"([a-z])- ([a-z])", r"\1\2", " ".join(note_buf).replace("  ", " "))
                note_buf = None
            rest = stripped[len(head):]
            if not rest.strip():
                continue
            line = " " * (len(line) - len(rest)) + rest
            stripped = rest.strip()
        pm = PART_RE.match(stripped)
        if pm and not REF_RE.search(line):
            part, memo = pm.group(1), False
            new_section(f"Part {pm.group(1)}. {pm.group(2).rstrip('.')}")
            pending = []
            continue
        if re.match(r"^Memoranda(\s{3,}|$)", stripped):
            memo = True
            new_section("Memoranda" if not part else f"Part {part} — Memoranda")
            pending, cols = [], []
            continue
        # "(Column A)   (Column B) ..." — the grid layouts name their columns.
        col_heads = [(mm.start() + 5, mm.group(1)) for mm in re.finditer(r"\(Column ([A-Z])\)", line)]
        if len(col_heads) >= 2 and not REF_RE.search(line):
            letters, letters_at = col_heads, idx
            continue
        # Grid layouts print "RCON B868   RCON B869 ..." on a line of their own,
        # above the item they belong to.
        inline = [(mm.start(), mm.group(1) + mm.group(2)) for mm in re.finditer(r"\b(RCON|RIAD|RCOA|RCOW) ([A-Z0-9]{4})\b", line)]
        if inline and letters and not REF_RE.search(line):
            staged = inline
            rest = re.sub(r"\b(RCON|RIAD|RCOA|RCOW) [A-Z0-9]{4}\b", " ", line)
            if rest.strip() and MARK_RE.match(rest) is None and pending:
                pending.append(rest)
            elif rest.strip() and MARK_RE.match(rest):
                flush_header()
                pending = [rest]
            continue
        # Header row: where each column's prefix sits.
        heads = [(mm.start(), mm.group(1)) for mm in re.finditer(r"\b(" + "|".join(PREFIXES) + r")\b", line)]
        if heads and not REF_RE.search(line):
            label_part = line[: heads[0][0]].strip()
            if not label_part or "Dollar Amounts" in label_part or len(label_part) < 60:
                cols = heads
                if len(heads) == 1 and idx - letters_at > 6:
                    letters = []  # back to a single amount column
                if section is not None and len(heads) > len(section["columns"]):
                    section["columns"] = [f"Column {chr(65 + i)}" for i in range(len(heads))] if len(heads) > 1 else ["Amount"]
                continue
        if "Not applicable" in line and not REF_RE.search(line):
            pending = []
            continue
        rm = REF_RE.search(line)
        if rm and MARK_RE.match(line):
            flush_header()
            pending = []
        if not rm:
            if not stripped:
                continue
            if re.match(r"^\d+\.\s", stripped) and len(line) - len(line.lstrip()) == 0 and pending == [] and False:
                continue
            if MARK_RE.match(line):
                flush_header()
                pending = [line]
            elif pending:
                pending.append(line)
            continue
        ref = rm.group(1)
        body = line[: rm.start()]
        # Codes: whatever follows the last dot leader, else the right part of the line.
        leaders = list(LEADER_RE.finditer(body))
        start = leaders[-1].end() if leaders else (min(p for p, _ in cols) - 30 if cols else len(body) // 2)
        codes = [(mm.start(), mm.group(1)) for mm in CODE_RE.finditer(body) if mm.start() >= start and is_code(mm.group(1))]
        label_text = " ".join(pending + [body[: start if leaders else (codes[0][0] if codes else len(body))]])
        if not MARK_RE.match(pending[0] if pending else body):
            pass
        pending = []
        label = clean_label(label_text)
        if re.fullmatch(r"\(?[a-z0-9]{1,2}\)?|[A-Z0-9]{4}|", label) or re.fullmatch(r"[a-z]\.?\s*[A-Z0-9]{4}", label):
            # An itemization line: the form prints only a description box
            # (TEXT code) and an amount, for the preparer to fill.
            label = "Other (describe in the text box)"
        if letters and (codes or staged):
            default = cols[0][1] if cols else ("RIAD" if sched.startswith("RI") else "RCON")
            cells = align(list(staged) + [(pos, default + tok) for pos, tok in codes])
            staged = []
            item = ("" if not memo or ref.startswith("M.") else "M.") + ref
            same = next((l for l in section["lines"] if l["item"] == item and "cells" in l), None)
            if same:  # the grid continues on the next page (columns K onward)
                same["cells"].update(cells)
            else:
                add({"item": item, "label": label, "level": ref_level(ref), "cells": cells})
            continue
        if not codes:
            continue
        if section is None:
            new_section(SCHEDULES[sched])
        width = max(1, len(cols))
        if len(codes) > width:
            # More boxes than the last header row named: the row's own codes,
            # in order, define the columns.
            cols = [(pos, cols[0][1] if cols else ("RIAD" if sched.startswith("RI") else "RCON")) for pos, _ in codes]
            width = len(cols)
            section["columns"] = [f"Column {chr(65 + i)}" for i in range(width)]
        slot = [None] * width
        for pos, tok in codes:
            if width == 1:
                i = 0
            else:
                i = min(range(width), key=lambda k: abs(cols[k][0] - pos))
                while i < width and slot[i] is not None:
                    i += 1
                if i >= width:
                    continue
            prefix = cols[i][1] if cols else ("RIAD" if sched.startswith("RI") else "RCON")
            if prefix == "TEXT":
                prefix = "TEXT"
            slot[i] = prefix + tok
        if not section["columns"]:
            section["columns"] = ["Amount"] if width == 1 else [f"Column {chr(65 + i)}" for i in range(width)]
        item = ("" if not memo or ref.startswith("M.") else "M.") + ref
        add({"item": item, "label": label, "level": ref_level(ref), "codes": slot})
    return out


def _mark_level(mark):
    if re.fullmatch(r"\d+\.", mark):
        return 1
    if re.fullmatch(r"[a-z]\.", mark):
        return 2
    if re.fullmatch(r"\(\d+\)", mark):
        return 3
    return 4


def main(path):
    with open(path, encoding="utf-8") as fh:
        shell = parse(fh.readlines())
    # Grid sections: turn {letter: code} cells into column arrays.
    for v in shell.values():
        for sec in v:
            if any("cells" in l for l in sec["lines"]):
                lets = sorted({k for l in sec["lines"] for k in l.get("cells", {})})
                sec["columns"] = [f"Column {k}" for k in lets]
                for l in sec["lines"]:
                    if "cells" in l:
                        cells = l.pop("cells")
                        l["codes"] = [cells.get(k) for k in lets]
                    elif l["codes"]:
                        # a line parsed before the grid headings began: its
                        # boxes are already in column order
                        l["codes"] = (l["codes"] + [None] * len(lets))[: len(lets)]
    # A grouping row repeated at the top of a continuation page is one row.
    for v in shell.values():
        for sec in v:
            seen, keep = set(), []
            for l in sec["lines"]:
                if not l.get("item"):
                    if l["label"] in seen:
                        continue
                    seen.add(l["label"])
                keep.append(l)
            # and a grouping row left with nothing under it goes too
            kept = [l for i, l in enumerate(keep) if l.get("item") or (i + 1 < len(keep) and keep[i + 1].get("item") and keep[i + 1]["level"] > l["level"])]
            # A dropped row's instruction moves to the next row that stays.
            carry = None
            for l in sec["lines"]:
                if carry and l in kept:
                    l["note"] = (carry + " " + l.get("note", "")).strip()
                    carry = None
                if l not in kept and l.get("note"):
                    carry = (((carry + " ") if carry else "") + l["note"])
            sec["lines"] = kept
    # Every line of a section has one entry per column.
    for v in shell.values():
        for sec in v:
            w = max([len(sec["columns"])] + [len(l["codes"]) for l in sec["lines"]])
            if w > 1 and len(sec["columns"]) < w:
                sec["columns"] = [f"Column {chr(65 + i)}" for i in range(w)]
            for l in sec["lines"]:
                if l["codes"]:
                    l["codes"] = (l["codes"] + [None] * w)[:w]
    # Drop sections that ended up with no line items (title-only pages).
    shell = {k: [s for s in v if any(l["codes"] for l in s["lines"])] for k, v in shell.items()}
    # Schedule RI-E: every box is a RIAD dollar amount. An itemized line also
    # has a TEXT description box carrying the same four characters (TEXT4461
    # describes RIAD4461). The layout parse can mistake the RIAD column for
    # TEXT, so the schedule is normalized here from the form's own rule.
    for sec in shell.get("RI-E", []):
        for l in sec["lines"]:
            toks = [c[-4:] for c in l["codes"] if c]
            if not toks:
                continue
            if l["item"] == "7.":
                # The 750-character explanation (TEXT4769) and its own
                # Comments? Yes/No box (RIAD4769).
                l["codes"] = ["TEXT4769", "RIAD4769"]
                l["label"] = "Other explanations: Comments? (Yes or No) and the explanation (750 characters)"
                continue
            if len(toks) >= 2 and len(set(toks)) == 1:
                l["codes"] = [f"TEXT{toks[0]}", f"RIAD{toks[0]}"]
                if l["label"].startswith(("Entry ", "Other (describe")):
                    l["label"] = "Other (describe in the text box)"
            else:
                l["codes"] = [None, f"RIAD{toks[-1]}"]
        if sec["lines"] and any(l["codes"] for l in sec["lines"]):
            sec["columns"] = ["Description", "Amount (year-to-date)"]
    # Outside RI-E the same layout problem: an itemized line is a TEXT
    # description and an RCON amount sharing four characters (TEXT3549 describes
    # RCON3549), and a total printed in the amount column is RCON, never TEXT.
    # The form's only repeated text boxes are RC-M item 8's website URLs.
    LONE_TEXT_AMOUNTS = {"TEXT2160", "TEXT2930", "TEXT5591", "TEXTC223", "TEXTC224"}
    for sid, v in shell.items():
        if sid in ("RI-E", "NARR"):
            continue
        for sec in v:
            for l in sec["lines"]:
                cs = l["codes"]
                if len(cs) == 2 and cs[0] and cs[1] and cs[0][:2] == "TE" and cs[1][:2] == "TE" and cs[0][-4:] == cs[1][-4:]:
                    tail = cs[0][-4:]
                    if sid == "RC-O" and tail == "A545":
                        l["codes"] = ["TEXTA545", "RCONA545"]
                        l["label"] = "Has the reporting institution been consolidated with a parent bank or savings association in that parent's Call Report? If so, the parent's legal title (text) and FDIC certificate number"
                    else:
                        l["codes"] = [f"TEXT{tail}", f"RCON{tail}"]
                        l["label"] = "Other (describe in the text box)"
                    sec["columns"] = ["Description", "Amount"] if sid != "RC-O" else sec["columns"]
                l["codes"] = ["RCON" + c[4:] if c in LONE_TEXT_AMOUNTS else c for c in l["codes"]]
    # RC-O M.3 is the only line of its memoranda section with two boxes; give
    # it a section of its own, so its columns are named for what they hold.
    for i, sec in enumerate(shell.get("RC-O", [])):
        m3 = [l for l in sec["lines"] if l["codes"] == ["TEXTA545", "RCONA545"]]
        if m3:
            sec["lines"] = [l for l in sec["lines"] if l not in m3]
            shell["RC-O"].insert(i + 1, {"title": "Memoranda: consolidation with a parent", "columns": ["Legal title", "FDIC certificate number"], "lines": m3})
            break
    # Instructions the text extraction cannot place by itself: one sits
    # mid-paragraph (RC-R Part II, form page 46), one is a footnote (RC-M
    # item 4, form page 33). Worded as the form words them.
    EXTRA_NOTES = {
        ("RC-R", "Part II. Risk-Weighted Assets", "1."):
            "Items 1 through 25 (column A through column U, as applicable) are to be completed semiannually in the June and December reports only. "
            "Institutions that entered \"1\" for Yes in Schedule RC-R, Part I, item 31.a, do not have to complete Schedule RC-R, Part II.",
        ("RC-M", "Memoranda", "4."):
            "Item 4 is to be completed only by insured state banks that have been approved by the FDIC to hold grandfathered equity investments.",
        ("RI", None, "8.b."): "Item 8.b is to be completed by all institutions.",
        # Form page 60: RC-T's frequency depends on the bank's fiduciary assets and income.
        ("RC-T", None, "4."):
            "If the answer to item 3 is \"YES,\" complete the applicable items of Schedule RC-T, as follows: "
            "Institutions with total fiduciary assets (item 10, sum of columns A and B) greater than $1 billion (as of the preceding December 31 report date) "
            "or with gross fiduciary and related services income greater than 10 percent of revenue (net interest income plus noninterest income) for the preceding calendar year must complete: "
            "items 4 through 22 and Memorandum item 3 quarterly; items 23 through 26 annually with the December report; and Memorandum items 1, 2, and 4 annually with the December report. "
            "Institutions with total fiduciary assets greater than $250 million but less than or equal to $1 billion that do not meet the fiduciary income test for quarterly reporting must complete: "
            "items 4 through 22 and Memorandum item 3 semiannually with the June and December reports; items 23 through 26 annually with the December report; and Memorandum items 1, 2, and 4 annually with the December report. "
            "Institutions with total fiduciary assets less than or equal to $250 million that do not meet the fiduciary income test for quarterly reporting must complete: "
            "items 4 through 13 annually with the December report, and Memorandum items 1 through 3 annually with the December report. "
            "Institutions with total fiduciary assets greater than $100 million but less than or equal to $250 million that do not meet the fiduciary income test for quarterly reporting must also complete Memorandum item 4 annually with the December report.",
        # Form page 45: RC-R Part I items 39-54 depend on the community bank leverage ratio election.
        ("RC-R", "Part I. Regulatory Capital Components and Ratios", "39."):
            "If your institution entered \"0\" for No in item 31.a, complete items 39 through 54, as applicable, and Part II of Schedule RC-R. "
            "If your institution entered \"1\" for Yes in item 31.a, do not complete items 39 through 54 or Part II of Schedule RC-R.",
        ("RC", None, "2.c."): "Item 2.c is to be completed by all institutions.",
    }
    for (sid, title, item), text in EXTRA_NOTES.items():
        line = next(l for sec in shell[sid] if title is None or sec["title"] == title for l in sec["lines"] if l["item"] == item)
        line["note"] = (line.get("note", "") + " " + text).strip()
    # RC-R Part II (form pages 46-59). The page breaks leave the item 4
    # heading repeated as "(continued)" and item 5's heading out, so 5.a-5.d
    # read as held for sale; the risk-weight factor row (item 24) has no box,
    # only the percentages, which the text parse reads as a code ("X 1250%")
    # and sorts after item 25. Put the rows back as the form prints them.
    for sec in shell["RC-R"]:
        if sec["title"] != "Part II. Risk-Weighted Assets":
            continue
        rows = [l for l in sec["lines"] if l["label"] != "Loans and leases held for sale (continued)"]
        i = next(n for n, l in enumerate(rows) if l["item"] == "5.a.")
        rows.insert(i, {"item": None, "label": "Loans and leases held for investment", "level": 1, "codes": []})
        f24 = next(l for l in rows if l["item"] == "24.")
        rows.remove(f24)
        f24["codes"] = []
        f24["label"] = "Risk-weight factor (the percentage at the head of each of columns C through Q)"
        rows.insert(next(n for n, l in enumerate(rows) if l["item"] == "25."), f24)
        sec["lines"] = rows
    # Part II's columns mean different things by block (form pages 46-58), so
    # each block is a section with its own headings: the balance sheet (items
    # 1-11: A totals from Schedule RC, B adjustments); derivatives and
    # off-balance-sheet items (12-22: A face, notional or other amount, B
    # credit equivalent amount, with the credit conversion factor the form
    # prints between them); the totals by risk-weight category (23-25: columns
    # C-Q only); and the risk-weighted asset totals (26-31: one amount each).
    WEIGHTS = ["0%", "2%", "4%", "10%", "20%", "50%", "100%", "150%", "250%", "300%", "400%", "600%", "625%", "937.5%", "1250%"]
    RISK = [f"{chr(67 + i)} {w}" for i, w in enumerate(WEIGHTS)]
    OTHER = ["R Other approaches: exposure", "S Other approaches: risk-weighted", "T SSFA", "U Gross-up"]
    CCF = {"12.": "1.0", "13.": "0.5", "14.": "0.2", "15.": "1.0", "16.": "1.0", "17.": "1.0", "18.a.": "0.2", "18.b.": "0.5", "19.": "0.0"}
    for i, sec in enumerate(shell["RC-R"]):
        if sec["title"] != "Part II. Risk-Weighted Assets":
            continue
        rows = sec["lines"]
        def at(item):
            return next(n for n, l in enumerate(rows) if l["item"] == item)
        a, b, c, d = at("12."), at("23."), at("26."), len(rows)
        # the "Unused commitments" heading sits just above 18.a, inside 12-22
        bal, obs, tot, rwa = rows[:a], rows[a:b], rows[b:c], rows[c:d]
        for l in obs:
            if l["item"] in CCF:
                l["label"] += f" (credit conversion factor {CCF[l['item']]})"
        for l in tot:
            l["codes"] = l["codes"][2:17] if l["codes"] else []
        for l in rwa:
            l["codes"] = l["codes"][:1]
        semi = rows[0].get("note", "")
        if semi:
            obs[0]["note"] = (semi + " " + obs[0].get("note", "")).strip()
            tot[0]["note"] = (semi + " " + tot[0].get("note", "")).strip()
        sec["lines"] = bal
        sec["columns"] = ["A Totals from Schedule RC", "B Adjustments to A"] + RISK + OTHER
        shell["RC-R"][i + 1:i + 1] = [
            {"title": "Part II. Derivatives, off-balance sheet items and other items subject to risk weighting",
             # R here is the credit equivalent amount, not the exposure amount (form page 56)
             "columns": ["A Face, notional or other amount", "B Credit equivalent amount"] + RISK
                        + ["R Other approaches: credit equivalent", "S Other approaches: risk-weighted"] + OTHER[2:], "lines": obs},
            {"title": "Part II. Totals by risk-weight category", "columns": RISK, "lines": tot},
            {"title": "Part II. Risk-weighted assets", "columns": ["Totals"], "lines": rwa},
        ]
        break
    # Part II's memoranda: items 2 and 3 are split by remaining maturity
    # (columns A-C); items 1 and 4 are one amount each. One section each way,
    # so a column heading never sits over a box it does not describe.
    for i, sec in enumerate(shell["RC-R"]):
        if sec["title"] != "Part II — Memoranda":
            continue
        by_term = [l for l in sec["lines"] if (l["item"] or "").startswith(("M.2", "M.3")) or (not l["item"] and l["label"].startswith("Notional"))]
        before = [l for l in sec["lines"] if (l["item"] or "") == "M.1."]
        after = [l for l in sec["lines"] if l not in by_term and l not in before]
        for l in before + after:
            l["codes"] = l["codes"][:1]
        sec["lines"], sec["columns"] = before, ["Amount"]
        # "Memorandum items 1, 2, and 3 ... June and December reports only"
        # sits above item 1; items 2 and 3 now open a section of their own.
        if before and before[0].get("note") and by_term:
            by_term[0]["note"] = before[0]["note"]
        shell["RC-R"][i + 1:i + 1] = [
            {"title": "Part II — Memoranda: derivatives by remaining maturity", "columns": ["One year or less", "Over one year through five years", "Over five years"], "lines": by_term},
            {"title": "Part II — Memoranda: allowances for credit losses", "columns": ["Amount"], "lines": after},
        ]
        break
    # An instruction written into an item's own label ("(to be completed for
    # the December report only)") is that line's note too, so it gets the
    # same due-this-quarter mark.
    for v in shell.values():
        for sec in v:
            for l in sec["lines"]:
                m = re.search(r"\((to be completed[^)]*only)\)", l["label"])
                if m and "note" not in l:
                    l["note"] = m.group(1)[0].upper() + m.group(1)[1:] + "."
    # RC-T's contact for fiduciary questions (form page 63).
    shell.setdefault("RC-T", []).append({"title": "Person to whom questions about Schedule RC-T should be directed", "columns": ["Entry"], "lines": [
        {"item": "", "label": "Name and title", "level": 1, "codes": ["TEXTB962"]},
        {"item": "", "label": "E-mail address", "level": 1, "codes": ["TEXTB926"]},
        {"item": "", "label": "Area code / phone number / extension", "level": 1, "codes": ["TEXTB963"]},
        {"item": "", "label": "Area code / fax number", "level": 1, "codes": ["TEXTB964"]},
    ]})
    # Repeated text boxes (website URLs in RC-M item 8) are distinct items on
    # the form, numbered TE01, TE02, ... in the MDRM; name them that way.
    for v in shell.values():
        seen = {}
        for sec in v:
            for l in sec["lines"]:
                for i, c in enumerate(l["codes"]):
                    if c and c.startswith("TEXT"):
                        seen.setdefault(c, []).append((l, i))
        for c, uses in seen.items():
            if len(uses) > 1:
                for n, (l, i) in enumerate(uses, 1):
                    l["codes"][i] = f"TE{n:02d}{c[4:]}"
                    if l["label"].startswith("Other (describe"):
                        l["label"] = f"Entry {n} (text)"
    # Schedule SU, transcribed (see SU_SECTIONS).
    shell["SU"] = [
        {"title": title, "columns": ["Amount"],
         "lines": [{"item": ref, "label": label, "level": ref_level(ref), "codes": [code]} for ref, label, code in rows]}
        for title, rows in SU_SECTIONS
    ]
    # The optional narrative statement (form page 66).
    shell["NARR"] = [{"title": "Optional Narrative Statement Concerning the Amounts Reported", "columns": ["Amount"], "lines": [
        {"item": "", "label": "Comments? (Yes if the bank submits a statement)", "level": 1, "codes": ["RCON6979"]},
        {"item": "", "label": "Bank management statement (750 characters; no customer names or confidential items)", "level": 1, "codes": ["TEXT6980"]},
    ]}]
    # What kind of box each code is, where it is not a dollar amount.
    # RC-M 9 is a Yes/No box, RCON4088; the text parse reads it as TEXT.
    for sec in shell.get("RC-M", []):
        for l in sec["lines"]:
            l["codes"] = ["RCON4088" if c == "TEXT4088" else c for c in l["codes"]]
    kinds = {"RIAD4769": "yesno", "RCON4088": "yesno", "RCON6979": "yesno", **KIND_OVERRIDES}
    for sid, v in shell.items():
        for sec in v:
            cols = COUNT_COLUMNS.get((sid, sec["title"]), set())
            for l in sec["lines"]:
                item_cols = next((cs for (s2, t2, pre), cs in COUNT_ITEM_COLUMNS.items()
                                  if s2 == sid and t2 == sec["title"] and (l["item"] or "").startswith(pre)), set())
                question = bool(QUESTION_RE.search(l["label"]))
                for i, c in enumerate(l["codes"]):
                    if not c or c.startswith(("TEXT", "TE0", "TE1")) or c in kinds:
                        continue
                    if c in PERCENT_CODES:
                        kinds[c] = "percent"
                    elif question and c == l["codes"][0]:
                        kinds[c] = "yesno"
                    elif i in cols or i in item_cols or (sum(1 for x in l["codes"] if x) == 1 and COUNT_LABEL_RE.search(l["label"])):
                        kinds[c] = "count"
    n_lines = sum(1 for v in shell.values() for s in v for l in s["lines"] if l["codes"])
    n_codes = len({c for v in shell.values() for s in v for l in s["lines"] for c in l["codes"] if c})
    print("// GENERATED by ui/scripts/gen_ffiec051_shell.py — do not hand-edit.")
    print(f"// The FFIEC 051 Call Report line-item shell, transcribed from the official")
    print(f"// form PDF ({FORM['file']}, sha256 {FORM['sha256'][:12]}…), vintage")
    print(f"// {FORM['vintage']}.")
    print("// Each schedule carries its sections; each line its item number, label, indent")
    print("// level, and the MDRM code in each column (null where the form has no box).")
    print(f"// Coverage: {n_lines} line items, {n_codes} MDRM codes across {len(shell)} schedules.")
    print()
    print(f"export const SHELL_FORM = {json.dumps(FORM, indent=2)};")
    print()
    print(f"export const SHELL_COUNTS = {json.dumps({'lines': n_lines, 'codes': n_codes, 'schedules': len(shell)})};")
    print()
    print("// Boxes that are not dollar amounts: 'percent' (a ratio) or 'yesno' (an")
    print("// indicator question). Text boxes are told apart by their TEXT/TEnn prefix.")
    print(f"export const SHELL_KINDS = {json.dumps(dict(sorted(kinds.items())), indent=2)};")
    print()
    print("// What each code of a picker box means, as the form lists them.")
    print(f"export const SHELL_CHOICES = {json.dumps(CHOICE_LABELS, indent=2, ensure_ascii=False)};")
    print()
    print(f"export const SHELL_SECTIONS = {json.dumps(shell, indent=2, ensure_ascii=False)};")


if __name__ == "__main__":
    main(sys.argv[1])
