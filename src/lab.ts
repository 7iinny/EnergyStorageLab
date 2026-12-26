import type { Hour, Scenario, Strategy, Battery, Simulation, Task } from './core/types.ts'

export type I18n = (zh: string, en: string) => string
export const strategies: Strategy[] = ['baseline', 'solar', 'tou', 'optimal']
export const colors = {
  optimal: 'var(--accent)',
  solar: 'var(--sun)',
  baseline: 'var(--mute)',
  tou: 'var(--violet)',
  grid: 'var(--violet)',
  load: 'var(--blue)',
  pv: 'var(--sun)',
  charge: 'var(--accent)',
  discharge: 'var(--blue)',
  price: 'var(--sun)',
  soc: 'var(--accent)',
}
export const names = (t: I18n) => ({
  baseline: t('无储能', 'No storage'),
  solar: t('光伏自用', 'Solar first'),
  tou: t('峰谷套利', 'Time of use'),
  optimal: t('成本最优', 'Least cost'),
})
export const time = (h: number) => String(h).padStart(2, '0') + ':00'
export const fmt = (a: number, d = 1) =>
  (Math.abs(a) < 0.5 * 10 ** -d ? 0 : a).toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })
export const tariff = (a: number) =>
  a > 0 && a < 1e-6
    ? '<0.000001'
    : a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
export const money = (a: number) => '¥' + fmt(a, 2)
export const pct = (a: number) => fmt(100 * a) + '%'
export const savings = (ref: number, current: number) =>
  ref > 1e-8 ? pct((ref - current) / ref) : '—'
export const solarUse = (s: Simulation) =>
  s.summary.pv > 1e-8 ? pct(1 - s.summary.curtailed / s.summary.pv) : '—'
export const battery: Battery = {
  capacity: 240,
  power: 80,
  efficiency: 0.9,
  minSoc: 0.1,
  maxSoc: 0.9,
  wear: 0.12,
}
export const task: Task = { earliest: 8, deadline: 22, power: 65, duration: 4 }
export interface Lab {
  preset: number
  hours: Hour[]
  battery: Battery
  loadScale: number
  pvScale: number
}
export const presetNames = (t: I18n) => [
  t('工商业园区', 'Industrial park'),
  t('校园微电网', 'Campus'),
  t('算力中心', 'Compute cluster'),
  t('居民社区', 'Residential'),
  t('自定义场景', 'Custom profile'),
]
const loads = [
  [
    36, 32, 30, 30, 33, 38, 55, 88, 115, 128, 132, 127, 102, 104, 121, 138, 144, 162, 155, 135, 111,
    82, 59, 44,
  ],
  [
    55, 50, 47, 44, 48, 59, 78, 104, 132, 142, 136, 151, 146, 118, 125, 144, 152, 169, 154, 148,
    157, 145, 105, 81,
  ],
  [
    138, 141, 129, 125, 125, 127, 134, 135, 148, 163, 167, 164, 157, 156, 162, 166, 164, 170, 172,
    176, 185, 178, 155, 142,
  ],
  [
    29, 28, 26, 24, 26, 32, 53, 68, 50, 46, 45, 46, 59, 61, 51, 48, 54, 76, 118, 141, 128, 110, 83,
    46,
  ],
]
const sun = [
  0, 0, 0, 0, 0, 0, 5, 26, 59, 107, 139, 167, 184, 176, 149, 106, 64, 27, 5, 0, 0, 0, 0, 0,
]
const prices = [
  0.33, 0.33, 0.33, 0.33, 0.33, 0.33, 0.33, 0.33, 0.72, 0.72, 1.16, 1.16, 0.72, 0.72, 0.72, 0.72,
  0.72, 1.28, 1.28, 1.28, 1.28, 0.72, 0.72, 0.33,
]
export function preset(i = 0): Lab {
  const hours = loads[i].map((load, h) => ({
    load,
    pv: Math.round(sun[h] * [1, 1.36, 0.45, 0.57][i]),
    price: prices[h],
  }))
  return { preset: i, hours, loadScale: 1, pvScale: 1, battery: { ...battery } }
}
export const effective = (lab: Lab): Scenario => ({
  hours: lab.hours.map((h) => ({
    load: h.load * lab.loadScale,
    pv: h.pv * lab.pvScale,
    price: h.price,
  })),
  battery: { ...lab.battery },
})

