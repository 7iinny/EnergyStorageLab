import type { Simulation, Task } from './core/types.ts'
import type { Lab, I18n } from './lab.ts'
import { fmt, money, pct, presetNames, solarUse, time } from './lab.ts'

export interface ReportCase {
  label: string
  sim: Simulation
  start?: number
}

interface Report {
  lab: Lab
  en: boolean
  version: string
  cases: ReportCase[]
  selected: number
  task?: Task
}

const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const cells = (values: string[], tag = 'td') =>
  values.map((s) => `<${tag}${tag === 'th' ? ' scope="col"' : ''}>${escape(s)}</${tag}>`).join('')
const definitions = (items: string[][]) =>
  items.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')

// Keep significant figures for very small quantities. Tariffs are shown verbatim,
// since rounding the price before multiplying can materially change the bill.
function compact(n: number) {
  if (!n) return '0'
  const fixed = n.toFixed(2)
  if (fixed.length <= 8 && (n >= 0.25 || +fixed === n)) return fixed
  const rounded = String(+n.toPrecision(n < 1 ? 3 : 6))
  if (rounded.length <= 8) return rounded
  return n.toExponential(2).replace('e+', 'e')
}

// Keep labels in CSS pixels, independent of the chart's width. Every horizontal
// step spans its full hour, from the 00:00 boundary to the end of hour 23.
function trace(sim: Simulation, t: I18n) {
  const lines = [
    { key: 'load', label: t('用电负荷', 'Load'), color: '#245a9b' },
    { key: 'pv', label: t('光伏出力', 'Solar'), color: '#ad6207' },
    { key: 'grid', label: t('电网购电', 'Grid import'), color: '#007661' },
  ] as const
  const { rows } = sim
  const hi = Math.max(1, ...rows.flatMap((r) => lines.map(({ key }) => r[key])))
  const interval = 10 ** Math.floor(Math.log10(hi / 4))
  const tick = Math.ceil(hi / (4 * interval)) * interval
  const y = (n: number) => +(180 - (n * 45) / tick).toFixed(3)
  const marks = [0, 1, 2, 3, 4]
  const curves = lines.map(({ key, color }) => {
    const path = rows.map((r, i) => `${i ? 'V' : 'M0 '}${y(r[key])}H${(i + 1) * 30}`).join('')
    return `<path d="${path}" stroke="${color}" fill="none" stroke-width="2.2" vector-effect="non-scaling-stroke" ${key === 'grid' ? 'stroke-dasharray="6 4"' : ''}/>`
  })
  return `<div class="chart-title"><h2>${t('逐时功率', 'Hourly power')} <small>kW</small></h2>
    <div class="legend">${lines.map(({ label, color }) => `<span><i style="border-color:${color}"></i>${label}</span>`).join('')}</div></div>
    <div class="plot">
      <div class="y-axis" aria-hidden="true">${marks.map((i) => `<span>${fmt((4 - i) * tick, tick < 1 ? 1 : 0)}</span>`).join('')}</div>
      <svg viewBox="0 0 720 180" preserveAspectRatio="none" role="img" aria-label="${t('24 小时负荷、光伏和电网购电功率，数值见逐时表', 'Hourly demand, PV and imports in kW. See the hourly table for values.')}">
        <path d="${marks.map((i) => `M0 ${i * 45}H720 M${i * 180} 0V180`).join(' ')}" stroke="#d6e0e6" fill="none" vector-effect="non-scaling-stroke"/>
        ${curves.join('')}
      </svg>
      <div class="x-axis" aria-hidden="true">${marks.map((i) => `<span>${time(i * 6)}</span>`).join('')}</div>
    </div>`
}

// The project mark is inline so the report remains independent of the app.
const mark = `<svg class="mark" viewBox="0 0 40 40" aria-hidden="true">
  <path fill="#11aa8c" d="M20 1 37 10.6 20 20.2 3 10.6zm-17 14 14.8 8.3V39L3 30.6z"/>
  <path fill="#007661" d="M37 15v15.6L22.2 39V23.3z"/>
  <path d="M24.8 5.9 13.2 11h6.2l-3.9 4.4L27 9.7h-6z" fill="#102c3d"/></svg>`

