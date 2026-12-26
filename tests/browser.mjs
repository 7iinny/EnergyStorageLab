import { chromium } from 'playwright'
import { preview } from 'vite'
import { checkExports } from './browser-exports.mjs'
import { checkBench } from './browser-bench.mjs'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const target = process.argv[2]
const { version, repository } = JSON.parse(await readFile('package.json', 'utf8'))
const repoLink = process.env.VITE_REPO_URL ?? repository
async function checkRelease(page) {
  await page.locator('footer b').waitFor({ state: 'attached' })
  assert.equal(await page.locator('footer b').textContent(), 'v' + version)
  const link = page.locator('a.git')
  if (repoLink) assert.equal(await link.getAttribute('href'), repoLink)
  else assert.equal(await link.count(), 0)
}
const artifact = 'EnergyStorageLab.html'
const localFile = resolve('release', artifact)
const digest = createHash('sha256')
  .update(await readFile(localFile))
  .digest('hex')
const sums = await readFile('release/SHA256SUMS.txt', 'utf8')
const study = 'EnergyStorageLab-study.zip'
let expected = digest + '  ' + artifact + '\n'
if (sums.includes(study)) {
  const zip = await readFile(resolve('release', study))
  expected += createHash('sha256').update(zip).digest('hex') + '  ' + study + '\n'
}
assert.equal(sums, expected)
const host = target
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4173 }, logLevel: 'error' })
const url = target || host.resolvedUrls.local[0]
const channel = process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined)
const browser = await chromium.launch({ channel, headless: true })
const issues = []
async function newPage(w = 1440) {
  const p = await browser.newPage({
    viewport: { width: w, height: 1020 },
    acceptDownloads: true,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => issues.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  return p
}
async function download(p, which) {
  const wait = p.waitForEvent('download')
  await p.locator('.export').click()
  await p.locator('.export-list button').nth(which).click()
  const d = await wait
  const data = await readFile(await d.path(), 'utf8')
  await d.delete()
  return data
}
async function widthCheck(p) {
  const d = await p.evaluate(() => ({
    visible: innerWidth,
    body: document.documentElement.scrollWidth,
    tools: Math.max(
      0,
      ...Array.from(
        document.querySelectorAll(
          '.tools,.bench-actions,.bench-player,.nav,nav,.bench-controls,.bench-readings,.plot-panel,.study-card,.study-record,.record-actions',
        ),
      ).map((el) => el.scrollWidth - el.clientWidth),
    ),
    bad: /NaN|undefined|Infinity/.test(document.body.innerText),
  }))
  assert.equal(d.visible, d.body, 'document width ' + JSON.stringify(d))
  assert.ok(d.tools <= 1, 'toolbar overflow ' + JSON.stringify(d))
  assert.equal(d.bad, false)
}
const total = (csv) =>
  +csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .reduce((n, row) => n + +row.split(',').at(-1), 0)
    .toFixed(2)
try {
  const p = await newPage()
  const get = (css) => p.locator(css)
  const text = async (css) => get(css).first().innerText()
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  await checkRelease(p)
  await checkBench(p)
  await checkExports(p)
  assert.equal(await text('.metric strong'), '¥805.17')
  await widthCheck(p)
  assert.equal(await text('.hour'), '17:00 – 18:00')
  await get('.explain').click()
  assert.match(await text('dialog'), /80.000 kWh/)
  await p.keyboard.press('Escape')
  assert.ok(await get('.explain').evaluate((button) => button === document.activeElement))
  await get('.player .play').click()
  await p.waitForFunction(() =>
    document.querySelector('.hour').textContent.includes('18:00 – 19:00'),
  )
  await get('.player .play').click()
  await get('.scrub input').fill('12')
  assert.match(await text('.status'), /充电/)
  await get('.explain').click()
  assert.match(await text('dialog'), /80.000 kWh/)
  await get('dialog button.icon-btn').click()
  for (const i of [1, 2, 3, 0]) await get('.chart-panel .segments button').nth(i).click()
  await get('.graph svg').click({ position: { x: 95, y: 90 } })
  assert.doesNotMatch(await text('.hour'), /^12:00/)
  await get('.legend button').first().click()
  assert.equal(await get('.legend button').first().getAttribute('aria-pressed'), 'false')
  for (const [i, amount] of ['¥1,034.43', '¥885.86', '¥889.93', '¥805.17'].entries()) {
    await get('.policy button').nth(i).click()
    assert.equal(await text('.metric strong'), amount)
  }
  await get('.fields input[type=range]').first().fill('0')
  assert.equal(await text('.metric strong'), '¥1,034.43')
  await get('.params button').click()
  await get('.scene-select select').selectOption('2')
  assert.equal(await text('.metric strong'), '¥2,081.92')
  await get('.scene-select select').selectOption('0')
  const model = JSON.parse(await download(p, 1))
  assert.equal(model.lab.hours.length, 24)
  assert.equal(total(await download(p, 0)), 805.17)
  const edit = get('.tools .group button').first()
  const upload = async (name, body) =>
    get('[type=file]').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(body) })
  const profile = (load, price) =>
    Array.from({ length: 24 }, (_, i) => [i, load, 0, price].join(',')).join('\n')
  await edit.click()
  const firstLoad = get('input[aria-label="00:00 负荷"]')
  await firstLoad.fill('998')
  await Promise.all([
    p.waitForEvent('dialog').then((d) => d.dismiss()),
    upload('replace.csv', profile(2, 1)),
  ])
  await get('.dialog-actions .primary:enabled').waitFor()
  assert.equal(await firstLoad.inputValue(), '998')
  p.once('dialog', (d) => d.dismiss())
  await p.keyboard.press('Escape')
  assert.equal(await get('dialog').isVisible(), true)
  p.once('dialog', (d) => d.accept())
  await p.keyboard.press('Escape')
  assert.equal(await get('dialog').isVisible(), false)
  await edit.click()
  await upload('bad.csv', 'hour,load,pv,price\n0,1,0,2')
  await get('[role=alert]').waitFor()
  assert.ok(await get('.dialog-actions .primary').isDisabled())
  await upload('good.csv', profile(2, 1))
  await get('.dialog-actions .primary').click()
  assert.equal(await text('.metric strong'), '¥48.00')
  await p.reload()
  assert.equal(await text('.metric strong'), '¥48.00')
  await edit.click()
  await upload('tiny-price.csv', profile(1_000_000, 0.0000004))
  await get('.dialog-actions .primary').click()
  await get('.explain').click()
  assert.match(await get('.balance code').last().innerText(), /× (?:4e-7|0\.0000004) .*¥0\.40/)
  await p.keyboard.press('Escape')
  await edit.click()
  await upload('restore.json', JSON.stringify(model))
  await get('.dialog-actions .primary').click()
  assert.equal(await text('.metric strong'), '¥805.17')
  await get('.ledger summary').click()
  assert.equal(await get('.ledger tbody tr').count(), 24)
  await get('nav a[href="#compare"]').click()
  await get('.compare-table').waitFor()
  assert.equal((await download(p, 0)).trim().split('\n').length, 5)
  const sizingCursor = get('.chart-panel').last().locator('.chart-cursor')
  await sizingCursor.focus()
  await sizingCursor.press('End')
  assert.match(await sizingCursor.getAttribute('aria-valuetext'), /500 kWh.*360\.62/)
  assert.match(await get('.chart-panel').last().locator('.tooltip').innerText(), /500 kWh/)
  await get('.chart-panel').last().locator('.segments button').last().click()
  assert.equal(await get('.matrix button').count(), 49)
  assert.equal(await get('.matrix button[aria-pressed=true]').innerText(), '229.3')
  await get('.matrix tbody tr').nth(3).locator('button').nth(6).click()
  const sizingFile = p.waitForEvent('download')
  await get('.size-scan .text-btn').click()
  const dataFile = await sizingFile
  assert.equal((await readFile(await dataFile.path(), 'utf8')).trim().split('\n').length, 50)
  await dataFile.delete()
  await get('.pin button').click()
  assert.equal(await text('.metric strong'), '¥677.35')
  await get('.params button').click()
  await get('nav a[href="#compare"]').click()
  await get('.compare-table .table-btn').nth(1).click()
  assert.equal(await text('.metric strong'), '¥885.86')
  await get('nav a[href="#wattshift"]').click()
  await get('.job-stats').waitFor()
  assert.match(await text('.job-stats'), /11:00\s*15:00/)
  for (const [i, n] of [1224.31, 1090.07, 946.09, 918.51].entries()) {
    await get('.job-plans button').nth(i).click()
    assert.equal(total(await download(p, 0)), n)
  }
  await get('.job-inputs select').last().selectOption('12')
  assert.match(await text('.job-stats'), /08:00\s*12:00/)
  await get('.job-inputs select').last().selectOption('22')
  await get('.guide-btn').click()
  await get('dialog.guide,dialog .guide').first().waitFor()
  await p.keyboard.press('Escape')
  console.log(
    'PASS controls, playback, charts, editor, invalid files, persistence, CSV/JSON, policies and job scheduling',
  )
  for (const w of [1536, 1440, 1240, 1152, 1024, 980, 901, 820, 768, 640, 480, 390, 360, 320]) {
    await p.setViewportSize({ width: w, height: 960 })
    for (let lang = 0; lang < 2; lang++) {
      for (const page of ['cell', 'thermal', 'pack', 'lab', 'compare', 'wattshift']) {
        const entry =
          (page === 'thermal' || page === 'pack' ? '.bench-modes' : 'nav') +
          ' a[href="#' +
          page +
          '"]'
        await get(entry).click()
        await get(entry + '[aria-current=page]').waitFor()
        await widthCheck(p)
      }
      await get('button[aria-label="Switch to English"],button[aria-label="切换到中文"]').click()
    }
  }
  console.log('PASS 14 viewport widths × 2 languages × 6 experiments')
  await get('nav a[href="#compare"]').click()
  await get('.chart-panel').last().locator('.segments button').last().click()
  await get('.size-scan .text-btn').focus()
  for (const key of [...Array(14).fill('Tab'), ...Array(10).fill('Shift+Tab')]) {
    await p.keyboard.press(key)
    const visible = await p.evaluate(() => {
      const cell = document.activeElement
      if (!cell?.matches('.matrix button')) return false
      const bounds = cell.getBoundingClientRect()
      const frame = cell.closest('.table-wrap').getBoundingClientRect()
      const header = cell.closest('tr').querySelector('th').getBoundingClientRect()
      return bounds.left >= header.right - 1 && bounds.right <= frame.right + 1
    })
    assert.ok(visible, 'Focused size must clear the sticky header and stay visible')
  }
  await get('nav a[href="#lab"]').click()
  await get('.btn.narrow').click()
  await get('.params').waitFor()
  await get('.fields input[type=number]').first().fill('0')
  await get('.fields input[type=number]').first().press('Enter')
  assert.equal(await text('.metric strong'), '¥1,034.43')
  await p.close()

  const local = await newPage(1280)
  const ext = []
  await local.route(/^https?:/, (route) => {
    ext.push(route.request().url())
    return route.abort()
  })
  await local.goto(pathToFileURL(localFile).href)
  await checkRelease(local)
  const notice = local.locator('body > pre#licenses')
  assert.equal(await notice.count(), 1)
  for (const library of [
    'react-dom',
    'lucide-react',
    'IBM Plex Sans',
    '@radix-ui/colors',
    'd3-shape',
    'd3-path',
  ])
    assert.ok((await notice.textContent()).includes(library))
  await checkBench(local)
  assert.equal(await local.locator('.metric strong').first().innerText(), '¥805.17')
  assert.ok(await local.locator('img').evaluate((i) => i.naturalWidth > 0))
  await local.locator('nav a[href="#wattshift"]').click()
  await local.locator('.job-stats').waitFor()
  assert.equal(total(await download(local, 0)), 918.51)
  assert.deepEqual(ext, [])
  assert.deepEqual(issues, [])
  console.log('PASS standalone file, no HTTP requests or browser errors')
} finally {
  await browser.close()
  if (host) await host.close()
}
