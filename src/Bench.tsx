import { useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction, CSSProperties } from 'react'
import {
  Activity,
  ArrowDownToLine,
  Atom,
  BatteryMedium,
  BookOpen,
  ChartSpline,
  ChevronRight,
  CircleHelp,
  Clock3,
  ExternalLink,
  Layers3,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Thermometer,
  Zap,
} from 'lucide-react'
import { Control, Dialog, NumberField } from './Controls.tsx'
import { CellVisual } from './CellVisual.tsx'
import { PackVisual } from './PackVisual.tsx'
import { HeatVisual } from './HeatVisual.tsx'
import { Gauge, Trace } from './Trace.tsx'
import { benchCSV, calculate } from './bench-data.ts'
import type { BenchState, Measures } from './bench-data.ts'
import { defaultCell } from './core/cell.ts'
import type { CellInput } from './core/cell.ts'
import { download, fmt, pct } from './lab.ts'
import type { I18n } from './lab.ts'
import { Investigation } from './Investigation.tsx'
import { RecordBook } from './RecordBook.tsx'

export type BenchPage = 'cell' | 'thermal' | 'pack'
export const isBenchPage = (s: string): s is BenchPage =>
  s === 'cell' || s === 'thermal' || s === 'pack'
export const initialBench: BenchState = {
  input: defaultCell,
  index: 50,
  series: 100,
  parallel: 100,
  conductance: 0.05,
}
type SetBench = Dispatch<SetStateAction<BenchState>>

interface Props {
  state: BenchState
  reference: BenchState | undefined
  pin: (value: BenchState | undefined) => void
  page: BenchPage
  set: SetBench
  t: I18n
  en: boolean
  paused: boolean
  repo: string
  apply: (capacity: number) => void
}

const compact = (x: number, d = 2) =>
  Math.abs(x) > 0 && Math.abs(x) < 10 ** -d ? String(+x.toPrecision(3)) : String(+x.toFixed(d))
function PanelInputs({
  state,
  page,
  set,
  t,
  reset,
}: Pick<Props, 'state' | 'page' | 'set' | 't'> & { reset: () => void }) {
  const { input, conductance, series, parallel } = state
  const patch = (a: Partial<CellInput>) =>
    set((old) => ({
      ...old,
      // Electrical comparisons hold SOC fixed. Thermal comparisons hold elapsed time fixed.
      index:
        page !== 'thermal' && a.direction && old.input.direction !== a.direction
          ? 100 - old.index
          : old.index,
      input: { ...old.input, ...a },
    }))
  return (
    <section className="panel bench-controls">
      <div className="panel-heading">
        <h2>
          <SlidersHorizontal />
          {t('实验条件', 'Parameters')}
        </h2>
        <button className="text-btn reset-cell" onClick={reset}>
          <RotateCcw />
          {t('重置', 'Reset')}
        </button>
      </div>
      <div
        className="segments direction"
        role="group"
        aria-label={t('电流方向', 'Current direction')}
      >
        <button
          aria-pressed={input.direction === 'discharge'}
          onClick={() => patch({ direction: 'discharge' })}
        >
          {t('恒流放电', 'Discharge')}
        </button>
        <button
          aria-pressed={input.direction === 'charge'}
          onClick={() => patch({ direction: 'charge' })}
        >
          {t('恒流充电', 'Charge')}
        </button>
      </div>
      <div className="bench-fields">
        <Control
          label={t('电芯容量', 'Cell capacity')}
          value={input.capacityAh}
          onChange={(capacityAh) => patch({ capacityAh })}
          min={1}
          max={5}
          step={0.1}
          unit="Ah"
        />
        <div className="rate-block">
          <Control
            label={t('充放电倍率', 'C-rate')}
            value={input.cRate}
            onChange={(cRate) => patch({ cRate })}
            min={0.1}
            max={2}
            step={0.1}
            unit="C"
          />
          <div className="rate-presets">
            {[0.2, 0.5, 1, 2].map((rate) => (
              <button
                key={rate}
                onClick={() => patch({ cRate: rate })}
                aria-pressed={input.cRate === rate}
              >
                {rate}C
              </button>
            ))}
          </div>
        </div>
        <Control
          label={t('电芯内阻', 'Resistance')}
          value={input.resistanceMohm}
          onChange={(resistanceMohm) => patch({ resistanceMohm })}
          min={0}
          max={80}
          unit="mΩ"
        />
      </div>
      {page === 'thermal' ? (
        <div className="aux-fields">
          <Control
            label={t('等效热导', 'Conductance')}
            unit="W/K"
            min={0}
            step={0.005}
            max={0.1}
            value={conductance}
            onChange={(conductance) => set((old) => ({ ...old, conductance }))}
          />
        </div>
      ) : page === 'pack' ? (
        <div className="aux-fields pack-fields">
          <div className="spaced">
            <span>{t('串联数', 'Series')}</span>
            <NumberField
              min={1}
              max={400}
              unit="S"
              label={t('串联数', 'Series')}
              value={series}
              onChange={(series) => set((old) => ({ ...old, series }))}
            />
          </div>
          <div className="spaced">
            <span>{t('并联数', 'Parallel')}</span>
            <NumberField
              min={1}
              max={2000}
              unit="P"
              label={t('并联数', 'Parallel')}
              value={parallel}
              onChange={(parallel) => set((old) => ({ ...old, parallel }))}
            />
          </div>
        </div>
      ) : (
        <div className="current-callout">
          <div className="spaced">
            <span>
              <Zap />
              {t('电流', 'Current')}
            </span>
            <b>
              {input.direction === 'charge' ? '−' : '+'}
              {compact(input.capacityAh * input.cRate)} A
            </b>
          </div>
          <p>{t('倍率 × 额定容量，放电为正。', 'C-rate × capacity. Discharge is positive.')}</p>
        </div>
      )}
    </section>
  )
}

