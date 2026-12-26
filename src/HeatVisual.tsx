import { useId, useMemo } from 'react'
import './heat-visual.css'

type Paint = (name: string) => string
type HeatProps = { en: boolean; heatW: number; lossW: number; riseK: number; playing: boolean }

const amber = '#ffc564'
const cyan = '#65e9e8'
const muted = '#a4b9cf'
const metal = {
  copper: ['#7b3928', '#d47949', '#ffdcaa', '#df8758', '#91402b', '#f9bc87', '#6e321c'],
  silver: ['#506682', '#a8c5df', '#f0fcff', '#b8cee2', '#637f9b', '#d6eef9', '#48607a'],
  seal: ['#09152a', '#304861', '#6783a0', '#263952', '#152135', '#395273', '#09192d'],
  lid: ['#7a95ae', '#bdd4e7', '#ebfaff', '#aac5d8', '#809ab3', '#aac2d9', '#607d99'],
  side: ['#416794', '#25456d', '#203e65', '#152e52', '#103258', '#4b729a'],
  rim: ['#1a3962', '#608fbc', '#a2d0f9', '#4473a3', '#2b5882', '#234b74', '#143658'],
}

function Materials({ prefix }: { prefix: string }) {
  return (
    <defs>
      {Object.entries(metal).map(([name, colors]) => (
        <linearGradient id={prefix + name} key={name} x2="1" y2={name === 'lid' ? '.27' : '0'}>
          {colors.map((color, i) => (
            <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      ))}
      {Object.entries({ shadow: '#020915', source: amber, ambient: cyan }).map(([key, color]) => (
        <radialGradient key={key} id={prefix + key}>
          <stop stopColor={color} />
          <stop offset=".54" stopColor={color} stopOpacity=".45" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      ))}
      <linearGradient id={prefix + 'case'} x2=".16" y2="1">
        <stop stopColor="#204269" />
        <stop offset=".05" stopColor="#4379ac" />
        <stop offset=".21" stopColor="#34618e" />
        <stop offset=".8" stopColor="#244c78" />
        <stop offset=".96" stopColor="#274f7b" />
        <stop offset="1" stopColor="#14375e" />
      </linearGradient>
      <linearGradient id={prefix + 'divide'} gradientUnits="userSpaceOnUse" x1="12" x2="648">
        <stop stopColor="#82bee8" stopOpacity="0" />
        <stop offset=".19" stopColor="#82bee8" stopOpacity=".5" />
        <stop offset=".81" stopColor="#82bee8" stopOpacity=".5" />
        <stop offset="1" stopColor="#82bee8" stopOpacity="0" />
      </linearGradient>
    </defs>
  )
}

function Terminal({ p, positive }: { p: Paint; positive: boolean }) {
  const color = positive ? '#c7dff0' : '#f8ba8c'
  return (
    <g transform={positive ? 'translate(393 41)' : 'translate(275 41)'}>
      <ellipse cx="4" cy="2" rx="38" ry="10" fill={p('shadow')} opacity=".65" />
      <path d="M-26 -4 V0 A26 8 0 0 0 26 0 V-4" fill={p('seal')} stroke="#223956" />
      <ellipse cy="-4" rx="26" ry="7.5" fill="#26415a" stroke="#7594b2" />
      <path d="M-20 -11 V-5 A20 6 0 0 0 20 -5 V-11" fill={p('silver')} stroke="#6a83a1" />
      <ellipse cy="-11" rx="20" ry="6" fill="#b2c6d6" stroke="#e7f9ff" />
      <path
        d="M-15 -24 V-11 A15 5 0 0 0 15 -11 V-24"
        fill={p(positive ? 'silver' : 'copper')}
        stroke="#374c61"
        strokeWidth=".7"
      />
      <path d="M-15 -17 A15 5 0 0 0 15 -17" fill="none" stroke="#152942" strokeOpacity=".35" />
      <ellipse cy="-24" rx="15" ry="5.5" fill={color} stroke="#f7f9f4" />
      <ellipse cy="-24" rx="7.5" ry="2.8" fill={p('seal')} stroke="#fff" strokeOpacity=".65" />
      <ellipse cy="-23" rx="6.2" ry="2.1" fill="#14273b" />
    </g>
  )
}

// The blue case is invariant. One temperature rise represents the entire thermal mass.
function Housing({ p }: { p: Paint }) {
  return (
    <>
      <ellipse cx="332" cy="221" rx="172" ry="23" opacity=".83" fill={p('shadow')} />
      <path
        d="M222 56 H403 L451 34 V191 Q451 198 445 201 L407 222 Q403 225 396 225 H228 Q217 225 217 214 V60Z"
        fill={p('side')}
        stroke="#668cb2"
      />
      <path d="M414 72 L444 55 V194 L414 211Z" fill="#17365d" stroke="#4c7095" strokeWidth=".8" />
      <path d="M440 58 V192 L415 206 V212 L445 195 V55Z" fill="#668eb7" opacity=".36" />
      <path d="M418 70 L440 58 V67 L418 114Z" fill="#84b4e4" opacity=".16" />
      <rect x="217" y="55" width="192" height="170" rx="10" fill={p('case')} stroke="#689abd" />
      <path d="M217 64 V214 Q217 225 228 225 V64Z" fill={p('rim')} />
      <path d="M400 63 V225 Q406 223 410 220 V60Z" fill={p('rim')} />
      <path d="M224 66 H403 L446 42 V51 L403 76 H224Z" fill="#0d253f" opacity=".47" />
      <rect
        x="233"
        y="80"
        width="162"
        height="132"
        rx="7"
        stroke="#9dccf1"
        strokeOpacity=".22"
        fill="#16365e"
        fillOpacity=".35"
      />
      <path d="M234 203 V89 Q234 81 241 81 H388" stroke="#183b60" strokeWidth="2" fill="none" />
      <path
        d="M217 49 V61 Q217 66 224 66 H402 Q406 66 411 63 L448 43 Q452 41 452 37 V31 L413 49Z"
        fill={p('silver')}
        stroke="#a7c4e2"
      />
      <path
        d="M217 51 V58 Q217 63 224 63 H403 Q406 63 409 61 L449 39 Q452 38 452 34 V31"
        fill="none"
        stroke="#536b84"
        strokeWidth="1.5"
      />
      <path
        d="M219 48 L255 29 Q259 27 267 27 H445 Q456 28 450 33 L411 54 Q407 57 401 57 H226 Q213 56 219 48Z"
        fill={p('lid')}
        stroke="#e3f4ff"
        strokeWidth="1.5"
      />
      <path d="M226 50 L262 31 H444 L406 53 H226Z" fill="none" stroke="#66849b" />
      <g transform="matrix(1 0 -.83 .65 334 42)">
        <rect
          x="-25"
          y="-10"
          width="50"
          height="20"
          rx="8"
          stroke="#edf8ff"
          strokeWidth="2"
          fill="#4a647d"
        />
        <rect x="-23" y="-7" width="46" height="14" rx="7" fill={p('silver')} />
        <path d="M-18 -4L18 4 M-18 4L18 -4" fill="none" stroke="#3e596e" strokeWidth="1.5" />
      </g>
      <Terminal p={p} positive={false} />
      <Terminal p={p} positive />
    </>
  )
}

// Preserve small, nonzero powers without forcing the readout to expand.
function reading(value: number) {
  if (value === 0) return '0'
  if (Math.abs(value) < 0.001 || Math.abs(value) >= 10000) {
    const [a, b] = value.toExponential(2).split('e')
    return (
      String(Number(a)) +
      '×10' +
      String(Number(b))
        .split('')
        .map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]))
        .join('')
    )
  }
  return String(Number(value.toPrecision(4)))
}

