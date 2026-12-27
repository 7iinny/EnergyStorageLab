import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  Equal,
  Flame,
  Layers3,
  Scale,
} from 'lucide-react'
import { runCell } from './core/cell.ts'
import { isHosted, transfer } from './packLink.ts'
import type { BenchPage } from './Bench.tsx'
import { packProfile, type BenchState, type Measures } from './bench-data.ts'
import { pct } from './lab.ts'
import type { I18n } from './lab.ts'

interface Props {
  t: I18n
  page: BenchPage
  state: BenchState
  m: Measures
  set: Dispatch<SetStateAction<BenchState>>
  apply: (capacity: number) => void
}

const number = (v: number, d = 2) =>
  (v !== 0 && Math.abs(v) < Math.pow(10, -d) ? +v.toPrecision(3) : +v.toFixed(d)).toLocaleString(
    'en-US',
    { maximumFractionDigits: 9 },
  )
const amount = (v: number, u: string, d = 2) => (
  <b>
    {number(v, d)} <small>{u}</small>
  </b>
)
const efficiency = (v: number) => (v < 1 && v > 0.9995 ? (100 * v).toFixed(4) + '%' : pct(v))

function SendPack({ pack, t }: { pack: Measures['pack']; t: I18n }) {
  const [sending, setSending] = useState(false)
  const [message, notify] = useState('')
  if (!isHosted('lab')) return null
  async function send() {
    setSending(true)
    notify('')
    try {
      await transfer('lab', 'replay', packProfile(pack))
      notify(t('电池包已送到 PackReplay。', 'Pack received by PackReplay.'))
    } catch {
      notify(
        t(
          '连接失败，可用本页“导出 CSV”在 PackReplay 导入。',
          'Transfer failed. Export CSV here and import it in PackReplay.',
        ),
      )
    } finally {
      setSending(false)
    }
  }
  return (
    <>
      <button className="btn" disabled={sending} onClick={send}>
        {sending ? t('连接中…', 'Connecting…') : t('发送到 PackReplay', 'Send to PackReplay')}
        <ArrowRight />
      </button>
      {message && <small role="status">{message}</small>}
    </>
  )
}

