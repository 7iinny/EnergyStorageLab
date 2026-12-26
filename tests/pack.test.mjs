import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultCell, runCell } from '../src/core/cell.ts'
import { runPack } from '../src/core/pack.ts'

function close(actual, expected) {
  assert.ok(
    Math.abs(actual - expected) <= 1e-12 * Math.max(1, Math.abs(expected)),
    `expected ${expected}, got ${actual}`,
  )
}

test('100s100p separates reference capacity, SOC window and DC terminal energy', () => {
  const pack = runPack(defaultCell)
  assert.deepEqual([pack.series, pack.parallel, pack.cells], [100, 100, 10000])
  close(pack.referenceV, 360)
  close(pack.capacityAh, 300)
  close(pack.capacityKWh, 108)
  close(pack.currentA, 300)
  close(pack.resistanceOhm, 0.05)
  close(pack.durationMin, 48)
  close(pack.idealKWh, 86.4)
  close(pack.lossKWh, 3.6)
  close(pack.terminalKWh, 82.8)
  close(pack.efficiency, 82.8 / 86.4)
  const start = pack.points[0]
  const middle = pack.points[50]
  const end = pack.points[100]
  close(start.ocvV, 400)
  close(start.terminalV, 385)
  close(start.terminalKW, 115.5)
  close(start.lossKW, 4.5)
  close(end.ocvV, 320)
  close(end.terminalV, 305)
  close(end.terminalKW, 91.5)
  // Half the Ah are delivered at a higher average voltage in the first half.
  close(middle.soc, 0.5)
  close(middle.terminalKWh + middle.lossKWh, 45.6)
})

test('matched passes yield 92% DC round-trip efficiency and dissipate heat twice', () => {
  const input = runPack({ ...defaultCell, direction: 'charge' })
  const output = runPack(defaultCell)
  close(input.currentA, -300)
  close(input.points[0].terminalV, 335)
  close(input.points[0].terminalKW, -100.5)
  close(input.terminalKWh, 90)
  close(input.efficiency, 0.96)
  close(input.terminalKWh - output.terminalKWh, input.lossKWh + output.lossKWh)
  for (const pack of [input, output]) {
    close(pack.chargeKWh, input.terminalKWh)
    close(pack.dischargeKWh, output.terminalKWh)
    close(pack.roundTripEfficiency, 0.92)
    close(pack.roundTripEfficiency, input.efficiency * output.efficiency)
    assert.ok(pack.roundTripEfficiency < pack.efficiency)
  }
})

test('series scales voltage, parallel scales Ah and current, and fixed cell count preserves kWh', () => {
  const a = runPack(defaultCell, 32, 12)
  const b = runPack(defaultCell, 64, 6)
  close(b.referenceV, 2 * a.referenceV)
  close(b.capacityAh, a.capacityAh / 2)
  close(b.currentA, a.currentA / 2)
  close(b.resistanceOhm, 4 * a.resistanceOhm)
  close(b.capacityKWh, a.capacityKWh)
  close(b.terminalKWh, a.terminalKWh)
  close(b.roundTripEfficiency, a.roundTripEfficiency)
  for (const [i, point] of b.points.entries()) {
    close(point.terminalV, 2 * a.points[i].terminalV)
    close(point.terminalKW, a.points[i].terminalKW)
    close(point.lossKW, a.points[i].lossKW)
  }
})

test('equivalent circuit and per-cell totals agree at all samples, including UI limits', () => {
  for (const direction of ['charge', 'discharge']) {
    for (const [series, parallel, capacityAh, cRate, resistanceMohm] of [
      [1, 1, 1, 0.1, 0],
      [1, 2000, 2.3, 0.56, 13.7],
      [400, 1, 4, 1.8, 75],
      [400, 2000, 5, 2, 80],
    ]) {
      const input = Object.freeze({ direction, capacityAh, cRate, resistanceMohm })
      const cell = runCell(input)
      const pack = runPack(input, series, parallel)
      assert.equal(pack.points.length, 101)
      close(pack.capacityKWh, (3.6 * series * parallel * capacityAh) / 1000)
      close(pack.idealKWh, 0.8 * pack.capacityKWh)
      close(pack.terminalKWh, pack.points[100].terminalKWh)
      close(pack.lossKWh, pack.points[100].lossKWh)
      close(pack.chargeKWh - pack.dischargeKWh, 2 * pack.lossKWh)
      close(pack.roundTripEfficiency, pack.dischargeKWh / pack.chargeKWh)
      if (!resistanceMohm) assert.equal(pack.roundTripEfficiency, 1)
      for (const [i, p] of pack.points.entries()) {
        const one = cell.points[i]
        assert.equal(p.minutes, one.minutes)
        assert.equal(p.soc, one.soc)
        close(p.ocvV, one.ocvV * series)
        close(p.terminalV, p.ocvV - pack.currentA * pack.resistanceOhm)
        close(p.terminalKW, (p.terminalV * pack.currentA) / 1000)
        close(p.lossKW, (pack.currentA ** 2 * pack.resistanceOhm) / 1000)
        close(p.lossKWh, (p.lossKW * p.minutes) / 60)
        close(p.terminalKWh, (one.terminalWh * series * parallel) / 1000)
      }
    }
  }
})

test('invalid topologies and invalid cell inputs are rejected without rounding', () => {
  for (const n of [0, -1, 1.1, NaN, Infinity, null, '2']) {
    assert.throws(() => runPack(defaultCell, n, 1), /series/)
    assert.throws(() => runPack(defaultCell, 1, n), /parallel/)
  }
  assert.throws(() => runPack(defaultCell, 401, 1), /series/)
  assert.throws(() => runPack(defaultCell, 1, 2001), /parallel/)
  assert.throws(() => runPack({ ...defaultCell, cRate: 0 }), /cRate/)
})