function Flows({ p, heatW, lossW }: { p: Paint; heatW: number; lossW: number }) {
  const source = heatW > 0
  const sink = lossW > 0
  // Brightness indicates the fraction of generated power currently leaving the cell.
  const fraction = sink ? lossW / Math.max(heatW, lossW) : 0
  const resistor = 'M31 157 H48 L56 141 L69 173 L82 141 L95 173 L108 141 L116 157 H195'
  const paths = [
    'M457 157 H481 C522 157 526 133 570 133 H607',
    'M457 157 H625',
    'M457 157 H481 C522 157 526 181 570 181 H607',
  ]
  return (
    <>
      <g
        fill={source ? amber : muted}
        stroke={source ? amber : muted}
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={source ? 1 : 0.55}
      >
        {source && (
          <ellipse
            cx="102"
            cy="157"
            rx="109"
            ry="53"
            fill={p('source')}
            opacity=".22"
            stroke="none"
          />
        )}
        <path d={resistor} strokeWidth="9" strokeOpacity=".1" fill="none" />
        <path d={resistor} strokeWidth="3.2" fill="none" />
        <circle cx="31" cy="157" r="6" fill="#1d293c" strokeWidth="2.7" />
        {source && (
          <>
            <path d="M188 148 L211 157 L188 166 L193 157Z" stroke="none" />
            <path
              d="M119 157 H189"
              stroke="#fff1c0"
              strokeWidth="5"
              fill="none"
              className="es-heat__flow"
            />
          </>
        )}
      </g>
      <g
        fill={sink ? cyan : muted}
        stroke={sink ? cyan : muted}
        strokeLinecap="round"
        opacity={sink ? 0.55 + 0.45 * fraction : 0.55}
      >
        {sink && (
          <ellipse
            cx="547"
            cy="157"
            rx="106"
            ry="54"
            fill={p('ambient')}
            opacity=".21"
            stroke="none"
          />
        )}
        {paths.map((d, i) => (
          <g key={i} opacity={i === 1 ? 1 : 0.73}>
            <path d={d} fill="none" strokeWidth="8" strokeOpacity=".1" />
            <path d={d} fill="none" strokeWidth={i === 1 ? 3 : 2} />
            {sink && (
              <>
                <path
                  d="M-3 -7 L16 0 L-3 7 L1 0Z"
                  stroke="none"
                  transform={'translate(' + (i === 1 ? 625 : 607) + ' ' + (133 + i * 24) + ')'}
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#dcffff"
                  strokeWidth={i === 1 ? 5 : 4}
                  className="es-heat__flow"
                />
              </>
            )}
          </g>
        ))}
      </g>
    </>
  )
}

