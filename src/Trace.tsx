import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { area, line, arc } from 'd3-shape'
import type { I18n } from './lab.ts'

/** Leave a small gap at the bottom, so the endpoints read as 0% and 100%. */
export function Gauge({ soc, t }: { soc: number; t: I18n }) {
  const start = -Math.PI * 0.79
  const band = arc().innerRadius(66).outerRadius(76).cornerRadius(5)
  const trace = (p: number) =>
    band({ startAngle: start, endAngle: start * (1 - 2 * p), innerRadius: 66, outerRadius: 76 }) ??
    ''
  return (
    <svg
      viewBox="0 0 162 146"
      className="soc-dial"
      role="img"
      aria-label={`SOC ${+(soc * 100).toFixed(1)}%`}
    >
      <g transform="translate(81 81)">
        <path d={trace(1)} fill="var(--rail)" />
        <path d={trace(soc)} fill="var(--accent)" />
        {Array.from({ length: 21 }, (_, i) => (
          <line
            key={i}
            x1="0"
            x2="0"
            y1="-60"
            y2={i % 5 === 0 ? -54 : -57}
            stroke={i % 5 === 0 ? 'var(--mute)' : 'var(--rail)'}
            strokeWidth="1.2"
            transform={`rotate(${(start * (1 - i / 10) * 180) / Math.PI})`}
          />
        ))}
        <text
          textAnchor="middle"
          y="7"
          fill="var(--text)"
          fontWeight="650"
          fontSize="34"
          letterSpacing="-1.3"
        >
          {+(soc * 100).toFixed(1)}
          <tspan fontSize="19" dx="1">
            %
          </tspan>
        </text>
        <text className="full-soc" textAnchor="middle" y="28" fill="var(--mute)" fontSize="12.5">
          {t('荷电状态', 'State of charge')}
        </text>
        <text
          className="short-soc"
          textAnchor="middle"
          y="32"
          fill="var(--ink)"
          fontSize="19"
          fontWeight="550"
        >
          SOC
        </text>
        <text x="-36" y="60" textAnchor="middle" fill="var(--mute)" fontSize="11">
          0
        </text>
        <text x="35" y="60" textAnchor="middle" fill="var(--mute)" fontSize="11">
          100
        </text>
      </g>
    </svg>
  )
}

interface Curve {
  name: string
  color: string
  data: number[]
  dash?: string
}
interface TraceProps {
  t: I18n
  index: number
  seek: (index: number) => void
  duration: number
  curves: Curve[]
  unit: string
  fill: 'gap' | 'energy' | 'none'
}
function precise(n: number, places = 2) {
  return String(n === 0 ? 0 : Math.abs(n) < 10 ** -places ? +n.toPrecision(2) : +n.toFixed(places))
}

