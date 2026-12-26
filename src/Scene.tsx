import { useId } from 'react'
import type { Row } from './core/types.ts'
import './scene.css'

const colors = { solar: '#f5bf57', grid: '#b095ff', battery: '#39d7b2', load: '#72aaff' }
type Paint = (name: string) => string
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
const translate = (x: number, y: number) => 'translate(' + x + ' ' + y + ')'

// Each structure uses the same two ground-plane axes, sloped ±0.44.
const left = (x: number, y: number) => 'matrix(1 .44 0 1 ' + x + ' ' + y + ')'
const right = (x: number, y: number) => 'matrix(1 -.44 0 1 ' + x + ' ' + y + ')'
const roof = (x: number, y: number) => 'matrix(1 .44 -1 .44 ' + x + ' ' + y + ')'
const finishes = {
  deck: ['#415870', '#233b56', '#15283d'],
  glass: ['#72b6f0', '#235ba7', '#103679', '#3687c6'],
  steel: ['#9eb4c9', '#f5ffff', '#9eb4d3', '#547797'],
  white: ['#90a6ba', '#f0f7fe', '#b9cbde'],
  door: ['#fdffff', '#dae8f1', '#adc2d6'],
  factory: ['#b4cde2', '#7b99b9', '#456488'],
  shade: ['#90a9c1', '#506e91', '#354f70'],
  hub: ['#30516a', '#8bbad3', '#2a4d63', '#142d42', '#437690'],
}

