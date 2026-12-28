#!/usr/bin/env python3
"""check_or_write — the one staleness gate for generated files.

Every generator in this repo has the same tail: render the text, and either
write it or (in --check mode) fail if the committed file differs. Five scripts
had five hand-rolled copies with five message wordings and two different
answers to "report the first stale file or all of them". This is the shared
body: it reports ALL stale paths.
"""
import json
import pathlib
import sys

# Checkouts, CI worktrees and temporary review copies share one project identity.
PROJECT_NAME = "cassandra-platform"


def write_catalogue(path, doc, timestamp: str, *, ensure_ascii: bool = True) -> None:
    """Keep the original generation time for an identical catalogue.

    The crosswalk binds to controls.generated_at and CI checks the rebuilt
    files byte for byte. Restamping a no-op makes both appear stale.
    """
    path = pathlib.Path(path)
    if path.is_file():
        try:
            previous = json.loads(path.read_text(encoding="utf-8"))
            stamp = previous["meta"][timestamp]
        except (json.JSONDecodeError, KeyError, TypeError):
            pass  # Replace an incomplete or invalid output.
        else:
            previous["meta"][timestamp] = doc["meta"][timestamp]
            if previous == doc and isinstance(stamp, str) and stamp:
                doc["meta"][timestamp] = stamp
    path.write_text(json.dumps(doc, indent=2, ensure_ascii=ensure_ascii) + "\n", encoding="utf-8")


def check_or_write(outputs: dict, *, check: bool, rerun_hint: str) -> int:
    """outputs: {path: text}. In check mode, print every stale path and return
    1 if any; otherwise write them all and return 0."""
    if check:
        stale = [str(p) for p, text in outputs.items()
                 if not pathlib.Path(p).exists()
                 or pathlib.Path(p).read_text() != text]
        if stale:
            print(f"STALE — rerun {rerun_hint} and commit:", file=sys.stderr)
            for s in stale:
                print(f"  {s}", file=sys.stderr)
            return 1
        return 0
    for p, text in outputs.items():
        pathlib.Path(p).write_text(text)
    return 0