export function Trace({ t, index, seek, duration, curves, unit, fill }: TraceProps) {
  const box = useRef<HTMLDivElement>(null)
  const shade = useId()
  const [width, resize] = useState(640)
  useLayoutEffect(() => {
    const host = box.current!
    const fit = () => resize(Math.max(210, host.clientWidth))
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(host)
    return () => observer.disconnect()
  }, [])
  const left = width < 420 ? 47 : 54,
    right = width - 14,
    top = 24,
    bottom = width < 420 ? 159 : 182
  const zero = fill !== 'gap'
  const values = curves.flatMap((s) => s.data)
  const high = Math.max(...values),
    low = zero ? 0 : Math.min(...values)
  const span = high - low || 1
  const magnitude = 10 ** Math.floor(Math.log10(span / 4))
  const step =
    magnitude * ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((v) => v * magnitude >= span / 4) ?? 10)
  const min = zero ? 0 : Math.floor((low - span * 0.01) / step) * step
  const intervals = high === 0 ? 4 : Math.ceil((high + span * 0.01 - min) / step)
  const max = min + step * intervals
  const x = (i: number) => left + ((right - left) * i) / 100
  const y = (value: number) => bottom - ((bottom - top) * (value - min)) / (max - min)
  const path = line<number>()
    .x((_, i) => x(i))
    .y(y)
  // A voltage gap shows IR. A power integral must start at zero and end at the cursor.
  const band = area<number>()
    .x((_, i) => x(i))
    .y0((_, i) => (fill === 'gap' ? y(curves[1].data[i]) : y(0)))
    .y1(y)
  const ticks = width < 380 ? 2 : 4
  const handle = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    seek(
      Math.round(
        100 *
          Math.max(
            0,
            Math.min(1, (((e.clientX - rect.left) * width) / rect.width - left) / (right - left)),
          ),
      ),
    )
  }
  const cursorX = x(index),
    alignedRight = cursorX > right - 73
  const label = precise((duration * index) / 100, 1) + ' min'
  return (
    <div ref={box} className="cell-trace">
      <div className="trace-legend">
        {curves.map((c) => (
          <span key={c.name}>
            <i style={{ borderColor: c.color, borderTopStyle: c.dash ? 'dashed' : 'solid' }} />
            {c.name}{' '}
            <b>
              {precise(c.data[index], fill === 'gap' ? 5 : 4)} {unit}
            </b>
          </span>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${width} ${bottom + 28}`}
        role="img"
        aria-label={
          curves.map((c) => c.name).join(' / ') +
          ' · ' +
          label +
          ' · ' +
          t('时间轴与上方滑块同步', 'Time linked to the slider above')
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          handle(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) handle(e)
        }}
      >
        <defs>
          <linearGradient id={shade} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={curves[0].color} stopOpacity=".2" />
            <stop offset="1" stopColor={curves[0].color} stopOpacity=".055" />
          </linearGradient>
        </defs>
        {Array.from({ length: intervals + 1 }, (_, i) => {
          const v = min + i * step
          return (
            <g key={i}>
              <line
                x1={left}
                x2={right}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--edge)"
                strokeDasharray={i ? '4 4' : undefined}
              />
              <text x={left - 8} y={y(v) + 4} textAnchor="end">
                {v !== 0 && v < 0.001
                  ? v.toExponential(1)
                  : precise(v, span < 0.01 ? 5 : span < 1 ? 4 : 2)}
              </text>
            </g>
          )
        })}
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <g key={i}>
            <line
              x1={x((i * 100) / ticks)}
              x2={x((i * 100) / ticks)}
              y1={top}
              y2={bottom}
              stroke="var(--edge)"
              opacity=".65"
            />
            <text
              x={x((i * 100) / ticks)}
              y={bottom + 20}
              textAnchor={i === 0 ? 'start' : i === ticks ? 'end' : 'middle'}
            >
              {precise((i * duration) / ticks, 1)}
              {i === ticks ? ' min' : ''}
            </text>
          </g>
        ))}
        {fill !== 'none' && (
          <path
            data-fill={fill}
            fill={`url(#${shade})`}
            d={band(fill === 'energy' ? curves[0].data.slice(0, index + 1) : curves[0].data) ?? ''}
          />
        )}
        {curves.map((c) => (
          <path
            key={c.name}
            d={path(c.data) ?? ''}
            stroke={c.color}
            strokeDasharray={c.dash}
            strokeWidth={c.dash ? 2 : 2.7}
            fill="none"
            strokeLinejoin="round"
          />
        ))}
        <line
          x1={cursorX}
          x2={cursorX}
          y1={top}
          y2={bottom}
          stroke="var(--mute)"
          strokeDasharray="3 3"
        />
        <g transform={`translate(${cursorX + (alignedRight ? -72 : 6)} 0)`}>
          <rect width="66" height="21" rx="6" fill="var(--text)" />
          <text x="33" y="14" style={{ fill: 'var(--panel)' }} textAnchor="middle">
            {label}
          </text>
        </g>
        {curves.map((c, i) => (
          <circle
            key={c.name}
            cx={cursorX}
            cy={y(c.data[index])}
            r={i === 0 ? 5 : 4}
            fill={c.color}
            stroke="var(--panel)"
            strokeWidth="2"
          />
        ))}
      </svg>
    </div>
  )
}