function Readings({
  t,
  page,
  m,
  index,
  charge,
}: {
  t: I18n
  page: BenchPage
  m: Measures
  index: number
  charge: boolean
}) {
  const cell = m.cell.points[index],
    pack = m.pack.points[index],
    heat = m.heat.points[index]
  const voltage =
    cell.terminalV === cell.ocvV || Math.abs(cell.terminalV - cell.ocvV) >= 0.001
      ? fmt(cell.terminalV, 3)
      : compact(cell.terminalV, 5)
  const rows =
    page === 'cell'
      ? [
          [t('端电压', 'Terminal voltage'), voltage, 'V'],
          [t('开路电压', 'Open circuit'), fmt(cell.ocvV, 3), 'V'],
          [t('端口功率', 'Terminal power'), compact(cell.terminalW, 3), 'W'],
          [t('欧姆发热功率', 'Joule heating'), compact(cell.lossW, 4), 'W'],
        ]
      : page === 'thermal'
        ? [
            [t('热源功率', 'Heat source'), compact(cell.lossW, 4), 'W'],
            [t('散热功率', 'Heat rejection'), compact(heat.riseK * m.heat.conductanceWK, 4), 'W'],
            [t('相对环境温升', 'Rise ΔT'), compact(heat.riseK, 3), 'K'],
            [t('绝热温升', 'Adiabatic rise'), compact(heat.adiabaticK, 3), 'K'],
          ]
        : [
            [t('整包电压', 'Pack voltage'), compact(pack.terminalV, 5), 'V'],
            [t('整包电流', 'Pack current'), compact(m.pack.currentA), 'A'],
            [t('直流端口功率', 'DC power'), compact(pack.terminalKW, 3), 'kW'],
            [t('等效内阻', 'Resistance'), compact(m.pack.resistanceOhm * 1000, 3), 'mΩ'],
          ]
  return (
    <section className="panel bench-readings">
      <div className="panel-heading">
        <h2>
          <Activity />
          {t('实时读数', 'Readings')}
        </h2>
        <span className="bench-status">
          <i />
          {charge ? t('充电', 'Charge') : t('放电', 'Discharge')}
        </span>
      </div>
      <div className="readings-main">
        <Gauge soc={cell.soc} t={t} />
        <dl className="reading-list">
          {rows.map(([label, value, unit]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value}
                <small>{unit}</small>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function PlotPanel({
  page,
  t,
  index,
  m,
  seek,
  charge,
}: {
  page: BenchPage
  t: I18n
  index: number
  m: Measures
  seek: (i: number) => void
  charge: boolean
}) {
  const { cell, heat, pack } = m
  const [power, setPower] = useState(false)
  const thermal = page === 'thermal',
    isPack = page === 'pack'
  const curves =
    thermal && power
      ? [
          {
            color: 'var(--violet)',
            name: t('欧拉法绝对误差', 'Absolute Euler error'),
            data: heat.points.map((p) => p.errorK),
          },
        ]
      : thermal
        ? [
            {
              color: 'var(--sun)',
              name: t('解析温升', 'Analytical'),
              data: heat.points.map((p) => p.riseK),
            },
            {
              color: 'var(--blue)',
              name: t('绝热', 'Adiabatic'),
              dash: '6 5',
              data: heat.points.map((p) => p.adiabaticK),
            },
            {
              color: 'var(--violet)',
              name: t('欧拉法', 'Euler'),
              dash: '2 5',
              data: heat.points.map((p) => p.eulerK),
            },
          ]
        : power
          ? [
              {
                color: 'var(--accent)',
                name: t('端口功率幅值', '|Terminal power|'),
                data: isPack
                  ? pack.points.map((p) => Math.abs(p.terminalKW))
                  : cell.points.map((p) => Math.abs(p.terminalW)),
              },
              {
                color: 'var(--sun)',
                name: t('发热功率', 'Heat'),
                dash: '5 4',
                data: isPack ? pack.points.map((p) => p.lossKW) : cell.points.map((p) => p.lossW),
              },
            ]
          : [
              {
                color: 'var(--accent)',
                name: t('端电压', 'Terminal'),
                data: (isPack ? pack : cell).points.map((p) => p.terminalV),
              },
              {
                color: 'var(--blue)',
                name: t('开路电压', 'Open circuit'),
                dash: '6 5',
                data: (isPack ? pack : cell).points.map((p) => p.ocvV),
              },
            ]
  const unit = thermal ? 'K' : power ? (isPack ? 'kW' : 'W') : 'V'
  const v = (isPack ? pack : cell).points[index]
  const difference = Math.abs(v.ocvV - v.terminalV)
  return (
    <section className="panel plot-panel">
      <div className="panel-heading">
        <h2>
          <ChartSpline />
          {thermal
            ? t('温升曲线', 'Temperature rise')
            : isPack
              ? t('整包特性', 'Pack profile')
              : t('充放电曲线', 'Cell profile')}
        </h2>
        <div className="segments mini plot-select">
          <button aria-pressed={!power} onClick={() => setPower(false)}>
            {thermal ? t('温升', 'Rise') : t('电压', 'Voltage')}
          </button>
          <button aria-pressed={power} onClick={() => setPower(true)}>
            {thermal ? t('误差', 'Error') : t('功率', 'Power')}
          </button>
        </div>
      </div>
      <Trace
        {...{ curves, index, t, seek, unit }}
        fill={thermal ? 'none' : power ? 'energy' : 'gap'}
        duration={cell.durationMin}
      />
      <div className="plot-explanation">
        {thermal ? (
          <>
            <b>
              ΔT · {t('绝对误差', 'Absolute error')} {compact(heat.points[index].errorK, 5)} K
            </b>
            <span>
              {t('每步', 'Step')} {compact(cell.durationMin * 0.6, 3)} s ·{' '}
              {t('共 100 步', '100 steps')}
            </span>
          </>
        ) : power ? (
          <>
            <b>
              {charge ? t('已吸收', 'Absorbed') : t('已输出', 'Delivered')}{' '}
              {compact(isPack ? pack.points[index].terminalKWh : cell.points[index].terminalWh, 4)}{' '}
              {isPack ? 'kWh' : 'Wh'}
            </b>
            <span>
              {t(
                '阴影为端口功率幅值对时间的积分，分钟需换算成小时。',
                'Shaded area integrates |power|. Convert minutes to hours.',
              )}
            </span>
          </>
        ) : (
          <>
            <b>|ΔU| = |I|R = {compact(difference, 5)} V</b>
            <span>
              {difference < 1e-10
                ? t('内阻为零，两条线完全重合。', 'With zero resistance, both curves coincide.')
                : charge
                  ? t(
                      '充电时端电压高于开路电压。',
                      'On charge, terminal voltage exceeds open circuit.',
                    )
                  : t(
                      '放电时端电压低于开路电压。',
                      'On discharge, terminal voltage falls below open circuit.',
                    )}
            </span>
          </>
        )}
      </div>
    </section>
  )
}

export function Bench({ page, state, set, t, en, paused, repo, apply, reference, pin }: Props) {
  const { input, index, conductance, series, parallel } = state
  const charge = input.direction === 'charge'
  const m = useMemo(
    () => calculate({ input, conductance, series, parallel }),
    [input, conductance, series, parallel],
  )
  const { cell, heat } = m
  const point = cell.points[index]
  const [playing, play] = useState(false)
  const seek = (index: number) => {
    play(false)
    set((old) => ({ ...old, index }))
  }
  useEffect(() => {
    play(false)
  }, [page, input.direction])
  useEffect(() => {
    if (!playing || paused) return
    if (index === 100) {
      play(false)
      return
    }
    const tick = window.setTimeout(
      () => set((old) => ({ ...old, index: Math.min(100, old.index + 1) })),
      130,
    )
    return () => window.clearTimeout(tick)
  }, [index, paused, playing, set])
  const modes = [
    ['cell', t('充放电', 'Cell'), Atom],
    ['thermal', t('温升', 'Heat'), Thermometer],
    ['pack', t('电池包', 'Pack'), Layers3],
  ] as const
  const title =
    page === 'cell'
      ? t('锂离子电池充放电', 'Li-ion charge and discharge')
      : page === 'thermal'
        ? t('电芯发热与散热', 'Cell heating and cooling')
        : t('从单电芯到电池包', 'From cell to pack')
  const prompt =
    page === 'cell'
      ? t(
          '改变充放电倍率，观察锂离子迁移、端电压和能量损耗。',
          'Change the C-rate to explore ion motion, voltage and energy loss.',
        )
      : page === 'thermal'
        ? t(
            '发热功率相同，散热条件怎样影响温升？',
            'How does cooling change the temperature rise at fixed heat generation?',
          )
        : t(
            '电芯数量相同，改变串并联方式会影响哪些量？',
            'What changes if you rearrange the same number of cells?',
          )
  const chartTitle =
    page === 'cell'
      ? t('电芯剖面', 'Cell cross section')
      : page === 'thermal'
        ? t('热量收支', 'Heat transfer')
        : t('等效连接示意', 'Ideal pack topology')
  return (
    <div className={`bench bench-${page}`}>
      <div className="heading-row">
        <div>
          <h1>{title}</h1>
          <p>{prompt}</p>
        </div>
        <div className="bench-actions">
          <div
            className="bench-modes"
            role="group"
            aria-label={t('电芯实验模块', 'Cell experiments')}
          >
            {modes.map(([id, name, Icon]) => (
              <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>
                <Icon />
                {name}
              </a>
            ))}
          </div>
          <button
            className="btn primary bench-export"
            onClick={() => download('EnergyStorageLab-' + page + '.csv', benchCSV(page, m))}
          >
            <ArrowDownToLine />
            {t('导出 CSV', 'Export CSV')}
          </button>
        </div>
      </div>
      <div className="bench-stage">
        <PanelInputs
          {...{ state, page, set, t }}
          reset={() => {
            play(false)
            set(initialBench)
          }}
        />
        <section className="cell-screen">
          <div className="panel-heading">
            <h2>
              {page === 'thermal' ? (
                <Thermometer />
              ) : page === 'pack' ? (
                <BatteryMedium />
              ) : (
                <Atom />
              )}
              {chartTitle}
            </h2>
            <span className="screen-caption">
              {page === 'pack'
                ? `${series}S · ${parallel}P`
                : page === 'thermal'
                  ? `Cθ = ${heat.heatCapacityJK} J/K`
                  : charge
                    ? 'SOC 10% → 90%'
                    : 'SOC 90% → 10%'}
            </span>
          </div>
          <div className="cell-viewport">
            {page === 'cell' ? (
              <CellVisual charge={charge} soc={point.soc} playing={playing && !paused} en={en} />
            ) : page === 'pack' ? (
              <PackVisual series={series} parallel={parallel} soc={point.soc} en={en} />
            ) : (
              <HeatVisual
                en={en}
                heatW={heat.heatW}
                lossW={heat.points[index].riseK * conductance}
                riseK={heat.points[index].riseK}
                playing={playing && !paused}
              />
            )}
          </div>
          <div className="bench-player">
            <button
              className="play"
              aria-label={
                playing ? t('暂停演示', 'Pause experiment') : t('播放演示', 'Play experiment')
              }
              onClick={() => {
                if (!playing && index === 100) set((old) => ({ ...old, index: 0 }))
                play(!playing)
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={index}
              onChange={(e) => seek(+e.target.value)}
              aria-label={t('实验进度', 'Experiment progress')}
              aria-valuetext={compact(point.minutes, 2) + ' min · SOC ' + pct(point.soc)}
              style={{ '--fill': index + '%' } as CSSProperties}
            />
            <span>
              <b>{fmt(point.minutes, 1)}</b> / {compact(cell.durationMin, 1)} min
            </span>
            <button
              className="icon-btn"
              aria-label={t('回到起点', 'Restart trace')}
              onClick={() => seek(0)}
            >
              <RotateCcw />
            </button>
          </div>
        </section>
        <Readings {...{ t, page, m, index, charge }} />
      </div>
      <div className="bench-bottom">
        <PlotPanel key={page} {...{ page, t, index, m, seek, charge }} />
        <Investigation {...{ state, set, m, t, page, apply }} />
      </div>
      <RecordBook
        {...{ page, state, reference, t, en, m }}
        pin={(value) => {
          play(false)
          pin(value)
        }}
        change={(next) => {
          play(false)
          set(next)
        }}
      />
      <div className="bench-learn">
        <div>
          <h2>
            <BookOpen />
            {page === 'cell'
              ? t('电荷去了哪里？', 'Where does the charge go?')
              : page === 'thermal'
                ? t('散热怎样改变温升？', 'How does cooling affect the rise?')
                : t('直流效率能直接用在微网吗？', 'Can DC efficiency stand in for AC efficiency?')}
          </h2>
          <p>
            {page === 'cell' ? (
              <>
                {charge
                  ? t(
                      '充电时，Li⁺ 从正极穿过电解质与隔膜，嵌入石墨负极。充电器通过外电路把电子送回负极。',
                      'During charging, Li⁺ crosses the electrolyte and separator into graphite. The charger returns electrons through the external circuit.',
                    )
                  : t(
                      '放电时，Li⁺ 从石墨负极脱嵌，经电解质与隔膜进入正极。电子走外电路，经过负载到达正极。',
                      'On discharge, Li⁺ leaves graphite and crosses the electrolyte and separator. Electrons travel through the load to the positive electrode.',
                    )}{' '}
                {t('截至当前，已转移', 'So far, the cell has transferred')}{' '}
                <b>{compact(point.movedAh, 4)} Ah</b>
                {t(' 的电荷，折合约 ', ' of charge, equivalent to about ')}
                <b>{compact((point.movedAh * 3600) / 96485.33, 5)} mol Li⁺</b>
                {t('，按每个锂离子对应一个电子计算。', ' at one electron per ion.')}{' '}
                <span className="formula">
                  n = 3600 Q<sub>Ah</sub> / F
                </span>
                {t('，F 取 96,485.33 C/mol。', ' with F = 96,485.33 C/mol.')}
              </>
            ) : page === 'thermal' ? (
              t(
                '热导固定且大于零时，温差越大，向环境散热越快。模型只考虑恒定欧姆热、恒定环境与均匀温度，不含化学反应热或温度反馈，结果仅用于比较数学模型。',
                'At fixed positive conductance, a larger temperature difference increases heat rejection. This uniform, constant-ambient model omits reaction heat and temperature feedback. Use it to compare equations only.',
              )
            ) : (
              t(
                '相同倍率下，直流往返效率只计电芯内阻。微网还涉及变流器和辅助设备，并用电量近似荷电状态。两套模型的效率和功率要分别设置。',
                'DC round-trip efficiency only includes cell resistance at matched rates. Grid-side efficiency also depends on converters and auxiliaries. The grid approximates SOC with energy and needs separate power and efficiency inputs.',
              )
            )}
          </p>
        </div>
        {repo && (
          <div className="source-buttons">
            <a
              className="btn"
              href={repo + '/blob/main/docs/' + page + '.md'}
              target="_blank"
              rel="noreferrer"
            >
              <BookOpen />
              {t('实验手册', 'Lab notes')}
              <ExternalLink />
            </a>
            {page === 'cell' && (
              <a
                className="btn"
                href={repo + '/blob/main/examples/cell_experiment.ipynb'}
                target="_blank"
                rel="noreferrer"
              >
                {t('Python 复算', 'Python notebook')}
                <ExternalLink />
              </a>
            )}
          </div>
        )}
      </div>
      <a
        className="next-study"
        href={page === 'cell' ? '#thermal' : page === 'thermal' ? '#pack' : '#lab'}
      >
        <span>
          <ChevronRight />
          {t('下一项实验', 'Next experiment')}
        </span>
        <strong>
          {page === 'cell'
            ? t('相同的热量，为什么温升不同？', 'Same heat, different rise?')
            : page === 'thermal'
              ? t('电芯串并联与可用能量', 'Scaling up to a battery pack')
              : t('光储微电网调度', 'Solar microgrid dispatch')}
          <ChevronRight />
        </strong>
      </a>
    </div>
  )
}

export function CellGuide({ t, repo, onClose }: { t: I18n; repo: string; onClose: () => void }) {
  return (
    <Dialog onClose={onClose} title={t('电芯实验指南', 'Cell lab guide')}>
      <div className="guide cell-guide">
        <h3>
          <CircleHelp />
          {t('从一个问题开始', 'Start with a question')}
        </h3>
        <p>
          {t(
            '把 1C 调到 2C，走完相同的荷电区间，端口输出和发热量怎样变化？先预测，再选倍率，对照曲线。切换充电，观察离子和电子如何反向运动。',
            'Compare 1C and 2C over the same state-of-charge window. Predict the heat loss, switch rates, then reverse the current and follow ions and electrons.',
          )}
        </p>
        <h3>
          <Clock3 />
          {t('如何读图', 'Read the traces')}
        </h3>
        <p>
          {t(
            '拖动时间轴或曲线可查看 101 个采样时刻。动画压缩了时间，粒子仅示意方向。电量范围为 10%–90%，正电流表示放电，能量以非负值累计。',
            'Drag the timeline or plot to explore 101 samples. Time is compressed. Particles illustrate direction only. The SOC window is 10–90%. Current is positive on discharge and accumulated energies are magnitudes.',
          )}
        </p>
        <h3>
          <BookOpen />
          {t('做一次对照实验', 'Compare two runs')}
        </h3>
        <p>
          {t(
            '在曲线下方点“记录为 A”，只改一个条件得到 B。两组结果按全程计算，导出记录另附各自的游标读数。三页分别保留 A，共用电芯条件。重置恢复默认参数，刷新页面会清空 A。',
            'Choose Save as A below the chart and change one setting for B. Export record includes both whole runs and both cursor readings. Each page holds its own A. Cell inputs are shared. Reset restores defaults. Reloading clears A.',
          )}
        </p>
        <h3>
          <Atom />
          {t('模型与单位', 'Model and units')}
        </h3>
        <p>
          {t(
            '切换充放电时，电芯和电池包保持当前荷电状态，时间轴会相应换算。温升实验保持相同经过时间，便于对照热量。',
            'Changing direction holds SOC constant for cell and pack, adjusting the time. The heat experiment holds elapsed time constant instead.',
          )}
        </p>
        <p>
          <code>U = (3.1 + SOC) − IR</code> <code>P{t('端', 'ₜ')} = UI</code>{' '}
          <code>P{t('热', 'ₕ')} = I²R</code>
        </p>
        <p>
          {t(
            'SOC 用 0 到 1 的小数，开路电压用 V，电流用 A，内阻换成 Ω，功率用 W。合成线性曲线只演示固定内阻与恒流，不模拟老化、极化、恒压尾段或真实安全边界。',
            'SOC is a fraction. Use V, A, Ω and W. This synthetic linear open-circuit curve assumes constant resistance and current. It omits ageing, polarization, constant-voltage charging and safety limits.',
          )}
        </p>
        <p>
          {t(
            '每个子实验的 CSV 格式不同。电芯 CSV 可交给 Python 复算，微网编辑器另用 24 小时负荷模板。实验设置在切换页面时保留，刷新后电芯恢复默认值。',
            'Each experiment has its own CSV format. Check the cell CSV with Python. The grid editor takes a separate 24-hour profile. Cell settings last until the page reloads.',
          )}
        </p>
        {repo && (
          <a
            className="text-link"
            href={repo + '/blob/main/docs/cell.md'}
            target="_blank"
            rel="noreferrer"
          >
            {t('查看推导、算例与文献', 'Derivations, examples and references')}
          </a>
        )}
      </div>
    </Dialog>
  )
}