function Prediction({ state, t, set }: Pick<Props, 'state' | 't' | 'set'>) {
  const { input } = state
  const [choice, choose] = useState<number | null>(null)
  const zero = input.resistanceMohm === 0
  const correct = zero ? 0 : 2
  const a = runCell({ ...input, cRate: 1 }),
    b = runCell({ ...input, cRate: 2 })
  const choices = zero ? [0, 2, 4] : [1, 2, 4]
  return (
    <div className="prediction">
      <p>
        <CircleHelp />
        {t(
          '相同电量区间内，1C 改为 2C，总损耗会怎样？',
          'Same SOC window, 1C to 2C. How does total loss change?',
        )}
      </p>
      <div className="answers">
        {choices.map((x) => (
          <button key={x} aria-pressed={choice === x} onClick={() => choose(x)}>
            {choice !== null && x === correct ? <Check /> : null}
            {x === 0 ? t('仍为零', 'Still zero') : x === 1 ? t('不变', 'Unchanged') : x + '×'}
          </button>
        ))}
      </div>
      {choice !== null && (
        <div className="prediction-result" role="status">
          <strong>
            {choice === correct
              ? t('判断正确。', 'Correct. ')
              : t('再看一次功率和时间。', 'Check power and duration. ')}
          </strong>
          {zero
            ? t(
                '内阻为零时，两次欧姆损耗都为零，不能做比值。',
                'At zero resistance both losses vanish. The ratio is undefined.',
              )
            : t(
                '功率 I²R 变为 4 倍，时间减半，累计损耗变为 2 倍。',
                'I²R quadruples, time halves, so total loss doubles.',
              )}
          <div>
            {[a, b].map((r, i) => (
              <button
                key={i}
                onClick={() =>
                  set((old) => ({ ...old, input: { ...old.input, cRate: i + 1 }, index: 100 }))
                }
              >
                <b>{i + 1}C</b> {number(r.points[0].lossW, 5)} W × {number(r.durationMin / 60)} h ={' '}
                {number(r.lossWh, 5)} Wh <ChevronRight />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
export function Investigation({ state, t, page, m, set, apply }: Props) {
  const { cell, heat, pack } = m
  const charge = cell.currentA < 0
  const fullIn = charge ? cell.terminalWh : cell.idealWh
  const fullOut = charge ? cell.idealWh : cell.terminalWh
  const accepted = Math.round(pack.capacityKWh)
  const canApply = accepted > 0 && accepted <= 10000 && Math.abs(pack.capacityKWh - accepted) < 1e-8
  const scale = pack.capacityKWh < 1 ? 1000 : 1
  const unit = scale === 1 ? 'kWh' : 'Wh'
  const standard = pack.series === 100 && pack.parallel === 100
  const swapped = pack.series === 200 && pack.parallel === 50
  const [lastG, saveG] = useState(0.05)
  if (page === 'thermal')
    return (
      <section className="panel study-card">
        <div className="panel-heading">
          <h2>
            <Flame />
            {t('全程热量平衡', 'Full-pass heat balance')}
          </h2>
          <span>{number(heat.durationMin, 1)} min</span>
        </div>
        <div className="summary-equation">
          <span>
            {t('输入热量', 'Heat in')}
            {amount(heat.inputJ, 'J')}
          </span>
          <Equal />
          <span>
            {t('累计储热', 'Stored')}
            {amount(heat.storedJ, 'J')}
          </span>
          <i>+</i>
          <span>
            {t('累计散热', 'Rejected')}
            {amount(heat.releasedJ, 'J')}
          </span>
        </div>
        <div className="fraction-band">
          <i style={{ width: (heat.inputJ ? (100 * heat.storedJ) / heat.inputJ : 0) + '%' }} />
          <i style={{ flex: heat.inputJ ? 1 : 0 }} />
        </div>
        <p className="equation-line">Cθ · dΔT/dt = I²R − G · ΔT</p>
        <p>
          {heat.heatW === 0
            ? t(
                '内阻为零，模型中没有热源。增加内阻后再比较散热条件。',
                'No resistance means no heat source here. Increase resistance to compare cooling conditions.',
              )
            : heat.conductanceWK === 0
              ? t(
                  '绝热时，热量全部留在电芯内，三条温升曲线重合。',
                  'Under insulation, all heat stays in the cell. The three curves coincide.',
                )
              : t(
                  '热容固定为 50 J/K。与绝热线比较，再切到误差图，检查欧拉法的近似程度。',
                  'Heat capacity is 50 J/K. Compare with the adiabatic line, then inspect the Euler error.',
                )}
        </p>
        <button
          className="btn quick-experiment"
          onClick={() => {
            if (state.conductance > 0) saveG(state.conductance)
            set((old) => ({ ...old, conductance: old.conductance === 0 ? lastG : 0 }))
          }}
        >
          {heat.conductanceWK === 0
            ? t('设置热导', 'Set conductance') + ' ' + lastG + ' W/K'
            : t('尝试绝热', 'Try insulation')}
          <ArrowRight />
        </button>
      </section>
    )
  if (page === 'pack')
    return (
      <section className="panel study-card">
        <div className="panel-heading">
          <h2>
            <Layers3 />
            {t('容量与效率', 'Capacity and efficiency')}
          </h2>
          <span>
            {number(pack.cells)} {t('节', 'cells')}
          </span>
        </div>
        <div className="pack-summary">
          <span>
            {t('额定参考', 'Reference')} · {number(pack.referenceV, 1)} V ×{' '}
            {number(pack.capacityAh, 1)} Ah
          </span>
          {amount(pack.capacityKWh * scale, unit, 5)}
        </div>
        <dl className="reading-list">
          <div>
            <dt>{t('10%–90% 理想能量', 'Ideal 10–90% energy')}</dt>
            <dd>{amount(pack.idealKWh * scale, unit, 5)}</dd>
          </div>
          <div>
            <dt>{t('直流充入 / 放出', 'DC in / out')}</dt>
            <dd>
              {number(pack.chargeKWh * scale, 5)} / {number(pack.dischargeKWh * scale, 5)}{' '}
              <small>{unit}</small>
            </dd>
          </div>
          <div>
            <dt>{t('直流往返效率', 'DC round-trip efficiency')}</dt>
            <dd>{efficiency(pack.roundTripEfficiency)}</dd>
          </div>
        </dl>
        <p>
          {canApply
            ? t(
                '只带入参考容量和 10%–90% 范围。微网的交流功率、效率与折旧保持不变。',
                'Transfer the rating and 10–90% limits only. AC power, efficiency and wear stay unchanged.',
              )
            : t(
                '微网要求 1–10,000 kWh 范围内的整数容量。请调整串并联数，或试用 100S100P。',
                'The grid needs a whole rating of 1–10,000 kWh. Adjust the topology or try 100S100P.',
              )}
        </p>
        <div className="pack-actions">
          {canApply ? (
            <button className="btn primary use-pack" onClick={() => apply(accepted)}>
              {t('带入微网', 'Use in grid')} · {accepted} kWh
              <ArrowRight />
            </button>
          ) : (
            <button
              className="btn"
              onClick={() =>
                set((old) => ({
                  ...old,
                  series: 100,
                  parallel: 100,
                  input: { ...old.input, capacityAh: 3 },
                }))
              }
            >
              100S100P · 3 Ah
              <ArrowRight />
            </button>
          )}
          {(standard || swapped) && (
            <button
              className="btn swap-pack"
              onClick={() =>
                set((old) => ({
                  ...old,
                  series: standard ? 200 : 100,
                  parallel: standard ? 50 : 100,
                }))
              }
            >
              {t('对照', 'Compare')} {standard ? '200S50P' : '100S100P'}
            </button>
          )}
          <SendPack pack={pack} t={t} />
        </div>
      </section>
    )
  return (
    <section className="panel study-card">
      <div className="panel-heading">
        <h2>
          <Scale />
          {t('全程能量收支', 'Full-pass balance')}
        </h2>
        <span>
          {number(cell.movedAh)} Ah · {number(cell.durationMin, 1)} min
        </span>
      </div>
      <div className="summary-equation">
        <span>
          {charge ? t('端口输入', 'Input') : t('理想能量', 'Ideal energy')}
          {amount(fullIn, 'Wh', 4)}
        </span>
        <Equal />
        <span>
          {charge ? t('理想储能', 'Stored') : t('端口输出', 'Output')}
          {amount(fullOut, 'Wh', 4)}
        </span>
        <i>+</i>
        <span>
          {t('内阻损耗', 'Loss')}
          {amount(cell.lossWh, 'Wh', 4)}
        </span>
      </div>
      <div className="fraction-band">
        <i style={{ width: cell.efficiency * 100 + '%' }} />
        <i style={{ flex: 1 }} />
      </div>
      <div className="eff-caption">
        <span>
          {t('单程能量效率', 'One-way efficiency')} <b>{efficiency(cell.efficiency)}</b>
        </span>
        <span>
          {t('发热量', 'Heat')} {number(3600 * cell.lossWh, 2)} J
        </span>
      </div>
      <hr />
      <Prediction key={state.input.resistanceMohm} {...{ state, t, set }} />
    </section>
  )
}
