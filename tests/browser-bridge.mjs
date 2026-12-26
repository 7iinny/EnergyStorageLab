import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { transformWithEsbuild } from 'vite'
import { preset, task } from '../src/lab.ts'

const host = 'https://7iinny.github.io'
const lab = host + '/EnergyStorageLab/'
const ws = host + '/WattShift/'
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('eslab.v1')))

async function downloadJSON(page) {
  const [d] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.handoff-status button').click(),
  ])
  const data = JSON.parse(await readFile(await d.path(), 'utf8'))
  await d.delete()
  return data
}

export async function checkBridge(browser, dist = 'dist') {
  // Exercise the two production origins and paths without making an HTTP request.
  // The peer harness uses the same bridge as the independent WattShift app.
  const source = await readFile('src/bridge.ts', 'utf8')
  const { code } = await transformWithEsbuild(source, 'bridge.ts')
  const peer = `<!doctype html><meta charset="utf-8"><button>Return profile</button>
 <script type="module">
 ${code}
 receiveProfile('wattshift', value => {window.incoming=value})
 document.querySelector('button').onclick=()=>sendProfile('lab',window.outgoing)
 </script>`
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } })
  const errors = []
  context.setDefaultTimeout(6000)
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin + url.pathname === ws)
      return route.fulfill({ contentType: 'text/html', body: peer })
    if (
      url.origin === host &&
      /^\/EnergyStorageLab\/(?:assets\/[\w.-]+|mark\.svg)?$/.test(url.pathname)
    ) {
      const path = url.pathname.slice('/EnergyStorageLab/'.length) || 'index.html'
      return route.fulfill({ path: resolve(dist, path) })
    }
    errors.push(url.href)
    return route.abort()
  })
  async function open(page, button, expected) {
    const [tab] = await Promise.all([page.waitForEvent('popup'), button.click()])
    await tab.waitForURL(expected)
    assert.equal(tab.url(), expected)
    return tab
  }
  const outbound = (page) => open(page, page.locator('.handoff-send'), ws)
  async function inbound(page, value) {
    await page.evaluate((payload) => {
      window.outgoing = payload
    }, value)
    return open(page, page.locator('button'), lab + '#wattshift')
  }
  const base = { version: 1, lab: preset(), task, strategy: 'optimal' }
  try {
    const page = await context.newPage()
    await page.goto(lab + '#wattshift')
    const target = await outbound(page)
    await target.waitForFunction(() => !!window.incoming)
    assert.deepEqual(await target.evaluate(() => window.incoming), base)
    await page.getByText(/已送到 WattShift 预览/).waitFor()
    const before = await stored(page)
    const changed = {
      version: 1,
      lab: { ...preset(3), loadScale: 1.25 },
      task: { ...task, earliest: 10, deadline: 14 },
      strategy: 'solar',
    }
    const rejected = await inbound(target, { ...changed, version: 2 })
    await rejected.getByText(/收到的场景格式或数值无效/).waitFor()
    assert.deepEqual(await stored(rejected), before)
    await rejected.close()
    const cancelled = await inbound(target, {
      ...changed,
      wattshift: { transfer: 'single', jobCount: 3 },
    })
    await cancelled.getByText(/只带入一项任务/).waitFor()
    assert.deepEqual(await stored(cancelled), before)
    await cancelled.getByRole('button', { name: '保留当前' }).click()
    assert.equal(await cancelled.locator('dialog').count(), 0)
    assert.deepEqual(await stored(cancelled), before)
    await cancelled.close()

    const result = await inbound(target, {
      ...changed,
      task: { ...changed.task, privateName: 'skip' },
      wattshift: { transfer: 'replay', jobCount: 3 },
    })
    const dialog = result.locator('.handoff-preview')
    await dialog.getByText(/其余任务已计入基础负荷/).waitFor()
    await dialog.locator('summary').click()
    assert.equal(await dialog.locator('details tbody tr').count(), 24)
    await result.setViewportSize({ width: 320, height: 700 })
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    assert.deepEqual(await stored(result), before)
    await dialog.getByRole('button', { name: '确认应用' }).click()
    await result.waitForFunction(
      () => JSON.parse(localStorage.getItem('eslab.v1')).job.earliest === 10,
    )
    assert.deepEqual(await stored(result), {
      lab: changed.lab,
      job: changed.task,
      strategy: changed.strategy,
      en: false,
      detail: 3,
    })
    await result.getByRole('button', { name: 'Switch to English' }).click()
    const again = await outbound(result)
    await again.waitForFunction(() => !!window.incoming)
    assert.deepEqual(await again.evaluate(() => window.incoming), changed)
    await result.getByText(/Sent to WattShift for preview/).waitFor()
    await result.evaluate(() => {
      window.open = () => null
    })
    await result.locator('.handoff-send').click()
    await result.getByText(/blocked the new tab/).waitFor()
    assert.deepEqual(await downloadJSON(result), changed)
    const baseline = await inbound(target, {
      ...changed,
      strategy: 'baseline',
      wattshift: { transfer: 'replay', jobCount: 3 },
    })
    const cards = baseline.locator('.job-plans button')
    await baseline.locator('.handoff-preview').waitFor()
    assert.equal(await cards.nth(3).getAttribute('aria-pressed'), 'true')
    await baseline.locator('.handoff-preview .primary').click()
    assert.equal(await cards.nth(1).getAttribute('aria-pressed'), 'true')
    await baseline.reload()
    assert.equal(await cards.nth(1).getAttribute('aria-pressed'), 'true')
    assert.deepEqual(errors, [])
    console.log(
      'PASS two-window handoff, preview, rejection, cancellation, replay and JSON fallback',
    )
  } finally {
    await context.close()
  }
}

export async function checkFileBridge(local) {
  await local.locator('.handoff-send').click()
  await local.getByText(/离线文件无法直接发送/).waitFor()
  const data = await downloadJSON(local)
  assert.deepEqual(data, { version: 1, lab: preset(), task, strategy: 'optimal' })
  const extended = { ...data, wattshift: { transfer: 'single', jobCount: 2 } }
  await local.getByRole('button', { name: '编辑数据' }).click()
  await local.locator('[type=file]').setInputFiles({
    name: 'from-wattshift.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(extended)),
  })
  await local.getByText(/只带入一项任务/).waitFor()
  await local.getByRole('button', { name: '应用数据' }).click()
}
