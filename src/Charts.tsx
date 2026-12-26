import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { Simulation } from './core/types.ts'
import { colors, fmt, tariff, time } from './lab.ts'
import type { I18n } from './lab.ts'
export interface Series {
  label: string
  data: number[]
  color: string
  style?: 'step' | 'bar' | 'dash' | 'area' | 'line'
  unit?: string
}
interface Props {
  t: I18n
  series: Series[]
  unit: string
  hour?: number
  onHour?: (h: number) => void
  labels?: string[]
  cursorLabel?: string
  axisUnit?: string
  height?: number
  caption?: string
}
const path = (xy: string[]) => 'M' + xy.join(' L')
export function Spark({ data, color }: { data: number[]; color: string }) {
  const id = useId(),
    min = Math.min(...data),
    max = Math.max(...data)
  const d = path(
    data.map(
      (n, i) => (i * 96) / (data.length - 1) + ',' + (29 - (24 * (n - min)) / (max - min || 1)),
    ),
  )
  return (
    <svg viewBox="0 0 96 34" className="spark" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill={'url(#' + id + ')'} d={d + ' V34 H0Z'} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function spacing(span: number) {
  const base = Math.pow(10, Math.floor(Math.log10(span || 1)))
  return ([1, 2, 2.5, 5, 10].find((s) => s * base >= span) ?? 10) * base
}
const short = (n: number) =>
  Math.abs(n) >= 1e6
    ? +(n / 1e6).toFixed(2) + 'M'
    : Math.abs(n) >= 1000
      ? +(n / 1000).toFixed(2) + 'k'
      : +n.toPrecision(5) + ''
export const cum = (data: number[]) => {
  let sum = 0
  return data.map((x) => (sum += x))
}
export function Plot({
  t,
  series,
  unit,
  hour,
  onHour,
  labels,
  cursorLabel,
  axisUnit,
  height = 210,
  caption,
}: Props) {
  const box = useRef<HTMLDivElement>(null),
    id = useId()
  const [width, setWidth] = useState(700),
    [hidden, hide] = useState<string[]>([]),
    [hover, setHover] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = box.current!
    const ob = new ResizeObserver(() => setWidth(Math.max(220, el.clientWidth)))
    ob.observe(el)
    setWidth(Math.max(220, el.clientWidth))
    return () => ob.disconnect()
  }, [])
  useLayoutEffect(() => {
    const dismiss = (e: globalThis.PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setHover(null)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  const active = series.filter((s) => !hidden.includes(s.color))
  const items = active.length ? active : series
  const n = series[0].data.length
  const all = items.flatMap((s) => s.data),
    min = Math.min(0, ...all),
    max = Math.max(0, ...all)
  const interval = spacing((max - min || 1) / 4),
    bottom = Math.floor(min / interval) * interval,
    top = max > 0 ? Math.ceil(max / interval) * interval : min < 0 ? 0 : 1
  const ticks = Array.from(
    { length: Math.round((top - bottom) / interval) + 1 },
    (_, i) => top - i * interval,
  )
  const L = Math.max(32, ...ticks.map((v) => short(v).length * 7 + 10)),
    R = 12,
    T = 17,
    B = height - 25,
    dx = (width - L - R) / n
  const x = (i: number) => L + (i + 0.5) * dx,
    y = (a: number) => T + ((B - T) * (top - a)) / (top - bottom)
  const getHour = (e: PointerEvent<SVGSVGElement>) =>
    Math.max(
      0,
      Math.min(
        n - 1,
        Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / dx),
      ),
    )
  const pointer = hover ?? hour,
    getLabel = (i: number) =>
      labels ? (labels[i] + ' ' + (axisUnit ?? '')).trim() : time(i) + ' – ' + time(i + 1)
  const shown = pointer !== undefined && pointer < n
  const cursor = shown ? pointer : 0
  const reading = (s: Series, i: number) =>
    (unit === '¥/kWh' ? tariff(s.data[i]) : fmt(s.data[i], unit === 'kW' ? 1 : 2)) +
    ' ' +
    (s.unit ?? unit)
  const toggle = (c: string) =>
    hide((h) => (h.includes(c) ? h.filter((s) => s !== c) : items.length > 1 ? [...h, c] : []))
  const axisGap = width > 650 ? 2 : width > 420 ? 3 : 6
  return (
    <div className="plot">
      <div className="legend">
        {series.map((s) => (
          <button
            type="button"
            className={items.includes(s) ? '' : 'muted'}
            key={s.color}
            onClick={() => toggle(s.color)}
            aria-pressed={items.includes(s)}
          >
            <i style={{ background: s.color }} />
            {s.label}
          </button>
        ))}
      </div>
      <div ref={box} className="graph">
        <svg
          width="100%"
          height={height}
          viewBox={'0 0 ' + width + ' ' + height}
          style={{ touchAction: 'pan-y', cursor: onHour ? 'crosshair' : 'default' }}
          role="img"
          aria-label={(caption ?? '') + ' ' + items.map((s) => s.label).join(', ')}
          onPointerLeave={(e) => {
            if (
              e.pointerType === 'mouse' &&
              !box.current?.parentElement?.querySelector('input:focus-visible')
            )
              setHover(null)
          }}
          onPointerCancel={() => setHover(null)}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            const h = getHour(e)
            setHover(h)
            onHour?.(h)
          }}
          onPointerMove={(e) => {
            const h = getHour(e)
            setHover(h)
            if (e.buttons === 1 && e.pointerType === 'mouse') onHour?.(h)
          }}
        >
          <text x={L} y={10}>
            {unit}
          </text>
          {ticks.map((v, i) => (
            <g key={i}>
              <line
                x1={L}
                y1={y(v)}
                x2={width - R}
                y2={y(v)}
                stroke={Math.abs(v) < 1e-9 ? 'var(--rail)' : 'var(--edge)'}
                strokeDasharray={Math.abs(v) < 1e-9 ? '' : '3 4'}
              />
              <text x={L - 8} y={y(v) + 4} textAnchor="end">
                {short(v)}
              </text>
            </g>
          ))}
          {series[0].data.map(
            (_, i) =>
              i % (labels ? Math.max(1, Math.ceil((n * 58) / (width - L - R))) : axisGap) === 0 && (
                <text key={i} x={x(i)} y={B + 19} textAnchor="middle">
                  {labels ? labels[i] : time(i)}
                </text>
              ),
          )}
          {shown && (
            <rect
              x={x(pointer) - dx / 2}
              y={T}
              width={dx}
              height={B - T}
              fill="var(--mute)"
              opacity=".09"
            />
          )}
          {items.map((s, k) => {
            const d =
              s.style === 'step'
                ? path(
                    s.data.flatMap((v, i) => [
                      x(i) - dx / 2 + ',' + y(v),
                      x(i) + dx / 2 + ',' + y(v),
                    ]),
                  )
                : path(s.data.map((v, i) => x(i) + ',' + y(v)))
            const gid = id + '-' + k
            return (
              <g key={s.color}>
                {s.style === 'area' && (
                  <>
                    <defs>
                      <linearGradient id={gid} x2="0" y2="1">
                        <stop stopColor={s.color} stopOpacity=".21" />
                        <stop offset="1" stopColor={s.color} stopOpacity="0.015" />
                      </linearGradient>
                    </defs>
                    <path d={d + ' V' + y(0) + ' H' + x(0) + 'Z'} fill={'url(#' + gid + ')'} />
                  </>
                )}
                {s.style === 'bar' ? (
                  s.data.map((v, i) => (
                    <rect
                      key={i}
                      x={x(i) - dx * 0.33}
                      y={Math.min(y(0), y(v))}
                      width={dx * 0.66}
                      height={Math.abs(y(0) - y(v))}
                      fill={s.color}
                      opacity={i === pointer ? 1 : 0.72}
                      rx={2}
                    />
                  ))
                ) : (
                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.2"
                    strokeDasharray={s.style === 'dash' ? '6 4' : ''}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
              </g>
            )
          })}
          {shown && (
            <g>
              <line
                x1={x(pointer)}
                x2={x(pointer)}
                y1={T}
                y2={B}
                stroke="var(--ink)"
                strokeDasharray="3 3"
                opacity=".65"
              />
              {items.map(
                (s) =>
                  s.style !== 'bar' && (
                    <circle
                      key={s.color}
                      cx={x(pointer)}
                      cy={y(s.data[pointer])}
                      r="4"
                      fill={s.color}
                      stroke="var(--panel)"
                      strokeWidth="2"
                    />
                  ),
              )}
            </g>
          )}
        </svg>
        {hover !== null && hover < n && (
          <div
            className="tooltip"
            style={{
              left: Math.max(
                0,
                Math.min(width - 192, x(hover) + (x(hover) > width / 2 ? -202 : 10)),
              ),
            }}
          >
            <b>{getLabel(hover)}</b>
            {items.map((s) => (
              <div key={s.color}>
                <span>
                  <i style={{ background: s.color }} />
                  {s.label}
                </span>
                <strong>{reading(s, hover)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
      <input
        type="range"
        min={0}
        max={n - 1}
        value={cursor}
        aria-valuetext={[
          getLabel(cursor),
          ...items.map((s) => s.label + ' ' + reading(s, cursor)),
        ].join(', ')}
        aria-label={
          cursorLabel ?? (labels ? t('配置读数', 'Sizing readout') : t('图表时刻', 'Chart hour'))
        }
        onFocus={() => setHover(cursor)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setHover(null)
        }}
        onChange={(e) => {
          setHover(+e.target.value)
          onHour?.(+e.target.value)
        }}
        className="sr-only chart-cursor"
      />
    </div>
  )
}
export function DispatchChart({
  t,
  sim,
  hour,
  onHour,
}: {
  t: I18n
  sim: Simulation
  hour: number
  onHour: (n: number) => void
}) {
  const [view, change] = useState(0)
  const r = sim.rows
  const views = [t('功率', 'Power'), t('电量', 'SOC'), t('电价', 'Price'), t('成本', 'Cost')]
  const series: Series[][] = [
    [
      { label: t('光伏出力', 'Solar'), data: r.map((h) => h.pv), color: colors.pv, style: 'area' },
      { label: t('负荷', 'Demand'), data: r.map((h) => h.load), color: colors.load },
      { label: t('购电', 'Grid'), data: r.map((h) => h.grid), color: colors.grid, style: 'dash' },
      {
        label: t('储能放电 + / 充电 −', 'Discharge + / charge −'),
        data: r.map((h) => h.discharge - h.charge),
        color: colors.charge,
        style: 'bar',
      },
    ],
    [
      {
        label: t('期末荷电状态', 'End-of-hour SOC'),
        data: r.map((h) => h.soc * 100),
        color: colors.soc,
        style: 'area',
      },
    ],
    [
      {
        label: t('分时购电价', 'Import tariff'),
        data: r.map((h) => h.price),
        color: colors.price,
        style: 'step',
      },
    ],
    [
      {
        label: t('电费', 'Grid bill'),
        data: r.map((h) => h.grid * h.price),
        color: colors.grid,
        style: 'bar',
      },
      {
        label: t('含折旧成本', 'Including wear'),
        data: r.map((h) => h.cost),
        color: colors.charge,
      },
    ],
  ]
  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <h2>{t('全天调度曲线', 'Dispatch profile')}</h2>
        <div className="segments mini">
          {views.map((s, i) => (
            <button key={i} aria-pressed={view === i} onClick={() => change(i)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <Plot
        key={view}
        t={t}
        series={series[view]}
        hour={hour}
        onHour={onHour}
        unit={['kW', '%', '¥/kWh', '¥'][view]}
        height={194}
        caption={views[view]}
      />
    </section>
  )
}
