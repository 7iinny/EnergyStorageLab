import assert from 'node:assert/strict'
import test from 'node:test'
import { compare, simulate, validateScenario } from '../src/core/engine.ts'
import { schedule, validateTask } from '../src/core/wattshift.ts'

function day(overrides = {}, battery = {}) {
  return {
    hours: Array.from({ length: 24 }, (_, t) => ({ load: 0, pv: 0, price: 1, ...overrides[t] })),
    battery: { capacity: 2, power: 1, efficiency: 1, minSoc: 0, maxSoc: 1, wear: 0, ...battery },
  }
}

function close(actual, expected, note = '') {
  assert.ok(
    Math.abs(actual - expected) <= 1e-10 * Math.max(1, Math.abs(expected)),
    `${note} expected ${expected}, received ${actual}`,
  )
}

test('validation rejects missing, sparse, out-of-range and non-finite input', () => {
  assert.doesNotThrow(() => validateScenario(day({}, { minSoc: 1, maxSoc: 1 })))
  for (const bad of [null, {}, { hours: [] }, { ...day(), hours: new Array(24) }]) {
    assert.throws(() => validateScenario(bad), /hours/)
  }
  for (const field of ['load', 'pv', 'price']) {
    for (const value of [null, '1', -1, NaN, Infinity]) {
      assert.throws(() => compare(day({ 12: { [field]: value } })), new RegExp(field))
    }
  }
  for (const battery of [
    { capacity: -1 },
    { power: NaN },
    { wear: -0.1 },
    { efficiency: 0 },
    { efficiency: 1.01 },
    { minSoc: -0.1 },
    { maxSoc: 1.1 },
    { minSoc: 0.7, maxSoc: 0.6 },
  ]) {
    assert.throws(() => simulate(day({}, battery), 'optimal'), /battery/)
  }
  assert.throws(() => simulate(day(), 'unknown'), /strategy/)
  assert.throws(
    () => simulate(day({ 1: { load: Number.MAX_VALUE, price: 2 } }), 'baseline'),
    /range/,
  )
})

test('zero capacity, zero power and locked SOC preserve baseline flows and reserve', () => {
  for (const battery of [{ capacity: 0 }, { power: 0 }, { maxSoc: 0.2 }]) {
    const s = day(
      { 0: { load: 1, pv: 3 }, 23: { load: 2, price: 1.5 } },
      { minSoc: 0.2, ...battery },
    )
    const all = compare(s)
    assert.equal(all.baseline.summary.cost, 3)
    assert.equal(all.baseline.summary.curtailed, 2)
    for (const result of Object.values(all)) {
      assert.deepEqual(result.summary, all.baseline.summary)
      assert.equal(result.summary.cycles, 0)
      for (const row of result.rows) {
        assert.equal(row.energy, s.battery.capacity * 0.2)
        assert.equal(row.soc, s.battery.capacity === 0 ? 0 : 0.2)
      }
    }
  }
})

test('solar serves load first, honors AC limits, and never fills an unused end-of-day battery', () => {
  const s = day(
    {
      1: { pv: 4, load: 1 },
      2: { load: 3 },
      23: { pv: 9 },
    },
    { capacity: 4, power: 2.5, minSoc: 0.25, maxSoc: 0.75, efficiency: 0.81, wear: 0.1 },
  )
  const { rows, summary } = simulate(s, 'solar')
  close(rows[1].energy, 3)
  close(rows[1].soc, 0.75)
  close(rows[1].charge, 2 / 0.9)
  close(rows[1].grid, 0)
  close(rows[1].curtailed, 3 - 2 / 0.9)
  close(rows[2].discharge, 1.8)
  close(rows[2].grid, 1.2)
  close(rows[2].energy, 1)
  close(summary.degradation, 0.18)
  close(summary.cycles, 0.5)
  close(summary.loss, 2 / 0.9 - 1.8)
  assert.equal(rows[23].charge, 0)
  assert.equal(rows[23].curtailed, 9)
})

