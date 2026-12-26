"""Independent LP oracle and end-to-end physical checks for a 24-hour dispatch."""

import argparse
import json
import math
import random
import subprocess
from itertools import batched
from pathlib import Path

import numpy as np
import scipy
from scipy.optimize import linprog


HOURS = 24
STRATEGIES = ("baseline", "solar", "tou", "optimal")
ABS_TOL = 2e-8
REL_TOL = 2e-10
I = np.eye(HOURS)
DIFF = I - np.eye(HOURS, k=-1)


def close(actual, expected, label):
    if not math.isclose(actual, expected, abs_tol=ABS_TOL, rel_tol=REL_TOL):
        raise AssertionError(f"{label}: got {actual:.15g}, expected {expected:.15g}")


def between(value, lo, hi, label):
    close(value, min(hi, max(lo, value)), label)


def oracle(scenario):
    """Return the cost change vs no storage and the no-storage bill in CNY."""
    b = scenario["battery"]
    eta = math.sqrt(b["efficiency"])
    usable = b["capacity"] * (b["maxSoc"] - b["minSoc"])
    price = np.array([h["price"] for h in scenario["hours"]], dtype=float)
    net = np.array([h["load"] - h["pv"] for h in scenario["hours"]], dtype=float)
    demand, surplus = np.maximum(net, 0), np.maximum(-net, 0)
    # Avoid resolving tiny batteries against large site loads. Express both energy
    # and cost in smaller units and remove bounds beyond a feasible one-hour move.
    max_in = min(usable, eta * b["power"])
    unit = min(1.0, max_in) or 1.0
    max_out = np.minimum(usable, np.minimum(demand, b["power"]) / eta)

    # The first 24 variables are end-of-hour energy ABOVE the protected reserve.
    # x = DIFF @ energy. Positive x charges, negative x discharges, never both.
    # The remaining 24 variables bound both linear branches of incremental cost.
    left = np.where(demand > 0, eta * (price - b["wear"]), 0)
    right = price / eta
    zero = np.zeros_like(I)
    matrix = np.block([
        [DIFF, zero],
        [-DIFF, zero],
        [left[:, None] * DIFF, -I],
        [right[:, None] * DIFF, -I],
    ])
    limits = np.concatenate([
        np.full(HOURS, max_in),
        max_out,
        np.zeros(HOURS),
        price * np.minimum(surplus, max_in / eta),
    ]) / unit
    bound = min(usable, HOURS * max_in) / unit
    solution = linprog(
        np.repeat([0.0, 1.0], HOURS),
        A_ub=matrix,
        b_ub=limits,
        bounds=[(0, bound)] * (HOURS - 1) + [(0, 0)] + [(None, None)] * HOURS,
        method="highs-ds",
        options={"dual_feasibility_tolerance": 1e-10, "primal_feasibility_tolerance": 1e-10},
    )
    if not solution.success:
        raise AssertionError(f"HiGHS: {solution.message}")

    # Re-price the LP witness from actual AC flows, independently of the epigraph.
    x = unit * (DIFF @ solution.x[:HOURS])
    charge = np.maximum(x, 0) / eta
    discharge = np.maximum(-x, 0) * eta
    delta = math.fsum(price * np.maximum(charge - surplus, 0) + (b["wear"] - price) * discharge)
    close(unit * solution.fun, delta, "LP objective from physical flows")
    return delta, math.fsum(price * demand)


