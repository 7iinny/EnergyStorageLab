import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight } from 'lucide-react'
import type { Scenario } from './core/types.ts'
import { ratings, scanSizes } from './core/sizing.ts'
import type { I18n } from './lab.ts'
import { fmt, money, download } from './lab.ts'

export function Sizing({
  scenario,
  t,
  apply,
}: {
  scenario: Scenario
  t: I18n
  apply: (capacity: number, power: number) => void
}) {
  const b = scenario.battery
  const [pin, select] = useState<[number, number] | null>(null)
  const { xs, ys, grid } = useMemo(() => {
    const xs = ratings(b.capacity, 10000, 240),
      ys = ratings(b.power, 5000, 90)
    return { xs, ys, ...scanSizes(scenario, xs, ys) }
  }, [b, scenario])
  const x = pin && xs.includes(pin[0]) ? xs.indexOf(pin[0]) : xs.indexOf(b.capacity)
  const y = pin && ys.includes(pin[1]) ? ys.indexOf(pin[1]) : ys.indexOf(b.power)
  const selected = grid[y][x],
    best = Math.max(0, ...grid.flat().map((s) => s.savings))
  const gainX = x < xs.length - 1 ? grid[y][x + 1].savings - selected.savings : null
  const gainY = y < ys.length - 1 ? grid[y + 1][x].savings - selected.savings : null
  const viewport = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = viewport.current!
    const leftHeader = box.querySelector('th')!
    // A sticky header can cover the focused cell when tabbing backwards.
    // Pan only the matrix. Moving focus alone never changes the selection.
    const keepCellVisible = () => {
      if (box.scrollWidth <= box.clientWidth) return
      const button =
        box.querySelector('button:focus-visible') ?? box.querySelector('button[aria-pressed=true]')!
      const bounds = box.getBoundingClientRect()
      const cell = button.getBoundingClientRect()
      const gutter =
        getComputedStyle(leftHeader).position === 'sticky'
          ? leftHeader.getBoundingClientRect().width + 4
          : 0
      if (cell.left < bounds.left + gutter || cell.right > bounds.right) {
        box.scrollLeft += (cell.left + cell.right - bounds.left - bounds.right - gutter) / 2
      }
    }
    const resize = new ResizeObserver(keepCellVisible)
    resize.observe(box)
    box.addEventListener('focusin', keepCellVisible)
    keepCellVisible()
    return () => {
      box.removeEventListener('focusin', keepCellVisible)
      resize.disconnect()
    }
  }, [x, y])
  const save = () =>
    download(
      'sizing.csv',
      [
        'capacity_kwh,power_kw,cost_cny,savings_cny,peak_kw,cycles,curtailed_kwh',
        ...grid
          .flat()
          .map((c) =>
            [c.capacity, c.power, c.cost, c.savings, c.peak, c.cycles, c.curtailed]
              .map((n) => +n.toFixed(8))
              .join(','),
          ),
      ].join('\r\n'),
    )
  return (
    <div className="size-scan">
      <div className="spaced">
        <p className="caption">
          {t(
            '横轴为容量（kWh），纵轴为功率（kW）。每格为相对无储能的单日节省额（元）。',
            'Capacity (kWh) across, power (kW) down. Cells show daily savings (¥) vs. no storage.',
          )}
        </p>
        <button onClick={save} className="text-btn">
          <ArrowDownToLine />
          CSV
        </button>
      </div>
      <span className="pan-tip caption">
        {t('左右滑动查看更多容量 →', 'Swipe to see more sizes →')}
      </span>
      <div className="table-wrap" ref={viewport}>
        <table aria-label={t('容量与功率联合扫描', 'Capacity and power sweep')} className="matrix">
          <thead>
            <tr>
              <th>kW ↓ / kWh →</th>
              {xs.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ys.map((p, j) => (
              <tr key={p}>
                <th scope="row">{p}</th>
                {grid[j].map((s, i) => (
                  <td key={s.capacity}>
                    <button
                      aria-pressed={x === i && y === j}
                      aria-label={s.capacity + ' kWh, ' + s.power + ' kW, ' + money(s.savings)}
                      style={{
                        background:
                          'rgba(34,200,164,' +
                          (0.045 + (best > 1e-8 ? (0.46 * Math.max(0, s.savings)) / best : 0)) +
                          ')',
                      }}
                      onClick={() => select([s.capacity, p])}
                    >
                      {fmt(s.savings, 1)}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pin spaced">
        <div aria-live="polite">
          <b>
            {xs[x]} kWh / {ys[y]} kW · {t('日节省', 'Save')} {money(selected.savings)}
          </b>
          <p>
            {t('单独增加一档的额外日节省', 'Extra daily savings at next step')} ·{' '}
            {t('容量', 'Capacity')} {gainX === null ? '—' : money(gainX)} · {t('功率', 'Power')}{' '}
            {gainY === null ? '—' : money(gainY)}
          </p>
        </div>
        <button className="btn" onClick={() => apply(selected.capacity, selected.power)}>
          {t('在实验室查看', 'Inspect')}
          <ArrowUpRight />
        </button>
      </div>
      <p className="caption">
        {t(
          '点选任意格比较相邻配置。每一格都重新优化，并保持效率、折旧和 SOC 上下限不变。未计投资和需量电费。',
          'Select a cell to compare neighboring sizes. All 49 cells are optimized with fixed efficiency, wear and SOC limits. Capex and demand charges are excluded.',
        )}
      </p>
    </div>
  )
}
