import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  decodeCSV,
  encodeCSV,
  effective,
  preset,
  validLab,
  validTask,
  task,
  resultCSV,
} from '../src/lab.ts'
import { simulate } from '../src/core/engine.ts'
const t = (_, en) => en
const fixture = preset(2)
const csv = encodeCSV(fixture.hours)
test('CSV, UTF-8 BOM, quoted Excel CSV, and tab-separated data round trip', () => {
  for (const file of [
    csv,
    '\ufeff' + csv,
    csv.replaceAll(',', '\t'),
    csv.replaceAll(',', ';'),
    csv.replace(/\d+(?:\.\d+)?/g, '"$&"'),
    csv.slice(csv.indexOf('\n') + 1),
  ]) {
    assert.deepEqual(decodeCSV(file, t), fixture.hours)
  }
})
test('missing, repeated or negative data, invalid numbers and accidental result imports are rejected', () => {
  const out = resultCSV(simulate(fixture, 'optimal'))
  for (const data of [
    out,
    csv + '\n0,1,2,3',
    csv.replace('1,141', '0,141'),
    csv.replace('141', '-1'),
    csv.replace('141', 'Infinity'),
    csv.replace('141', 'NaN'),
    csv.replace('141', '0x10'),
    csv.replace('141', ''),
    csv.replace('141', '=1+2'),
    csv.replace('141', '1e100'),
    csv.replace('141', 'a'),
    csv.replace('141', '1,1'),
  ]) {
    assert.throws(() => decodeCSV(data, t))
  }
  assert.equal(out.split('\r\n').length, 25)
  assert.ok(
    Math.abs(
      out
        .split('\r\n')
        .slice(1)
        .reduce((n, s) => n + Number(s.split(',').at(-1)), 0) -
        simulate(fixture, 'optimal').summary.cost,
    ) < 1e-7,
  )
})
test('simulation scaling is pure and does not compound when edited repeatedly', () => {
  const lab = { ...fixture, pvScale: 2, loadScale: 1.25 }
  const s = effective(lab)
  assert.equal(s.hours[12].pv, fixture.hours[12].pv * 2)
  assert.equal(s.hours[12].load, fixture.hours[12].load * 1.25)
  s.hours[0].load = 1000
  assert.equal(fixture.hours[0].load, 138)
  assert.deepEqual(validLab(JSON.parse(JSON.stringify(lab)), t), lab)
})
test('out-of-domain JSON cannot become a simulation or job', () => {
  for (const x of [
    null,
    {},
    { ...fixture, hours: [] },
    { ...fixture, loadScale: Infinity },
    { ...fixture, preset: 5 },
    { ...fixture, battery: { ...fixture.battery, efficiency: 0 } },
    { ...fixture, battery: { ...fixture.battery, minSoc: 0.99 } },
  ])
    assert.throws(() => validLab(x, t))
  for (const x of [
    null,
    {},
    { ...task, earliest: -1 },
    { ...task, power: Infinity },
    { ...task, duration: 23 },
    { ...task, deadline: 6 },
    { ...task, earliest: 3.4 },
  ])
    assert.equal(validTask(x), false)
  assert.ok(validTask(task))
})