export function checkHours(data: unknown, t: I18n): Hour[] {
  if (!Array.isArray(data) || data.length !== 24)
    throw Error(t('必须包含 24 行逐时数据。', 'Exactly 24 hourly rows are required.'))
  // Structured-cloned messages can have holes, unlike JSON arrays.
  return Array.from(data, (v, h) => {
    if (
      !v ||
      typeof v !== 'object' ||
      ![v.load, v.pv, v.price].every(
        (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0,
      ) ||
      v.load > 1e6 ||
      v.pv > 1e6 ||
      v.price > 1000
    )
      throw Error(
        t(
          '请检查 ' + time(h) + ' 的数据。功率须在 0–1000000，电价在 0–1000。',
          'Check ' + time(h) + '. Power must be 0–1000000 and price 0–1000.',
        ),
      )
    return { load: v.load as number, pv: v.pv as number, price: v.price as number }
  })
}
export function checkBattery(value: unknown, t: I18n): Battery {
  const v = value as Battery
  if (
    !v ||
    typeof v !== 'object' ||
    ![v.capacity, v.power, v.efficiency, v.minSoc, v.maxSoc, v.wear].every(
      (n) => Number.isFinite(n) && n >= 0,
    ) ||
    v.capacity > 10000 ||
    v.power > 5000 ||
    v.efficiency < 0.5 ||
    v.efficiency > 1 ||
    v.minSoc > v.maxSoc ||
    v.maxSoc > 1 ||
    v.wear > 5
  )
    throw Error(
      t(
        '电池参数超出实验室范围，请检查参数和百分比单位。',
        'Check battery limits and fractional units.',
      ),
    )
  const { capacity, power, efficiency, minSoc, maxSoc, wear } = v
  if (
    ![capacity, power, efficiency * 1000, minSoc * 100, maxSoc * 100, wear * 100].every(
      (n) => Math.abs(n - Math.round(n)) < 1e-8,
    )
  )
    throw Error(
      t(
        'JSON 请使用整数容量和功率、整数 SOC 百分比、千分位效率和分位折旧。',
        'Use integer kWh and kW, whole SOC percentages, 0.1% efficiency and 0.01 wear steps.',
      ),
    )
  return { capacity, power, efficiency, minSoc, maxSoc, wear }
}
export const validLab = (input: unknown, t: I18n): Lab => {
  const v = input as Lab
  if (
    !v ||
    ![v.loadScale, v.pvScale].every(
      (x) =>
        Number.isFinite(x) && x >= 0 && x <= 3 && Math.abs(x * 100 - Math.round(x * 100)) < 1e-8,
    ) ||
    !Number.isInteger(v.preset) ||
    v.preset < 0 ||
    v.preset > 4
  )
    throw Error(t('场景参数无效', 'Invalid settings'))
  const hours = checkHours(v.hours, t)
  const mode =
    v.preset < 4 && JSON.stringify(hours) === JSON.stringify(preset(v.preset).hours) ? v.preset : 4
  return {
    hours,
    battery: checkBattery(v.battery, t),
    preset: mode,
    loadScale: v.loadScale,
    pvScale: v.pvScale,
  }
}
export function validTask(x: Task) {
  return (
    !!x &&
    [x.earliest, x.deadline, x.duration].every(Number.isInteger) &&
    x.earliest >= 0 &&
    x.deadline <= 24 &&
    x.duration >= 1 &&
    x.earliest + x.duration <= x.deadline &&
    Number.isInteger(x.power) &&
    x.power > 0 &&
    x.power <= 5000
  )
}
export function decodeCSV(text: string, t: I18n): Hour[] {
  const lines = text.trim().split(/\r?\n/)
  const cols = (l: string) =>
    l.split(/[\t,;]/).map((v) =>
      v
        .trim()
        .replace(/^"(.*)"$/, '$1')
        .trim(),
    )
  const header = cols(lines[0]).join(',').toLowerCase()
  if (['hour,load_kw,pv_kw,price', 'hour,load,pv,price', '小时,负荷,光伏,电价'].includes(header))
    lines.shift()
  if (lines.length !== 24)
    throw Error(
      t('请使用模板列顺序，提供 0–23 时共 24 行。', 'Use the template with 24 rows ordered 0–23.'),
    )
  return checkHours(
    lines.map((l, i) => {
      const [h, load, pv, price, ...extra] = cols(l)
      if (
        extra.length ||
        ![i + '', String(i).padStart(2, '0'), time(i), i + ':00'].includes(h) ||
        ![load, pv, price].every((x) => x && /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x))
      )
        throw Error(
          t(
            '第 ' + (i + 1) + ' 行须为小时、负荷、光伏、电价，小时应为 ' + i + '。',
            'Data row ' + (i + 1) + ' must be hour ' + i + ', load, PV and price.',
          ),
        )
      return { load: +load, pv: +pv, price: +price }
    }),
    t,
  )
}
export const encodeCSV = (hours: Hour[]) =>
  ['hour,load_kw,pv_kw,price', ...hours.map((h, i) => [i, h.load, h.pv, h.price].join(','))].join(
    '\r\n',
  )
