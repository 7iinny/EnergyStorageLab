import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultCell, runCell } from '../src/core/cell.ts'

function close(actual, expected, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= 1e-12 * Math.max(1, Math.abs(expected)),
    `${label} expected ${expected}, got ${actual}`,
  )
}

test('default discharge delivers 8.28 Wh and dissipates 1,296 J in 48 minutes', () => {
  assert.deepEqual(defaultCell, {
    direction: 'discharge',
    capacityAh: 3,
    cRate: 1,
    resistanceMohm: 50,
  })
  const run = runCell(defaultCell)
  const first = run.points[0]
  const middle = run.points[50]
  const last = run.points[100]
  assert.equal(run.currentA, 3)
  assert.equal(run.durationMin, 48)
  close(run.movedAh, 2.4)
  close(run.idealWh, 8.64)
  close(run.terminalWh, 8.28)
  close(run.lossWh, 0.36)
  close(run.lossWh * 3600, 1296)
  close(run.efficiency, 8.28 / 8.64)
  close(first.ocvV, 4)
  close(first.terminalV, 3.85)
  close(first.terminalW, 11.55)
  close(first.lossW, 0.45)
  close(middle.minutes, 24)
  close(middle.soc, 0.5)
  close(middle.terminalV, 3.45)
  close(middle.terminalWh, 4.38)
  close(middle.lossWh, 0.18)
  close(last.ocvV, 3.2)
  close(last.terminalV, 3.05)
  close(last.terminalW, 9.15)
})

test('charge reverses current and terminal power, with losses added to input energy', () => {
  const run = runCell({ ...defaultCell, direction: 'charge' })
  assert.equal(run.currentA, -3)
  assert.equal(run.durationMin, 48)
  close(run.movedAh, 2.4)
  close(run.idealWh, 8.64)
  close(run.terminalWh, 9)
  close(run.lossWh, 0.36)
  close(run.efficiency, 0.96)
  close(run.points[0].terminalV, 3.35)
  close(run.points[0].terminalW, -10.05)
  close(run.points[50].terminalWh, 4.26)
  close(run.points[100].terminalV, 4.15)
  close(run.points[100].terminalW, -12.45)
  const discharge = runCell(defaultCell)
  close(run.terminalWh - discharge.terminalWh, run.lossWh + discharge.lossWh)
  close(run.efficiency * discharge.efficiency, discharge.terminalWh / run.terminalWh)
})

test('doubling the rate across the same SOC span gives 4× loss power but 2× loss energy', () => {
  for (const direction of ['charge', 'discharge']) {
    const slow = runCell({ ...defaultCell, direction })
    const fast = runCell({ ...defaultCell, direction, cRate: 2 })
    assert.equal(fast.currentA, 2 * slow.currentA)
    assert.equal(fast.durationMin, slow.durationMin / 2)
    assert.equal(fast.movedAh, slow.movedAh)
    assert.equal(fast.idealWh, slow.idealWh)
    close(fast.lossWh, 2 * slow.lossWh)
    assert.ok(fast.efficiency < slow.efficiency)
    for (const [i, point] of fast.points.entries()) {
      const other = slow.points[i]
      assert.equal(point.soc, other.soc)
      close(point.minutes, other.minutes / 2)
      close(point.lossW, 4 * other.lossW)
      close(point.lossWh, 2 * other.lossWh)
      close(point.ocvV - point.terminalV, 2 * (other.ocvV - other.terminalV))
    }
  }
})

test('all 101 points obey charge, signed power and energy balances across the parameter range', () => {
  for (const direction of ['charge', 'discharge']) {
    for (const capacityAh of [1, 2.73, 5]) {
      for (const cRate of [0.1, 0.77, 2]) {
        for (const resistanceMohm of [0, 12.5, 80]) {
          const input = Object.freeze({ direction, capacityAh, cRate, resistanceMohm })
          const run = runCell(input)
          const sign = direction === 'discharge' ? 1 : -1
          const first = run.points[0]
          const last = run.points[100]
          assert.equal(run.points.length, 101)
          assert.equal(first.soc, sign > 0 ? 0.9 : 0.1)
          assert.equal(last.soc, sign > 0 ? 0.1 : 0.9)
          for (const key of ['minutes', 'movedAh', 'terminalWh', 'lossWh']) {
            assert.equal(first[key], 0)
          }
          assert.equal(last.minutes, run.durationMin)
          for (const key of ['movedAh', 'terminalWh', 'lossWh']) assert.equal(last[key], run[key])
          close(run.currentA, sign * capacityAh * cRate)
          close(run.durationMin, 48 / cRate)
          close(run.movedAh, 0.8 * capacityAh)
          close(run.idealWh, 3.6 * run.movedAh)
          assert.ok(run.efficiency > 0 && run.efficiency <= 1)
          if (resistanceMohm === 0) {
            assert.equal(run.efficiency, 1)
            assert.equal(run.terminalWh, run.idealWh)
            assert.equal(run.lossWh, 0)
          }

          let deliveredWh = 0
          let heatWh = 0
          for (const [i, point] of run.points.entries()) {
            assert.ok(Object.values(point).every(Number.isFinite))
            assert.ok(point.soc >= 0.1 && point.soc <= 0.9)
            assert.ok(sign * point.terminalW > 0)
            assert.ok(point.lossW >= 0 && point.lossWh >= 0 && point.terminalWh >= 0)
            close(point.minutes, (i / 100) * run.durationMin)
            close(point.movedAh, Math.abs(run.currentA) * (point.minutes / 60))
            close(point.soc, first.soc - (run.currentA * point.minutes) / (60 * capacityAh))
            close(point.ocvV, 3.1 + point.soc)
            close(point.terminalV, point.ocvV - (run.currentA * resistanceMohm) / 1000)
            close(point.terminalW, run.currentA * point.terminalV)
            close(point.terminalW + point.lossW, run.currentA * point.ocvV)
            if (i > 0) {
              const prev = run.points[i - 1]
              const hours = (point.minutes - prev.minutes) / 60
              assert.ok(hours > 0 && point.terminalWh > prev.terminalWh)
              // Independent integration of the signed power samples.
              deliveredWh += ((prev.terminalW + point.terminalW) / 2) * hours
              heatWh += point.lossW * hours
            }
            close(point.terminalWh, sign * deliveredWh)
            close(point.lossWh, heatWh)
          }
          close(run.idealWh, sign * (deliveredWh + heatWh))
        }
      }
    }
  }
})

test('invalid directions, non-numbers and out-of-range inputs fail before sampling', () => {
  for (const bad of [null, undefined, {}, { ...defaultCell, direction: 'idle' }]) {
    assert.throws(() => runCell(bad), /direction/)
  }
  for (const [key, low, high] of [
    ['capacityAh', 0.99, 5.01],
    ['cRate', 0.099, 2.01],
    ['resistanceMohm', -0.01, 80.01],
  ]) {
    for (const value of [low, high, null, undefined, NaN, Infinity, -Infinity, '1']) {
      assert.throws(() => runCell({ ...defaultCell, [key]: value }), new RegExp(key))
    }
  }
})