def audit(scenario, strategy, simulation):
    """Check all returned rows and totals. Return incremental cost without cancellation."""
    rows = simulation["rows"]
    b = scenario["battery"]
    cap, power = b["capacity"], b["power"]
    reserve, ceiling = cap * b["minSoc"], cap * b["maxSoc"]
    eta = math.sqrt(b["efficiency"])
    energy = reserve
    delta = []
    if len(rows) != HOURS or simulation["strategy"] != strategy:
        raise AssertionError(f"{strategy}: invalid strategy or row count")
    for i, (h, row) in enumerate(zip(scenario["hours"], rows, strict=True)):
        at = f"{strategy} {i:02d}:00"
        if row["hour"] != i or any(row[k] != h[k] for k in ("load", "pv", "price")):
            raise AssertionError(f"{at}: row does not match input")
        c, d = row["charge"], row["discharge"]
        net, price = h["load"] - h["pv"], h["price"]
        demand, surplus = max(net, 0), max(-net, 0)
        between(c, 0, power, f"{at} charge")
        between(d, 0, min(power, demand), f"{at} discharge")
        close(min(c, d), 0, f"{at} simultaneous charge and discharge")
        if strategy == "baseline":
            close(c + d, 0, f"{at} storage activity")
        if strategy == "solar":
            between(c, 0, surplus, f"{at} surplus PV charge")
        extra = max(c - surplus, 0)
        grid = demand - d + extra
        stored = eta * c - d / eta
        energy += stored
        between(energy, reserve, ceiling, f"{at} energy bounds")
        close(row["grid"], grid, f"{at} grid")
        close(row["curtailed"], max(surplus - c, 0), f"{at} curtailment")
        close(row["energy"], energy, f"{at} energy")
        close(row["soc"], energy / cap if cap else 0, f"{at} SOC")
        close(row["loss"], c - d - stored, f"{at} loss")
        close(row["cost"], price * grid + b["wear"] * d, f"{at} cost")
        delta.append(price * extra + (b["wear"] - price) * d)
    close(energy, reserve, f"{strategy} terminal energy")

    totals = {
        k: math.fsum(row[k] for row in rows)
        for k in ("load", "pv", "grid", "curtailed", "charge", "discharge", "loss", "cost")
    }
    totals["bill"] = math.fsum(row["price"] * row["grid"] for row in rows)
    totals["peak"] = max(row["grid"] for row in rows)
    totals["degradation"] = totals["discharge"] * b["wear"]
    totals["cycles"] = totals["discharge"] / (eta * cap) if cap else 0
    for k, value in totals.items():
        close(simulation["summary"][k], value, f"{strategy} summary.{k}")
    return math.fsum(delta)


def day(events, **overrides):
    battery = dict(capacity=1, power=1, minSoc=0, maxSoc=1, efficiency=1, wear=0)
    battery.update(overrides)
    hours = [dict(load=load, pv=pv, price=price) for load, pv, price in events]
    hours.extend(dict(load=0, pv=0, price=0) for _ in range(HOURS - len(hours)))
    return dict(hours=hours, battery=battery)


def fixtures():
    # Tuples are (load kW, PV kW, price CNY/kWh). Unlisted hours are idle.
    shift = [(0, 0, 0.2), (1, 0, 1)]
    yield "one-cycle", day(shift), 0.2
    yield "loss-and-wear", day(
        [(0, 0, 0.25), (2, 0, 1.25)],
        capacity=10, power=2, minSoc=0.2, maxSoc=0.38, efficiency=0.81, wear=0.1,
    ), 1.137
    yield "pv-plus-grid", day(
        [(1, 3, 0.6), (3, 0, 1)], capacity=3, power=3, wear=0.1
    ), 0.9
    yield "save-room-for-pv", day([(0, 0, 0.2), (0, 1, 1), (1, 0, 1)]), 0
    yield "late-pv", day([(2, 0, 1.5), (0, 3, 0)]), 3
    yield "many-cycles", day(shift * 12, wear=0.05), 3
    yield "power-limit", day(shift, power=0.125), 0.9
    yield "reserve-limit", day(shift, minSoc=0.4, maxSoc=0.7), 0.76
    yield "zero-capacity", day(shift, capacity=0, minSoc=0.3), 1
    yield "zero-power", day(shift, power=0), 1
    yield "fixed-soc", day(shift, minSoc=0.7, maxSoc=0.7), 1
    yield "low-efficiency", day(shift, efficiency=0.01), 1
    yield "high-wear", day(shift, wear=2), 1
    yield "break-even", day(shift, wear=0.8), 1
    yield "narrow-spread", day(shift, wear=0.7999999), 0.9999999
    yield "free-grid", day([(0, 0, 0), (1, 0, 2)]), 0
    yield "all-curtailed", day([(0, 2, 1)] * HOURS), 0
    yield "empty-day", day([]), 0


def sample(seed):
    """A seed identifies a single day, so a failure can be replayed by itself."""
    rng = random.Random(seed)
    scale = rng.choice((0.01, 1, 50, 500))
    lo = rng.uniform(0, 0.6)
    efficiency = rng.choice((1, 0.81, rng.uniform(0.05, 1)))
    wear = rng.choice((0, 0.1, rng.random()))
    events = []
    for _ in range(HOURS):
        load = rng.uniform(0, 3 * scale)
        pv = 0 if seed % 5 == 0 else rng.choice((0, load, rng.uniform(0, 5 * scale)))
        price = rng.choice((0, 0.35, 1.2)) if seed % 2 else rng.uniform(0, 3)
        events.append((load, pv, price))
    return day(
        events, capacity=rng.uniform(0.1, 12) * scale, power=rng.uniform(0.01, 4) * scale,
        minSoc=lo, maxSoc=rng.uniform(lo, 1), efficiency=efficiency, wear=wear,
    )