function Materials({ id, paint }: { id: string; paint: Paint }) {
  return (
    <defs>
      {Object.entries(finishes).map(([key, stops]) => (
        <linearGradient id={id + key} key={key} x2="1" y2={key === 'hub' ? '0' : '.5'}>
          {stops.map((color, i) => (
            <stop key={i} offset={i / (stops.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      ))}
      {Object.entries({
        ...colors,
        center: '#59eadf',
        fade: '#fff',
        shadow: '#020c1a',
        beacon: '#ff7469',
      }).map(([key, color]) => (
        <radialGradient key={key} id={id + key}>
          <stop stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      ))}
      <linearGradient id={id + 'wire'} x1="-134" x2="102" gradientUnits="userSpaceOnUse">
        <stop stopColor="#a991f5" stopOpacity="0" />
        <stop offset=".32" stopColor="#c1b3ff" />
        <stop offset=".7" stopColor="#bbb1ff" />
        <stop offset="1" stopColor="#a991f5" stopOpacity="0" />
      </linearGradient>
      <pattern id={id + 'mesh'} width="52" height="22.88" patternUnits="userSpaceOnUse">
        <path
          d="M0 0 52 22.88 M52 0 0 22.88"
          fill="none"
          stroke="#83b5e9"
          strokeOpacity=".32"
          strokeWidth=".7"
        />
        <circle cx="26" cy="11.44" r=".85" fill="#94c7f8" opacity=".55" />
      </pattern>
      <pattern id={id + 'cells'} width="14" height="20" patternUnits="userSpaceOnUse">
        <path
          d="M3.5 0v20 M7 0v20 M10.5 0v20 M0 5h14 M0 15h14"
          stroke="#80b9ff"
          strokeWidth=".52"
          opacity=".75"
        />
        <rect width="14" height="20" fill="none" stroke="#c0d9fc" strokeWidth="1.35" />
        <path d="M0 10h14" stroke="#bedcff" strokeWidth=".6" />
      </pattern>
      <mask id={id + 'ground'}>
        <ellipse cx="360" cy="156" rx="392" ry="156" fill={paint('fade')} />
      </mask>
    </defs>
  )
}

function Deck({ paint, kind }: { paint: Paint; kind: keyof typeof colors }) {
  const color = colors[kind]
  return (
    <g>
      <ellipse cy="-19" rx="155" ry="95" fill={paint(kind)} opacity=".12" />
      <ellipse cy="9" rx="110" ry="48" fill={paint('shadow')} />
      <ellipse cy="11" rx="101" ry="47" fill={paint(kind)} opacity=".5" />
      <path d="M-82 1v6l76 33h12L82 7V1" fill="#091421" stroke="#162940" />
      <path d="M-82 0v5l76 33h12L82 5V0" fill="#344b66" />
      <path d="M6 38 82 5V0L6 33" fill="#162737" />
      <path d="M-82 0v3l76 33h12L82 3V0" fill={color} opacity=".32" />
      <path d="M-82 0l76-33h12L82 0 6 33H-6Z" fill={paint('deck')} stroke="#4f6b87" />
      <path d="M-73 0 0-32 73 0 0 32Z" fill="none" stroke="#91b8dd" opacity=".2" strokeWidth=".8" />
      <ellipse cy="3" rx="73" ry="33" fill={paint('shadow')} />
      <ellipse cy="36" rx="23" ry="7" fill={paint(kind)} opacity=".5" />
      <ellipse cx="61" cy="13" rx="20" ry="9" fill={paint(kind)} opacity=".38" />
      <ellipse cx="-61" cy="13" rx="20" ry="9" fill={paint(kind)} opacity=".38" />
      <path
        d="M-71 8  -51 16.7 M51 16.7 71 8 M-12 33.5-6 36H6L12 33.5"
        stroke={color}
        strokeWidth="1.65"
        fill="none"
      />
      <path d="M-69 7  -53 14 M53 14 69 7" stroke="#fff" strokeWidth=".5" opacity=".55" />
    </g>
  )
}

// A box is anchored at the left corner of its footprint.
function Box({
  x,
  y,
  w,
  d,
  h,
  a = '#7599ba',
  b = '#456586',
  c = '#b2cbe2',
}: {
  x: number
  y: number
  w: number
  d: number
  h: number
  a?: string
  b?: string
  c?: string
}) {
  return (
    <g transform={translate(x, y)}>
      <rect
        transform={left(0, 0)}
        y={-h}
        width={w}
        height={h}
        fill={a}
        stroke={a}
        strokeWidth=".5"
      />
      <rect
        transform={right(w, w * 0.44)}
        y={-h}
        width={d}
        height={h}
        fill={b}
        stroke={b}
        strokeWidth=".5"
      />
      <rect transform={roof(d, -0.44 * d - h)} width={w} height={d} fill={c} />
    </g>
  )
}

function Solar({ paint, on }: { paint: Paint; on: boolean }) {
  return (
    <g transform="translate(202 91)">
      <Deck paint={paint} kind="solar" />
      {series(3).map((i) => (
        <g key={i} transform={translate(-9 - i * 26, -54 + i * 11.44)}>
          <path d="M-12 29 -2 21 71 53 59 61Z" opacity=".52" fill="#061322" />
          {[4, 34, 64].map((x) => (
            <g key={x} transform={translate(x, x * 0.44)}>
              <path d="M-8 27v-9L0 4v19M-8 18l8 5" fill="none" stroke="#84a6c7" strokeWidth="2" />
              <path d="M-11 28l5 2 3-2-5-2z" fill="#cedfee" />
            </g>
          ))}
          <path d="M-13 14.4v3L57 48.2 70 33.8v-3L57 45.2Z" fill="#19344e" />
          <path d="M-13 16.4 57 47.2" stroke="#8fa8c1" strokeWidth="1.6" />
          <g transform="matrix(1 .44 -.65 .72 0 0)">
            <rect width="70" height="20" fill={paint('glass')} />
            <path d="M4 0h19L9 20H0V6ZM26 0h3L15 20h-3Z" fill="#b9e3ff" opacity=".17" />
            <rect width="70" height="20" fill={paint('cells')} stroke="#dcefff" strokeWidth="1" />
            {!on && <rect width="70" height="20" fill="#081d3c" opacity=".48" />}
            <path d="M0 20H70" stroke="#fff" strokeWidth=".7" />
            {on && <path d="M0 17V0H29" stroke="#ffe6a6" strokeWidth="1.2" fill="none" />}
          </g>
        </g>
      ))}
      <Box x={35} y={13} w={10} d={13} h={13} a="#627e9b" b="#93abc4" />
      <path d="M47 8v6l9-4V4" fill="#1c364b" />
      <path d="M49 9l5-2" stroke={colors.solar} strokeWidth="1.8" />
      {on && (
        <g transform="translate(-9 -54)">
          <ellipse rx="70" ry="34" fill={paint('solar')} opacity=".17" />
          <ellipse rx="14" ry="12" fill={paint('solar')} opacity=".56" />
          <path d="M-9 0 -1-1 0-6 1-1 9 0 1 1 0 6-1 1Z" fill="#fff4ce" />
        </g>
      )}
    </g>
  )
}

function Pylon({ paint }: { paint: Paint }) {
  return (
    <g fill="none" strokeLinejoin="round">
      {[-1, 1].map((s) => (
        <g key={s} transform={'scale(' + s + ' 1)'}>
          <Box x={10} y={2} w={7} d={7} h={4} />
          <Box x={7} y={-6} w={6} d={5} h={3} />
          <path
            d="M10-9 4-51 1-92 M14 0 10-9 4-15 10-23 5-33 8-42 3-50"
            stroke="#6482a7"
            strokeWidth="1.7"
          />
          <path d="M14 0 6-48 3-81 0-95" stroke="#c7dcf4" strokeWidth="2.3" />
          <path d="M14 0 -11-14 9-28 -7-41 5-54 -4-66 3-80" stroke="#adc4e1" strokeWidth="1.45" />
        </g>
      ))}
      <path d="M-12-14h24 M-9-28H9 M-7-42H7" stroke="#8cadd4" strokeWidth="2" />
      {[20, 27, 31].map((length, i) => (
        <g key={i} transform={translate(0, i * 15 - 79)}>
          {[-1, 1].map((s) => (
            <g key={s} transform={'scale(' + s + ' 1)'}>
              <path d={'M0 0H' + length + 'L4-6 0-5Z'} stroke="#b3cae2" strokeWidth="1.7" />
              <path d={'M4 0 11-4 16 0H' + length} stroke="#e2edfc" />
              <path
                d="M0 1.5v6"
                transform={translate(length, 0)}
                stroke="#b399ff"
                strokeWidth="3.6"
                strokeDasharray="1.25 1"
              />
              <circle cx={length} cy="7" r="1.5" fill="#dbcaff" />
            </g>
          ))}
        </g>
      ))}
      <circle r="8" cy="-95" fill={paint('beacon')} opacity=".75" />
      <circle r="1.9" cy="-95" fill="#ffc2ab" />
    </g>
  )
}

function Grid({ paint }: { paint: Paint }) {
  return (
    <g transform="translate(518 97)">
      <Deck paint={paint} kind="grid" />
      <g transform="translate(-47 -7) scale(.58)" opacity=".8">
        <Pylon paint={paint} />
      </g>
      {[20, 27, 31].map((length, i) => {
        const y = -72 + i * 15
        return (
          <g key={i} fill="none" stroke={paint('wire')} strokeWidth="1.2">
            <path
              d={`M-134 ${y * 0.62 - 18} Q-102 ${y * 0.62 + 10} ${-47 - length * 0.58} ${y * 0.58 - 7}
          Q-46 ${y * 0.58 + 2} ${7 - length * 0.93} ${y * 0.93 + 6}`}
              opacity=".72"
            />
            <path
              d={`M${-47 + length * 0.58} ${y * 0.58 - 7} Q-6 ${y * 0.58 + 9} ${7 + length * 0.93} ${y * 0.93 + 6}
          Q62 ${y + 42} 102 ${y + 2}`}
              opacity=".9"
            />
          </g>
        )
      })}
      <g transform="translate(7 6) scale(.93)">
        <Pylon paint={paint} />
      </g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={translate(22 + i * 11, 16 - i * 4.84)}>
          <Box x={0} y={0} w={11} d={8} h={10} a={paint('factory')} />
          <path d="M2-8v7M5-7v7M8-6v7" stroke="#2d4f72" strokeWidth="1.5" />
          <rect transform={right(11, 4.84)} y="-9" width="8" height="8" fill="#6885a4" />
          <path d="M5-11v-7M13-8v-7" stroke="#cbc2f5" strokeDasharray="1.2 .6" strokeWidth="3.5" />
        </g>
      ))}
    </g>
  )
}

function Battery({ paint, soc }: { paint: Paint; soc: number }) {
  return (
    <g transform="translate(202 249)">
      <Deck paint={paint} kind="battery" />
      <Box x={-68} y={-8} w={90} d={45} h={5} a="#0f263e" b="#0b1d2e" />
      <Box
        x={-67}
        y={-12}
        w={88}
        d={43}
        h={49}
        a={paint('white')}
        b={paint('shade')}
        c={paint('door')}
      />
      <g transform={roof(-24, -79.92)}>
        <path d="M0 0h88v43H0z" stroke="#f1ffff" strokeWidth="1.2" fill="none" />
        {series(19).map((i) => (
          <g key={i} transform={translate(i * 4.4 + 4, 0)}>
            <path d="M0 4v35" stroke="#94acc5" strokeWidth="1.6" />
            <path d="M1 4v35" stroke="#fff" strokeWidth="1" />
          </g>
        ))}
        <path d="M0 40H88" stroke="#f6ffff" strokeWidth="1.5" />
      </g>
      <g transform={left(-67, -61)}>
        <path d="M0 0H88V49H0Z" stroke="#dae9f6" fill="none" />
        {series(4).map((i) => (
          <g key={i} transform={translate(4 + i * 20, 13)}>
            <rect width="19" height="33" fill={paint('door')} stroke="#71869f" strokeWidth="1" />
            <path d="M1 32V1H18" stroke="#fff" strokeWidth="1" fill="none" />
            <path
              d="M4 4h11m-11 2h11m-11 2h11m-11 18h11m-11 2h11"
              stroke="#627b96"
              strokeWidth="1.2"
            />
            <path d="M16 14v6" stroke="#294461" strokeWidth="1.7" />
            <path d="M1 7v3M1 23v3" stroke="#4a6581" strokeWidth="1.2" />
            <rect x="3" y="12" width="6" height="3.5" fill="#657e97" />
            <circle cx="4.5" cy="13.75" r="1" fill="#66ffd9" />
          </g>
        ))}
        <rect x="3" y="3" width="82" height="8" rx="1" fill="#183b4a" />
        <rect x="5" y="5" width="78" height="4" fill="#2d5c68" />
        <rect x="5" y="5" width={78 * soc} height="4" fill="#47ffcb" />
        <rect x="5" y="5" width={78 * soc} height="1.4" fill="#c7ffef" />
        {series(9).map((i) => (
          <rect key={i} x={4.25 + (i + 1) * 7.8} y="5" width="1.5" height="4" fill="#183b4a" />
        ))}
        <ellipse
          cx={5 + 39 * soc}
          cy="7"
          rx={48 * soc}
          ry="18"
          opacity=".4"
          fill={paint('battery')}
        />
      </g>
      <g transform={right(21, -22.28)}>
        <path d="M1 49V0H43" stroke="#b5cfdd" fill="none" />
        <rect x="5" y="4" width="25" height="41" fill="#314e6c" stroke="#acc2d7" />
        {series(10).map((i) => (
          <path
            key={i}
            d="M7 0h21"
            transform={translate(0, 7 + 3.8 * i)}
            stroke="#84a3b8"
            strokeWidth="2"
          />
        ))}
        <rect x="33" y="4" width="7" height="41" fill="#a3bdd3" />
        <path d="M34 13l2.5-6L39 13Z" fill="#ffe370" stroke="#374860" strokeWidth=".7" />
        <path d="M35 25h3m-3 2h3" stroke="#344f6f" strokeWidth="1.3" />
      </g>
    </g>
  )
}

function Factory({ paint, on }: { paint: Paint; on: boolean }) {
  return (
    <g transform="translate(518 249)">
      <Deck paint={paint} kind="load" />
      {[0, 1].map((i) => (
        <g key={i} transform={translate(18 + i * 16, -14 + i * 7)}>
          <path d="M-8 0 -4-70H4L8 0" fill={paint('steel')} />
          <path d="M-4-68H4 M-4.5-58h9 M-5-48H5" stroke="#da8279" strokeWidth="5.5" />
          <path d="M0 0V-70H4L8 0" fill="#1a3452" opacity=".45" />
          <ellipse cy="-70" rx="4.4" ry="1.9" stroke="#b4bed0" fill="#20334b" />
          <circle cy="-72" cx="3" r="1.4" fill="#ffab86" />
        </g>
      ))}
      <Box x={-47} y={-8} w={35} d={29} h={68} a={paint('shade')} b="#294564" c={paint('door')} />
      <Box x={-33} y={-78} w={13} d={10} h={6} c="#7e9fc0" />
      <ellipse cx="-22" cy="-83" rx="5" ry="2.4" fill="#264364" stroke="#bbd9ef" />
      <Box x={-17} y={-73} w={10} d={10} h={4} />
      <path d="M-20-84V-97" stroke="#a6c6e1" strokeWidth="1.6" />
      <circle cx="-20" cy="-97" r="7" fill={paint('beacon')} opacity=".75" />
      <circle cx="-20" cy="-97" r="1.7" fill="#ff988a" />
      {[left(-47, -76), right(-12, -60.6)].map((side, k) => (
        <g key={k} transform={side}>
          <path d={'M0 0H' + (k ? 29 : 35)} stroke="#d9f0ff" strokeWidth="2.5" />
          {series(6).map((i) => (
            <g transform={translate(3, 5 + i * 9)} key={i}>
              <rect width={k ? 23 : 29} height="6" fill="#16324f" />
              {on &&
                series(k ? 4 : 5).map((j) => (
                  <rect
                    key={j}
                    x={j * 6}
                    width="4.5"
                    height="4.5"
                    opacity={(i * 2 + j * 5) % 7 === 2 ? 0.15 : 0.8}
                    fill={(i + j) % 4 === 1 ? '#ffcf85' : '#68baff'}
                  />
                ))}
            </g>
          ))}
        </g>
      ))}
      <Box
        x={4}
        y={-1}
        w={35}
        d={26}
        h={39}
        a={paint('factory')}
        b={paint('shade')}
        c={paint('door')}
      />
      <Box x={17} y={-44} w={21} d={10} h={4} />
      <g transform={roof(27, -52.4)}>
        <circle cx="5" cy="5" r="3.6" fill="#456485" />
        <circle cx="15" cy="5" r="3.6" fill="#456485" />
      </g>
      <g transform={right(39, -24.6)}>
        {series(4).map((i) => (
          <path
            key={i}
            d="M3 0H23"
            transform={translate(0, 6 + i * 8)}
            stroke={on ? '#85c9ff' : '#17324d'}
            strokeWidth="3.6"
          />
        ))}
        <path d="M10 2V36M17 2V36" stroke="#3a5b80" strokeWidth="2" />
      </g>
      <Box x={-54} y={6} w={48} d={44} h={22} a={paint('white')} b={paint('shade')} />
      {series(3).map((i) => (
        <g key={i} transform={translate(-54 + 16 * i, -16 + 7.04 * i)}>
          <path d="M0 0V-10L16 7.04" fill="#d1e2f4" />
          <path d="M0-10 44-29.36 60-12.32 16 7.04Z" fill={paint('factory')} stroke="#aecde6" />
          <path d="M2-8 46-27.36 50-23.36 6-4Z" fill={on ? '#9ee3ff' : '#395577'} />
          <path d="M13-13 17-9M24-18 28-14M35-23 39-19" stroke="#517897" />
          <path d="M8-1 52-20.36 M12 3 56-16.36" stroke="#64809f" strokeWidth="1.3" />
        </g>
      ))}
      <g transform={left(-54, -16)}>
        {series(3).map((i) => (
          <g key={i} transform={translate(i * 16 + 2, 0)}>
            <rect y="2" width="12" height="5" fill={on ? '#459fea' : '#294360'} />
            <rect y="9" width="12" height="13" fill="#325374" />
            <path d="M1 11H11 M1 14H11 M1 17H11 M1 20H11" stroke="#7196b9" strokeWidth="1.5" />
          </g>
        ))}
      </g>
      <g transform={right(-6, 5.12)}>
        <rect x="3" y="3" width="38" height="5" fill={on ? '#76caff' : '#17324d'} />
        <path d="M10 0V22M22 0V22M34 0V22" stroke="#7e9ebf" strokeWidth="2" />
      </g>
      <Box x={18} y={16} w={8} d={20} h={10} a="#7ba2c9" />
      <path d="M28 10l16-7M28 13l16-7M28 16l16-7" stroke="#223c5a" />
      {on && <ellipse cx="-20" cy="-24" rx="60" ry="28" fill={paint('load')} opacity=".15" />}
    </g>
  )
}

function Junction({ paint }: { paint: Paint }) {
  return (
    <g transform="translate(360 164)">
      <ellipse rx="114" ry="60" fill={paint('center')} opacity=".24" />
      <ellipse cy="12" rx="57" ry="20" fill={paint('shadow')} />
      <g stroke="#78dcee" fill="none" strokeWidth=".8">
        <ellipse rx="76" ry="34" opacity=".36" strokeDasharray="3 4" />
        <ellipse rx="60" ry="27" opacity=".62" />
        <ellipse rx="51" ry="23" opacity=".68" strokeDasharray="26 4" />
      </g>
      <path d="M-74-4h-5m5 8h-5M74-4h5m-5 8h5" stroke="#89e5ff" strokeWidth="2" opacity=".52" />
      <ellipse cy="1" rx="47" ry="21.5" stroke="#5794ab" strokeWidth="1" fill="#173653" />
      <path d="M-42-7v9a42 19 0 0 0 84 0v-9" fill={paint('hub')} />
      <path d="M-42-3a42 19 0 0 0 84 0" stroke="#69ffea" strokeWidth="2" fill="none" />
      <ellipse cy="17" rx="40" ry="9" fill={paint('center')} opacity=".72" />
      <ellipse cy="-7" rx="42" ry="19" stroke="#6cbbcc" strokeWidth="1.4" fill="#203a4d" />
      <ellipse
        cy="-7"
        rx="36"
        ry="16"
        stroke="#77ffef"
        strokeWidth="2"
        fill="#0a2637"
        strokeDasharray="37 5"
      />
      <ellipse cy="-7" rx="32" ry="14" fill={paint('center')} opacity=".7" />
      <path d="M6-24 -13-5 -3-5 -7 8 13-10H3Z" fill="#20ac9b" transform="translate(0 1.5)" />
      <path d="M6-24 -13-5 -3-5 -7 8 13-10H3Z" fill="#f1fffa" stroke="#85ffdf" />
    </g>
  )
}

// Positive power flows from the device to the shared bus.
const hasPower = (n: number) => Math.abs(n) > 1e-8
function Link({
  power,
  kind,
  x,
  y,
}: {
  power: number
  kind: keyof typeof colors
  x: number
  y: number
}) {
  const active = hasPower(power)
  const angle = (Math.atan2(y, x) * 180) / Math.PI
  const length = Math.hypot(x, y)
  const distance = y > 0 ? 78 : 89
  const conduit = 'M0 0H' + length
  return (
    <g transform={`translate(360 164) rotate(${angle})`} color={active ? colors[kind] : '#516580'}>
      <path d={conduit} stroke="#051627" strokeWidth="8" />
      <path d={conduit} stroke="currentColor" strokeWidth="12" opacity=".08" />
      <path d={conduit} stroke="currentColor" strokeWidth="6" opacity=".16" />
      <path
        d={conduit}
        stroke="currentColor"
        strokeWidth={active ? 2.8 : 1.5}
        strokeDasharray={active ? undefined : '4 5'}
      />
      {active && (
        <g transform={power > 0 ? 'translate(' + length + ' 0) rotate(180)' : undefined}>
          <path
            className="energy-jet"
            d={conduit}
            stroke="white"
            strokeWidth="2"
            strokeDasharray="5 28"
            strokeLinecap="round"
          />
          <g transform={translate(power > 0 ? length - distance : distance, 0)}>
            <path
              d="M-3-5 3 0-3 5"
              fill="none"
              stroke="#0c2033"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path
              d="M-3-5 3 0-3 5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        </g>
      )}
    </g>
  )
}

function Meter({
  power,
  kind,
  label,
}: {
  power: number
  kind: keyof typeof colors
  label: string
}) {
  const magnitude = Math.abs(power)
  const unit = magnitude >= 9999.95 ? 'MW' : 'kW'
  const value =
    hasPower(power) && magnitude < 0.05
      ? '<0.1'
      : (unit === 'MW' ? magnitude / 1000 : magnitude).toFixed(1)
  return (
    <div className={'energy-meter energy-' + kind} style={{ color: colors[kind] }}>
      <span>{label}</span>
      <strong>
        {value}
        <small>{unit}</small>
      </strong>
    </div>
  )
}

export default function Scene({ row, en, animate }: { row: Row; en: boolean; animate: boolean }) {
  const id = useId()
  const paint: Paint = (key) => 'url(#' + id + key + ')'
  const t = (zh: string, english: string) => (en ? english : zh)
  const solar = Math.max(0, row.pv - row.curtailed)
  const battery = row.discharge - row.charge
  const mode = !hasPower(battery)
    ? t('储能待机', 'Idle')
    : battery > 0
      ? t('储能放电', 'Discharging')
      : t('储能充电', 'Charging')
  return (
    <div className="energy-scene">
      <div className="energy-map" data-flow={animate}>
        <svg className="energy-art" viewBox="0 0 720 312" aria-hidden="true">
          <Materials id={id} paint={paint} />
          <rect
            width="720"
            height="312"
            fill={paint('mesh')}
            mask={paint('ground')}
            opacity=".72"
          />
          <Link power={solar} kind="solar" x={-158} y={-73} />
          <Link power={row.grid} kind="grid" x={158} y={-67} />
          <Link power={battery} kind="battery" x={-158} y={85} />
          <Link power={-row.load} kind="load" x={158} y={85} />
          <Solar paint={paint} on={row.pv > 0} />
          <Grid paint={paint} />
          <Battery paint={paint} soc={row.soc} />
          <Factory paint={paint} on={row.load > 0} />
          <Junction paint={paint} />
        </svg>
        <Meter power={solar} kind="solar" label={t('光伏供电', 'PV used')} />
        <Meter
          power={row.grid}
          kind="grid"
          label={row.grid < 0 ? t('上网送电', 'Grid export') : t('电网购电', 'Grid import')}
        />
        <Meter power={battery} kind="battery" label={mode} />
        <Meter power={row.load} kind="load" label={t('用电负荷', 'Load')} />
      </div>
    </div>
  )
}
