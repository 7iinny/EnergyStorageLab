import { useMemo } from 'react'
import { BookOpenCheck, FileDown, Pin, Undo2 } from 'lucide-react'
import { version } from '../package.json'
import { calculate, type BenchState, type Measures } from './bench-data.ts'
import type { BenchPage } from './Bench.tsx'
import { download, type I18n } from './lab.ts'
import { changed, comparisonNote, conditions, cursorNote, studyRecord } from './record.ts'

interface Props {
  page: BenchPage
  state: BenchState
  reference: BenchState | undefined
  m: Measures
  t: I18n
  en: boolean
  pin: (value: BenchState | undefined) => void
  change: (next: BenchState) => void
}

// The on-screen comparison uses whole runs, so scrubbing never changes a total.
function totals(page: BenchPage, { cell, heat, pack }: Measures, t: I18n) {
  if (page === 'thermal')
    return [
      [t('发热功率', 'Heat rate'), heat.heatW, 'W'],
      [t('末端温升', 'Final rise'), heat.riseK, 'K'],
      [t('末端储热', 'Stored heat'), heat.storedJ, 'J'],
      [t('总散热', 'Heat released'), heat.releasedJ, 'J'],
    ] as const
  if (page === 'pack')
    return [
      [t('参考电压', 'Reference voltage'), pack.referenceV, 'V'],
      [t('整包电流', 'Pack current'), pack.currentA, 'A'],
      [t('等效内阻', 'Pack resistance'), pack.resistanceOhm * 1000, 'mΩ'],
      [t('端口能量', 'Terminal energy'), pack.terminalKWh, 'kWh'],
    ] as const
  return [
    [t('电芯电流', 'Current'), cell.currentA, 'A'],
    [t('发热功率', 'Heat rate'), heat.heatW, 'W'],
    [t('全程时长', 'Duration'), cell.durationMin, 'min'],
    [t('欧姆损耗', 'Ohmic loss'), cell.lossWh, 'Wh'],
  ] as const
}
const value = (n: number) => String(+n.toPrecision(6))

function suggestion(page: BenchPage, s: BenchState): [string, BenchState] {
  if (page === 'thermal') {
    const conductance = s.conductance === 0 ? 0.05 : 0
    return [conductance + ' W/K', { ...s, conductance }]
  }
  if (page === 'pack' && s.series === 100 && s.parallel === 100)
    return ['200S50P', { ...s, series: 200, parallel: 50 }]
  if (page === 'pack' && s.series === 200 && s.parallel === 50)
    return ['100S100P', { ...s, series: 100, parallel: 100 }]
  const cRate = s.input.cRate === 2 ? 1 : 2
  return [cRate + 'C', { ...s, input: { ...s.input, cRate } }]
}

export function RecordBook({ page, state, m, reference, t, en, pin, change }: Props) {
  const a = useMemo(() => reference && calculate(reference), [reference])
  const current = conditions(page, state, t)
  const first = reference ? conditions(page, reference, t) : current
  const diff = changed(first, current)
  const [label, example] = suggestion(page, state)
  const note = reference && comparisonNote(page, reference, state, diff.length, t)
  const sampling =
    reference &&
    a &&
    cursorNote(page, a.cell.points[reference.index], m.cell.points[state.index], t)
  function restore() {
    if (!reference) return
    // Keep settings belonging to other tabs (e.g. an independently chosen thermal conductance).
    change({
      ...state,
      input: reference.input,
      index: reference.index,
      ...(page === 'thermal' ? { conductance: reference.conductance } : {}),
      ...(page === 'pack' ? { series: reference.series, parallel: reference.parallel } : {}),
    })
  }
  const prior = a && totals(page, a, t)
  return (
    <section className="study-record panel" aria-labelledby="record-title">
      <div className="record-head">
        <div>
          <h2 id="record-title">
            <BookOpenCheck />
            {t('对照实验', 'Compare two runs')}
          </h2>
          <p aria-live="polite">
            {!reference
              ? t(
                  '先记下 A，再改变一个条件。用 B 检验你的预测。',
                  'Save A, change one setting, then check your prediction against B.',
                )
              : !diff.length
                ? t(
                    'A 已固定。调节参数或试试推荐值，B 会跟着变化。',
                    'A is saved. Change a setting or try the suggested run to update B.',
                  )
                : diff.map((key) => key + ' ' + first[key] + ' → ' + current[key]).join(' · ')}
          </p>
        </div>
        <div className="record-actions">
          {!reference ? (
            <button className="btn pin-run" onClick={() => pin(state)}>
              <Pin />
              {t('记录为 A', 'Save as A')}
            </button>
          ) : (
            <>
              <button className="text-btn clear-run" onClick={() => pin(undefined)}>
                {t('清除 A', 'Clear A')}
              </button>
              {diff.length || state.index !== reference.index ? (
                <button className="btn restore-run" onClick={restore}>
                  <Undo2 />
                  {t('恢复 A', 'Restore A')}
                </button>
              ) : (
                <button className="btn try-run" onClick={() => change(example)}>
                  {t('试试 ', 'Try ')}
                  {label}
                </button>
              )}
              <button
                className="btn primary record-export"
                onClick={() =>
                  download(
                    'EnergyStorageLab-' + page + '-AB.md',
                    studyRecord(page, reference, state, en, version),
                  )
                }
              >
                <FileDown />
                {t('导出记录', 'Export record')}
              </button>
            </>
          )}
        </div>
      </div>
      {prior && (
        <>
          <dl className="record-values">
            {totals(page, m, t).map(([name, n, unit], i) => (
              <div key={name}>
                <dt>
                  {name} · {unit}
                </dt>
                <dd>
                  <span>A</span>
                  {value(prior[i][1])}
                </dd>
                <dd>
                  <span>B</span>
                  {value(n)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="record-tip">
            {note && <strong>{note} </strong>}
            {sampling && <strong>{sampling} </strong>}
            {t(
              '这里比较全程结果。导出的 Markdown 还包含两次游标读数。刷新后清除 A。',
              'These are full runs. The Markdown file also includes both cursor readings. Reloading clears A.',
            )}
          </p>
        </>
      )}
    </section>
  )
}
