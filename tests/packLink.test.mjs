import test from 'node:test'
import assert from 'node:assert/strict'
import { isHosted, transfer } from '../src/packLink.ts'
import { calculate, benchCSV, packProfile } from '../src/bench-data.ts'
import { defaultCell } from '../src/core/cell.ts'

test('the five numerical pack fields agree with the lab CSV at its exported precision', () => {
  for (const [series, parallel] of [
    [100, 100],
    [3, 7],
    [400, 2000],
  ]) {
    const m = calculate({ input: defaultCell, conductance: 0.05, series, parallel })
    const values = benchCSV('pack', m).split('\n')[1].split(',').map(Number)
    assert.deepEqual(packProfile(m.pack), {
      series,
      parallel,
      capacityKWh: values[12],
      capacityAh: (values[12] * 1000) / (3.6 * series),
      roundTripEfficiency: values[13],
    })
  }
})

test('PackReplay transmission is restricted to exact hosted project paths', async () => {
  const prior = globalThis.window
  try {
    for (const [url, expected] of [
      ['file:///tmp/EnergyStorageLab/index.html', false],
      ['https://unrelated.example/EnergyStorageLab/', false],
      ['https://7iinny.github.io/EnergyStorageLab-preview/', false],
      ['https://7iinny.github.io/EnergyStorageLab/test/', false],
      ['https://7iinny.github.io/EnergyStorageLab/#pack', true],
      ['https://7iinny.github.io/EnergyStorageLab/index.html?lang=en#pack', true],
      ['http://127.0.0.1:4173/EnergyStorageLab/', true],
    ]) {
      const opened = []
      globalThis.window = {
        location: new URL(url),
        open: (url) => {
          opened.push(url)
          return null
        },
      }
      assert.equal(isHosted('lab'), expected)
      await assert.rejects(
        transfer('lab', 'replay', { series: 100 }),
        expected ? /blocked/ : /offline/,
      )
      assert.deepEqual(opened, expected ? [window.location.origin + '/PackReplay/'] : [])
    }
  } finally {
    if (prior === undefined) delete globalThis.window
    else globalThis.window = prior
  }
})
