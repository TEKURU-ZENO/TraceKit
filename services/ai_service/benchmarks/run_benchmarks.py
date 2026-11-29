"""CLI entrypoint for running Tracekit quantitative benchmarks."""
from __future__ import annotations

import asyncio
import json
import os

from .evaluator import run_full_benchmark_suite


def _main() -> None:
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    storage_root = os.path.join(root_dir, "storage")
    report = run_full_benchmark_suite(storage_root)
    print(json.dumps(report["summary_cards"], indent=2))
    print(f"All benchmarks passed: {report['all_passed']}")


if __name__ == "__main__":
    _main()
