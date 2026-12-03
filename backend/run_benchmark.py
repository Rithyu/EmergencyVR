"""Standalone CLI: runs the full baseline-vs-hazard-aware benchmark suite
directly against the simulation core (no server required) and writes the raw
rows plus a summary to benchmarks/results.json for docs/EXPERIMENTAL_RESULTS.md.

Usage:  .venv/Scripts/python.exe run_benchmark.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.core.benchmark import rows_to_dicts, run_full_suite, summarize  # noqa: E402


def main() -> None:
    print("Running benchmark suite (6 scenarios x 5 start nodes x 4 sample times)...")
    rows = run_full_suite()
    summary = summarize(rows)

    out_dir = Path(__file__).resolve().parents[1] / "benchmarks"
    out_dir.mkdir(exist_ok=True)
    out_path = out_dir / "results.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"summary": summary, "rows": rows_to_dicts(rows)}, f, indent=2)

    print(f"\nWrote {len(rows)} samples to {out_path}\n")
    print("Summary:")
    for key, value in summary.items():
        print(f"  {key}: {value}")


if __name__ == "__main__":
    main()