test('tou buys only at daily minimum, discharges only at maximum and trims unused purchases', () => {
  const s = day(
    {
      0: { price: 0.2 },
      4: { load: 1, price: 0.6 },
      8: { load: 1, price: 1.2 },
      20: { price: 0.2 },
    },
    { capacity: 6, power: 2, efficiency: 0.81, wear: 0.1 },
  )
  const { rows, summary } = simulate(s, 'tou')
  close(rows[0].charge, 1 / 0.81)
  assert.equal(rows[4].discharge, 0)
  assert.equal(rows[8].discharge, 1)
  assert.equal(rows[20].charge, 0)
  close(summary.cost, 0.2 / 0.81 + 0.6 + 0.1)
})

test('break-even arbitrage stays idle and wear can make free PV storage uneconomic', () => {
  const flat = day(
    { 0: { price: 0.27 }, 1: { price: 0.4, load: 2 } },
    { efficiency: 0.9, wear: 0.1 },
  )
  for (let t = 2; t < 24; t++) flat.hours[t].price = 0.4
  for (const strategy of ['tou', 'optimal'])
    assert.equal(simulate(flat, strategy).summary.charge, 0)
  const expensive = compare(day({ 0: { pv: 1 }, 1: { load: 1 } }, { wear: 1.1 }))
  assert.equal(expensive.solar.summary.cost, 1.1)
  assert.equal(expensive.optimal.summary.charge, 0)
  assert.equal(expensive.optimal.summary.cost, 1)
})

test('optimal can defer an earlier discharge without adding a cost-neutral cycle', () => {
  const s = day({
    0: { price: 0.1 },
    1: { price: 0.5, load: 1 },
    2: { price: 0.5 },
    3: { price: 1, load: 1 },
  })
  const { rows, summary } = simulate(s, 'optimal')
  assert.equal(rows[1].discharge, 0)
  assert.equal(rows[3].discharge, 1)
  assert.equal(summary.discharge, 1)
  close(summary.cost, 0.6)
})

test('a decimal tie between deferring and recharging favors lower throughput', () => {
  // (0.4 - 0.1) * 0.9 and 0.27 differ by a few floating-point units.
  const s = day(
    { 0: { price: 0.1 }, 1: { price: 0.4, load: 0.9 }, 2: { price: 0.27 }, 3: { load: 0.9 } },
    { efficiency: 0.9, wear: 0.1 },
  )
  const { summary } = simulate(s, 'optimal')
  close(summary.cost, 0.55)
  close(summary.discharge, 0.9)
  close(summary.charge, 1)
})

test('near-cancelling wear and tariff preserve break-even ties, including deferred discharge', () => {
  const battery = { capacity: 240, power: 80, minSoc: 0.1, maxSoc: 0.9, wear: 2.01 }
  // The decimal difference is 0.01, but 2.02 - 2.01 rounds to 0.010000000000000231.
  const s = day({ 0: { price: 0.01 }, 1: { price: 2.02, load: 80 } }, battery)
  for (const strategy of ['optimal', 'tou']) {
    const { summary } = simulate(s, strategy)
    assert.equal(summary.charge, 0)
    assert.equal(summary.discharge, 0)
    close(summary.cost, 161.6)
  }

  const defer = day(
    {
      0: { pv: 80 },
      1: { price: 2.02, load: 80 },
      2: { price: 0.01 },
      3: { price: 3, load: 80 },
    },
    battery,
  )
  const { rows, summary } = simulate(defer, 'optimal')
  assert.equal(rows[1].discharge, 0)
  assert.equal(rows[2].charge, 0)
  assert.equal(rows[3].discharge, 80)
  assert.equal(summary.discharge, 80)
})

test('profitable narrow spreads remain active at large and small price scales', () => {
  for (const scale of [1, 1e-15]) {
    const s = day(
      { 0: { price: 0.01 * scale }, 1: { price: 2.0200000000001 * scale, load: 1 } },
      { wear: 2.01 * scale },
    )
    for (const hour of s.hours.slice(2)) hour.price = 1 * scale
    for (const strategy of ['optimal', 'tou']) {
      const { summary } = simulate(s, strategy)
      assert.equal(summary.discharge, 1)
      assert.ok(summary.cost < s.hours[1].price)
    }
  }
})

