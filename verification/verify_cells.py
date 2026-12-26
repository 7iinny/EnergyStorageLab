"""Numerical cross-check of the synthetic cell, pack and lumped thermal models.

Run with Python 3.9+ and Node.js 24+. No npm install or Python packages needed.
"""

import json
import math
import subprocess
from itertools import product
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
NODE = """
import { readFileSync } from 'node:fs'
import { runCell } from './src/core/cell.ts'
import { runPack } from './src/core/pack.ts'
import { runThermal } from './src/core/thermal.ts'
const runs = JSON.parse(readFileSync(0, 'utf8')).map(([input, ns, np, g]) =>
  [runCell(input), runPack(input, ns, np), runThermal(input, g)])
process.stdout.write(JSON.stringify(runs))
"""


def cases():
    layouts = [(100, 100), (1, 1), (400, 1), (1, 2000), (400, 2000)]
    cooling = [0.05, 0, 0.1, 1e-10]
    values = product([3, 1, 2.73, 5], [1, 0.1, 0.77, 1.5, 2], [50, 0, 80])
    for i, (capacity, rate, resistance) in enumerate(values):
        for mode in ("charge", "discharge"):
            cell = dict(direction=mode, capacityAh=capacity, cRate=rate, resistanceMohm=resistance)
            yield cell, *layouts[i % len(layouts)], cooling[i % len(cooling)]


def check(record, label, **expected):
    # Absolute tolerance in the field's own unit protects near-zero quantities.
    # Relative tolerance covers accumulated rounding at large pack scales.
    for key, value in expected.items():
        got = record.get(key)
        if type(got) not in (int, float) or not math.isclose(
            got, value, abs_tol=1e-9, rel_tol=1e-10
        ):
            raise ValueError(f"{label}.{key}: got {got}, expected {value:.15g}")


def rk4(rise, released, heat, g, seconds):
    """Integrate dT/dt = (heat - g*T)/50 and dQ/dt = g*T together."""
    # With 64 substeps, h*g/50 <= 0.009 even for the longest sampling interval.
    h = seconds / 64
    for _ in range(64):
        a = g * rise
        b = g * (rise + h * (heat - a) / 100)
        c = g * (rise + h * (heat - b) / 100)
        d = g * (rise + h * (heat - c) / 50)
        out = h * (a + 2 * b + 2 * c + d) / 6
        rise += (heat * h - out) / 50
        released += out
    return rise, released


def audit(case, runs):
    spec, ns, np, g = case
    cell, pack, thermal = runs
    if any(len(r["points"]) != 101 for r in runs):
        raise ValueError("each model must return exactly 101 points")
    capacity = spec["capacityAh"]
    sign = 1 if spec["direction"] == "discharge" else -1
    amps = sign * spec["cRate"] * capacity
    dt = (0.8 * capacity / abs(amps)) * 3600 / 100
    resistance = spec["resistanceMohm"] / 1000
    total_a, total_r = np * amps, ns * resistance / np
    heat = amps**2 * resistance
    ideal = terminal = pack_energy = rise = released = worst = 0.0
    previous = None
    for i in range(101):
        t = i * dt
        soc = (0.9 if sign > 0 else 0.1) - amps * t / (3600 * capacity)
        ocv = 3.6 + (soc - 0.5)
        voltage = ocv - amps * resistance
        pack_v = ns * ocv - total_a * total_r
        watts = (abs(amps) * ocv, abs(amps) * voltage, abs(total_a) * pack_v)
        if previous is not None:
            # Trapezoids integrate the linear power profiles exactly in real arithmetic.
            a, b, c = ((p + q) * dt / 7200 for p, q in zip(previous, watts))
            ideal += a
            terminal += b
            pack_energy += c / 1000
            rise, released = rk4(rise, released, heat, g, dt)
        previous = watts
        moved = abs(amps) * t / 3600
        check(cell["points"][i], f"cell[{i}]", minutes=t / 60, soc=soc, movedAh=moved,
              ocvV=ocv, terminalV=voltage, terminalW=amps * voltage, terminalWh=terminal,
              lossW=heat, lossWh=heat * t / 3600)
        check(pack["points"][i], f"pack[{i}]", minutes=t / 60, soc=soc, ocvV=ns * ocv,
              terminalV=pack_v, terminalKW=total_a * pack_v / 1000, terminalKWh=pack_energy,
              lossKW=total_a**2 * total_r / 1000, lossKWh=total_a**2 * total_r * t / 3.6e6)
        # Closed form of the discrete Euler recurrence, separate from the RK4 reference.
        euler = -heat * math.expm1(i * math.log1p(-g * dt / 50)) / g if g else heat * t / 50
        state = dict(riseK=rise, adiabaticK=heat * t / 50, eulerK=euler,
                     errorK=abs(euler - rise), inputJ=heat * t, storedJ=50 * rise,
                     releasedJ=released)
        point = thermal["points"][i]
        check(point, f"thermal[{i}]", minutes=t / 60, **state)
        worst = max(worst, abs(point["riseK"] - rise))

    minutes = 100 * dt / 60
    efficiency = terminal / ideal if sign > 0 else ideal / terminal
    check(cell, "cell", durationMin=minutes, currentA=amps, movedAh=moved, idealWh=ideal,
          terminalWh=terminal, lossWh=heat * minutes / 60, efficiency=efficiency)
    # Reverse the current across the same SOC window to obtain the other pass.
    ideal_pack = ns * np * ideal / 1000
    opposite = 2 * ideal_pack - pack_energy
    charge, discharge = (opposite, pack_energy) if sign > 0 else (pack_energy, opposite)
    check(pack, "pack", series=ns, parallel=np, cells=ns * np, currentA=total_a,
          referenceV=3.6 * ns, capacityAh=capacity * np, capacityKWh=ideal_pack / 0.8,
          resistanceOhm=total_r, durationMin=minutes, idealKWh=ideal_pack,
          terminalKWh=pack_energy, lossKWh=abs(ideal_pack - pack_energy),
          chargeKWh=charge, dischargeKWh=discharge, efficiency=efficiency,
          roundTripEfficiency=discharge / charge)
    check(thermal, "thermal", durationMin=minutes, heatW=heat, heatCapacityJK=50,
          conductanceWK=g, **state)
    return worst


def main():
    inputs = list(cases())
    process = subprocess.run(
        ["node", "--experimental-strip-types", "--input-type=module", "-e", NODE],
        input=json.dumps(inputs), stdout=subprocess.PIPE, encoding="utf-8",
        cwd=ROOT, check=True, timeout=30,
    )
    results = json.loads(process.stdout)
    if len(results) != len(inputs):
        raise SystemExit("FAIL unexpected batch size")
    worst = 0.0
    for i, (case, runs) in enumerate(zip(inputs, results), 1):
        try:
            worst = max(worst, audit(case, runs))
        except (KeyError, ValueError, TypeError, AttributeError) as exc:
            raise SystemExit(f"FAIL case {i} {case}: {exc}") from exc
    print(f"PASS {len(inputs)} cases, {len(inputs) * 101} times across cell, pack and thermal")
    print(f"Max absolute temperature-rise difference vs RK4: {worst:.3g} K")


if __name__ == "__main__":
    main()
