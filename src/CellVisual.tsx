import { useId, useMemo } from 'react'
import './cell-visual.css'

type Finish = (key: string) => string
const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')'

// One oblique projection throughout: 46 units to the right, 25 units up.
const metal = {
  copper: ['#71351e', '#da804b', '#ffd3a1', '#a84e2a', '#e89c67', '#743012'],
  foil: ['#485873', '#bfd3e7', '#f5fcff', '#839cb9', '#547088', '#bcd8eb'],
  collar: ['#17253a', '#657f9b', '#d5ecfb', '#748ea7', '#2c425c', '#0a192e'],
  graphite: ['#546f88', '#2b425d', '#162638', '#374f67'],
  graphiteEdge: ['#647f97', '#b1c8db', '#496883', '#7694ad'],
  porous: ['#86bdd7', '#cfecfb', '#719fc2', '#427198', '#c9eafa'],
  violet: ['#383765', '#8387e6', '#615bb2', '#252c59'],
  brushedCu: ['#8c4527', '#a0512c', '#dc9e6a', '#b56b42', '#874929'],
  brushedAl: ['#4d6985', '#aec9dd', '#d4e5f2', '#92acc8', '#607f99'],
}
const spheres = {
  lithium: ['#f2fff1', '#80ffe4', '#11caa7', '#037369'],
  oxygen: ['#ffffff', '#dddffe', '#9295df', '#484592'],
  oxide: ['#eef9ff', '#9daaff', '#676ace', '#25295f'],
  carbon: ['#d2ebfa', '#7391ad', '#375574', '#15283e'],
}
function Finishes({ id, p }: { id: string; p: Finish }) {
  return (
    <defs>
      {Object.entries(metal).map(([name, stops]) => (
        <linearGradient
          id={id + name}
          key={name}
          x2="1"
          y2={name === 'graphite' ? '.42' : name.startsWith('brushed') ? '.27' : '0'}
        >
          {stops.map((color, i) => (
            <stop key={color + i} offset={i / (stops.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      ))}
      {Object.entries(spheres).map(([name, stops]) => (
        <radialGradient key={name} id={id + name} cx=".35" cy=".25" r=".8">
          {stops.map((color, i) => (
            <stop key={color} offset={[0, 0.29, 0.66, 1][i]} stopColor={color} />
          ))}
        </radialGradient>
      ))}
      {Object.entries({
        mintGlow: '#20ffd2',
        sunGlow: '#ffb543',
        blueGlow: '#729bff',
        shade: '#010c1a',
      }).map(([name, color]) => (
        <radialGradient key={name} id={id + name}>
          <stop stopColor={color} />
          <stop offset=".46" stopColor={color} stopOpacity=".34" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      ))}
      <linearGradient id={id + 'fluid'} x2=".1" y2="1">
        <stop stopColor="#17405b" stopOpacity=".7" />
        <stop offset=".42" stopColor="#0b324a" stopOpacity=".77" />
        <stop offset=".95" stopColor="#165672" stopOpacity=".64" />
        <stop offset="1" stopColor="#2889a4" stopOpacity=".75" />
      </linearGradient>
      <linearGradient id={id + 'glass'} x2=".15" y2="1">
        <stop stopColor="#d6f4ff" stopOpacity=".27" />
        <stop offset=".08" stopColor="#cfeaff" stopOpacity=".05" />
        <stop offset=".35" stopColor="#3f6591" stopOpacity=".015" />
        <stop offset=".86" stopColor="#7ebeeb" stopOpacity=".025" />
        <stop offset="1" stopColor="#79bdff" stopOpacity=".17" />
      </linearGradient>
      <linearGradient id={id + 'rim'} x2="1" y2=".35">
        <stop stopColor="#e1f8ff" />
        <stop offset=".18" stopColor="#6989a7" />
        <stop offset=".36" stopColor="#a0cbe6" />
        <stop offset=".61" stopColor="#547f9f" />
        <stop offset=".81" stopColor="#84b2cf" />
        <stop offset="1" stopColor="#c8e6f9" />
      </linearGradient>
      <linearGradient id={id + 'membrane'} x2=".9" y2=".16">
        <stop stopColor="#d0f1ff" stopOpacity=".65" />
        <stop offset=".22" stopColor="#538baf" stopOpacity=".5" />
        <stop offset=".78" stopColor="#46799d" stopOpacity=".52" />
        <stop offset="1" stopColor="#95c9e6" stopOpacity=".65" />
      </linearGradient>
      <linearGradient id={id + 'polish'} x2="0" y2="1">
        <stop stopColor="white" stopOpacity=".6" />
        <stop offset=".12" stopColor="white" stopOpacity=".05" />
        <stop offset=".65" stopColor="white" stopOpacity=".12" />
        <stop offset="1" stopColor="white" stopOpacity=".5" />
      </linearGradient>
      <pattern id={id + 'holes'} width="7" height="8" patternUnits="userSpaceOnUse">
        <path d="M0 1.5H7M0 5.5H7" stroke="#a9dbf1" strokeWidth=".55" opacity=".48" />
        <circle cx="1.7" cy="2.7" r="1.2" fill="#183b5c" />
        <circle cx="5.2" cy="6.7" r="1.2" fill="#183b5c" />
      </pattern>
      <linearGradient id={id + 'ionPath'} x2="1" y2="0">
        <stop stopColor="#5bfad8" stopOpacity=".08" />
        <stop offset=".21" stopColor="#5bfad8" stopOpacity=".8" />
        <stop offset=".69" stopColor="#a2fff0" />
        <stop offset="1" stopColor="#52ffdc" />
      </linearGradient>
      <linearGradient id={id + 'lens'} x2="0" y2="1">
        <stop stopColor="#daf6ff" stopOpacity=".36" />
        <stop offset=".3" stopColor="#9ad7ff" stopOpacity=".12" />
        <stop offset=".6" stopColor="#225782" stopOpacity="0" />
        <stop offset=".86" stopColor="#6ae4ff" stopOpacity=".11" />
        <stop offset="1" stopColor="#d6f5ff" stopOpacity=".5" />
      </linearGradient>
      <pattern id={id + 'grain'} patternUnits="userSpaceOnUse" width="3.2" height="5.2">
        <path d="M.6 0V5.2M2 0V5.2" stroke="#15273d" strokeOpacity=".29" strokeWidth=".3" />
        <path d="M1.3 0V5.2" stroke="white" strokeOpacity=".45" strokeWidth=".45" />
      </pattern>
      <pattern
        id={id + 'hex'}
        patternUnits="userSpaceOnUse"
        patternTransform="matrix(1 0 .72 1 0 0)"
        width="27"
        height="15.588"
      >
        <path
          d="M0 0H9L13.5 7.794L9 15.588H0M13.5 7.794H22.5L27 0M22.5 7.794L27 15.588"
          stroke="#adcae1"
          strokeWidth="1.3"
          fill="none"
        />
        {[
          [0.5, 0.5],
          [9, 0.5],
          [13.5, 7.794],
          [22.5, 7.794],
          [9, 15],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.2" fill={p('carbon')} />
        ))}
      </pattern>
      <g id={id + 'ion'}>
        <circle r="14" fill={p('mintGlow')} opacity=".5" />
        <circle cy="1" r="6.7" fill="#041a24" opacity=".8" />
        <circle r="6.1" fill={p('lithium')} stroke="#68f2d7" strokeWidth=".6" />
        <ellipse
          cx="-2"
          cy="-2.6"
          rx="2.1"
          ry="1"
          fill="#f0fff9"
          opacity=".83"
          transform="rotate(-18)"
        />
      </g>
      <g id={id + 'crystal'} strokeLinejoin="round">
        <path d="M-13 0L-3-10L13 0L3 10Z" fill="#2f356e" stroke="#b8b5f8" strokeWidth=".85" />
        <path d="M-13 0L-3-10L4-2Z" fill="#ccd6ff" opacity=".72" />
        <path d="M-3-10L13 0L4-2Z" fill="#9197ff" opacity=".56" />
        <path d="M-13 0L4-2L3 10Z" fill="#6c66cf" opacity=".68" />
        <path d="M4-2L13 0L3 10Z" fill="#2a3179" />
        <path
          d="M-13 0L4-2L13 0M-3-10L4-2L3 10"
          stroke="#c6c7ff"
          opacity=".62"
          strokeWidth=".8"
          fill="none"
        />
        <circle r="4.1" fill={p('oxide')} stroke="#bac5ff" strokeWidth=".5" />
        {[
          [-3, -10],
          [3, 10],
          [-13, 0],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.7" fill={p('oxygen')} />
        ))}
      </g>
    </defs>
  )
}

function CaseBack({ p }: { p: Finish }) {
  return (
    <g strokeLinejoin="round">
      <ellipse cx="328" cy="254" rx="322" ry="32" fill={p('shade')} />
      <path d="M47 258H566L613 233H93Z" fill="#041122" stroke="#223d5b" strokeWidth="4" />
      <rect
        x="93"
        y="72"
        width="520"
        height="162"
        rx="6"
        fill="#132b44"
        fillOpacity=".66"
        stroke="#7eabca"
        strokeWidth="1.3"
      />
      <path d="M47 97L93 72V234L47 259Z" fill={p('glass')} stroke="#6996b9" />
      <path d="M47 97L93 72H613L567 97V259H47Z" fill={p('fluid')} />
      <path
        d="M47 97H567L613 72H93Z"
        fill="#447a9d"
        fillOpacity=".2"
        stroke="#9bd5ec"
        strokeOpacity=".35"
      />
      <path
        d="M47 259V254H567L613 229V234L567 259Z"
        fill="#6397b6"
        fillOpacity=".6"
        stroke="#a7cadf"
        strokeOpacity=".48"
      />
      <ellipse cx="155" cy="180" rx="121" ry="123" fill={p('shade')} opacity=".8" />
      <ellipse cx="497" cy="162" rx="138" ry="112" fill={p('blueGlow')} opacity=".32" />
      <ellipse cx="329" cy="163" rx="110" ry="120" fill={p('mintGlow')} opacity=".12" />
      {seq(70).map((i) => (
        <circle
          key={i}
          cx={221 + ((i * 37) % 208)}
          cy={84 + ((i * 67) % 164)}
          r={0.45 + (i % 4) * 0.23}
          fill="#88dbe6"
          opacity={0.14 + (i % 5) * 0.074}
        />
      ))}
    </g>
  )
}

function Collector({ p, negative }: { p: Finish; negative: boolean }) {
  const x = negative ? 64 : 540,
    light = negative ? '#ffcd9e' : '#d7edff'
  return (
    <g transform={at(x, 98)} strokeLinejoin="round">
      <path d="M0 0L46-25H56V130L10 155H0Z" fill={negative ? '#9d5733' : '#697f99'} />
      <path
        d="M10 0L56-25V130L10 155Z"
        fill={p(negative ? 'brushedCu' : 'brushedAl')}
        stroke={light}
        strokeWidth=".7"
      />
      <path d="M10 0L56-25V130L10 155Z" fill={p('polish')} />
      <path d="M10 0L56-25V130L10 155Z" fill={p('grain')} opacity=".6" />
      <path d="M10 112L56 46V58L10 124Z" fill="white" opacity=".12" />
      <path d="M0 0L46-25H56L10 0Z" fill={light} />
      <path
        d="M0 0H10V155H0Z"
        fill={p(negative ? 'copper' : 'foil')}
        stroke={light}
        strokeWidth=".68"
      />
      <path d="M2 2V151M9 2V151" stroke={light} strokeWidth=".65" opacity=".72" />
    </g>
  )
}

function Electrode({ p, id, left, soc }: { p: Finish; id: string; left: boolean; soc: number }) {
  const amount = left ? soc : 1 - soc
  // There are twenty illustrative exchange sites, paired across the cell.
  // The fractional site cross-fades instead of adding a whole ion at a threshold.
  const pitch = left ? 34 + 1.4 * amount : 34 + 0.55 * amount
  return (
    <g data-electrode={left ? 'graphite' : 'oxide'}>
      {seq(5)
        .reverse()
        .map((row) => {
          const y = 176 + (row - 2) * pitch
          return (
            <g key={row} transform={at(left ? 74 : 407, y)}>
              {left ? (
                <g strokeLinejoin="round">
                  <path
                    d="M0 0H133L179-25V-20L133 5H0Z"
                    fill="#172a41"
                    stroke="#91b4cd"
                    strokeWidth=".65"
                  />
                  <path
                    d="M0 0L46-25H179L133 0Z"
                    fill={p('graphite')}
                    stroke="#acc5da"
                    strokeWidth=".7"
                  />
                  <g transform="matrix(1 0 -1 .54348 46 -25)">
                    <rect width="133" height="46" fill={p('hex')} opacity=".82" />
                  </g>
                  <path
                    d="M0 1H133L179-24"
                    fill="none"
                    stroke={p('graphiteEdge')}
                    strokeWidth="2"
                  />
                  <path d="M0 3.6H133L179-21.4" fill="none" stroke="#5f839f" strokeWidth=".72" />
                  {seq(8).map((i) => (
                    <circle key={i} cx={5 + i * 17.5} cy="1.8" r="2.8" fill={p('carbon')} />
                  ))}
                </g>
              ) : (
                <g>
                  <ellipse cx="67" cy="3" rx="89" ry="14" fill={p('shade')} opacity=".63" />
                  <path d="M0 0L40-21H173L131 0Z" fill={p('violet')} opacity=".72" />
                  {[2, 1, 0].map((depth) => (
                    <g
                      key={depth}
                      transform={at(depth * 16, -depth * 8.69) + ' scale(1 .85)'}
                      opacity={1 - depth * 0.28}
                    >
                      {seq(5).map((i) => (
                        <use key={i} href={'#' + id + 'crystal'} x={13 + i * 26} />
                      ))}
                      <circle cx="130" r="2.7" fill={p('oxygen')} />
                    </g>
                  ))}
                </g>
              )}
              {row !== 0 &&
                seq(5).map((col) => {
                  const rank = (((row - 1) * 5 + col) * 7 + 3) % 20
                  const fill = Math.max(0, Math.min(1, 20 * soc - rank))
                  const opacity = left ? fill : 1 - fill
                  if (opacity === 0) return null
                  const x = 16 + col * 26 + (row % 2) * 5
                  const z = (row + col) % 2
                  return (
                    <g key={col} transform={at(x, -15 - z * 3.2)} opacity={opacity}>
                      <circle cy="1.5" r="11" fill={p('shade')} />
                      <ellipse cy="6" rx="9" ry="3.4" fill={p('shade')} />
                      <use href={'#' + id + 'ion'} />
                    </g>
                  )
                })}
            </g>
          )
        })}
    </g>
  )
}
function Membrane({ p }: { p: Finish }) {
  return (
    <g strokeLinejoin="round">
      <path d="M300 97L346 72H359V234L313 259H300Z" fill="#b7dbfa" fillOpacity=".1" />
      <g transform="matrix(1 -.54348 0 1 313 97)">
        <rect width="46" height="161" fill={p('membrane')} stroke="#adcee5" strokeWidth="1" />
        <rect width="46" height="161" fill={p('holes')} />
        <path d="M3 0V161M44 0V161" stroke="#d6ecfa" strokeOpacity=".52" />
      </g>
      <rect x="300" y="97" width="13" height="161" fill={p('porous')} opacity=".9" />
      <path d="M300 97H313L359 72H346Z" fill="#caddf1" stroke="#d9efff" strokeWidth=".6" />
      <path d="M300 97V258 M313 97V258" stroke="#ceeafa" strokeWidth=".8" />
      {seq(35).map((i) => (
        <path
          key={i}
          d="M302 0H311"
          transform={at(0, 100 + i * 4.5)}
          stroke="#e3f7ff"
          opacity=".52"
        />
      ))}
    </g>
  )
}
function Cover({ p }: { p: Finish }) {
  return (
    <g strokeLinejoin="round">
      <path
        d="M567 97L613 72V229Q613 234 606 238L565 260Z"
        fill={p('glass')}
        stroke="#9fc6e4"
        strokeWidth="1"
      />
      <rect
        x="47"
        y="97"
        width="520"
        height="162"
        rx="5"
        fill={p('glass')}
        stroke={p('rim')}
        strokeWidth="1.45"
      />
      <rect
        x="51"
        y="101"
        width="512"
        height="154"
        rx="3"
        fill="none"
        stroke="#a8d9ed"
        strokeOpacity=".45"
      />
      <path
        d="M52 97L96 73H611L564 97Z"
        fill="#b3e6fa"
        fillOpacity=".08"
        stroke={p('rim')}
        strokeWidth="1.1"
      />
      <path
        d="M57 101H119L64 255H52V119ZM146 101H163L108 255H91ZM483 101H539L477 255H421Z"
        fill="#cceefc"
        fillOpacity=".038"
      />
      <path
        d="M46 102V253Q46 260 53 260H561Q567 260 571 257L608 237"
        fill="none"
        stroke="#c9eaff"
        strokeOpacity=".44"
        strokeWidth="1.2"
      />
      <path
        d="M49 101Q49 98 54 98H187M512 98H564L603 77M50 228V251Q50 256 55 256H86M529 257H562Q565 257 565 253V222"
        stroke="#e3f8ff"
        strokeWidth="1.3"
        fill="none"
        opacity=".87"
      />
      <path
        d="M572 104V251L609 231V85L601 116L593 239L583 244V100Z"
        fill="#8abcea"
        fillOpacity=".13"
      />
      <path
        d="M47 110V103Q47 97 53 97H565L568 100V246L565 240V103L60 103Q54 103 54 112V245L49 248Z"
        fill={p('lens')}
        opacity=".82"
      />
      <path d="M48 249Q48 258 55 258H560Q567 258 567 251V248L563 252H55Z" fill={p('lens')} />
      <path d="M571 99L608 79V227L571 247Z" fill={p('lens')} opacity=".35" />
      <path d="M54 105H561M57 252H560" stroke="#bcf6ff" opacity=".19" strokeWidth="1" />
      <path d="M212 98L257 73H290L244 98ZM370 98L416 73H428L382 98Z" fill="#e6fbff" opacity=".1" />
      <path
        d="M275 102Q255 136 251 159L219 239Q252 178 268 133L285 102Z"
        fill="#86dcff"
        opacity=".038"
      />
      <path
        d="M246 245C263 241 276 251 291 245M352 84C374 80 395 89 414 85"
        fill="none"
        stroke="#a4f9ff"
        opacity=".32"
        strokeWidth="1"
      />
    </g>
  )
}

const lead = 'M92 66V48Q92 32 108 32H552Q568 32 568 48V66'
function Circuit({ p, charge }: { p: Finish; charge: boolean }) {
  return (
    <g>
      {[92, 568].map((x, i) => (
        <g key={x} transform={at(x, 79)}>
          <ellipse cy="4" rx="26" ry="6.2" fill={p('shade')} />
          <path
            d="M-17-2V4A17 5 0 0 0 17 4V-2Z"
            fill={p('collar')}
            stroke="#718ea7"
            strokeWidth=".65"
          />
          <ellipse cy="-2" rx="17" ry="4.9" fill="#a8bfd3" />
          <ellipse cy="-2" rx="15" ry="4" fill="#122335" />
          <path d="M-10-13V-2A10 3 0 0 0 10-2V-13Z" fill={p(i ? 'foil' : 'copper')} />
          <ellipse cy="-13" rx="10" ry="3.5" fill={i ? '#daf0ff' : '#ffcc9b'} />
          <text
            x={i ? 38 : -38}
            y="-17"
            textAnchor="middle"
            className="es-cell__metal"
            fill={i ? '#c4dcf1' : '#f6b482'}
          >
            {i ? 'Al' : 'Cu'}
          </text>
          <path
            transform={at(i ? 38 : -38, -45)}
            d={i ? 'M-8 0H8 M0-8V8' : 'M-8 0H8'}
            stroke={i ? '#ffc363' : '#75ebda'}
            strokeLinecap="round"
            strokeWidth="3.5"
          />
        </g>
      ))}
      <g fill="none" strokeLinecap="round">
        <path d={lead} stroke="#050e1d" strokeWidth="8" />
        <path d={lead} stroke="#53667e" strokeWidth="5.5" />
        <path d={lead} stroke="#ffbc52" strokeWidth="2.3" />
        <path d={lead} stroke="#ffecca" strokeWidth=".63" transform="translate(0 -.7)" />
        <path
          d={lead}
          className="es-cell__electrons"
          stroke="#ffbc47"
          strokeOpacity=".25"
          strokeWidth="12"
        />
        <path d={lead} className="es-cell__electrons" stroke="#ffdf87" strokeWidth="6.6" />
      </g>
      {[211, 449].map((x) => (
        <g key={x} transform={at(x, 32)}>
          <path
            d="M-7-6L3 0L-7 6"
            transform={charge ? 'scale(-1,1)' : undefined}
            stroke="#ffcf74"
            strokeWidth="3.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
          />
          <text className="es-cell__electron-label" y="-10" textAnchor="middle" fill="#ffda90">
            e⁻
          </text>
        </g>
      ))}
      <g transform="translate(330 32)">
        <ellipse rx="61" ry="38" fill={p('sunGlow')} opacity={charge ? 0.3 : 0.58} />
        {charge ? (
          <g>
            <rect
              x="-37"
              y="-19"
              width="74"
              height="38"
              rx="10"
              fill="#162738"
              stroke="#edae4d"
              strokeWidth="1.8"
            />
            <rect
              x="-33"
              y="-15"
              width="66"
              height="30"
              rx="7"
              fill="#233341"
              stroke="#fdebaf"
              strokeOpacity=".19"
            />
            <path
              d="M-28 0h10M18 0h10M23-5V5"
              stroke="#ffcf7d"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M2-13L-9 2H-1L-3 13L9-3H1Z" fill="#ffd386" />
          </g>
        ) : (
          <g>
            <circle r="22.6" fill="#382e20" stroke="#ffcd74" strokeWidth="1.5" />
            <circle r="20" fill={p('sunGlow')} opacity=".94" />
            <circle r="17" fill="#ffda82" fillOpacity=".15" />
            <path
              d="M-6 10V7C-6 4-12 2-12-5A12 12 0 0 1 12-5C12 2 6 4 6 7V10Z"
              fill="#f7bb42"
              fillOpacity=".48"
              stroke="#fff1bf"
              strokeWidth="1.75"
            />
            <path
              d="M-6 12H6M-4 15H4M-2 18H2"
              stroke="#ffd584"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path d="M-2 9L-5-4L0-1L5-4L2 9" stroke="#fff8cf" strokeWidth="1.5" fill="none" />
            <path
              d="M-9-6Q-7-13 0-14"
              stroke="white"
              strokeLinecap="round"
              strokeWidth="2"
              opacity=".8"
              fill="none"
            />
          </g>
        )}
      </g>
    </g>
  )
}

function Transfer({ p, id, charge }: { p: Finish; id: string; charge: boolean }) {
  return (
    <g transform={'translate(330 170) scale(' + (charge ? -1 : 1) + ' 1)'}>
      {[-51, 0, 51].map((offset, i) => (
        <g key={i} transform={at(0, offset)}>
          <path d="M-86 0H62" stroke="#062534" strokeWidth="6" opacity=".44" />
          <path d="M-85-1.4H64V1.4H-85Z" fill={p('ionPath')} />
          <path d="M72 0L55-7L59 0L55 7Z" fill="#7effde" />
          <g className={'es-cell__ion es-cell__ion--' + i}>
            {i === 1 ? (
              <g transform={charge ? 'scale(-1,1)' : undefined}>
                <circle r="35" fill={p('mintGlow')} opacity=".68" />
                <circle r="18.8" fill="#0a4247" stroke="#2dbca8" strokeWidth="1.5" />
                <circle r="17.6" fill={p('lithium')} />
                <text x="0" y="6" textAnchor="middle" fill="#063534" className="es-cell__ion-label">
                  Li⁺
                </text>
              </g>
            ) : (
              <use href={'#' + id + 'ion'} transform="scale(1.24)" />
            )}
          </g>
        </g>
      ))}
    </g>
  )
}

export function CellVisual({
  charge,
  soc,
  playing,
  en,
}: {
  charge: boolean
  soc: number
  playing: boolean
  en: boolean
}) {
  const id = 'es-cell-' + useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-'
  // Updating SOC only changes the two electrode stacks.
  const { p, back, front } = useMemo(() => {
    const p: Finish = (key) => 'url(#' + id + key + ')'
    return {
      p,
      back: (
        <>
          <Finishes id={id} p={p} />
          <CaseBack p={p} />
          <Collector p={p} negative />
        </>
      ),
      front: (
        <>
          <Collector p={p} negative={false} />
          <Membrane p={p} />
          <Cover p={p} />
          <Transfer p={p} id={id} charge={charge} />
          <Circuit p={p} charge={charge} />
        </>
      ),
    }
  }, [id, charge])
  const level = Math.min(1, Math.max(0, soc))
  const labels = [
    [138, 138, en ? 'Graphite (−)' : '石墨负极'],
    [248, 268, en ? 'Electrolyte' : '电解液'],
    [309, 391, en ? 'Separator' : '隔膜'],
    [509, 526, en ? 'Oxide (+)' : '氧化物正极'],
  ] as const
  const description = en
    ? charge
      ? 'Charging. Lithium ions move from the metal oxide on the right through the electrolyte and separator into graphite on the left. Electrons travel through the external power supply from right to left.'
      : 'Discharging. Lithium ions move from the graphite on the left through the electrolyte and separator into the metal oxide on the right. Electrons travel through the external load from left to right.'
    : charge
      ? '充电时，锂离子从右侧氧化物正极经电解液和隔膜向左移动，嵌入石墨负极。电子通过外部电源从右侧正极流向左侧负极。'
      : '放电时，锂离子从左侧石墨负极经电解液和隔膜向右移动，嵌入氧化物正极。电子通过外部负载从左侧负极流向右侧正极。'
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="es-cell"
      viewBox="0 0 660 320"
      role="img"
      aria-label={description}
      data-charge={charge}
      data-playing={playing}
    >
      {back}
      <Electrode p={p} id={id} left soc={level} />
      <Electrode p={p} id={id} left={false} soc={level} />
      {front}
      <g className="es-cell__captions">
        {labels.map(([anchor, x, label]) => (
          <g key={anchor}>
            <path
              d={'M' + anchor + ' 251V267L' + x + ' 278V284'}
              fill="none"
              stroke="#9ebad5"
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <circle
              cx={anchor}
              cy="251"
              r="3.4"
              stroke="#193747"
              strokeWidth="1.3"
              fill="#c3e7f4"
            />
            <text x={x} y="306" textAnchor="middle" fill="#deecfb">
              {label}
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
}
