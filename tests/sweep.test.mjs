import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { simulate } from '../src/core/engine.ts'
import { scanStarts, startCSV } from '../src/core/sweep.ts'
import { schedule } from '../src/core/wattshift.ts'
import { effective, preset, task } from '../src/lab.ts'

test('a fixed start uses the same job in both columns and includes costs outside the window', () => {
  // One free solar kWh at 00:00. The unrelated 23:00 import always costs 0.10.
  const scenario = {
    hours: Array.from({ length: 24 }, (_, h) => ({
      load: h === 23 ? 1 : 0,
      pv: h === 0 ? 1 : 0,
      price: h === 1 ? 1.2 : h === 2 ? 0.5 : 0.1,
    })),
    battery: { capacity: 1, power: 1, efficiency: 1, minSoc: 0, maxSoc: 1, wear: 0.2 },
  }
  const job = { earliest: 0, deadline: 3, duration: 1, power: 1 }
  const rows = scanStarts(scenario, job)
  assert.equal(
    startCSV(rows),
    [
      'start_hour,end_hour,baseline_cost_cny,optimal_cost_cny,savings_cny,optimal_peak_kw,optimal_curtailed_kwh,optimal_wear_cny',
      '0,1,0.1,0.1,0,1,0,0',
      '1,2,1.3,0.3,1,1,0,0.2',
      '2,3,0.6,0.3,0.3,1,0,0.2',
    ].join('\r\n'),
  )
  assert.equal(rows[1].optimal.charge, 1)
  assert.equal(rows[1].optimal.discharge, 1)
})

test('each summary matches an independently overlaid job and each column recovers its optimum', () => {
  const scenario = effective(preset(3))
  const before = structuredClone({ scenario, task })
  const rows = scanStarts(scenario, task)
  assert.equal(rows.length, 11)
  for (const [i, row] of rows.entries()) {
    assert.equal(row.start, task.earliest + i)
    assert.equal(row.end, row.start + task.duration)
    const day = structuredClone(scenario)
    for (let h = row.start; h < row.end; h++) day.hours[h].load += task.power
    for (const policy of ['baseline', 'optimal']) {
      assert.deepEqual(row[policy], simulate(day, policy).summary)
    }
  }
  // In the residential profile, the best start changes when storage is available.
  for (const [policy, hour] of [
    ['baseline', 11],
    ['optimal', 10],
  ]) {
    const best = schedule(scenario, task, policy)
    assert.equal(best.start, hour)
    assert.equal(Math.min(...rows.map((r) => r[policy].cost)), best.simulation.summary.cost)
  }
  assert.deepEqual({ scenario, task }, before)
})

test('the last feasible start can end at 24, including a full-day job and zero capacity', () => {
  const scenario = effective(preset())
  scenario.battery.capacity = 0
  for (const duration of [1, 24]) {
    const rows = scanStarts(scenario, { earliest: 0, deadline: 24, duration, power: 0.5 })
    assert.equal(rows.length, 25 - duration)
    assert.equal(rows.at(-1).end, 24)
    for (const row of rows) assert.deepEqual(row.baseline, row.optimal)
  }
})

test('invalid inputs fail before enumerating starts, even for empty or oversized windows', () => {
  const scenario = effective(preset())
  assert.throws(() => scanStarts({ ...scenario, hours: [] }, task), RangeError)
  for (const job of [
    null,
    { ...task, deadline: 25 },
    { ...task, deadline: 9 },
    { ...task, earliest: -1 },
    { ...task, duration: 1.5 },
    { ...task, power: 0 },
  ]) {
    assert.throws(() => scanStarts(scenario, job), RangeError)
  }
})

const cli = fileURLToPath(new URL('../scripts/run.mjs', import.meta.url))
function run(args, input = '') {
  const child = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    input,
    timeout: 15000,
    windowsHide: true,
  })
  assert.ifError(child.error)
  return child
}

test('CLI --sweep reads scaled JSON and hourly CSV, independent of the saved strategy', () => {
  const lab = { ...preset(2), loadScale: 1.2, pvScale: 0.75 }
  const job = { earliest: 18, deadline: 24, duration: 3, power: 40 }
  const input = JSON.stringify({ version: 1, lab, task: job, strategy: 'solar' })
  const json = run(['-', '--sweep'], input)
  assert.equal(json.status, 0, json.stderr)
  assert.deepEqual(JSON.parse(json.stdout), scanStarts(effective(lab), job))
  const path = fileURLToPath(new URL('../examples/park.csv', import.meta.url))
  const csv = run(['--sweep', path, '--csv'])
  assert.equal(csv.status, 0, csv.stderr)
  assert.equal(csv.stdout, startCSV(scanStarts(effective(preset()), task)) + '\r\n')
  const atEleven = csv.stdout
    .split('\r\n')[4]
    .split(',')
    .map((v) => +Number(v).toFixed(2))
  assert.deepEqual(atEleven, [11, 15, 1090.07, 918.51, 171.56, 116, 0, 25.61])
})

test('CLI rejects conflicting and duplicate sweep flags with an input error and no output', () => {
  for (const flags of [
    ['--strategy', 'optimal'],
    ['-s', 'baseline'],
    ['--profile'],
    ['--wattshift', '--csv'],
    ['--sweep'],
  ]) {
    const child = run(['--sweep', ...flags])
    assert.equal(child.status, 2)
    assert.equal(child.stdout, '')
    assert.match(child.stderr, /cannot be combined|only once|used once/)
  }
})
