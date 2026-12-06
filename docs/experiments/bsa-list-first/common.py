"""Shared by the experiment scripts: one plain-text or JSON question to the
signed-in `claude` tool, with no tools and from an empty directory."""
import json, pathlib, re, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
LAW, OUT = HERE / "law", HERE / "out"
MODEL = "claude-opus-5-5"

def ask(system, user, as_json=True, effort="high", timeout=2400):
    with tempfile.TemporaryDirectory() as empty:
        run = subprocess.run(["claude", "-p", "--model", MODEL, "--effort", effort, "--system-prompt", system,
                              "--tools", "", "--setting-sources", "project", "--output-format", "json"],
                             input=user, capture_output=True, text=True, cwd=empty, timeout=timeout)
    if run.returncode != 0:
        raise RuntimeError(f"claude exited {run.returncode}: {(run.stderr or run.stdout)[:300]}")
    reply = json.loads(run.stdout)
    if reply.get("is_error"):
        raise RuntimeError(str(reply.get("result"))[:300])
    text = reply["result"]
    if not as_json:
        return text
    return json.loads(re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip()))

def squash(t):
    return re.sub(r"\s+", " ", t).strip()

def sections():
    return [json.loads(p.read_text()) for p in sorted(LAW.glob("*.json"))]
