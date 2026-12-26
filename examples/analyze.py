"""Sweep battery capacity via the Node.js CLI using only Python's standard library."""

import argparse
import csv
import json
from pathlib import Path
import subprocess
import sys


CLI = Path(__file__).resolve().parents[1] / "scripts" / "run.mjs"


def run_lab(*arguments, profile=None):
    command = ["node", str(CLI), *arguments]
    payload = None
    if profile is not None:
        command.append("-")
        payload = json.dumps(profile, allow_nan=False)
    try:
        result = subprocess.run(command, input=payload, capture_output=True, encoding="utf-8")
    except FileNotFoundError:
        raise SystemExit("Install Node.js 24+ and make node available on PATH.") from None
    if result.returncode:
        raise SystemExit(result.stderr.strip())
    return json.loads(result.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", help="Web profile JSON, template CSV or - for stdin")
    parser.add_argument("--wattshift", action="store_true", help="Optimize the job at each capacity")
    args = parser.parse_args()
    source = [args.file] if args.file else []
    profile = run_lab("--profile", *source)
    options = ["--strategy", "optimal"]
    fields = ["capacity_kwh", "day_cost_cny", "saved_vs_zero_cny", "peak_kw"]
    if args.wattshift:
        options.append("--wattshift")
        fields.append("start_hour")

    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(fields)
    baseline = None
    for capacity in (0, 120, 240, 360, 480):
        # Only this in-memory copy changes. The input file stays untouched.
        profile["lab"]["battery"]["capacity"] = capacity
        result = run_lab(*options, profile=profile)
        simulation = result["simulation"] if args.wattshift else result
        summary = simulation["summary"]
        cost = summary["cost"]
        if baseline is None:
            baseline = cost
        row = [capacity, f"{cost:.2f}", f"{baseline - cost:.2f}", f"{summary['peak']:.1f}"]
        if args.wattshift:
            row.append(result["start"])
        writer.writerow(row)


if __name__ == "__main__":
    main()
