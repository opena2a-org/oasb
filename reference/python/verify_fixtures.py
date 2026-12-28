#!/usr/bin/env python3
"""CLI runner that verifies the Python scoring engine against all reference fixtures."""

from __future__ import annotations

import sys
from pathlib import Path

# Allow running directly as ``python3 reference/python/verify_fixtures.py``.
HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from oasb_scoring.fixtures import verify_all_fixtures


def main() -> int:
    total, failures = verify_all_fixtures()
    if failures:
        for name, diffs in failures.items():
            print(f"FAIL {name}:", file=sys.stderr)
            for diff in diffs:
                print(f"  - {diff}", file=sys.stderr)
        print(
            f"\n{len(failures)} of {total} fixtures failed.",
            file=sys.stderr,
        )
        return 1

    print(f"PASS: all {total} reference fixtures matched exactly.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
