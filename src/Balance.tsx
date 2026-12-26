import { Dialog } from './Controls.tsx'
import type { Battery, Simulation } from './core/types.ts'
import type { I18n } from './lab.ts'
import { colors, fmt, names, time, money } from './lab.ts'
import { ArrowRight } from 'lucide-react'

export function Balance({
  sim,
  battery,
  hour,
  t,
  onClose,
}: {
  sim: Simulation
  battery: Battery
  hour: number
  t: I18n
  onClose: () => void
}) {
  const r = sim.rows[hour],
    start = hour ? sim.rows[hour - 1].energy : battery.capacity * battery.minSoc
  const self = Math.min(r.load, r.pv),
    solarCharge = Math.min(r.charge, r.pv - self)
  const fromGrid = Math.max(0, r.load - self - r.discharge)
  const energy = (v: number) => fmt(v, 3) + ' kWh'
  // Keep rounding of each displayed quantity below a tenth of a cent.
  const costQuantity = (value: number, rate: number) =>
    fmt(value, Math.max(3, Math.ceil(Math.log10(Math.max(rate, 1) * 500))))
  const eta = Math.sqrt(battery.efficiency)
  const rows = [
    { from: t('光伏', 'PV'), to: t('负荷', 'Load'), n: self, c: colors.pv },
    { from: t('光伏', 'PV'), to: t('电池', 'Battery'), n: solarCharge, c: colors.pv },
    { from: t('光伏', 'PV'), to: t('弃光', 'Curtailed'), n: r.curtailed, c: colors.baseline },
    { from: t('电网', 'Grid'), to: t('负荷', 'Load'), n: fromGrid, c: colors.grid },
    {
      from: t('电网', 'Grid'),
      to: t('电池', 'Battery'),
      n: r.charge - solarCharge,
      c: colors.grid,
    },
    { from: t('电池', 'Battery'), to: t('负荷', 'Load'), n: r.discharge, c: colors.optimal },
  ].filter((x) => x.n > 1e-9)
  const total = rows.reduce((n, x) => n + x.n, 0)
  return (
    <Dialog
      title={time(hour) + ' – ' + time(hour + 1) + ' · ' + names(t)[sim.strategy]}
      onClose={onClose}
    >
      <article className="guide balance">
        <h3>{t('这 1 小时的电去了哪里？', 'Where did the energy go?')}</h3>
        {rows.length === 0 ? (
          <p>{t('这一小时没有能量流动。', 'No energy flows this hour.')}</p>
        ) : (
          <div className="splits">
            {rows.map((x) => (
              <div key={x.from + x.to}>
                <span>
                  {x.from}
                  <ArrowRight />
                  {x.to}
                </span>
                <div className="bar">
                  <div style={{ background: x.c, width: (x.n / total) * 100 + '%' }} />
                </div>
                <strong>{energy(x.n)}</strong>
              </div>
            ))}
          </div>
        )}
        <div className="caption">
          {t(
            '交流侧按 1 小时结算，图中光伏供电量已扣除弃光。',
            'One-hour AC flows. The scene excludes curtailed generation from PV used.',
          )}
        </div>
        <h3>{t('电池电量变化', 'Battery inventory')}</h3>
        <p>
          {t(
            '期初电量 + 充电量 − 放电量 − 损耗 = 期末电量',
            'Start + charge − discharge − conversion losses = end',
          )}
        </p>
        <code>
          {[
            fmt(start, 3),
            ' + ',
            fmt(r.charge, 3),
            ' − ',
            fmt(r.discharge, 3),
            ' − ',
            fmt(r.loss, 3),
            ' ≈ ',
            energy(r.energy),
          ].join('')}
        </code>
        <p className="caption">
          {t('充电效率和放电效率各为', 'Charge and discharge efficiency each equal')}{' '}
          {fmt(eta * 100, 3)}%{t('。显示值经过四舍五入。', ' (rounded).')}
        </p>
        <h3>{t('这一小时的成本', 'Interval cost')}</h3>
        <p>
          {t(
            '电网购电量 × 电价 + 电池放电量 × 单位折旧',
            'Grid imports × tariff + discharge × unit wear',
          )}
        </p>
        <code>
          {costQuantity(r.grid, r.price)} × {r.price} + {costQuantity(r.discharge, battery.wear)} ×{' '}
          {battery.wear} ≈ {money(r.cost)}
        </code>
        <p className="caption">
          {t(
            '当天其余时段也会受到这次充放电的影响。比较策略时请看全天总成本。',
            'Dispatch now affects other hours too. Compare full-day costs across policies.',
          )}
        </p>
      </article>
    </Dialog>
  )
}
