import test from 'node:test'
import assert from 'node:assert/strict'
import { scanSizes, ratings } from '../src/core/sizing.ts'
import { preset } from '../src/lab.ts'
import { simulate } from '../src/core/engine.ts'
test('rating axes have seven distinct bounded choices, including zero and the current setting', () => {
  for (const max of [5000, 10000])
    for (let i = 0; i <= max; i++) {
      const a = ratings(i, max, 240)
      assert.equal(a.length, 7)
      assert.ok(a.includes(i) && a[0] === 0 && a[6] <= max && a.slice(1).every((n, j) => n > a[j]))
    }
})
test('expanding feasible capacity or power cannot increase least cost', () => {
  for (let i = 0; i < 4; i++) {
    const s = preset(i)
    const { grid, base } = scanSizes(s, [0, 20, 100, 240, 500, 1000], [0, 3, 42, 80, 500])
    assert.equal(grid[3][3].cost, simulate(s, 'optimal').summary.cost)
    grid.forEach((row, j) =>
      row.forEach((c, k) => {
        if (j === 0 || k === 0) assert.equal(c.cost, base)
        if (j) assert.ok(c.cost <= grid[j - 1][k].cost + 1e-7)
        if (k) assert.ok(c.cost <= row[k - 1].cost + 1e-7)
      }),
    )
    assert.equal(s.battery.capacity, 240)
    assert.throws(() => scanSizes(s, [], [0]))
  }
})
