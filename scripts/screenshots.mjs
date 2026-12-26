// Use an isolated browser context with the shipped presets, never a user's stored data.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
const server = await preview({ preview: { host: '127.0.0.1', port: 4173 }, logLevel: 'error' })
const channel = process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined)
const browser = await chromium.launch({ channel })
try {
  await mkdir('docs/images', { recursive: true })
  const p = await browser.newPage({
    viewport: { width: 1440, height: 1010 },
    reducedMotion: 'reduce',
  })
  await p.goto(server.resolvedUrls.local[0])
  for (const [tab, file] of [
    ['cell', 'cell'],
    ['thermal', 'thermal'],
    ['pack', 'pack'],
    ['lab', 'simulator'],
    ['compare', 'sizing'],
    ['wattshift', 'wattshift'],
    ['cell', 'cell-en'],
    ['lab', 'simulator-en'],
  ]) {
    await p
      .locator(
        (tab === 'thermal' || tab === 'pack' ? '.bench-modes' : 'nav') + ' a[href="#' + tab + '"]',
      )
      .click()
    if (file === 'cell-en') await p.locator('[aria-label="Switch to English"]').click()
    if (tab === 'compare')
      await p.locator('.chart-panel').last().locator('.segments button').last().click()
    await p.mouse.move(0, 0)
    await p.evaluate(() => document.fonts.ready)
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    if (tab === 'compare')
      await p
        .locator('.chart-panel')
        .last()
        .screenshot({ path: 'docs/images/' + file + '.png' })
    else if (['cell', 'thermal', 'pack'].includes(tab)) {
      const height = await p
        .locator('.study-record')
        .evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom + scrollY + 20))
      await p.screenshot({
        path: 'docs/images/' + file + '.png',
        clip: { x: 0, y: 0, width: 1440, height },
        fullPage: true,
      })
    } else await p.screenshot({ path: 'docs/images/' + file + '.png' })
  }
} finally {
  await browser.close()
  await server.close()
}
