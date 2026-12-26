"""Check a single-cell CSV with ampere-hour counting and trapezoidal integration."""

import argparse
import csv
import math
from collections import namedtuple
from pathlib import Path


Point = namedtuple("Point", (
    "progress_pct minutes current_a soc_fraction ocv_v terminal_v "
    "terminal_w loss_w moved_ah terminal_wh loss_wh"
))
TOL = 1e-7  # Allow for the nine decimal places of the exported samples.


def example(capacity=3, rate=1, mohm=50, charge=False):
    """Generate a synthetic constant-current trace using closed-form totals."""
    if not (1 <= capacity <= 5 and 0.1 <= rate <= 2 and 0 <= mohm <= 80):
        raise ValueError("Use 1–5 Ah, 0.1–2 C and 0–80 milliohms.")
    sign = -1 if charge else 1
    current = sign * rate * capacity
    resistance = mohm / 1000
    loss = current ** 2 * resistance
    start = 0.1 if charge else 0.9
    initial_v = 3.1 + start - current * resistance
    for k in range(101):
        hours = 0.8 * (k / 100) / rate
        soc = start - current * hours / capacity
        ocv = 3.1 + soc
        volts = ocv - current * resistance
        ah = abs(current) * hours
        wh = ah * (initial_v + volts) / 2
        yield Point(k, 60 * hours, current, soc, ocv, volts, current * volts, loss,
                    ah, wh, loss * hours)


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        if tuple(next(reader, [])) != Point._fields:
            raise ValueError("Expected the single-cell CSV header.")
        for line, row in enumerate(reader, start=2):
            if len(row) != len(Point._fields) or line > 102:
                raise ValueError(f"Unexpected CSV row at line {line}.")
            values = []
            for field, raw in zip(Point._fields, row):
                try:
                    value = float(raw)
                    if not math.isfinite(value):
                        raise ValueError
                except ValueError:
                    raise ValueError(
                        f"CSV line {line}, sample {line - 2}, {field}: expected a finite number."
                    ) from None
                values.append(value)
            yield Point(*values)


def check(k, field, value, expected):
    if not math.isclose(value, expected, abs_tol=TOL, rel_tol=0):
        raise ValueError(
            f"Sample {k} (CSV line {k + 2}), {field}: got {value:.12g}, expected {expected:.12g}."
        )


def integrate(rows):
    """Recompute every cumulative value from the instantaneous samples."""
    if len(rows) != 101 or not all(math.isfinite(x) for row in rows for x in row):
        raise ValueError("Expected 101 finite numeric samples, including both endpoints.")
    current = rows[0].current_a
    minutes = rows[-1].minutes
    if current == 0 or minutes <= 0:
        raise ValueError("Expected a nonzero current and positive duration.")
    capacity = abs(current) * (minutes / 60) / 0.8
    resistance = (rows[0].ocv_v - rows[0].terminal_v) / current
    if not (1 - TOL <= capacity <= 5 + TOL and 24 - TOL <= minutes <= 480 + TOL
            and -TOL <= resistance <= 0.08 + TOL):
        raise ValueError("These samples fall outside the teaching model.")

    start = 0.9 if current > 0 else 0.1
    ah = terminal = heat = ideal = 0.0
    for k, p in enumerate(rows):
        for field in ("loss_w", "moved_ah", "terminal_wh", "loss_wh"):
            if getattr(p, field) < 0:
                raise ValueError(f"Sample {k} (CSV line {k + 2}), {field}: expected a nonnegative value.")
        check(k, "progress_pct", p.progress_pct, k)
        check(k, "minutes", p.minutes, k * minutes / 100)
        check(k, "current_a", p.current_a, current)
        check(k, "soc_fraction", p.soc_fraction, start - current * p.minutes / (60 * capacity))
        check(k, "ocv_v", p.ocv_v, 3.1 + p.soc_fraction)
        check(k, "terminal_v", p.terminal_v, p.ocv_v - current * resistance)
        check(k, "terminal_w", p.terminal_w, current * p.terminal_v)
        check(k, "loss_w", p.loss_w, current ** 2 * resistance)
        if k:
            prev = rows[k - 1]
            dt = (p.minutes - prev.minutes) / 60  # hours
            ah += abs(current) * dt
            terminal += (prev.terminal_w + p.terminal_w) * dt / 2
            heat += (prev.loss_w + p.loss_w) * dt / 2
            ideal += current * (prev.ocv_v + p.ocv_v) * dt / 2
        check(k, "moved_ah", p.moved_ah, ah)
        check(k, "terminal_wh", p.terminal_wh, abs(terminal))
        check(k, "loss_wh", p.loss_wh, heat)
        check(k, "energy balance", ideal, terminal + heat)
    return ah, abs(terminal), heat


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, help="CSV exported by the web lab")
    parser.add_argument("--charge", action="store_true", default=None, help="simulate charging")
    parser.add_argument("--capacity", type=float, help="capacity in Ah (default 3)")
    parser.add_argument("--rate", type=float, help="C-rate (default 1)")
    parser.add_argument("--mohm", type=float, help="resistance in milliohms (default 50)")
    parser.add_argument("--write", type=Path, help="save generated samples to a new CSV")
    args = parser.parse_args()
    settings = {k: v for k, v in vars(args).items() if k not in ("file", "write") and v is not None}
    if args.file and (args.write or settings):
        parser.error("Provide a CSV file on its own or generate a new example.")
    try:
        rows = list(read_csv(args.file) if args.file else example(**settings))
        ah, terminal, heat = integrate(rows)
        if args.write:
            with args.write.open("x", encoding="utf-8", newline="") as stream:
                writer = csv.writer(stream)
                writer.writerow(Point._fields)
                writer.writerows([round(x, 9) for x in p] for p in rows)
    except (OSError, ValueError, csv.Error) as exc:
        parser.error(str(exc))
    direction = "discharge" if rows[0].current_a > 0 else "charge"
    print(f"PASS {len(rows)} samples | {direction} | {rows[0].current_a:g} A | {rows[-1].minutes:g} min")
    print(f"Moved {ah:.6f} Ah | Terminal {terminal:.6f} Wh | Loss {heat:.6f} Wh")


if __name__ == "__main__":
    main()