test('optimal combines fractional surplus and purchased charge without quantization', () => {
  const s = day(
    {
      0: { pv: 0.3, price: 0.2 },
      1: { load: 0.525, price: 2.1 },
    },
    { efficiency: 0.84, power: 0.7, wear: 0.03 },
  )
  const { rows, summary } = simulate(s, 'optimal')
  close(rows[0].charge, 0.525 / 0.84)
  close(rows[0].grid, 0.325)
  close(rows[1].discharge, 0.525)
  close(summary.cost, 0.325 * 0.2 + 0.525 * 0.03)
})

test('all strategies balance hourly energy and money and preserve their input', () => {
  const s = day(
    {},
    { capacity: 6.37, power: 1.87, minSoc: 0.12, maxSoc: 0.91, efficiency: 0.87, wear: 0.07 },
  )
  s.hours = s.hours.map((_, t) => ({
    load: ((t * 7) % 19) / 4,
    pv: Math.max(0, 7 - Math.abs(12 - t) * 1.3),
    price: [0.22, 0.53, 1.17, 0.46][Math.floor(t / 6)],
  }))
  const snapshot = structuredClone(s)
  const { capacity, power, efficiency, minSoc, maxSoc, wear } = s.battery
  const eta = Math.sqrt(efficiency)
  const all = compare(s)
  for (const [strategy, result] of Object.entries(all)) {
    assert.deepEqual(result, simulate(s, strategy))
    const { rows, summary } = result
    assert.equal(rows.length, 24)
    let energy = capacity * minSoc
    for (const [hour, row] of rows.entries()) {
      assert.equal(row.hour, hour)
      assert.ok(Object.values(row).every((n) => Number.isFinite(n) && n >= 0))
      assert.ok(row.soc >= minSoc && row.soc <= maxSoc)
      assert.equal(row.charge * row.discharge, 0)
      assert.ok(Math.max(row.discharge, row.charge) <= power)
      assert.ok(row.discharge <= Math.max(0, row.load - row.pv))
      close(row.pv + row.grid + row.discharge, row.load + row.charge + row.curtailed)
      close(row.energy - energy, row.charge * eta - row.discharge / eta)
      close(row.loss, row.charge - row.discharge - (row.energy - energy))
      close(row.soc, row.energy / capacity)
      close(row.cost, row.grid * row.price + row.discharge * wear)
      energy = row.energy
    }
    assert.equal(energy, capacity * minSoc)
    for (const key of ['charge', 'discharge', 'grid', 'pv', 'load', 'loss', 'curtailed', 'cost']) {
      close(
        summary[key],
        rows.reduce((sum, row) => sum + row[key], 0),
        key,
      )
    }
    close(summary.peak, Math.max(...rows.map((row) => row.grid)))
    close(summary.charge * efficiency, summary.discharge)
    close(summary.cycles, summary.discharge / eta / capacity)
    close(summary.cost, summary.bill + summary.degradation)
    assert.ok(summary.cost + 1e-10 >= all.optimal.summary.cost)
  }
  assert.deepEqual(s, snapshot)
})

// Only for the small integer fixtures below. Enumerate every feasible
// inventory transition and compare both objectives independently of the solver.
function exhaustive(s) {
  const { capacity, efficiency: r, power, wear } = s.battery
  let plans = new Map([[0, [0, 0]]])
  for (const { load, pv, price } of s.hours.slice(0, 4)) {
    const next = new Map()
    for (const [before, [cost, discharge]] of plans) {
      for (let after = 0; after <= capacity * Math.sqrt(r); after++) {
        const c = Math.max(after - before, 0) / r
        const d = Math.max(before - after, 0)
        if (c > power || d > Math.min(power, Math.max(0, load - pv))) continue
        const total = cost + price * Math.max(0, load + c - pv - d) + wear * d
        const best = next.get(after)
        if (!best || total < best[0] || (total === best[0] && discharge + d < best[1])) {
          next.set(after, [total, discharge + d])
        }
      }
    }
    plans = next
  }
  return plans.get(0)
}