export function resultCSV(sim: Simulation) {
  const cols = [
    'load',
    'pv',
    'price',
    'grid',
    'charge',
    'discharge',
    'energy',
    'soc',
    'curtailed',
    'loss',
    'cost',
  ] as const
  return [
    'hour,load_kw,pv_kw,price,grid_kw,charge_kw,discharge_kw,end_kwh,end_soc_fraction,curtailed_kw,loss_kwh,cost_cny',
    ...sim.rows.map((r, h) => [h, ...cols.map((k) => +r[k].toFixed(9))].join(',')),
  ].join('\r\n')
}
export function download(name: string, content: string) {
  const csv = name.endsWith('.csv')
  const type = csv
    ? 'text/csv'
    : name.endsWith('.html')
      ? 'text/html'
      : name.endsWith('.md')
        ? 'text/markdown'
        : 'application/json'
  const url = URL.createObjectURL(
    new Blob([csv ? '\ufeff' : '', content], { type: type + ';charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export function cleanTask(t: Task): Task {
  const { earliest, deadline, duration, power } = t
  return { earliest, deadline, duration, power }
}
export interface LabProfile {
  version: 1
  lab: Lab
  task: Task
  strategy: Strategy
}

// Keep only the v1 public inputs. The same validation applies to a local file
// and an in-memory exchange, including custom profiles and unscaled hours.
export function validProfile(input: unknown, t: I18n): LabProfile {
  const v = input as LabProfile
  if (
    !v ||
    Array.isArray(v) ||
    v.version !== 1 ||
    !validTask(v.task) ||
    !strategies.includes(v.strategy)
  )
    throw Error(
      t(
        '请选择 EnergyStorageLab 导出的 v1 场景。',
        'Choose an exported EnergyStorageLab v1 profile.',
      ),
    )
  return { version: 1, lab: validLab(v.lab, t), task: cleanTask(v.task), strategy: v.strategy }
}

// Explain the handoff and choose a result card after confirmation. Metadata
// never changes the simulation inputs or survives the next export.
export type Transfer = 'single' | 'replay' | null
export function transferMode(input: unknown): Transfer {
  const extra = (input as { wattshift?: { transfer?: unknown; jobs?: unknown } } | null)?.wattshift
  if (extra?.transfer === 'replay') return 'replay'
  if (extra?.transfer === 'single' || (Array.isArray(extra?.jobs) && extra.jobs.length > 1))
    return 'single'
  return null
}
export const transferNote = (mode: Exclude<Transfer, null>, t: I18n) =>
  mode === 'replay'
    ? t(
        '其余任务已计入基础负荷，本项固定开工。此处按电费与折旧复算，不优化碳排。',
        'Other jobs are included in the base load. This job has a fixed start. The replay uses electricity and wear costs without optimizing emissions.',
      )
    : t(
        '只带入一项任务，其他任务和碳参数未参与本次计算。',
        'Only the selected job is included. Other jobs and carbon settings are excluded from this calculation.',
      )
export const cacheKey = 'eslab.v1'
export function restore() {
  const initial = {
    lab: preset(),
    en: false,
    strategy: 'optimal' as Strategy,
    job: task,
    detail: 3,
  }
  try {
    const data = JSON.parse(localStorage.getItem(cacheKey) || 'null')
    if (!data) return initial
    return {
      lab: validLab(data.lab, (s) => s),
      en: data.en === true,
      strategy: strategies.includes(data.strategy)
        ? (data.strategy as Strategy)
        : ('optimal' as Strategy),
      job: validTask(data.job) ? cleanTask(data.job) : task,
      detail:
        Number.isInteger(data.detail) && data.detail >= 0 && data.detail < 4
          ? (data.detail as number)
          : initial.detail,
    }
  } catch {
    return initial
  }
}
