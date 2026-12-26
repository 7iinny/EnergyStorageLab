import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reportHTML } from '../src/report.ts'
import { compare } from '../src/core/engine.ts'
import { schedule } from '../src/core/wattshift.ts'
import { effective, names, preset, strategies, task, time } from '../src/lab.ts'

function fixture(lab = preset(), selected = 3, en = false) {
  const results = compare(effective(lab))
  const labels = names((zh, english) => (en ? english : zh))
  const cases = strategies.map((key) => ({ label: labels[key], sim: results[key] }))
  return { lab, version: '1.1.0', en, cases, selected }
}
function ledger(html) {
  const body = html.match(/<table class="ledger">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/)[1]
  return Array.from(body.matchAll(/<tr>(.*?)<\/tr>/g), ([, row]) =>
    Array.from(row.matchAll(/<t[hd][^>]*>([^<]*)<\/t[hd]>/g), ([, value]) => value),
  )
}
test('both pages identify the selected dispatch, show all policies and cover the full 24 h', () => {
  const html = reportHTML(fixture(), '')
  assert.equal(html.match(/<article>/g).length, 2)
  assert.equal(html.match(/class="selected"/g).length, 1)
  assert.match(html, /class="selected"[^>]*><th scope="row">成本最优<\/th>/)
  for (const amount of ['1,034.43', '885.86', '889.93', '805.17', '229.26'])
    assert.ok(html.includes('¥' + amount))
  assert.ok(html.includes('192.00 kWh'))
  assert.ok(html.includes('¥774.07 + ¥31.10 ≈ ¥805.17'))
  const rows = ledger(html)
  assert.deepEqual(
    rows.map((r) => r[0]),
    Array.from({ length: 24 }, (_, i) => time(i)),
  )
  assert.ok(rows.every((row) => row.length === 11))
  assert.deepEqual(rows[18].slice(1, 7).map(Number), [155, 5, 1.28, 70, 0, 80])
  assert.equal(rows[18].at(-1), '99.20')
  assert.match(html, /class="x-axis".*00:00.*06:00.*12:00.*18:00.*24:00/)
  assert.equal(html.match(/H690V[\d.]+H720"/g).length, 3)
})
test('the hourly ledger retains input tariffs even when a three-decimal display would be misleading', () => {
  const lab = preset()
  const prices = [0.00051, 4e-7, 0.12345678912345, 0, 1000]
  lab.hours = lab.hours.map((_, i) => ({
    load: 1_000_000,
    pv: 0,
    price: prices[i % prices.length],
  }))
  const rows = ledger(reportHTML(fixture(lab, 0), ''))
  assert.deepEqual(
    rows.map((r) => Number(r[3])),
    lab.hours.map((h) => h.price),
  )
  assert.equal(Number(rows[0][10]), 510)
  assert.equal(Number(rows[1][10]), 0.4)
  assert.equal(Number(rows[4][10]), 1e9)
})
test('WattShift uses its immediate reference and hides floating-point residue without changing the simulation', () => {
  const input = fixture(preset(), 3, true)
  const site = effective(input.lab)
  const fixed = { ...task, deadline: task.earliest + task.duration }
  input.task = task
  input.cases = ['Immediate', 'Shift only', 'Battery only', 'Joint optimum'].map((label, i) => {
    const { simulation, start } = schedule(
      site,
      i % 2 ? task : fixed,
      i < 2 ? 'baseline' : 'optimal',
    )
    return { label, start, sim: simulation }
  })
  const before = structuredClone(input)
  const html = reportHTML(input, '')
  assert.deepEqual(input, before)
  assert.match(html, /<html lang="en"/)
  assert.ok(html.includes('11:00–15:00'))
  assert.ok(html.includes('¥918.51') && html.includes('¥305.80'))
  const rows = ledger(html)
  assert.equal(Number(rows[11][1]), 192)
  for (const h of [14, 16]) {
    assert.equal(rows[h][5], '0')
    assert.equal(rows[h][8], '0')
  }
  const solar = ledger(reportHTML(fixture(preset(), 1), ''))
  assert.equal(solar[10][7], '0')
})
test('zero demand, absent PV and a loss-making policy stay interpretable', () => {
  const lab = { ...preset(), loadScale: 0, pvScale: 0 }
  const blank = reportHTML(fixture(lab), '')
  assert.doesNotMatch(blank, /NaN|Infinity|undefined/)
  assert.match(blank, /<dt>光伏利用率<\/dt><dd>—<\/dd>/)
  const worn = preset()
  worn.battery.wear = 1.3
  assert.match(reportHTML(fixture(worn, 1), ''), /<dt>比基准多支出<\/dt><dd>¥66\.36<\/dd>/)
})
test('standalone report escapes labels and version and has no scripts or fetched assets', () => {
  const input = fixture()
  input.version = '<v1&v2>'
  input.cases[0].label = 'Reference & <strong>'
  input.cases[3].label = '<script>example</script>'
  const html = reportHTML(input, '')
  assert.ok(html.includes('&lt;v1&amp;v2&gt;'))
  assert.ok(html.includes('Reference &amp; &lt;strong&gt;'))
  assert.ok(html.includes('&lt;script&gt;example&lt;/script&gt;'))
  assert.match(html, /default-src 'none'/)
  assert.doesNotMatch(html, /<script\b|\s(?:src|href)=/i)
})
