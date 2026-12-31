#!/usr/bin/env python3
"""Regenerate policy documents against the core's policy API.

The default per-slug command writes a fresh draft from prompt.md. --all and
--compile-only use the existing authored documents, including paused and
shared policies. All paths compile and validate the same API bindings.

Why raw API: policy-prep already assembles a self-contained composite prompt,
so generation is a pure completion, not an agent task. Calling the API directly
is faster (no CLI/agent-loop overhead) and cheaper (prompt caching on the shared
meta-prompt). Output is not deterministic: current models sample only with the
default settings, so every regeneration lands as a pull request for review.

Document-reading optimization is preserved by REUSING policy-prep's functions
in-process — the same durable, content-hashed reference conversions and parallel
extraction the scheduled task uses. We do not re-implement any of it here.

Per slug this script:
  1. Parses prompt.md, resolves the Section-5 directive, extracts references
     (all via policy-prep) -> structured `inputs` + `reference_policy`.
  2. Structured policy:  system = meta-prompt.md (cached) ; user = INPUTS block.
     -> writes {slug}/{slug}.md
  3. Stamps this policy's own status file for a fresh model draft.

Usage:
  python3 scripts/regenerate_policy.py --all [--check]
  python3 scripts/regenerate_policy.py <slug> --compile-only [--check]
  ANTHROPIC_API_KEY=... python3 scripts/regenerate_policy.py <slug> \
      [--model claude-opus-5-5] [--effort high] [--max-tokens 64000]
      [--project-root DIR]
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import sys
from pathlib import Path

import compile_requirements
import extract_controls
import generated
import policy_api
import policy_inventory

# Reuse policy-prep verbatim — this is the document-reading optimization.
PREP_DIR = Path(__file__).resolve().parent.parent / ".skills" / "policy-prep" / "scripts"
sys.path.insert(0, str(PREP_DIR))
import prepare_policy as pp  # noqa: E402  (path injected above)


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def generate(client: anthropic.Anthropic, *, model: str, max_tokens: int,
             effort: str, system_text: str, user_text: str) -> tuple[str, str]:
    """One cached completion. system_text is the stable, cache-marked prefix.

    Returns (policy_text, served_by_model).

    No temperature/top_p/top_k: current SDKs and API versions reject them, and
    current models sample only with the defaults. Thinking is always on for
    Claude Opus 5.5; `effort` is the quality/cost control (its default there is
    "medium", so it is set explicitly).

    `fallbacks: "default"` lets the API re-run a request that a safety
    classifier declines on Anthropic's recommended fallback model, inside the
    same call. On a mid-stream fallback the partial text is kept and the
    fallback model continues from it, so joining every text block in order
    yields the whole document; thinking/fallback blocks are skipped.
    """
    with client.beta.messages.stream(
        model=model,
        max_tokens=max_tokens,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": effort},
        system=[{
            "type": "text",
            "text": system_text,
            "cache_control": {"type": "ephemeral"},  # shared across policies -> cache hit
        }],
        messages=[{"role": "user", "content": user_text}],
    ) as stream:
        final = stream.get_final_message()
    u = final.usage
    log(f"    usage: in={u.input_tokens} out={u.output_tokens} "
        f"cache_write={getattr(u, 'cache_creation_input_tokens', 0)} "
        f"cache_read={getattr(u, 'cache_read_input_tokens', 0)}")
    for block in final.content:
        if block.type == "fallback":
            log(f"    fallback: {block.from_.model} declined; {block.to.model} continued")
    if final.stop_reason == "refusal":
        details = getattr(final, "stop_details", None)
        raise RuntimeError(
            f"the model (and its fallbacks) declined to write this policy: "
            f"category={getattr(details, 'category', None)} "
            f"explanation={getattr(details, 'explanation', None)}")
    if final.stop_reason == "max_tokens":
        raise RuntimeError(
            f"output hit max_tokens ({max_tokens}) — policy was truncated. "
            f"Raise --max-tokens and re-run.")
    if final.stop_reason != "end_turn":
        # e.g. model_context_window_exceeded: anything but a normal finish may
        # be a cut-off policy, which must never be written.
        raise RuntimeError(f"generation did not finish normally (stop_reason={final.stop_reason})")
    text = "".join(b.text for b in final.content if b.type == "text")
    if not text.strip():
        raise RuntimeError(f"empty response (stop_reason={final.stop_reason})")
    return text, final.model


def inputs_block(meta_prompt: str, inputs, reference_policy: str) -> str:
    """The INPUTS block exactly as policy-prep emits it (no drift): take the
    assembled composite and strip the meta-prompt prefix back off."""
    composite = pp.assemble_composite_prompt(meta_prompt, inputs, reference_policy)
    tail = composite[len(meta_prompt.rstrip()):]
    return tail.lstrip("\n")


def write_status(status_path: Path, *, policy_name: str, slug: str, model: str,
                 design_notes_source: str, skipped: str, ref_stats: dict,
                 ts: str) -> None:
    """Write this policy's own status file (<slug>/<slug>.status.md). Per-policy
    so parallel per-policy PRs never share a file and cannot conflict."""
    status_path.write_text(
        f"# {policy_name or slug} — Regeneration Status\n\n"
        f"- **Slug:** {slug}\n"
        f"- **Status:** ✅ regenerated\n"
        f"- **Last regenerated:** {ts}\n"
        f"- **Model:** {model}\n"
        f"- **DESIGN_NOTES source:** {design_notes_source}\n"
        f"- **References:** {ref_stats['extracted']} extracted "
        f"({ref_stats['cache_hits']} cached, {ref_stats['converted']} converted)\n"
        f"- **Skipped references:** {skipped or '—'}\n"
    )


def compile_documents(root: Path, slug: str | None, drafts: list[tuple[str, str]],
                      *, replacement: bool) -> list[str]:
    """Validate all event rows together. Shared controls span three documents."""
    rows = []
    candidates = []
    for owner, markdown in drafts:
        candidate = policy_api.compile_policy(markdown, root, owner, inventory=rows)
        policy_api.validate_policy(candidate, root, owner)
        candidates.append(candidate)
    policy_inventory.check(root, slug, rows, replacement=replacement)
    return candidates


def compile_draft(markdown: str, root: Path, slug: str) -> str:
    """The final step for a model draft or an outer-loop candidate."""
    candidate = compile_documents(root, slug, [(slug, markdown)], replacement=True)[0]
    faults = policy_inventory.draft_faults(root, slug, candidate)
    if faults:
        raise ValueError(f"Draft has {len(faults)} fault(s) outside its rows. First: {faults[0]}")
    return candidate


def carry_requirements(policy: Path, candidate: str, requirements: Path) -> str:
    """Only carry proven clauses across this compiler's own API-only rewrite.

    Never rebind a stale source or a fresh model draft. The normal artifact
    gate independently validates the catalogue, quotes and proof afterwards.
    """
    doc = json.loads(requirements.read_text())
    if doc.get("compiled_from") != {policy.name: compile_requirements.sha(policy)}:
        raise ValueError(f"{requirements}: stale requirements, recompile from the policy")
    text = compile_requirements.squash(candidate)
    for group in ("requirements", "not_modelled", "limits"):
        for item in doc.get(group) or []:
            quote = compile_requirements.squash(item["source"])
            if not quote or quote not in text:
                raise ValueError(f"{requirements}: a quoted source changed, recompile from the policy")
    doc["compiled_from"][policy.name] = hashlib.sha256(candidate.encode()).hexdigest()
    return json.dumps(doc, indent=1, ensure_ascii=False) + "\n"


def compile_existing(root: Path, slug: str | None, check: bool) -> int:
    # Share discovery with extraction so that manual shared controls and
    # disabled model-generation jobs are included. Never compile status files.
    documents = {}
    for name in extract_controls.find_policy_files(str(root)):
        path = Path(name)
        owner = extract_controls.slug_from_path(str(root), name)
        if slug and owner != slug:
            continue
        documents[path] = (owner, path.read_text())
    if not documents:
        raise ValueError(f"no authored policy found for {slug or root}")
    changes = {}
    candidates = compile_documents(root, slug, list(documents.values()), replacement=False)
    for (path, (_, before)), candidate in zip(documents.items(), candidates, strict=True):
        if candidate != before:
            if policy_api.transport_markdown(candidate, root) != policy_api.transport_markdown(before, root):
                raise ValueError(f"{path}: API projection changed authored content")
            changes[path] = candidate
            requirements = path.with_suffix(".requirements.json")
            if requirements.exists():
                changes[requirements] = carry_requirements(path, candidate, requirements)
    # Validate the entire set before changing any document.
    log(f"Validated {len(documents)} policy documents, {len(changes)} files differ.")
    return generated.check_or_write(changes, check=check,
                                    rerun_hint="python3 scripts/regenerate_policy.py --all")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    target = ap.add_mutually_exclusive_group(required=True)
    target.add_argument("slug", nargs="?")
    target.add_argument("--all", action="store_true", help="compile every authored document offline")
    ap.add_argument("--compile-only", action="store_true", help="compile the existing document offline")
    ap.add_argument("--check", action="store_true", help="reject stale API bindings without writing")
    ap.add_argument("--model", default="claude-opus-5-5")
    ap.add_argument("--effort", default="high",
                    choices=["low", "medium", "high", "xhigh", "max"])
    # Thinking counts toward max_tokens, so leave room beyond the policy itself.
    ap.add_argument("--max-tokens", type=int, default=64000)
    ap.add_argument("--project-root", type=Path, default=None)
    args = ap.parse_args()

    root = (args.project_root or Path.cwd()).resolve()
    slug = args.slug
    if args.all or args.compile_only or args.check:
        return compile_existing(root, slug, args.check)
    # Policies live under compliance/policies/ (see extract_controls.POLICY_ROOT_PARTS).
    folder = root / "compliance" / "policies" / slug
    prompt_path = folder / "prompt.md"
    meta_path = root / "meta-prompt.md"

    for p in (prompt_path, meta_path):
        if not p.exists():
            log(f"FATAL: missing {p}")
            return 1

    # --- 1. Prep (reuse policy-prep: optimized, cached document reading) -------
    log(f"[{slug}] parsing prompt.md + extracting references (policy-prep)…")
    prompt_text = prompt_path.read_text()
    inputs, missing = pp.parse_prompt_md(prompt_text)
    if missing:
        log(f"FATAL: prompt.md sections missing/placeholder: {missing}")
        return 1

    cache_root = root / ".cache"
    pp.prepare_design_notes(inputs, root, slug)

    reference_policy, ref_stats = pp.extract_all_references(folder / "references", cache_root)
    log(f"[{slug}] references: extracted={ref_stats['extracted']} "
        f"cache_hits={ref_stats['cache_hits']} converted={ref_stats['converted']} "
        f"failed={len(ref_stats['failed'])} skipped={len(ref_stats['skipped'])}")

    meta_prompt = meta_path.read_text()

    import anthropic  # Only fresh model drafts require the SDK or an API key.
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY

    # --- 2. Structured policy --------------------------------------------------
    log(f"[{slug}] generating structured policy ({args.model})…")
    structured, served_by = generate(
        client, model=args.model, max_tokens=args.max_tokens,
        effort=args.effort,
        system_text=meta_prompt,                      # cached, shared across policies
        user_text=inputs_block(meta_prompt, inputs, reference_policy),
    )
    draft = structured.rstrip() + "\n"
    try:
        structured = compile_draft(draft, root, slug)
    except ValueError:
        # The draft cost a model call. Keep it and say everything that is wrong
        # with it, because the save check itself stops at the first row.
        kept = root / ".cache" / "regen" / f"{slug}.rejected.md"
        kept.parent.mkdir(parents=True, exist_ok=True)
        kept.write_text(draft)
        log(f"[{slug}] draft rejected and not installed; kept at {kept.relative_to(root)}")
        for line in policy_inventory.report(root, slug, draft)[0]:
            log(f"    {line}")
        raise
    (folder / f"{slug}.md").write_text(structured)
    log(f"[{slug}] wrote {slug}/{slug}.md ({len(structured)} chars)")

    # --- 3. Per-policy status file --------------------------------------------
    skipped_parts = ref_stats["skipped"] + [f["file"] for f in ref_stats["failed"]]
    ts = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    write_status(
        folder / f"{slug}.status.md", policy_name=inputs.policy_name, slug=slug,
        model=served_by, design_notes_source=inputs.design_notes_source,
        skipped=", ".join(skipped_parts), ref_stats=ref_stats, ts=ts)
    log(f"[{slug}] wrote {slug}/{slug}.status.md")
    log(f"[{slug}] done.")

    print(json.dumps({
        "slug": slug,
        "policy_name": inputs.policy_name,
        "structured_chars": len(structured),
        "model": served_by,
        "design_notes_source": inputs.design_notes_source,
        "references": ref_stats,
    }))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except ValueError as exc:
        sys.exit(f"FATAL: {exc}")