/** Standalone, script-free report. CSS is the bundled local print stylesheet. */
export function reportHTML(input: Report, css: string): string {
  const { en, lab, cases, task, version, selected } = input
  const t: I18n = (zh, english) => (en ? english : zh)
  const { sim, label, start } = cases[selected]
  const { summary: s, rows } = sim
  const base = cases[0].sim.summary
  const b = lab.battery
  const title = task
    ? t('算力与储能联合调度', 'WattShift dispatch')
    : t('光储调度实验报告', 'Solar and storage dispatch')
  const profile = presetNames(t)[lab.preset]
  const source = lab.preset === 4 ? t('自定义输入', 'Custom data') : t('合成数据', 'Synthetic data')
  const meta = (page: number) =>
    `<header><strong>${mark}EnergyStorage<em>Lab</em></strong><span>v${escape(version)}　·　0${page} / 02</span></header>
    <p class="kicker">${profile}　/　${escape(label)}　·　${source}</p>`
  const delta = base.cost - s.cost
  const higher = delta <= -0.005
  const summary = [
    [t('全天成本', 'Daily cost'), money(s.cost)],
    [
      higher ? t('比基准多支出', 'Extra cost vs. base') : t('比基准节省', 'Savings vs. base'),
      money(Math.abs(delta)),
    ],
    [t('购电峰值', 'Peak import'), fmt(s.peak) + ' kW'],
    [t('光伏利用率', 'PV use'), solarUse(sim)],
  ]
  const result = cases
    .map(({ label, sim: plan, start }, i) => {
      const r = plan.summary
      return `<tr${i === selected ? ' class="selected" aria-current="true"' : ''}><th scope="row">${escape(label)}</th>${cells(
        [
          ...(task && start !== undefined ? [time(start) + '–' + time(start + task.duration)] : []),
          money(r.bill),
          money(r.degradation),
          money(r.cost),
          fmt(r.peak),
          solarUse(plan),
        ],
      )}</tr>`
    })
    .join('')
  const job = task
    ? `<p class="job"><span>${t('任务窗口', 'Job window')} ${time(task.earliest)}–${time(task.deadline)}</span><span>${task.power} kW × ${task.duration} h = ${task.power * task.duration} kWh</span></p>`
    : ''
  const batteryDay = [
    [t('交流侧充电量', 'AC charge'), fmt(s.charge, 2) + ' kWh'],
    [t('交流侧放电量', 'AC discharge'), fmt(s.discharge, 2) + ' kWh'],
    [t('充放电损耗', 'Battery loss'), fmt(s.loss, 2) + ' kWh'],
    [t('等效循环', 'Equivalent cycles'), fmt(s.cycles, 2)],
  ]
  const model = [
    [t('额定容量 / 功率', 'Capacity / power'), b.capacity + ' kWh / ' + b.power + ' kW'],
    [t('荷电状态范围', 'SOC limits'), pct(b.minSoc) + '–' + pct(b.maxSoc)],
    [t('可用电量', 'Usable energy'), fmt(b.capacity * (b.maxSoc - b.minSoc), 2) + ' kWh'],
    [t('往返效率', 'Round-trip efficiency'), pct(b.efficiency)],
    [t('放电折旧', 'Discharge wear'), money(b.wear) + '/kWh'],
    [t('基础负荷 / 光伏倍率', 'Load / PV scaling'), pct(lab.loadScale) + ' / ' + pct(lab.pvScale)],
  ]
  // Round-off in a charge/discharge sequence scales with the day's throughput.
  // Never apply this tolerance to measured inputs, prices, costs or the solver.
  const tolerance = 64 * Number.EPSILON * (s.charge + s.discharge)
  const flow = (value: number) => compact(value <= tolerance ? 0 : value)
  const eachHour = rows
    .map(
      (r) =>
        `<tr><th scope="row">${time(r.hour)}</th>${cells([
          compact(r.load),
          compact(r.pv),
          String(r.price),
          flow(r.grid),
          flow(r.charge),
          flow(r.discharge),
          flow(r.curtailed),
          flow(r.loss),
          fmt(100 * r.soc, 1),
          compact(r.cost),
        ])}</tr>`,
    )
    .join('')
  const totals = [
    compact(s.load),
    compact(s.pv),
    '—',
    flow(s.grid),
    flow(s.charge),
    flow(s.discharge),
    flow(s.curtailed),
    flow(s.loss),
    '—',
    compact(s.cost),
  ]
  const peakChange = s.peak - base.peak
  const peak =
    peakChange > 0
      ? t('购电峰值升高', 'Peak imports rose by')
      : t('购电峰值下降', 'Peak imports fell by')
  const peakNote =
    Math.abs(peakChange) < 0.05
      ? t('与基准相比，购电峰值变化小于 0.05 kW。', 'Peak imports changed by less than 0.05 kW.')
      : `${peak} ${fmt(Math.abs(peakChange))} kW${t('。', '.')}`
  const hint = `<p class="hint">${t('左右滑动表格可查看其余列。', 'Scroll sideways to see all columns.')}</p>`
  const comparison = t('四种方案的全天结果', 'Daily comparison')
  const ledger = t('逐时能量与成本', 'Hourly energy and cost')
  return `<!doctype html>
<html lang="${en ? 'en' : 'zh-CN'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title} · ${profile} · EnergyStorageLab</title><style>${css}</style></head>
<body>
<main>
<article>
  ${meta(1)}
  <h1>${title}</h1>
  ${job}
  <dl class="metrics${higher ? ' higher' : ''}">${definitions(summary)}</dl>
  ${trace(sim, t)}
  <dl class="battery">${definitions(batteryDay)}</dl>
  <h2>${comparison} <small>${t('基准', 'Base')} · ${escape(cases[0].label)}</small></h2>
  ${hint}
  <div class="scroll" tabindex="0" role="region" aria-label="${comparison}"><table class="policies">
    <thead><tr>${cells([t('方案', 'Plan'), ...(task ? [t('时段', 'Run time')] : []), t('购电费', 'Bill'), t('折旧', 'Wear'), t('总成本', 'Total'), t('峰值 kW', 'Peak kW'), t('光伏利用率', 'PV use')], 'th')}</tr></thead>
    <tbody>${result}</tbody>
  </table></div>
  <p class="note"><strong>${peakNote}</strong> ${t('成本含购电费和放电折旧，未计设备投资和需量电费。', 'Costs include grid imports and discharge wear. Capital costs and demand charges are excluded.')}</p>
  <h2>${t('实验条件', 'Model settings')}</h2>
  <dl class="settings">${definitions(model)}</dl>
  <p class="muted">${t('预知全天负荷、光伏和电价。禁止上网，电池首尾电量一致。', 'Known load, solar and prices for one day. No grid export. Battery energy ends at its starting level.')}</p>
</article>
<article>
  ${meta(2)}
  <h1>${ledger}</h1>
  <p>${t('每行 1 小时。能量单位为 kWh，电价为元/kWh，SOC 为时段结束百分比，成本为元。', 'One hour per row. Energy in kWh, tariff in CNY/kWh, end SOC in percent and cost in CNY.')}</p>
  ${task && start !== undefined ? `<p>${t('负荷含任务', 'Load includes the job')} · ${time(start)}–${time(start + task.duration)} · ${task.power} kW</p>` : ''}
  ${hint}
  <div class="scroll" tabindex="0" role="region" aria-label="${ledger}"><table class="ledger">
    <thead><tr>${cells([t('起点', 'Start'), t('负荷', 'Load'), t('光伏', 'PV'), t('电价', 'Rate'), t('购电', 'Import'), t('充电', 'Charge'), t('放电', 'Disch.'), t('弃光', 'Spill'), t('损耗', 'Loss'), 'SOC %', t('成本', 'Cost')], 'th')}</tr></thead>
    <tbody>${eachHour}</tbody>
    <tfoot><tr><th scope="row">${t('合计', 'Total')}</th>${cells(totals)}</tr></tfoot>
  </table></div>
  <h2>${t('全天收支核对', 'Daily balance checks')}</h2>
  <div class="balance">
  <p>${t('购电 + 光伏 ≈ 负荷 + 弃光 + 损耗', 'Grid + PV ≈ load + curtailed energy + losses')}</p>
  <p class="eq">${fmt(s.grid, 2)} + ${fmt(s.pv, 2)} ≈ ${fmt(s.load, 2)} + ${fmt(s.curtailed, 2)} + ${fmt(s.loss, 2)} kWh</p>
  <p>${t('购电费 + 放电折旧 ≈ 全天成本', 'Energy bill + discharge wear ≈ daily cost')}</p>
  <p class="eq">${money(s.bill)} + ${money(s.degradation)} ≈ ${money(s.cost)}</p>
  </div>
  <p class="muted">${t('按未舍入的逐时数据合计。复算请另存实验 JSON 和结果 CSV。', 'Totals use unrounded values. Save the JSON inputs and CSV results to reproduce this run.')}</p>
</article>
</main></body></html>`
}