test('optimal matches exhaustive cost and least discharge for 1,250 integer days', () => {
  const options = [
    { price: 0 },
    { price: 1, load: 1 },
    { price: 4, load: 2 },
    { price: 2, pv: 4 },
    { price: 5, load: 1 },
  ]
  for (const efficiency of [1, 0.25]) {
    for (let i = 0; i < 5 ** 4; i++) {
      const hours = Array.from({ length: 4 }, (_, t) => options[Math.floor(i / 5 ** t) % 5])
      const s = day(hours, {
        efficiency,
        capacity: 2 / Math.sqrt(efficiency),
        power: 4,
        wear: i % 2,
      })
      const { cost, discharge } = simulate(s, 'optimal').summary
      assert.deepEqual([cost, discharge], exhaustive(s), JSON.stringify(s))
    }
  }
})

test('WattShift evaluates full-day cost, including stored energy and an uninterrupted task', () => {
  const s = day(
    {
      8: { price: 0.2 },
      9: { price: 0.2 },
      12: { pv: 3 },
      13: { pv: 3 },
      20: { load: 1, price: 3 },
    },
    { wear: 0.1 },
  )
  const task = { earliest: 8, deadline: 14, duration: 2, power: 2 }
  const snapshot = structuredClone({ s, task })
  const result = schedule(s, task)
  assert.equal(result.start, 12)
  assert.equal(result.simulation.strategy, 'optimal')
  assert.equal(result.simulation.rows[20].discharge, 1)
  close(result.simulation.summary.cost, 0.1)
  assert.equal(result.simulation.summary.load, 5)
  assert.deepEqual(
    result.simulation.rows.slice(11, 15).map((row) => row.load),
    [0, 2, 2, 0],
  )
  assert.deepEqual({ s, task }, snapshot)
  assert.notEqual(result.task, task)
})

test('WattShift can reserve solar for an evening peak and schedule the job after it', () => {
  const s = day({ 9: { pv: 1 }, 18: { load: 1, price: 3 }, 20: { price: 0.2 } }, { capacity: 1 })
  const task = { earliest: 8, deadline: 22, duration: 1, power: 1 }
  const shiftOnly = schedule(s, task, 'baseline')
  const joint = schedule(s, task)
  assert.equal(shiftOnly.start, 9)
  assert.equal(shiftOnly.simulation.summary.cost, 3)
  assert.equal(joint.start, 20)
  assert.equal(joint.simulation.rows[9].charge, 1)
  assert.equal(joint.simulation.rows[18].discharge, 1)
  close(joint.simulation.summary.cost, 0.2)
})

test('WattShift allows an end at 24, preserves earliest ties and rejects invalid inputs', () => {
  const task = { earliest: 4, deadline: 24, duration: 2, power: 0.5 }
  assert.doesNotThrow(() => validateTask(task))
  for (const strategy of ['baseline', 'solar', 'tou', 'optimal']) {
    const result = schedule(day(), task, strategy)
    assert.equal(result.start, 4)
    assert.equal(result.simulation.strategy, strategy)
  }
  assert.equal(schedule(day(), { ...task, earliest: 22 }).simulation.rows[23].load, 0.5)
  for (const bad of [
    { earliest: -1 },
    { earliest: 1.1 },
    { deadline: 25 },
    { deadline: 5 },
    { duration: 0 },
    { duration: 0.5 },
    { power: -1 },
    { power: 0 },
    { power: NaN },
    { power: Infinity },
  ]) {
    assert.throws(() => validateTask({ ...task, ...bad }), /Task/)
    assert.throws(() => schedule(day(), { ...task, ...bad }), /Task/)
  }
  assert.throws(() => schedule(day({ 4: { load: -0.1 } }), task), /load/)
})

test('WattShift keeps zero-cost decimal ties but still distinguishes tiny real savings', () => {
  const task = { earliest: 0, deadline: 2, duration: 1, power: 1 }
  // 0.14 + 1 - 1.14 is 2.22e-16 in binary floating point.
  const tied = day({ 0: { load: 0.14, pv: 1.14 }, 1: { pv: 1 } })
  const cheap = day(
    { 0: { price: 2e-18 }, 1: { price: 1e-18 }, 2: { load: 1e6, pv: 1e6, price: 1000 } },
    { capacity: 0 },
  )
  for (const strategy of ['baseline', 'solar', 'tou', 'optimal']) {
    assert.equal(schedule(tied, task, strategy).start, 0)
    assert.equal(schedule(cheap, task, strategy).start, 1)
  }
})
