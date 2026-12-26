import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'

async function exportRun(p, experiment) {
  const [download] = await Promise.all([
    p.waitForEvent('download'),
    p.locator('.bench-export').click(),
  ])
  assert.equal(download.suggestedFilename(), 'EnergyStorageLab-' + experiment + '.csv')
  const csv = await readFile(await download.path(), 'utf8')
  await download.delete()
  assert.ok(csv.startsWith('\ufeffprogress_pct,minutes,'))
  const [head, ...lines] = csv.trim().split('\r\n')
  const fields = head.split(',')
  assert.equal(lines.length, 101)
  return lines.map((line, i) => {
    const values = line.split(',').map(Number)
    assert.equal(values.length, fields.length)
    assert.ok(values.every(Number.isFinite))
    assert.equal(values[0], i)
    return Object.fromEntries(fields.map((key, j) => [key, values[j]]))
  })
}

async function checkRecord(p, experiment, title, pattern) {
  const panel = p.locator('.study-record')
  await panel.locator('.pin-run').click()
  await panel.locator('.try-run').click()
  const readings = panel.locator('dl > div')
  assert.equal(await readings.count(), 4)
  const [download] = await Promise.all([
    p.waitForEvent('download'),
    panel.locator('.record-export').click(),
  ])
  assert.equal(download.suggestedFilename(), 'EnergyStorageLab-' + experiment + '-AB.md')
  const record = await readFile(await download.path(), 'utf8')
  await download.delete()
  assert.ok(record.startsWith('# ' + title))
  assert.match(record, pattern)
  assert.match(record, /## 游标读数/)
  if (experiment === 'cell') {
    assert.deepEqual(await readings.last().locator('dd').allTextContents(), ['A0.36', 'B0.72'])
    assert.match(record, /\| 发热功率 \(W\) \| 0\.45 \| 1\.8 \|/)
  }
  await panel.locator('.restore-run').click()
  await panel.locator('.try-run').waitFor()
  for (const row of await readings.all()) {
    const [a, b] = await row.locator('dd').allTextContents()
    assert.equal(a.slice(1), b.slice(1))
  }
  await panel.locator('.clear-run').click()
  assert.equal(await readings.count(), 0)
}

export async function checkBench(p) {
  const get = (css) => p.locator(css)
  const slider = get('.bench-player input')
  await get('.bench-cell .es-cell').waitFor()
  const checkFont = await p.evaluate(async () => {
    const loaded = await document.fonts.load('600 16px "IBM Plex Sans"')
    return loaded.some((font) => font.status === 'loaded')
  })
  assert.ok(checkFont, 'Embedded IBM Plex Sans is available')
  assert.equal(await slider.inputValue(), '50')
  assert.match(await get('.bench-readings').innerText(), /3\.450/)
  await get('.guide-btn').click()
  assert.match(await get('.cell-guide').innerText(), /101/)
  await p.keyboard.press('Escape')
  await get('.theme-btn').click()
  assert.ok(await get('html.dark').count())
  await p.reload()
  await get('html.dark .bench-cell').waitFor()
  await get('.theme-btn').click()
  assert.equal(await get('html.dark').count(), 0)
  const points = await exportRun(p, 'cell')
  assert.deepEqual(
    Object.keys(points[0]),
    'progress_pct,minutes,current_a,soc_fraction,ocv_v,terminal_v,terminal_w,loss_w,moved_ah,terminal_wh,loss_wh'.split(
      ',',
    ),
  )
  assert.equal(points[50].terminal_v, 3.45)
  assert.equal(points[100].loss_wh, 0.36)
  assert.equal(points[100].terminal_wh, 8.28)
  await checkRecord(p, 'cell', '锂离子电池充放电', /\| 欧姆损耗 \(Wh\) \| 0\.36 \| 0\.72 \|/)
  const integrated = points
    .slice(1)
    .reduce(
      (s, pt, i) =>
        s + ((points[i].terminal_w + pt.terminal_w) * (pt.minutes - points[i].minutes)) / 120,
      0,
    )
  assert.ok(Math.abs(integrated - 8.28) < 1e-8)
  await get('.plot-select button').last().click()
  assert.match(await get('.plot-explanation b').innerText(), /4\.38 Wh/)
  const size = () => get('[data-fill="energy"]').evaluate((p) => p.getBBox().width)
  const half = await size()
  await slider.fill('100')
  assert.ok(Math.abs((await size()) / half - 2) < 1e-5)
  await slider.fill('25')
  const soc = await get('.soc-dial').getAttribute('aria-label')
  assert.equal(soc, 'SOC 70%')
  await get('.direction button').last().click()
  assert.equal(await slider.inputValue(), '75')
  assert.equal(await get('.soc-dial').getAttribute('aria-label'), soc)
  await get('.reset-cell').click()
  await get('.plot-select button').first().click()
  await get('.bench-player .play').click()
  await p.waitForFunction(() => +document.querySelector('.bench-player input').value > 50)
  await get('.bench-player .play').click()
  await get('.cell-trace svg').click({ position: { x: 90, y: 64 } })
  assert.ok(+(await slider.inputValue()) < 30)
  await get('.answers button').nth(1).click()
  assert.match(await get('.prediction-result').innerText(), /判断正确/)
  await get('.prediction-result button').last().click()
  const fast = await exportRun(p, 'cell')
  assert.equal(fast[100].minutes, 24)
  assert.equal(fast[100].loss_w, 1.8)
  assert.equal(fast[100].loss_wh, 0.72)
  await get('.direction button').last().click()
  assert.equal(await get('.es-cell').getAttribute('data-charge'), 'true')
  assert.equal((await exportRun(p, 'cell'))[50].current_a, -6)
  await get('.bench-controls input[type="range"]').last().fill('0')
  await get('.answers button').first().click()
  assert.match(await get('.prediction-result').innerText(), /内阻为零/)
  await get('.reset-cell').click()
  await get('.bench-modes a[href="#thermal"]').click()
  await get('.bench-thermal').waitFor()
  const heat = (await exportRun(p, 'thermal'))[100]
  await checkRecord(p, 'thermal', '电芯发热与散热', /\| 末端温升 \(K\) \| 8\.49478\d* \| 25\.92 \|/)
  assert.equal(heat.input_j, 1296)
  assert.ok(Math.abs(heat.rise_k - 8.49479) < 1e-5)
  assert.ok(Math.abs(heat.stored_j + heat.released_j - 1296) < 1e-6)
  await get('.plot-select button').last().click()
  assert.match(await get('.trace-legend').innerText(), /欧拉法绝对误差/)
  await get('.aux-fields input[type=range]').fill('0.1')
  await get('.quick-experiment').click()
  const insulated = (await exportRun(p, 'thermal'))[100]
  assert.equal(insulated.rise_k, 25.92)
  assert.equal(insulated.released_j, 0)
  await get('.quick-experiment').click()
  assert.equal(await get('.aux-fields input[type=range]').inputValue(), '0.1')
  await get('.bench-modes a[href="#pack"]').click()
  await get('.bench-pack').waitFor()
  const pack = (await exportRun(p, 'pack'))[100]
  await checkRecord(p, 'pack', '从单电芯到电池包', /\| 整包电流 \(A\) \| 300 \| 150 \|/)
  assert.equal(pack.reference_kwh, 108)
  assert.equal(pack.terminal_kwh, 82.8)
  assert.equal(pack.round_trip_efficiency, 0.92)
  await get('.swap-pack').click()
  const swapped = (await exportRun(p, 'pack'))[100]
  assert.equal(swapped.terminal_kwh, pack.terminal_kwh)
  assert.equal(swapped.terminal_v, 2 * pack.terminal_v)
  assert.equal(swapped.current_a, pack.current_a / 2)
  await get('.swap-pack').click()
  const count = get('.pack-fields input').first()
  await count.fill('11')
  await count.press('Enter')
  assert.equal(await get('.use-pack').count(), 0)
  for (const f of await get('.pack-fields input').all()) {
    await f.fill('1')
    await f.press('Enter')
  }
  for (const [i, v] of ['1', '0.1', '1'].entries())
    await get('.bench-fields input[type=range]').nth(i).fill(v)
  assert.match(await get('.study-card').innerText(), /2\.88008 \/ 2\.87992 Wh/)
  assert.match(await get('.study-card').innerText(), /99\.9944%/)
  assert.match(await get('.reading-list').first().innerText(), /3\.5999/)
  const one = (await exportRun(p, 'pack'))[1].loss_kwh
  await get('.bench-fields input[type=range]').last().fill('3')
  const three = (await exportRun(p, 'pack'))[1].loss_kwh
  assert.deepEqual([one, three], [8e-10, 2.4e-9])
  await get('.reset-cell').click()
  await get('.use-pack').click()
  await get('.transfer').waitFor()
  assert.equal(await get('.fields input[type=number]').first().inputValue(), '108')
  await get('.transfer button').first().click()
  assert.equal(await get('.fields input[type=number]').first().inputValue(), '240')
  console.log(
    'PASS cell, heat, pack, A/B records, prediction, CSV integration, theme, portable font and reversible grid transfer',
  )
}
