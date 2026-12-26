import { useMemo, useState } from 'react'
import { ArrowDownToLine } from 'lucide-react'
import type { Scenario, Task } from './core/types.ts'
import type { I18n } from './lab.ts'
import { scanStarts, startCSV } from './core/sweep.ts'
import { colors, download, money, time } from './lab.ts'
import { Plot } from './Charts.tsx'

interface Props {
  t: I18n
  scenario: Scenario
  job: Task
  shiftOnly: number
  best: number
}
export function StartSweep({ t, scenario, job, shiftOnly, best }: Props) {
  const sweep = useMemo(() => scanStarts(scenario, job), [scenario, job])
  const [checkHour, setCheckHour] = useState<number | null>(null)
  const sameStart = sweep[shiftOnly - job.earliest]
  const extra = sameStart.optimal.cost - sweep[best - job.earliest].optimal.cost
  const fixed = sweep.find((row) => row.start === checkHour) ?? sameStart
  return (
    <section className="panel chart-panel start-scan">
      <div className="panel-heading">
        <h2>
          {t('开工时刻与全天成本', 'Daily cost by start time')}
          <span className="tag">
            {sweep.length} {t('种方案', sweep.length === 1 ? 'start' : 'starts')}
          </span>
        </h2>
        <button
          className="text-btn"
          aria-label={t('导出开工时刻扫描 CSV', 'Export start-time sweep CSV')}
          onClick={() => download('wattshift-starts.csv', startCSV(sweep))}
        >
          <ArrowDownToLine /> CSV
        </button>
      </div>
      <p className="caption">
        {t('无储能时最优开工为 ', 'Best without storage at ')}
        {time(shiftOnly)}
        {t('，加储能后为 ', ', with storage at ')}
        {time(best)}
        {t('。', '.')}{' '}
        {shiftOnly !== best && (
          <>
            {t('与固定在 ', 'Allowing the start to move from ')}
            {time(shiftOnly)}
            {t(' 加储能相比，重新选时再省 ', ' saves an additional ')}
            {money(extra)}
            {t('。', '.')}
          </>
        )}
      </p>
      <Plot
        t={t}
        unit="¥"
        height={184}
        labels={sweep.map((row) => time(row.start))}
        cursorLabel={t('开工时刻', 'Start time')}
        caption={t('按开工时刻对比全天成本', 'Daily cost by start')}
        hour={fixed.start - job.earliest}
        onHour={(i) => setCheckHour(sweep[i].start)}
        series={[
          {
            label: t('含储能', 'With battery'),
            data: sweep.map((row) => row.optimal.cost),
            color: colors.optimal,
            style: 'bar',
          },
          {
            label: t('无储能', 'No battery'),
            data: sweep.map((row) => row.baseline.cost),
            color: colors.load,
            style: 'dash',
          },
        ]}
      />
      <div className="fixed-start">
        <label>
          {t('固定开工时刻', 'Hold start fixed')}
          <select value={fixed.start} onChange={(e) => setCheckHour(+e.target.value)}>
            {sweep.map((row) => (
              <option value={row.start} key={row.start}>
                {time(row.start)}
              </option>
            ))}
          </select>
        </label>
        <div>
          {t('无储能成本', 'No battery')}
          <b>{money(fixed.baseline.cost)}</b>
        </div>
        <div>
          {t('含储能成本', 'With battery')}
          <b>{money(fixed.optimal.cost)}</b>
        </div>
        <div aria-live="polite">
          {t('同一开工时刻节省', 'Battery savings')}
          <b>{money(fixed.baseline.cost - fixed.optimal.cost)}</b>
        </div>
      </div>
      <p className="caption">
        {t(
          '点选图表或切换时刻，用相同的任务时间比较储能收益。此处仅查看，不改变上方的任务窗口和排程。',
          'Select a bar or time to isolate battery savings at that start. This comparison leaves the job window and schedule unchanged.',
        )}
      </p>
    </section>
  )
}