export function HeatVisual({ en, heatW, lossW, riseK, playing }: HeatProps) {
  const prefix = 'es-heat-' + useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-'
  const shell = useMemo(() => {
    const p = (name: string) => 'url(#' + prefix + name + ')'
    return (
      <>
        <Materials prefix={prefix} />
        <Housing p={p} />
      </>
    )
  }, [prefix])
  const p = (name: string) => 'url(#' + prefix + name + ')'
  const delta = heatW - lossW
  const net = Math.abs(delta) <= Number.EPSILON * 8 * Math.max(heatW, lossW) ? 0 : delta
  const input = reading(heatW) + ' W'
  // Near equilibrium, rounded heat flows may coincide while the difference is still measurable.
  const loss = reading(lossW) + ' W'
  const output = (net !== 0 && loss === input ? '≈' : '') + loss
  const rate = (net < 0 ? '−' : net > 0 ? '+' : '') + reading(Math.abs(net)) + ' W'
  const rise = reading(riseK) + ' K'
  const title = en ? 'Lumped cell heat balance' : '均温电芯热平衡'
  const left = en ? 'Joule heating' : '内部欧姆产热'
  const right = en ? 'To ambient' : '向环境散热'
  const stored = en ? 'Net storage rate' : '净储热速率'
  const label = [
    title,
    left + ' ' + input,
    right + ' ' + output,
    (en ? 'Rise above ambient ' : '相对环境温升 ') + rise,
    stored + ' ' + rate,
  ].join(en ? ', ' : '，')
  return (
    <svg
      className="es-heat"
      role="img"
      aria-label={label}
      data-playing={playing}
      viewBox="0 0 660 320"
      textAnchor="middle"
      fill="#ecf6ff"
    >
      {shell}
      <Flows p={p} heatW={heatW} lossW={lossW} />
      <g className="es-heat__label">
        <text x="111" y="64">
          {left}
        </text>
        <text x="551" y="64">
          {right}
        </text>
        <text x="314" y="117" fill="#c8e7ff">
          {en ? 'Rise ΔT' : '温升 ΔT'}
        </text>
        <text x="314" y="194" fill="#d1e8fc">
          {en ? 'Lumped cell' : '均温电芯'}
        </text>
      </g>
      <g className="es-heat__value">
        <text
          x="111"
          y="102"
          fontSize={Math.min(28, 280 / input.length)}
          fill={heatW > 0 ? amber : muted}
        >
          {input}
        </text>
        <text
          x="551"
          y="102"
          fontSize={Math.min(28, 278 / output.length)}
          fill={lossW > 0 ? cyan : muted}
        >
          {output}
        </text>
        <text x="314" y="158" fontSize={Math.min(32, 235 / rise.length)} fill="#fff">
          {rise}
        </text>
      </g>
      <path d="M12 244 H648" stroke={p('divide')} strokeWidth="1.5" />
      <g className="es-heat__equation">
        <text x="58" y="291">
          C
          <tspan dy="5" fontSize="20">
            θ
          </tspan>
        </text>
        <text x="132" y="274" fontSize="24">
          d(ΔT)
        </text>
        <path d="M91 281 H173" stroke="#d4e9fb" strokeWidth="1.7" />
        <text x="132" y="306" fontSize="24">
          dt
        </text>
        <text x="200" y="291">
          =
        </text>
        <text x="263" y="291" fill={amber}>
          I²R
        </text>
        <text x="315" y="291">
          −
        </text>
        <text x="376" y="291" fill={cyan}>
          GΔT
        </text>
      </g>
      <path d="M442 258 V305" stroke="#91bde2" strokeOpacity=".45" />
      <text x="548" y="269" className="es-heat__label" fill="#c7dcf1">
        {stored}
      </text>
      <g className="es-heat__value">
        <text x="548" y="306" fontSize={Math.min(28, 288 / rate.length)}>
          {rate}
        </text>
      </g>
    </svg>
  )
}
