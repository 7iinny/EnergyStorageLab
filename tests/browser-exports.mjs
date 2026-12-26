import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'

async function download(page, button, name) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()])
  try {
    assert.equal(file.suggestedFilename(), name)
    return await readFile(await file.path(), 'utf8')
  } finally {
    await file.delete()
  }
}

const clock = (hour) => String(hour).padStart(2, '0') + ':00'

async function checkReport(page, viewer, key, label, total, start) {
  await page.locator('.export').click()
  const html = await download(
    page,
    page.locator('.export-list button').filter({ hasText: 'HTML' }),
    'eslab-' + key + '-report.html',
  )
  assert.doesNotMatch(html, /<script\b|@import\b|url\s*\(|\bon\w+\s*=/i)
  await viewer.setContent(html)
  assert.equal(await viewer.locator('#licenses').count(), 0)
  assert.equal(await viewer.locator('[src], [srcset], [href], iframe, object, embed').count(), 0)
  assert.equal(await viewer.locator('html').getAttribute('lang'), 'zh-CN')
  const profile = start === undefined ? '工商业园区' : '居民社区'
  assert.ok((await viewer.title()).includes(profile))
  assert.equal(await viewer.locator('article').count(), 2)
  assert.equal(await viewer.locator('.policies tbody tr').count(), 4)
  const selected = viewer.locator('.policies tr[aria-current=true]')
  assert.equal(await selected.locator('th').innerText(), label)
  assert.equal(await viewer.locator('article dl dd').first().innerText(), '¥' + total.toFixed(2))
  assert.ok(await viewer.locator('svg[role=img]').isVisible())

  const rows = await viewer
    .locator('.ledger tbody tr')
    .evaluateAll((trs) => trs.map((tr) => Array.from(tr.cells, (cell) => cell.textContent.trim())))
  assert.equal(rows.length, 24)
  for (const [hour, row] of rows.entries()) {
    assert.equal(row[0], clock(hour))
    assert.equal(row.length, 11)
    assert.ok(
      row.slice(1).every((s) => s && Number.isFinite(+s)),
      'Invalid row ' + row,
    )
    const [, load, pv, price, grid, charge, discharge, spill, , , cost] = row.map(Number)
    // The report rounds each printed flow and charge separately.
    assert.ok(Math.abs(pv + grid + discharge - load - charge - spill) < 0.04, 'Energy ' + row)
    assert.ok(Math.abs(grid * price + discharge * 0.12 - cost) < 0.02, 'Cost ' + row)
  }
  assert.equal(+(await viewer.locator('.ledger tfoot td').last().innerText()), total)
  if (start === undefined) {
    assert.deepEqual(rows[18].slice(1, 7).map(Number), [155, 5, 1.28, 70, 0, 80])
  } else {
    assert.equal(
      await selected.locator('td').first().innerText(),
      clock(start) + '–' + clock(start + 4),
    )
    assert.match(await viewer.locator('.job').textContent(), /08:00–22:00.*65 kW × 4 h = 260 kWh/s)
    // The 65 kW job moves from [11,15) to [10,14) when the battery is enabled.
    assert.deepEqual([+rows[10][1], +rows[14][1]], start === 10 ? [110, 51] : [45, 116])
  }
}

export async function checkExports(page) {
  const viewer = await page.context().browser().newPage({ offline: true, javaScriptEnabled: false })
  viewer.setDefaultTimeout(6000)
  const scenario = page.locator('.scene-select select')
  const plans = page.locator('.job-plans button')
  const fixed = page.locator('.fixed-start select')
  const amounts = () => page.locator('.fixed-start b').allTextContents()
  try {
    await checkReport(page, viewer, 'optimal', '成本最优', 805.17)
    await page.locator('nav a[href="#wattshift"]').click()
    await fixed.waitFor()
    assert.deepEqual(await amounts(), ['¥1,090.07', '¥918.51', '¥171.56'])
    await scenario.selectOption({ label: '居民社区' })
    assert.match(
      await page.locator('.start-scan > .caption').first().innerText(),
      /11:00.*10:00.*¥6\.48/,
    )
    assert.equal(await fixed.inputValue(), '11')
    assert.deepEqual(await amounts(), ['¥909.94', '¥733.05', '¥176.89'])
    const cursor = page.locator('.start-scan .chart-cursor')
    assert.equal(await cursor.getAttribute('aria-label'), '开工时刻')
    await cursor.press('End')
    assert.equal(await fixed.inputValue(), '18')
    assert.match(await cursor.getAttribute('aria-valuetext'), /18:00/)
    await cursor.press('Home')
    assert.equal(await fixed.inputValue(), '8')
    await fixed.selectOption('10')
    assert.deepEqual(await amounts(), ['¥923.58', '¥726.58', '¥197.00'])

    const csv = await download(
      page,
      page.getByRole('button', { name: '导出开工时刻扫描 CSV' }),
      'wattshift-starts.csv',
    )
    const [header, ...lines] = csv.trim().split(/\r?\n/)
    assert.equal(
      header,
      'start_hour,end_hour,baseline_cost_cny,optimal_cost_cny,savings_cny,optimal_peak_kw,optimal_curtailed_kwh,optimal_wear_cny',
    )
    assert.equal(lines.length, 11)
    const rows = lines.map((line) => line.split(',').map((s) => (s.trim() ? Number(s) : NaN)))
    for (const [i, row] of rows.entries()) {
      assert.equal(row.length, 8)
      assert.ok(row.every(Number.isFinite))
      assert.deepEqual(row.slice(0, 2), [8 + i, 12 + i])
      assert.ok(Math.abs(row[2] - row[3] - row[4]) < 1e-8)
    }
    const cheapest = (column) => rows.reduce((a, b) => (a[column] <= b[column] ? a : b))[0]
    assert.deepEqual([cheapest(2), cheapest(3)], [11, 10])
    assert.deepEqual(
      rows[2].map((n) => +n.toFixed(2)),
      [10, 14, 923.58, 726.58, 197, 128, 0, 29.12],
    )

    // Holding a start fixed is an inspection tool. Reports follow the selected plan card.
    await fixed.selectOption('18')
    await plans.nth(1).click()
    await checkReport(page, viewer, 'wattshift-1', '仅任务移时', 909.94, 11)
    await plans.nth(3).click()
    await checkReport(page, viewer, 'wattshift-3', '联合优化', 726.58, 10)
    assert.equal(await fixed.inputValue(), '18')
  } finally {
    await viewer.close()
    if (await page.locator('dialog').isVisible()) await page.keyboard.press('Escape')
    if (await plans.count()) await plans.nth(3).click()
    await scenario.selectOption('0')
    await page.locator('nav a[href="#lab"]').click()
  }
  assert.equal(await page.locator('.metric strong').first().innerText(), '¥805.17')
  console.log('PASS offline reports, 24-hour ledgers, fixed starts, sweep CSV and plan selection')
}
