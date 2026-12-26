import { useId } from 'react'

interface PackVisualProps {
  series: number
  parallel: number
  soc: number
  en: boolean
}

const green = '#6cebd0'
const amber = '#ffc16c'

/** Continuous buses connect the parallel strings. Dots indicate omitted
 * series cells or whole strings without adding fictitious branches. */
export function PackVisual({ series, parallel, soc, en }: PackVisualProps) {
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `pack-${prefix}-${name}`
  const paint = (name: string) => `url(#${id(name)})`
  const skipS = series > 4
  const skipP = parallel > 3
  const columns = skipS ? 3 : series
  const rows = skipP ? [83, 163, 270] : [[], [171], [108, 239], [83, 175, 267]][parallel]
  const first = rows[0]
  const last = rows[rows.length - 1]
  const terminalY = rows.length === 3 ? rows[1] : (first + last) / 2
  const width = columns === 1 ? 239 : columns === 2 ? 177 : columns === 3 ? 124 : 94
  const height = Math.round(Math.min(width * 0.68, parallel === 1 ? 96 : parallel === 2 ? 74 : 55))
  const gap = columns === 2 ? 44 : columns === 3 && !skipS ? 32 : 20
  const extra = skipS ? 39 : 0
  const left = 355 - (width * columns + gap * (columns - 1) + extra) / 2
  const centers = Array.from(
    { length: columns },
    (_, i) => left + width / 2 + i * (width + gap) + (i === 2 ? extra : 0),
  )
  const chamber = width - 54
  const level = Math.min(1, Math.max(0, soc))
  const tickCount = Math.max(3, Math.round(chamber / 14))
  const rails = [96, 614]
  const omissionX = skipS ? (centers[1] + centers[2]) / 2 : 0
  const wire = skipS
    ? `M${rails[0]} 0H${omissionX - 19} M${omissionX + 19} 0H${rails[1]}`
    : `M${rails[0]} 0H${rails[1]}`
  const mid = (first + last) / 2
  const labelY = first - height / 2 - (parallel === 1 ? 35 : 26)
  const bracketTop = rows.length === 1 ? mid - 65 : first
  const bracketBottom = rows.length === 1 ? mid + 65 : last
  const label = en
    ? `${series} ${series === 1 ? 'cell' : 'cells'} per series string, ${parallel} ${parallel === 1 ? 'string' : 'parallel strings'}`
    : `每支路串联 ${series} 节电芯，${parallel} 条支路并联`

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 660 320"
      style={{ display: 'block', width: '100%', height: 'auto' }}
      role="img"
      aria-label={label}
      fontFamily="inherit"
      textAnchor="middle"
    >
      <title>{label}</title>
      <defs>
        <linearGradient id={id('shell')} x2="0" y2="1">
          <stop stopColor="#cfebff" />
          <stop offset=".07" stopColor="#779fb9" />
          <stop offset=".18" stopColor="#385570" />
          <stop offset=".48" stopColor="#213a54" />
          <stop offset=".82" stopColor="#132740" />
          <stop offset=".95" stopColor="#42617c" />
          <stop offset="1" stopColor="#233f58" />
        </linearGradient>
        <linearGradient id={id('steel')} x2="0" y2="1">
          <stop stopColor="#587590" />
          <stop offset=".18" stopColor="#deeefa" />
          <stop offset=".36" stopColor="#88aecb" />
          <stop offset=".72" stopColor="#37556f" />
          <stop offset="1" stopColor="#96b6cb" />
        </linearGradient>
        <linearGradient id={id('copper')} x2="0" y2="1">
          <stop stopColor="#b47544" />
          <stop offset=".22" stopColor="#fff1bc" />
          <stop offset=".49" stopColor="#efa555" />
          <stop offset=".82" stopColor="#894627" />
          <stop offset="1" stopColor="#ffbf75" />
        </linearGradient>
        <linearGradient id={id('fill')} x2="0" y2="1">
          <stop stopColor="#a9ffde" />
          <stop offset=".13" stopColor="#5ff6cc" />
          <stop offset=".48" stopColor="#2ccda6" />
          <stop offset=".91" stopColor="#098375" />
          <stop offset="1" stopColor="#48e7b0" />
        </linearGradient>
        <clipPath id={id('window')}>
          <rect x={-chamber / 2} y={-height / 2 + 9} width={chamber} height={height - 18} rx="3" />
        </clipPath>
        <g id={id('cell')}>
          <rect
            x={-width / 2}
            y={-height / 2 + 6}
            width="12"
            height={height - 12}
            rx="3"
            fill={paint('steel')}
            stroke="#a5cbe1"
          />
          <rect
            x={width / 2 - 12}
            y={-height * 0.24}
            width="12"
            height={height * 0.48}
            rx="3"
            fill={paint('copper')}
            stroke="#ffd793"
          />
          <rect
            x={-width / 2 + 4}
            y={-height / 2}
            width={width - 10}
            height={height}
            rx="7"
            fill={paint('shell')}
            stroke="#accee3"
            strokeWidth="1.5"
          />
          <rect
            x={width / 2 - 10}
            y={-height / 2 + 1}
            width="5"
            height={height - 2}
            rx="2.5"
            fill={paint('copper')}
          />
          <rect
            x={-chamber / 2 - 2}
            y={-height / 2 + 7}
            width={chamber + 4}
            height={height - 14}
            rx="5"
            fill="#081c2d"
            stroke="#749bb2"
          />
          <g clipPath={paint('window')}>
            <rect
              x={-chamber / 2}
              y={-height / 2 + 9}
              width={chamber * level}
              height={height - 18}
              fill={paint('fill')}
            />
            {Array.from({ length: tickCount - 1 }, (_, i) => (
              <path
                key={i}
                d={`M${chamber * ((i + 1) / tickCount - 0.5)} ${-height / 2 + 9}v${height - 18}`}
                stroke="#0b2837"
                opacity=".65"
                strokeWidth="1.8"
              />
            ))}
            <path
              d={`M${-chamber / 2} ${-height / 2 + 11}h${chamber}`}
              stroke="#e0ffff"
              opacity=".25"
              strokeWidth="3"
            />
          </g>
          <path
            d={`M${-width / 2 + 10} 0h10`}
            stroke={green}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d={`M${width / 2 - 22} 0h9m-4.5 -4.5v9`}
            stroke={amber}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
        <g id={id('ellipsis')} fill="#c1dbed">
          {[-10, 0, 10].map((x) => (
            <circle key={x} cx={x} r="3" />
          ))}
        </g>
      </defs>

      <g fill="none" stroke="#90adc4" strokeWidth="1.4">
        <path d={`M${left} ${labelY + 9}v-9H283M427 ${labelY}H${710 - left}v9`} />
        <path d={`M51 ${bracketTop}H40V${mid - 32}M40 ${mid + 32}V${bracketBottom}H51`} />
      </g>
      <g fontSize="22" fontWeight="600" fill="#e5f4ff">
        <text x="355" y={labelY + 7}>
          {series === 1 ? (en ? 'Cell' : '单节') : en ? 'Series' : '串联'}{' '}
          <tspan fill={amber}>
            N
            <tspan dy="5" fontSize="16">
              s
            </tspan>
            {series === 1 && <tspan dy="-5"> = 1</tspan>}
          </tspan>
        </text>
        <text x="40" y={mid - 6} fontSize={en ? 19 : 22}>
          {parallel === 1 ? (en ? 'String' : '单路') : en ? 'Parallel' : '并联'}
        </text>
        <text x="40" y={mid + 20} fill={green}>
          N
          <tspan dy="5" fontSize="16">
            p
          </tspan>
          {parallel === 1 && <tspan dy="-5"> = 1</tspan>}
        </text>
      </g>

      {rails.map((x, i) => (
        <g key={x} fill="none" strokeLinecap="round">
          <path d={`M${x} ${first}V${last}`} stroke={i ? '#855432' : '#24645f'} strokeWidth="8" />
          <path d={`M${x} ${first}V${last}`} stroke={i ? amber : green} strokeWidth="3" />
        </g>
      ))}
      {rows.map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <path d={wire} stroke="#526e89" strokeWidth="7" />
          <path d={wire} transform="translate(0 -1)" stroke="#d9eafa" strokeWidth="2.5" />
          {rails.map((x, i) => (
            <circle
              key={x}
              cx={x}
              r="5.5"
              fill={i ? amber : green}
              stroke="#193449"
              strokeWidth="2"
            />
          ))}
          {centers.map((x) => (
            <use key={x} href={`#${id('cell')}`} x={x} />
          ))}
          {skipS && <use href={`#${id('ellipsis')}`} x={omissionX} />}
        </g>
      ))}
      {skipP &&
        centers.map((x) => (
          <use key={x} href={`#${id('ellipsis')}`} transform={`translate(${x} 216.5) rotate(90)`} />
        ))}
      {rails.map((x, i) => (
        <g key={x} transform={`translate(${x} ${terminalY})`} stroke={i ? amber : green}>
          <circle r="18" fill={i ? '#492f22' : '#103d41'} strokeWidth="2.5" />
          <path d={i ? 'M-8 0H8M0 -8V8' : 'M-8 0H8'} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  )
}
