import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultCell, runCell } from '../src/core/cell.ts'
import { runThermal } from '../src/core/thermal.ts'

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    `expected ${expected}, got ${actual}`,
  )
}

test('default run matches closed forms for temperature rise and 100 forward Euler steps', () => {
  const run = runThermal(defaultCell)
  assert.equal(run.points.length, 101)
  assert.equal(run.heatCapacityJK, 50)
  assert.equal(run.conductanceWK, 0.05)
  close(run.heatW, 0.45)
  close(run.durationMin, 48)
  close(run.adiabaticK, 25.92)
  close(run.riseK, 8.494787134492796)
  close(run.eulerK, 8.515705114559307)
  close(run.errorK, 0.02091798006651)
  close(run.inputJ, 1296)
  close(run.storedJ, 424.73935672464)
  close(run.releasedJ, 871.26064327536)
  for (const [i, point] of run.points.entries()) {
    close(point.minutes, (48 * i) / 100)
    close(point.riseK, 9 * (1 - Math.exp(-0.0288 * i)))
    close(point.eulerK, 9 * (1 - (1 - 0.0288) ** i))
    close(point.errorK, Math.abs(point.eulerK - point.riseK))
  }
})

test('heat balance agrees with an independent integral of the heat flow to ambient', () => {
  // Simpson quadrature of G times the exact rise, independent of the energy residual.
  const run = runThermal(defaultCell)
  const dt = (run.durationMin * 60) / 100
  const flow = (seconds) => 0.45 * (1 - Math.exp(-seconds / 1000))
  let integratedJ = 0
  const count = 20
  for (const [i, point] of run.points.entries()) {
    if (i > 0) {
      for (let j = 0; j < count; j++) {
        const t = (i - 1 + j / count) * dt
        const h = dt / count
        integratedJ += ((flow(t) + 4 * flow(t + h / 2) + flow(t + h)) * h) / 6
      }
    }
    close(point.releasedJ, integratedJ)
    close(point.inputJ, 50 * point.riseK + integratedJ)
  }
})

test('zero conductance is exact and tiny conductance retains the small released energy', () => {
  const insulated = runThermal(defaultCell, 0)
  for (const p of insulated.points) {
    assert.equal(p.riseK, p.adiabaticK)
    assert.equal(p.eulerK, p.riseK)
    assert.equal(p.errorK, 0)
    assert.equal(p.storedJ, p.inputJ)
    assert.equal(p.releasedJ, 0)
  }
  const weak = runThermal(defaultCell, 1e-20)
  close(weak.riseK, insulated.riseK)
  close(weak.releasedJ / 1e-20, (0.45 * 2880 ** 2) / (2 * 50))
})

test('cooling changes the heat split without changing electrical losses or direction symmetry', () => {
  for (const cRate of [0.1, 1, 2]) {
    for (const resistanceMohm of [0, 50, 80]) {
      const input = Object.freeze({ ...defaultCell, cRate, resistanceMohm })
      const cell = runCell(input)
      const low = runThermal(input, 0.05)
      const high = runThermal(input, 0.1)
      assert.deepEqual(high, runThermal({ ...input, direction: 'charge' }, 0.1))
      for (const [i, p] of high.points.entries()) {
        assert.ok(Object.values(p).every(Number.isFinite))
        assert.equal(p.minutes, cell.points[i].minutes)
        close(p.inputJ, cell.points[i].lossWh * 3600)
        close(p.inputJ, p.storedJ + p.releasedJ)
        close(p.storedJ, 50 * p.riseK)
        assert.ok(p.riseK >= 0 && p.riseK <= low.points[i].riseK)
        assert.ok(p.releasedJ >= low.points[i].releasedJ)
        assert.ok(p.eulerK >= 0 && p.eulerK <= p.adiabaticK + 1e-12)
      }
      if (resistanceMohm === 0) {
        assert.equal(high.riseK, 0)
        assert.equal(high.inputJ, 0)
        assert.equal(high.eulerK, 0)
      }
    }
  }
})

test('thermal and cell parameters are validated before simulation', () => {
  for (const bad of [-1e-6, 0.1001, Infinity, NaN, null, '0.05']) {
    assert.throws(() => runThermal(defaultCell, bad), /conductanceWK/)
  }
  assert.throws(() => runThermal({ ...defaultCell, cRate: 0 }), /cRate/)
})
