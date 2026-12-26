"""Check the cell_lab.py command line with Python 3.9+ and its standard library."""

import csv
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


SCRIPT = Path(__file__).resolve().parents[1] / "examples" / "cell_lab.py"


def run(*args, exit_code=0):
    result = subprocess.run(
        [sys.executable, "-I", "-S", "-X", "utf8", SCRIPT, *args],
        capture_output=True, encoding="utf-8", timeout=15,
    )
    if result.returncode != exit_code:
        raise ValueError(f"{args}: exit {result.returncode}, expected {exit_code}\n"
                         f"{result.stderr or result.stdout}")
    return result.stderr if exit_code else result.stdout


def check_run(path, options, current, minutes, moved, terminal, loss):
    direction = "discharge" if current > 0 else "charge"
    expected = [
        f"PASS 101 samples | {direction} | {current:g} A | {minutes:g} min",
        f"Moved {moved:.6f} Ah | Terminal {terminal:.6f} Wh | Loss {loss:.6f} Wh",
    ]
    generated = run(*options, "--write", path)
    # Web exports start with a UTF-8 byte order mark.
    path.write_text(path.read_text(encoding="utf-8-sig"), encoding="utf-8-sig")
    for report in (generated, run(path)):
        if report.splitlines() != expected:
            raise ValueError(f"{path.name}: expected {expected}, got {report!r}")


def check_errors(folder):
    with (folder / "default.csv").open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.reader(stream))
    if len(rows) != 102:
        raise ValueError("Expected one header and 101 samples.")

    # Each change is independent. Sample 0 is on CSV line 2.
    changes = [
        (50, "terminal_v", "3.450001", ["terminal_v", "3.450001", "expected 3.45"]),
        (17, "minutes", "abc", ["minutes", "finite"]),
        (81, "terminal_w", "NaN", ["terminal_w", "finite"]),
        (9, "loss_wh", "-1", ["loss_wh", "nonnegative"]),
        (100, "loss_wh", None, []),
    ]
    path = folder / "bad.csv"
    for sample, field, value, details in changes:
        edited = [row.copy() for row in rows]
        row = edited[sample + 1]
        column = edited[0].index(field)
        if value is None:
            del row[column]
        else:
            row[column] = value
        with path.open("w", encoding="utf-8", newline="") as stream:
            csv.writer(stream).writerows(edited)
        error = run(path, exit_code=2)
        for part in [f"line {sample + 2}", *details]:
            if part not in error:
                raise ValueError(f"Sample {sample}: missing {part!r} in {error!r}")
    print(f"PASS {len(changes)} invalid CSV diagnostics")


def main():
    with TemporaryDirectory() as name:
        folder = Path(name)
        # 2.4 Ah × 3.6 V = 8.64 Wh. Subtract 0.36 Wh on discharge, add on charge.
        check_run(folder / "default.csv", [], 3, 48, 2.4, 8.28, 0.36)
        check_run(folder / "charge.csv", ["--charge"], -3, 48, 2.4, 9.00, 0.36)
        # (0.1 A)^2 × 0.001 ohm × 8 h = 0.00008 Wh.
        options = ["--capacity", "1", "--rate", "0.1", "--mohm", "1"]
        check_run(folder / "小损耗 1 mΩ.csv", options, 0.1, 480, 0.8, 2.87992, 0.00008)
        print("PASS 3 single-cell CSV round trips")
        check_errors(folder)


if __name__ == "__main__":
    main()
