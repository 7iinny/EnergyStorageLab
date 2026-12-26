"""Check every WattShift CLI start against a separately constructed 24-hour LP."""

import json
from pathlib import Path
import subprocess

from verify import close, oracle, run_batch


ROOT = Path(__file__).resolve().parents[1]
PRESETS = ("Industrial park", "Campus", "Compute cluster", "Residential")


def check_sweep(scenario, index, task):
    lab = dict(scenario, preset=index, loadScale=1, pvScale=1)
    profile = dict(version=1, lab=lab, task=task, strategy="optimal")
    proc = subprocess.run(
        ["node", "scripts/run.mjs", "-", "--sweep"], cwd=ROOT, check=True, timeout=30,
        input=json.dumps(profile), stdout=subprocess.PIPE, encoding="utf-8",
    )
    rows = json.loads(proc.stdout)
    starts = range(task["earliest"], task["deadline"] - task["duration"] + 1)
    if len(rows) != len(starts):
        raise AssertionError(f"expected {len(starts)} rows, got {len(rows)}")

    worst = 0.0
    for start, row in zip(starts, rows, strict=True):
        end = start + task["duration"]
        if (row["start"], row["end"]) != (start, end):
            raise AssertionError(f"expected {start:02d}:00 to {end:02d}:00 in start order")
        # Add the job in Python without using the CLI's chosen hours or load totals.
        hours = [dict(h) for h in scenario["hours"]]
        for h in range(start, end):
            hours[h]["load"] += task["power"]
        delta, base = oracle(dict(scenario, hours=hours))
        for policy, expected in (("baseline", base), ("optimal", base + delta)):
            cost = row[policy]["cost"]
            close(cost, expected, f"{start:02d}:00 {policy}")
            worst = max(worst, abs(cost - expected))
    return len(rows), worst


def main():
    task = json.loads((ROOT / "examples/park.json").read_text(encoding="utf-8"))["task"]
    cases = [(name, i, None) for i, name in enumerate(PRESETS)]
    count, worst = 0, 0.0
    for (name, i, _), result in zip(cases, run_batch(cases), strict=True):
        try:
            size, error = check_sweep(result["scenario"], i, task)
        except (AssertionError, KeyError, TypeError, ValueError) as exc:
            raise SystemExit(f"FAIL {name}: {exc}") from exc
        count += size
        worst = max(worst, error)
    print(f"PASS {count} start times, {2 * count} daily costs")
    print(f"Max absolute cost difference: {worst:.3g} CNY")


if __name__ == "__main__":
    main()
