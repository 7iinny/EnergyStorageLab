import { useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowDownToLine,
  Cpu,
  Timer,
  BatteryCharging,
  TableProperties,
  ArrowUpRight,
  Clock3,
} from 'lucide-react'
import { Plot, cum } from './Charts.tsx'
import {
  colors,
  names,
  strategies,
  time,
  money,
  savings,
  fmt,
  pct,
  tariff,
  solarUse,
  download,
  resultCSV,
} from './lab.ts'
import type { I18n } from './lab.ts'
import type { Scenario, Simulation, Strategy, Task, ShiftResult } from './core/types.ts'
import { schedule } from './core/wattshift.ts'
import { simulate } from './core/engine.ts'
import { Sizing } from './Sizing.tsx'
import { Control } from './Controls.tsx'

export function Ledger({ sim, t }: { sim: Simulation; t: I18n }) {
  const items = [
    t('时段', 'Hour'),
    t('负荷', 'Load'),
    t('光伏', 'PV'),
    t('电价', 'Tariff'),
    t('购电', 'Import'),
    t('充电', 'Charge'),
    t('放电', 'Discharge'),
    t('弃光', 'Curtail.'),
    t('损耗', 'Loss'),
    t('剩余电量', 'Energy'),
    t('荷电状态', 'SOC'),
    t('成本', 'Cost'),
  ]
  const s = sim.summary
  return (
    <details className="panel ledger">
      <summary>
        <TableProperties />
        {t('逐时能量与成本明细', 'Hourly energy and cost ledger')}
      </summary>
      <div className="spaced ledger-intro">
        <p>
          {t(
            '每行 1 小时，能量单位为 kWh。电价为元/kWh，成本为元，已含放电折旧。',
            '1 hour per row. Energy in kWh, tariff in ¥/kWh and cost in ¥ including wear.',
          )}
        </p>
        <button
          className="btn"
          onClick={() => download('dispatch-' + sim.strategy + '.csv', resultCSV(sim))}
        >
          <ArrowDownToLine />
          CSV
        </button>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {items.map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sim.rows.map((r, i) => (
              <tr key={i}>
                <td>{time(i)}</td>
                {[
                  r.load,
                  r.pv,
                  r.price,
                  r.grid,
                  r.charge,
                  r.discharge,
                  r.curtailed,
                  r.loss,
                  r.energy,
                ].map((n, j) => (
                  <td key={j}>{j === 2 ? tariff(n) : fmt(n, 2)}</td>
                ))}
                <td>{pct(r.soc)}</td>
                <td>{fmt(r.cost, 2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>{t('合计', 'Total')}</th>
              {[
                s.load,
                s.pv,
                null,
                s.grid,
                s.charge,
                s.discharge,
                s.curtailed,
                s.loss,
                null,
                null,
                s.cost,
              ].map((n, i) => (
                <td key={i}>{n === null ? '—' : fmt(n, 2)}</td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
  )
}

type Suite = Record<Strategy, Simulation>
export function costTable(sims: Suite) {
  return [
    'strategy,bill_cny,wear_cny,total_cny,grid_kwh,peak_kw,loss_kwh,curtailed_kwh,cycles,pv_kwh,savings_fraction,pv_use_fraction',
    ...strategies.map((k) => {
      const s = sims[k].summary
      return [
        k,
        ...[s.bill, s.degradation, s.cost, s.grid, s.peak, s.loss, s.curtailed, s.cycles, s.pv].map(
          (n) => +n.toFixed(8),
        ),
        sims.baseline.summary.cost > 1e-8 ? 1 - s.cost / sims.baseline.summary.cost : '',
        s.pv > 1e-8 ? 1 - s.curtailed / s.pv : '',
      ].join(',')
    }),
  ].join('\r\n')
}

export function Comparison({
  sims,
  t,
  scenario,
  inspect,
  apply,
}: {
  apply: (capacity: number, power: number) => void
  sims: Suite
  t: I18n
  scenario: Scenario
  inspect: (k: Strategy) => void
}) {
  const labels = names(t),
    base = sims.baseline.summary
  const [metric, choose] = useState(0)
  const [vary, setVary] = useState(0)
  const prop = vary ? 'power' : 'capacity',
    b = scenario.battery
  const points = useMemo(() => {
    const n = Math.min(
      vary ? 5000 : 10000,
      Math.max(vary ? 200 : 500, Math.ceil((b[prop] * 1.5) / 10) * 10),
    )
    return Array.from({ length: 11 }, (_, i) => {
      const v = (n * i) / 10
      const s = simulate({ ...scenario, battery: { ...b, [prop]: v } }, 'optimal')
      return { v, value: base.cost - s.summary.cost }
    })
  }, [scenario, vary, prop, b, base.cost])
  const max = Math.max(...strategies.map((k) => sims[k].summary.cost), 1)
  return (
    <>
      <section className="panel compare-table">
        <div className="panel-heading">
          <h2>{t('相同输入下的四种策略', 'Policies on identical inputs')}</h2>
          <span className="caption">{t('单位 · 人民币 / 天', 'CNY per day')}</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {[
                  t('调度策略', 'Strategy'),
                  t('运行成本', 'Cost'),
                  t('节省率', 'Savings'),
                  t('购电费', 'Bill'),
                  t('放电折旧', 'Wear'),
                  t('购电峰值', 'Peak import'),
                  t('光伏利用率', 'PV use'),
                  t('等效循环', 'Cycles'),
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {strategies.map((k) => {
                const s = sims[k].summary
                return (
                  <tr key={k} className={k === 'optimal' ? 'focus-row' : ''}>
                    <td>
                      <button className="table-btn" onClick={() => inspect(k)}>
                        <i style={{ background: colors[k] }} />
                        {labels[k]}
                        <ArrowUpRight />
                      </button>
                    </td>
                    <td>
                      <div className="cost-cell">
                        <div className="bar">
                          <div
                            style={{ width: (s.cost / max) * 100 + '%', background: colors[k] }}
                          />
                        </div>
                        <b>{money(s.cost)}</b>
                      </div>
                    </td>
                    <td>{k === 'baseline' ? '—' : savings(base.cost, s.cost)}</td>
                    <td>{money(s.bill)}</td>
                    <td>{money(s.degradation)}</td>
                    <td>{fmt(s.peak)} kW</td>
                    <td>{solarUse(sims[k])}</td>
                    <td>{fmt(s.cycles, 2)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="caption">
          {t(
            '点击策略名查看该策略的能量流。相同成本可能对应不同的峰值功率。',
            'Open a policy name to inspect its flows. Equal costs can have different peak demand.',
          )}
        </p>
      </section>
      <section className="panel chart-panel">
        <div className="panel-heading">
          <h2>{t('策略轨迹', 'Policy trends')}</h2>
          <div className="segments mini">
            {[t('累计成本', 'Cost'), t('购电功率', 'Grid'), t('荷电状态', 'SOC')].map((s, i) => (
              <button key={i} aria-pressed={i === metric} onClick={() => choose(i)}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <Plot
          t={t}
          height={205}
          unit={['¥', 'kW', '%'][metric]}
          series={strategies.map((k) => ({
            label: labels[k],
            color: colors[k],
            data:
              metric === 0
                ? cum(sims[k].rows.map((h) => h.cost))
                : sims[k].rows.map((h) => (metric === 1 ? h.grid : h.soc * 100)),
            style: k === 'baseline' ? 'dash' : 'line',
          }))}
        />
      </section>
      <section className="panel chart-panel">
        <div className="panel-heading">
          <h2>{t('储能配置敏感性', 'Sizing sensitivity')}</h2>
          <div className="segments mini">
            {[t('容量', 'Capacity'), t('功率', 'Power'), t('联合扫描', 'Grid scan')].map((s, i) => (
              <button key={i} aria-pressed={i === vary} onClick={() => setVary(i)}>
                {s}
              </button>
            ))}
          </div>
        </div>
        {vary === 2 ? (
          <Sizing t={t} scenario={scenario} apply={apply} />
        ) : (
          <>
            <div className="caption">
              {t(
                '固定其余参数，重新优化 11 组配置。横轴为',
                '11 optimizations with other inputs fixed. X-axis in',
              )}{' '}
              {vary ? 'kW' : 'kWh'}
              {t(
                '，纵轴为相对无储能的单日节省额，不含购置费。',
                '. Savings vs. no storage, excluding equipment cost.',
              )}
            </div>
            <Plot
              t={t}
              unit="¥"
              labels={points.map((d) => d.v + '')}
              height={164}
              series={[
                {
                  label: t('日节省额', 'Daily savings'),
                  data: points.map((d) => d.value),
                  style: 'area',
                  color: colors.optimal,
                },
              ]}
            />
          </>
        )}
      </section>
    </>
  )
}

export function shiftSuite(scenario: Scenario, job: Task) {
  const fixed = { ...job, deadline: job.earliest + job.duration }
  const plans = [
    schedule(scenario, fixed, 'baseline'),
    schedule(scenario, job, 'baseline'),
    schedule(scenario, fixed),
    schedule(scenario, job),
  ]
  return plans
}
export const planNames = (t: I18n) => [
  t('立即执行', 'Immediate'),
  t('仅任务移时', 'Shift only'),
  t('仅储能调度', 'Battery only'),
  t('联合优化', 'Joint optimum'),
]
export function Shift({
  t,
  job,
  setJob,
  plans,
  scenario,
  detail,
  show,
}: {
  t: I18n
  job: Task
  setJob: (j: Task) => void
  plans: ShiftResult[]
  scenario: Scenario
  detail: number
  show: (i: number) => void
}) {
  const patch = (p: Partial<Task>) => setJob({ ...job, ...p })
  const best = plans[3],
    bill = (i: number) => plans[i].simulation.summary.cost

  const chosen = plans[detail]
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
  const titles = planNames(t)
  const hours = range(0, 23)
  const validStarts = range(job.earliest, job.deadline - job.duration)
  const sweep = useMemo(
    () =>
      validStarts.map(
        (start) =>
          schedule(scenario, { ...job, earliest: start, deadline: start + job.duration }).simulation
            .summary.cost,
      ),
    [scenario, job],
  )
  return (
    <>
      <section className="panel shift">
        <div className="panel-heading">
          <h2>
            <Cpu />
            WattShift <span className="tag">v1</span>
          </h2>
          <span className="caption">{t('连续算力任务', 'Continuous compute job')}</span>
        </div>
        <p className="muted-copy">
          {t(
            '在原负荷上新增一项不可中断的渲染任务。比较四组方案，观察延后开工与电池调度如何共同影响全天成本。',
            'Add an uninterrupted rendering job to your base load. Compare flexible timing and storage against running immediately.',
          )}
        </p>
        <div className="job-inputs">
          <label>
            {t('最早开工', 'Earliest start')}
            <select
              aria-label={t('最早开工', 'Earliest start')}
              value={job.earliest}
              onChange={(e) => patch({ earliest: +e.target.value })}
            >
              {range(0, job.deadline - job.duration).map((n) => (
                <option value={n} key={n}>
                  {time(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('交付截止', 'Deadline')}
            <select
              aria-label={t('交付截止', 'Deadline')}
              value={job.deadline}
              onChange={(e) => patch({ deadline: +e.target.value })}
            >
              {range(job.earliest + job.duration, 24).map((n) => (
                <option value={n} key={n}>
                  {time(n)}
                </option>
              ))}
            </select>
          </label>
          <Control
            label={t('时长', 'Duration')}
            unit="h"
            min={1}
            max={job.deadline - job.earliest}
            value={job.duration}
            onChange={(duration) => patch({ duration })}
          />
          <Control
            label={t('功率', 'Power')}
            unit="kW"
            min={1}
            max={5000}
            scaleMax={300}
            value={job.power}
            onChange={(power) => patch({ power })}
          />
        </div>
        <div className="job-stats">
          <div>
            <Clock3 />
            <span>{t('最优开工', 'Best start')}</span>
            <b>
              {time(best.start)} <ArrowRight /> {time(best.start + job.duration)}
            </b>
          </div>
          <div>
            <Timer />
            <span>{t('联合节省', 'Joint savings')}</span>
            <b>{money(bill(0) - bill(3))}</b>
          </div>
          <div>
            <BatteryCharging />
            <span>{t('移时后再加储能', 'Storage after shifting')}</span>
            <b>{money(bill(1) - bill(3))}</b>
          </div>
        </div>
        <div className="job-plans">
          {plans.map((plan, i) => (
            <button key={i} aria-pressed={detail === i} onClick={() => show(i)}>
              <span>{titles[i]}</span>
              <span className="task-track" aria-hidden="true">
                {hours.map((h) => (
                  <i
                    key={h}
                    className={
                      h >= plan.start && h < plan.start + job.duration
                        ? 'on'
                        : h >= job.earliest && h < job.deadline
                          ? 'open'
                          : ''
                    }
                  />
                ))}
              </span>
              <span>
                {time(plan.start)}–{time(plan.start + job.duration)}
              </span>
              <b>{money(bill(i))}</b>
            </button>
          ))}
        </div>
        <p className="caption">
          {t(
            '每格 1 小时。每个方案都完成相同任务，金额为含基础负荷和折旧的全天总成本。储能方案使用成本最优策略。',
            'Each cell is 1 h. Every plan finishes the same job. Totals include base demand and wear. Battery plans use least-cost dispatch.',
          )}
        </p>
      </section>
      <section className="panel chart-panel">
        <div className="panel-heading">
          <h2>
            {titles[detail]} · {t('调度结果', 'Dispatch')}
          </h2>
          <button
            className="text-btn"
            onClick={() => download('wattshift-' + detail + '.csv', resultCSV(chosen.simulation))}
          >
            <ArrowDownToLine />
            CSV
          </button>
        </div>
        <Plot
          t={t}
          unit="kW"
          series={[
            {
              label: t('原始负荷', 'Base load'),
              color: colors.load,
              style: 'dash',
              data: scenario.hours.map((h) => h.load),
            },
            {
              label: t('任务功率', 'Job'),
              color: colors.pv,
              style: 'bar',
              data: hours.map((h) =>
                h >= chosen.start && h < chosen.start + job.duration ? job.power : 0,
              ),
            },
            {
              label: t('总负荷', 'Total load'),
              color: colors.optimal,
              data: chosen.simulation.rows.map((h) => h.load),
            },
            {
              label: t('购电', 'Grid'),
              color: colors.grid,
              data: chosen.simulation.rows.map((h) => h.grid),
            },
          ]}
        />
      </section>
      <section className="panel chart-panel">
        <div className="panel-heading">
          <h2>{t('不同开工时刻的最优成本', 'Cost by feasible start')}</h2>
          <span className="tag">
            {sweep.length} {t('种方案', 'starts')}
          </span>
        </div>
        <Plot
          t={t}
          unit="¥"
          height={150}
          labels={validStarts.map(time)}
          series={[
            {
              label: t('含储能的全天成本', 'Day cost with battery'),
              data: sweep,
              color: colors.optimal,
              style: 'bar',
            },
          ]}
        />
      </section>
      <Ledger t={t} sim={chosen.simulation} />
    </>
  )
}