def stress(seed):
    """Mix small storage, near-cancelling load/PV and the largest UI input values."""
    rng = random.Random(seed)
    capacity = rng.choice((1e-6, 1e-3, 0.01, 1, 100, 10_000))
    power = rng.choice((1e-6, 1e-3, 0.01, 1, 100, 5000))
    lo = rng.uniform(0, 0.99)
    efficiency = rng.choice((0.5, 0.7, 0.92, 0.99, 1))
    wear = rng.choice((0, 0.1, 1, 5))
    hi = rng.choice((1, rng.uniform(lo, 1), min(1, lo + 1e-6)))
    events = []
    for _ in range(HOURS):
        load = rng.choice((1e-6, 0.01, 1, 100, 1e4, 1e6))
        pv = rng.choice((0, 1e-6, load, min(1e6, load + 1e-5), max(0, load - 1e-5), 1e6))
        price = rng.choice((0, 1e-6, 0.01, 0.1, 1, 5, 1000, 999.999999))
        events.append((load, pv, price))
    return day(
        events, capacity=capacity, power=power, minSoc=lo, maxSoc=hi,
        efficiency=efficiency, wear=wear,
    )


def run_batch(batch):
    process = subprocess.run(
        ["node", str(Path(__file__).with_name("engine.mjs"))],
        input=json.dumps([request for _, request, _ in batch]),
        stdout=subprocess.PIPE, text=True, encoding="utf-8", check=True, timeout=60,
    )
    return json.loads(process.stdout)


def cases(args):
    if not args.lp_only:
        for i in range(4):
            yield f"preset-{i + 1}", i, None
    yield from fixtures()
    generator = stress if args.stress else sample
    for seed in range(args.seed, args.seed + args.random):
        yield f"{generator.__name__}-{seed}", generator(seed), None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--random", type=int, default=128, help="number of synthetic days")
    parser.add_argument("--seed", type=int, default=20261226, help="first random seed")
    parser.add_argument("--stress", action="store_true", help="use extreme mixed scales")
    parser.add_argument("--lp-only", action="store_true", help="skip Node and app presets")
    args = parser.parse_args()
    if args.random < 0:
        parser.error("--random must be nonnegative")

    mode = "stress" if args.stress else "random"
    print(f"SciPy {scipy.__version__} / HiGHS dual simplex | {args.random} {mode} days, seed {args.seed}")
    print(f"{'Case':<20} {'Base (CNY)':>14} {'LP (CNY)':>14} {'Engine (CNY)':>14}")
    worst, count = (0, "-"), 0
    for batch in batched(cases(args), 64):
        results = [{} for _ in batch] if args.lp_only else run_batch(batch)
        for (name, request, expected), result in zip(batch, results, strict=True):
            try:
                if "error" in result:
                    raise AssertionError(result["error"])
                scenario = result.get("scenario", request)
                delta, base = oracle(scenario)
                if expected is not None:
                    close(base + delta, expected, "hand calculation")
                engine_cost = "-"
                if not args.lp_only:
                    sims = result["simulations"]
                    changes = {s: audit(scenario, s, sims[s]) for s in STRATEGIES}
                    close(changes["optimal"], delta, "optimal cost change vs LP")
                    close(min(changes.values()), delta, "best cost change vs LP")
                    total = sims["optimal"]["summary"]["cost"]
                    close(total, base + delta, "optimal daily cost vs LP")
                    engine_cost = f"{total:.7f}"
                    worst = max(worst, (abs(changes["optimal"] - delta), name))
                if expected is not None or isinstance(request, int):
                    print(f"{name:<20} {base:14.7f} {base + delta:14.7f} {engine_cost:>14}")
                count += 1
            except (AssertionError, KeyError, TypeError, ValueError) as exc:
                raise SystemExit(f"FAIL {name}: {exc}") from exc
    print(f"PASS {count} LP solves")
    if not args.lp_only:
        print(f"PASS {count * len(STRATEGIES)} schedules, {count * len(STRATEGIES) * HOURS} hourly rows")
        print(f"Max absolute difference in savings: {worst[0]:.3g} CNY ({worst[1]})")


if __name__ == "__main__":
    main()
