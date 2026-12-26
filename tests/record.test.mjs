import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultCell } from '../src/core/cell.ts'
import { studyRecord } from '../src/record.ts'

const run = (index, input = {}, settings = {}) =>
  Object.freeze({
    index,
    input: Object.freeze({ ...defaultCell, ...input }),
    series: 100,
    parallel: 100,
    conductance: 0.05,
    ...settings,
  })
const row = (md, name) => {
  const line = md.split('\n').find((text) => text.startsWith('| ' + name + ' |'))
  assert.ok(line, 'Missing record row ' + name)
  const columns = line
    .split('|')
    .slice(2, -1)
    .map((value) => Number(value.trim()))
  assert.equal(columns.length, 2)
  assert.ok(columns.every(Number.isFinite), line)
  return columns
}

test('same time at 1C and 2C compares two cursors separately from completed discharges', () => {
  const a = run(25)
  const b = run(50, { cRate: 2 }, { series: 20, conductance: 0 })
  const md = studyRecord('cell', a, b, false, '1.1.0')
  assert.match(md, /EnergyStorageLab v1\.1\.0 · `#cell`/)
  assert.match(md, /变化的变量 · 充放电倍率 \(C\)\n/)
  assert.doesNotMatch(md, /多个变量|串联数|等效热导/)
  assert.deepEqual(row(md, '时长 (min)'), [48, 24])
  assert.deepEqual(row(md, '欧姆损耗 (Wh)'), [0.36, 0.72])
  assert.deepEqual(row(md, '经过时间 (min)'), [12, 12])
  assert.deepEqual(row(md, 'SOC (%)'), [70, 50])
  assert.deepEqual(row(md, '累计损耗 (Wh)'), [0.09, 0.36])
  assert.ok(md.indexOf('## 全程结果') < md.indexOf('## 游标读数'))
  assert.ok(md.includes('问题与预测') && md.includes('误差') && md.includes('限制'))
  assert.equal(studyRecord('cell', a, b, false, '1.1.0'), md)
})

test('charge reverses current and terminal power while energies remain positive', () => {
  const md = studyRecord('cell', run(50), run(50, { direction: 'charge' }), true, 'v1.1.0')
  assert.doesNotMatch(md, /\p{Script=Han}/u)
  assert.match(md, /Changed variables · Direction\n/)
  assert.deepEqual(row(md, 'Cell current (A)'), [3, -3])
  assert.deepEqual(row(md, 'Terminal power (W)'), [10.35, -11.25])
  assert.deepEqual(row(md, 'Terminal energy (Wh)'), [8.28, 9])
  assert.deepEqual(row(md, 'Ohmic loss (Wh)'), [0.36, 0.36])
})

test('heat keeps the saved elapsed time, insulation and independent final balance', () => {
  const md = studyRecord('thermal', run(0, {}, { conductance: 0 }), run(50), true, '1.1.0')
  assert.match(md, /Changed variables · Conductance \(W\/K\)\n/)
  assert.deepEqual(row(md, 'Elapsed time (min)'), [0, 24])
  assert.deepEqual(row(md, 'Heat generated (J)'), [1296, 1296])
  const [adiabatic, cooled] = row(md, 'Final rise (K)')
  assert.equal(adiabatic, 25.92)
  assert.ok(Math.abs(cooled - 9 * (1 - Math.exp(-2.88))) < 1e-8)
  const [start, halfway] = row(md, 'Analytical rise (K)')
  assert.equal(start, 0)
  assert.ok(Math.abs(halfway - 9 * (1 - Math.exp(-1.44))) < 1e-8)
  assert.ok(Math.abs(row(md, 'Heat released (J)')[1] + 50 * cooled - 1296) < 1e-6)
})

test('pack separates two topology changes, window energy and DC round trip', () => {
  const md = studyRecord('pack', run(0), run(0, {}, { series: 200, parallel: 50 }), true, '1.1.0')
  assert.match(md, /Changed variables · Series \(S\), Parallel \(P\)/)
  assert.match(md, /Same cell count, different topology/)
  assert.deepEqual(row(md, 'Reference voltage (V)'), [360, 720])
  assert.deepEqual(row(md, 'Pack resistance (mΩ)'), [50, 200])
  assert.deepEqual(row(md, 'Pack current (A)'), [300, 150])
  assert.deepEqual(row(md, 'Terminal voltage (V)'), [385, 770])
  assert.deepEqual(row(md, 'Reference rating (kWh)'), [108, 108])
  assert.deepEqual(row(md, 'Ideal window energy (kWh)'), [86.4, 86.4])
  assert.deepEqual(row(md, 'Terminal energy (kWh)'), [82.8, 82.8])
  assert.deepEqual(row(md, 'Terminal energy so far (kWh)'), [0, 0])
  assert.deepEqual(row(md, 'DC round-trip efficiency (%)'), [92, 92])
})

test('changing unrelated variables warns against attributing the result to one of them', () => {
  const md = studyRecord(
    'pack',
    run(0),
    run(50, { cRate: 2 }, { series: 200, parallel: 50 }),
    true,
    '1.1.0',
  )
  assert.match(md, /Several settings changed/)
  assert.doesNotMatch(md, /Same cell count/)
})

test('moving a cursor alone preserves small charging losses and leaves conditions unchanged', () => {
  const input = { capacityAh: 1, cRate: 0.1, resistanceMohm: 1, direction: 'charge' }
  const setup = { series: 1, parallel: 1 }
  const md = studyRecord('pack', run(0, input, setup), run(1, input, setup), false, '1.1.0')
  assert.match(md, /变化的变量 · 无/)
  assert.deepEqual(row(md, '整包电流 (A)'), [-0.1, -0.1])
  assert.deepEqual(row(md, '发热功率 (kW)'), [1e-8, 1e-8])
  assert.deepEqual(row(md, '累计损耗 (kWh)'), [0, 8e-10])
  assert.ok(row(md, '端口功率 (kW)').every((x) => x < 0))
})

test('compare voltage at equal SOC and temperature rise at equal minutes, even across tabs', () => {
  const a = run(13)
  const reverse = { direction: 'charge' }
  const md = (page, b) => studyRecord(page, a, b, true, '1.1.0')
  assert.match(md('cell', run(13, reverse)), /different SOC/)
  assert.match(md('pack', run(13, reverse)), /different SOC/)
  assert.doesNotMatch(md('cell', run(87, reverse)), /different SOC/)
  assert.doesNotMatch(md('thermal', run(13, reverse)), /Elapsed times differ/)
  assert.match(md('thermal', run(13, { cRate: 2 })), /Elapsed times differ/)
  assert.doesNotMatch(md('thermal', run(26, { cRate: 2 })), /Elapsed times differ/)
})

test('rejects invalid cursor positions and invalid model inputs in either run', () => {
  for (const index of [-1, 0.5, 101, NaN]) {
    assert.throws(() => studyRecord('cell', run(index), run(0), true, '1.1.0'), RangeError)
  }
  assert.throws(
    () => studyRecord('cell', run(0), run(100, { cRate: 0 }), true, '1.1.0'),
    RangeError,
  )
})
