import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { simulate } from '../src/core/engine.ts'
import { schedule } from '../src/core/wattshift.ts'
import { effective, encodeCSV, preset, resultCSV, task } from '../src/lab.ts'

const cli = fileURLToPath(new URL('../scripts/run.mjs', import.meta.url))
const fixture = {
  version: 1,
  lab: { ...preset(1), loadScale: 1.12, pvScale: 0.85 },
  strategy: 'solar',
  task: { earliest: 6, deadline: 19, duration: 3, power: 43 },
}

function run(args = [], input = '') {
  const child = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    input,
    timeout: 15000,
    windowsHide: true,
  })
  assert.ifError(child.error)
  return child
}

function output(args, input) {
  const { stdout, stderr, status } = run(args, input)
  assert.equal(status, 0, stderr)
  assert.equal(stderr, '')
  return stdout
}

test('CLI defaults match the simulator and the reusable profile round-trips', () => {
  const expected = simulate(effective(preset()), 'optimal')
  assert.deepEqual(JSON.parse(output([])), expected)
  for (const ext of ['csv', 'json']) {
    const path = fileURLToPath(new URL(`../examples/park.${ext}`, import.meta.url))
    assert.deepEqual(JSON.parse(output([path])), expected)
  }
  const profile = output(['--profile'])
  assert.deepEqual(JSON.parse(profile), { version: 1, lab: preset(), strategy: 'optimal', task })
  assert.deepEqual(JSON.parse(output(['-'], profile)), expected)
  assert.match(output(['--help']), /--wattshift/)
})

test('CLI loads BOM-prefixed web JSON, preserves scaling and accepts a strategy override', () => {
  const input = '\ufeff' + JSON.stringify(fixture)
  const scenario = effective(fixture.lab)
  assert.deepEqual(JSON.parse(output(['-'], input)), simulate(scenario, 'solar'))
  assert.deepEqual(JSON.parse(output(['--strategy=tou', '-'], input)), simulate(scenario, 'tou'))
  const normalized = JSON.parse(output(['--profile', '-s', 'baseline', '-'], input))
  assert.deepEqual(normalized, { ...fixture, strategy: 'baseline' })
})

test('CLI WattShift optimizes the saved task, including explicit baseline and hourly CSV', () => {
  const input = JSON.stringify(fixture)
  const scenario = effective(fixture.lab)
  const expected = schedule(scenario, fixture.task)
  assert.deepEqual(JSON.parse(output(['--wattshift', '-'], input)), expected)
  assert.equal(
    output(['-', '--wattshift', '--csv'], input),
    resultCSV(expected.simulation) + '\r\n',
  )
  assert.deepEqual(
    JSON.parse(output(['--strategy', 'baseline', '--wattshift', '-'], input)),
    schedule(scenario, fixture.task, 'baseline'),
  )
})

test('CLI reads a UTF-8 CSV from a Unicode path with spaces and leaves the directory unchanged', () => {
  const dir = mkdtempSync(join(tmpdir(), 'eslab-cli-'))
  const name = '园区 负荷.csv'
  const path = join(dir, name)
  const csv =
    '\ufeff' + encodeCSV(preset(2).hours).replace('hour,load_kw,pv_kw,price', '小时,负荷,光伏,电价')
  writeFileSync(path, csv)
  try {
    const sim = simulate(effective(preset(2)), 'optimal')
    assert.equal(output([path, '--csv']), resultCSV(sim) + '\r\n')
    assert.deepEqual(JSON.parse(output(['-'], csv)), sim)
    const profile = JSON.parse(output(['--profile', path]))
    assert.deepEqual(profile.lab, { ...preset(2), preset: 4 })
    assert.deepEqual(profile.task, task)
    assert.equal(readFileSync(path, 'utf8'), csv)
    assert.deepEqual(readdirSync(dir), [name])
  } finally {
    unlinkSync(path)
    rmdirSync(dir)
  }
})

test('CLI rejects malformed options and inputs with exit 2, one diagnostic and no data', () => {
  const wrongScale = { ...fixture, lab: { ...fixture.lab, loadScale: 4 } }
  const wrongTask = { ...fixture, task: { ...fixture.task, deadline: 8 } }
  const results = resultCSV(simulate(effective(preset()), 'solar'))
  for (const [args, input, message] of [
    [['--bad-option'], '', /option/i],
    [['--strategy', 'wrong'], '', /strategy/],
    [['-s', 'solar', '--strategy=optimal'], '', /once/],
    [['--csv', '--profile'], '', /combined/],
    [['a.csv', 'b.csv'], '', /single file/],
    [[join(cli, 'missing.csv')], '', /Cannot read/],
    [['-'], '', /empty/],
    [['-'], Buffer.from([0xc3, 0x28]), /UTF-8/],
    [['-'], '{invalid', /JSON/],
    [['-'], JSON.stringify(wrongTask), /task/],
    [['-'], JSON.stringify(wrongScale), /settings/],
    [['-'], results, /24 rows/],
    [['-'], 'x'.repeat(1024 * 1024 + 1), /1 MiB/],
  ]) {
    const { status, stdout, stderr } = run(args, input)
    assert.equal(status, 2, stderr)
    assert.equal(stdout, '')
    assert.match(stderr, message)
    assert.equal(stderr.trim().split('\n').length, 1)
  }
})
