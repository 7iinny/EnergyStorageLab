import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { repository, version } from '../package.json'
import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  ArrowLeftRight,
  Atom,
  BatteryCharging,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Cpu,
  Database,
  FileJson,
  FileSpreadsheet,
  FileText,
  Github,
  Languages,
  LayoutDashboard,
  Moon,
  Pause,
  Play,
  Settings2,
  Sun,
  TableProperties,
  TrendingDown,
  Wallet,
  Waypoints,
  Zap,
} from 'lucide-react'
import { compare } from './core/engine.ts'
import type { Simulation, Strategy, Task } from './core/types.ts'
import {
  colors,
  fmt,
  tariff,
  money,
  names,
  pct,
  preset,
  presetNames,
  restore,
  savings,
  solarUse,
  strategies,
  time,
  cacheKey,
  download,
  resultCSV,
  effective,
} from './lab.ts'
import type { I18n, Lab } from './lab.ts'
import { Dialog, Editor, Guide, Settings } from './Controls.tsx'
import { DispatchChart, Spark, cum } from './Charts.tsx'
import { Comparison, Ledger, Shift, shiftSuite, costTable, planNames } from './Experiments.tsx'
import Scene from './Scene.tsx'
import { Balance } from './Balance.tsx'
import { Handoff } from './Handoff.tsx'
import { isHosted, transfer } from './packLink.ts'
import { reportHTML } from './report.ts'
import reportCSS from './report.css?inline'
import { Bench, CellGuide, initialBench, isBenchPage } from './Bench.tsx'
import type { BenchPage } from './Bench.tsx'
import type { BenchState } from './bench-data.ts'
import './style.css'
import './theme.css'
import './bench.css'
import './print.css'

const repo = import.meta.env.VITE_REPO_URL ?? repository
const initial = restore()
const lang = new URLSearchParams(location.search).get('lang')
if (lang === 'en' || lang === 'zh') initial.en = lang === 'en'
type Page = BenchPage | 'lab' | 'compare' | 'wattshift'
function currentPage(): Page {
  const s = window.location.hash.slice(1)
  return s === 'compare' || s === 'wattshift' || s === 'lab' || isBenchPage(s) ? s : 'cell'
}
const themeKey = 'energy-storage-lab.theme'
function FeederExport({
  t,
  sim,
  capacity,
  label,
}: {
  t: I18n
  sim: Simulation
  capacity: number
  label: string
}) {
  const [state, set] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  async function send() {
    if (state === 'sending') return
    set('sending')
    try {
      // Rows already include scales and any scheduled job. No flexible task
      // record is sent, so the receiving site cannot add its demand twice.
      await transfer('lab', 'scope', {
        kind: 'EnergyStorageLab-dispatch',
        version: 1,
        capacityKWh: capacity,
        rows: sim.rows,
      })
      set('sent')
    } catch {
      set('failed')
    }
  }
  return (
    <>
      {isHosted('lab') && (
        <button onClick={send} disabled={state === 'sending'}>
          <Waypoints />
          <span>
            {state === 'sending'
              ? t('连接中…', 'Connecting…')
              : t('发送到 FeederScope', 'Send to FeederScope')}
            <small>
              {label} · {t('24 小时负荷、光伏和交流充放电', '24 hours of load, PV and AC dispatch')}
            </small>
          </span>
          <ArrowUpRight />
        </button>
      )}
      {(state === 'failed' || state === 'sent') && (
        <p role="status" className="handoff-status">
          {state === 'sent'
            ? t('已送到 FeederScope，请确认预览。', 'Review the data in FeederScope.')
            : t(
                '发送失败，可在微网调度中导出逐时计算结果 CSV，再到 FeederScope 导入。',
                'Transfer failed. Import the hourly results CSV from Microgrid into FeederScope.',
              )}
        </p>
      )}
    </>
  )
}
function readDark() {
  try {
    return localStorage.getItem(themeKey) === 'dark'
  } catch {
    return false
  }
}
function Metrics({ t, sim, base }: { t: I18n; sim: Simulation; base: Simulation }) {
  const summary = sim.summary
  const rows = sim.rows
  const delta = base.summary.cost - summary.cost
  const tiles = [
    {
      label: t('全天运行成本', 'Operating cost'),
      value: money(summary.cost),
      text: t('含折旧 ', 'Wear ') + money(summary.degradation),
      Icon: Wallet,
      color: colors.load,
      data: cum(rows.map((r) => r.cost)),
    },
    {
      label: t('相比无储能节省', 'Daily savings'),
      value: money(delta),
      text: t('节省率 ', 'Savings ') + savings(base.summary.cost, summary.cost),
      Icon: TrendingDown,
      color: delta < -0.001 ? 'var(--danger)' : colors.optimal,
      data: cum(rows.map((r, i) => base.rows[i].cost - r.cost)),
    },
    {
      label: t('购电峰值', 'Peak grid import'),
      value: fmt(summary.peak),
      suffix: 'kW',
      text: t('无储能 ', 'Baseline ') + fmt(base.summary.peak) + ' kW',
      Icon: Zap,
      color: colors.grid,
      data: rows.map((r) => r.grid),
    },
    {
      label: t('光伏利用率', 'Solar utilization'),
      value: solarUse(sim),
      text: t('弃光 ', 'Curtailed ') + fmt(summary.curtailed) + ' kWh',
      Icon: Sun,
      color: colors.pv,
      data: rows.map((r) => r.pv - r.curtailed),
    },
  ]
  return (
    <section className="metrics">
      {tiles.map(({ Icon, label, value, suffix, text, color, data }) => (
        <div className="panel metric" key={label}>
          <div>
            <Icon style={{ color }} />
            {label}
          </div>
          <strong style={{ color: label === tiles[1].label ? color : undefined }}>
            {value}
            {suffix && <small> {suffix}</small>}
          </strong>
          <span>{text}</span>
          <Spark data={data} color={color} />
        </div>
      ))}
    </section>
  )
}
function Inspector({
  sim,
  t,
  hour,
  explain,
}: {
  sim: Simulation
  t: I18n
  hour: number
  explain: () => void
}) {
  const r = sim.rows[hour],
    active = r.charge > 1e-7 || r.discharge > 1e-7
  const charging = r.charge > 1e-7
  const color = charging ? colors.charge : active ? colors.load : 'var(--mute)'
  const amount = r.discharge + r.charge
  return (
    <section className="panel inspector">
      <div className="panel-heading">
        <h2>
          <BatteryCharging />
          {t('储能状态', 'Battery')}
        </h2>
        <span className="status" style={{ color }}>
          <i />
          {sim.strategy === 'baseline'
            ? t('未启用', 'Off')
            : charging
              ? t('充电中', 'Charging')
              : active
                ? t('放电中', 'Discharging')
                : t('待机', 'Idle')}
        </span>
      </div>
      <div className="inspect-body">
        <div className="spaced">
          <span>{t('期末电量', 'End SOC')}</span>
          <strong>{pct(r.soc)}</strong>
        </div>
        <div className="meter" aria-label={'SOC ' + pct(r.soc)}>
          {Array.from({ length: 32 }, (_, i) => (
            <i
              key={i}
              style={{
                background:
                  'linear-gradient(90deg,' +
                  color +
                  ' ' +
                  (r.soc * 32 - i) * 100 +
                  '%,var(--rail) 0)',
              }}
            />
          ))}
        </div>
        <div className="readout">
          <span>{fmt(r.energy)} kWh</span>
          <span>{fmt(amount)} kW</span>
        </div>
        <hr />
        <div className="values">
          {[
            [t('分时电价', 'Tariff'), '¥' + tariff(r.price), ' /kWh'],
            [t('电网购电', 'Grid import'), fmt(r.grid), ' kWh'],
            [t('弃光电量', 'Curtailed PV'), fmt(r.curtailed), ' kWh'],
            [t('充放电损耗', 'Battery loss'), fmt(r.loss, 2), ' kWh'],
            [t('时段成本', 'Interval cost'), money(r.cost), ''],
          ].map(([k, v, u]) => (
            <div className="spaced" key={k}>
              <span>{k}</span>
              <strong>
                {v}
                <small>{u}</small>
              </strong>
            </div>
          ))}
        </div>
        <button className="explain" onClick={explain}>
          {t('查看本小时能量收支', 'Trace energy & cost')}
          <ChevronRight />
        </button>
      </div>
    </section>
  )
}
function App() {
  const [lab, setLab] = useState(initial.lab)
  const [en, setEn] = useState(initial.en)
  const [strategy, pick] = useState<Strategy>(initial.strategy)
  const [job, setJob] = useState(initial.job)
  const [detail, show] = useState(initial.detail)
  const [page, setPage] = useState<Page>(currentPage)
  const [bench, setBench] = useState(initialBench)
  const [references, setReferences] = useState<Partial<Record<BenchPage, BenchState>>>({})
  const [dark, setDark] = useState(readDark)
  const [packBefore, remember] = useState<typeof lab.battery | null>(null)
  const benchPage = isBenchPage(page)
  const [modal, open] = useState<'help' | 'edit' | 'export' | 'balance' | null>(null)
  const [hour, move] = useState(17),
    [playing, play] = useState(false),
    [mobileSettings, expand] = useState(false)
  const [saved, setSaved] = useState(true)
  const t: I18n = (cn, english) => (en ? english : cn)
  const label = names(t)
  const scenario = useMemo(() => effective(lab), [lab])
  const sims = useMemo(() => compare(scenario), [scenario])
  const sim = sims[strategy]
  const plans = useMemo(
    () => (page === 'wattshift' ? shiftSuite(scenario, job) : null),
    [scenario, job, page],
  )
  const row = sim.rows[hour]
  const tabs = [
    ['cell', t('电芯实验', 'Cell lab'), Atom],
    ['lab', t('微网调度', 'Microgrid'), LayoutDashboard],
    ['compare', t('策略对比', 'Compare'), ChartNoAxesCombined],
    ['wattshift', 'WattShift', Cpu],
  ] as const
  const close = () => open(null)
  // Only a confirmed WattShift handoff selects a plan. The ordinary microgrid
  // policy and the card used for the WattShift ledger are independent choices.
  function applyData(next: Lab, task?: Task, policy?: Strategy, fromWattShift = false) {
    setLab(next)
    if (!task || !policy) return
    remember(null)
    setJob(task)
    pick(policy)
    if (fromWattShift) show(policy === 'baseline' ? 1 : 3)
  }
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#09121e' : '#f4f7fa')
    try {
      localStorage.setItem(themeKey, dark ? 'dark' : 'light')
    } catch {
      // The current view still works when persistence is blocked.
    }
  }, [dark])
  const seek = (h: number) => {
    play(false)
    move((h + 24) % 24)
  }
  const inspect = (s: Strategy) => {
    pick(s)
    location.hash = 'lab'
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const go = () => {
      setPage(currentPage())
      open(null)
      play(false)
      expand(false)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    document.title = 'EnergyStorageLab · ' + (en ? 'Energy Storage Lab' : '储能实验室')
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ lab, en, job, strategy, detail }))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [lab, en, job, strategy, detail])
  useEffect(() => {
    if (!playing || modal || page !== 'lab') return
    const id = window.setInterval(() => move((n) => (n + 1) % 24), 1550)
    return () => clearInterval(id)
  }, [playing, modal, page])
  const csv = () =>
    page === 'compare' ? costTable(sims) : resultCSV(plans ? plans[detail].simulation : sim)
  const reportChoice = page === 'compare' ? 'optimal' : strategy
  function exportReport() {
    const labels = planNames(t)
    const html = reportHTML(
      {
        lab,
        en,
        version,
        cases: plans
          ? plans.map(({ simulation, start }, i) => ({ label: labels[i], sim: simulation, start }))
          : strategies.map((key) => ({ label: label[key], sim: sims[key] })),
        selected: plans ? detail : strategies.indexOf(reportChoice),
        task: plans ? job : undefined,
      },
      reportCSS,
    )
    download('eslab-' + (plans ? 'wattshift-' + detail : reportChoice) + '-report.html', html)
    close()
  }
  const pageLabel =
    page === 'lab'
      ? label[strategy]
      : page === 'compare'
        ? t('四种策略', 'All policies')
        : planNames(t)[detail]
  const priceRange = [
    Math.min(...scenario.hours.map((r) => r.price)),
    Math.max(...scenario.hours.map((r) => r.price)),
  ]
  return (
    <>
      <header className="top">
        <div className="shell nav">
          <a href="#cell" className="brand" aria-label="EnergyStorageLab">
            <img src="./mark.svg" alt="" />
            <span>
              EnergyStorage<b>Lab</b>
            </span>
          </a>
          <nav>
            {tabs.map(([id, title, Icon]) => (
              <a
                href={'#' + id}
                key={id}
                aria-current={(benchPage ? 'cell' : page) === id ? 'page' : undefined}
              >
                <Icon />
                {title}
              </a>
            ))}
          </nav>
          <div className="actions">
            <button
              className="icon-btn guide-btn"
              aria-label={t('实验指南', 'Guide')}
              onClick={() => open('help')}
            >
              <BookOpen />
              <span>{t('指南', 'Guide')}</span>
            </button>
            <button
              className="icon-btn theme-btn"
              aria-label={
                dark ? t('切换到浅色', 'Use light theme') : t('切换到深色', 'Use dark theme')
              }
              title={t('切换明暗主题', 'Switch theme')}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="icon-btn"
              onClick={() => setEn(!en)}
              aria-label={en ? '切换到中文' : 'Switch to English'}
            >
              <Languages />
              {en ? '中文' : 'EN'}
            </button>
            {repo && (
              <a
                className="icon-btn git"
                href={repo}
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
              >
                <Github />
              </a>
            )}
          </div>
        </div>
      </header>
      <main className="shell">
        {benchPage ? (
          <Bench
            page={page}
            en={en}
            t={t}
            state={bench}
            set={setBench}
            reference={references[page]}
            pin={(value) => setReferences((old) => ({ ...old, [page]: value }))}
            repo={repo}
            paused={modal !== null}
            apply={(capacity) => {
              remember(lab.battery)
              setLab({ ...lab, battery: { ...lab.battery, capacity, minSoc: 0.1, maxSoc: 0.9 } })
              inspect('optimal')
            }}
          />
        ) : (
          <>
            <div className="heading-row">
              <div>
                <h1>
                  {page === 'lab'
                    ? t('微电网调度', 'Microgrid dispatch')
                    : page === 'compare'
                      ? t('策略与容量对比', 'Strategies and sizing')
                      : t('WattShift 算力移时', 'WattShift scheduling')}
                </h1>
                <p>
                  {page === 'lab'
                    ? t(
                        '沿时间轴追踪光伏、负荷、电网与电池之间的能量流。',
                        'Follow a day of solar generation, demand, grid imports and storage.',
                      )
                    : page === 'compare'
                      ? t(
                          '保持负荷和电价不变，比较调度策略与 49 组容量、功率组合。',
                          'Compare four policies and 49 battery sizes with the same demand and prices.',
                        )
                      : t(
                          '一项计算任务可以推迟到几点？在截止前排好任务，比较用电成本。',
                          'Find a start time that meets the deadline and compare energy costs with and without storage.',
                        )}
                </p>
              </div>
            </div>
            {packBefore && (
              <div className="transfer" role="status">
                {t(
                  '已从电池包带入参考容量和 10%–90% 电量范围。交流功率、往返效率和折旧沿用微网设置。',
                  'Copied the pack rating and 10–90% limits. AC power, efficiency and wear retain the microgrid settings.',
                )}
                <button
                  onClick={() => {
                    setLab({
                      ...lab,
                      battery: {
                        ...lab.battery,
                        capacity: packBefore.capacity,
                        minSoc: packBefore.minSoc,
                        maxSoc: packBefore.maxSoc,
                      },
                    })
                    remember(null)
                  }}
                >
                  {t('恢复原容量与范围', 'Undo transfer')}
                </button>
                <button onClick={() => remember(null)}>{t('知道了', 'Dismiss')}</button>
              </div>
            )}
            <div className="tools">
              <div className="group">
                <label className="scene-select">
                  <Database />
                  <select
                    aria-label={t('实验场景', 'Scenario')}
                    value={lab.preset}
                    onChange={(e) => {
                      const i = +e.target.value
                      if (
                        lab.preset === 4 &&
                        !confirm(
                          t(
                            '切换会替换已应用的自定义曲线，请先导出需要保留的数据。继续吗？',
                            'Replace your applied custom profile? Export first if you need a copy.',
                          ),
                        )
                      )
                        return
                      setLab({ ...preset(i), battery: lab.battery })
                    }}
                  >
                    {presetNames(t).map(
                      (s, i) =>
                        (i !== 4 || lab.preset === 4) && (
                          <option key={i} disabled={i === 4} value={i}>
                            {s}
                          </option>
                        ),
                    )}
                  </select>
                  <ChevronDown />
                </label>
                <button className="btn" onClick={() => open('edit')}>
                  <TableProperties />
                  {t('编辑数据', 'Edit data')}
                </button>
              </div>
              {page === 'lab' ? (
                <div
                  className="segments policy"
                  role="group"
                  aria-label={t('调度策略', 'Strategy')}
                >
                  {strategies.map((k) => (
                    <button key={k} aria-pressed={strategy === k} onClick={() => pick(k)}>
                      {label[k]}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="caption scenario-caption">
                  {t('基准电价', 'Grid tariff')} ¥{tariff(priceRange[0])} – {tariff(priceRange[1])}{' '}
                  /kWh
                </div>
              )}
              <div className="group end">
                <button
                  className="btn narrow"
                  onClick={() => expand(!mobileSettings)}
                  aria-expanded={mobileSettings}
                >
                  <Settings2 />
                  {t('参数', 'Settings')}
                </button>
                <button className="btn primary export" onClick={() => open('export')}>
                  <ArrowDownToLine />
                  {t('导出', 'Export')}
                </button>
              </div>
            </div>
            {!saved && (
              <p role="alert" className="error">
                {t(
                  '浏览器未允许保存。关闭前请导出场景。',
                  'Storage unavailable. Export before closing.',
                )}
              </p>
            )}
            {page === 'lab' && <Metrics t={t} sim={sim} base={sims.baseline} />}
            <div className={'workspace ' + (mobileSettings ? 'expanded' : '')}>
              <div className="settings-wrap">
                <Settings
                  t={t}
                  lab={lab}
                  set={setLab}
                  reset={() =>
                    setLab({ ...lab, battery: preset().battery, loadScale: 1, pvScale: 1 })
                  }
                />
                <div className="local-note">
                  <Check />
                  {lab.preset === 4
                    ? t('自定义数据', 'Custom inputs')
                    : t('模拟数据', 'Synthetic data')}{' '}
                  · {t('本机计算', 'Local simulation')}
                </div>
              </div>
              <div className="content">
                {page === 'lab' && (
                  <>
                    <div className="overview">
                      <section className="panel live">
                        <div className="panel-heading">
                          <h2>
                            <Waypoints />
                            {t('微电网能量流', 'Microgrid flow')}
                          </h2>
                          <span className="hour">
                            <Clock3 />
                            {time(hour)} – {time(hour + 1)}
                          </span>
                        </div>
                        <div className="scene-box">
                          <Scene row={row} en={en} animate={modal === null} />
                        </div>
                        <div className="player">
                          <button
                            className="icon-btn"
                            aria-label={t('上一小时', 'Previous hour')}
                            onClick={() => seek(hour - 1)}
                          >
                            <ChevronLeft />
                          </button>
                          <button
                            className="play"
                            aria-label={playing ? t('暂停', 'Pause') : t('播放', 'Play')}
                            onClick={() => play(!playing)}
                          >
                            {playing ? <Pause /> : <Play />}
                          </button>
                          <button
                            className="icon-btn"
                            aria-label={t('下一小时', 'Next hour')}
                            onClick={() => seek(hour + 1)}
                          >
                            <ChevronRight />
                          </button>
                          <div className="scrub">
                            <input
                              type="range"
                              min={0}
                              max={23}
                              value={hour}
                              aria-label={t('查看时刻', 'Simulation hour')}
                              aria-valuetext={time(hour)}
                              style={{
                                background:
                                  'linear-gradient(90deg, var(--accent) ' +
                                  (hour / 23) * 100 +
                                  '%, #31455a 0)',
                              }}
                              onChange={(e) => seek(+e.target.value)}
                            />
                            <div>
                              {[0, 6, 12, 18, 23].map((h) => (
                                <span key={h} style={{ left: (h / 23) * 100 + '%' }}>
                                  {time(h)}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>
                      <Inspector t={t} sim={sim} hour={hour} explain={() => open('balance')} />
                    </div>
                    <DispatchChart t={t} sim={sim} hour={hour} onHour={seek} />
                    <div className="summary-line panel">
                      {[
                        [
                          <Activity />,
                          t('等效循环', 'Equivalent cycles'),
                          fmt(sim.summary.cycles, 2),
                        ],
                        [
                          <ArrowLeftRight />,
                          t('充 / 放电量', 'Charge / discharge'),
                          fmt(sim.summary.charge) + ' / ' + fmt(sim.summary.discharge) + ' kWh',
                        ],
                        [<Zap />, t('总损耗', 'Total loss'), fmt(sim.summary.loss, 2) + ' kWh'],
                        [<CircleDollarSign />, t('购电费', 'Energy bill'), money(sim.summary.bill)],
                      ].map(([ico, k, v], i) => (
                        <div key={i}>
                          {ico}
                          <span>{k}</span>
                          <strong>{v}</strong>
                        </div>
                      ))}
                    </div>
                    <Ledger t={t} sim={sim} />
                  </>
                )}
                {page === 'compare' && (
                  <Comparison
                    t={t}
                    sims={sims}
                    scenario={scenario}
                    inspect={inspect}
                    apply={(capacity, power) => {
                      setLab({ ...lab, battery: { ...lab.battery, capacity, power } })
                      inspect('optimal')
                    }}
                  />
                )}
                {plans && (
                  <Shift
                    t={t}
                    handoff={
                      <Handoff
                        t={t}
                        current={{ version: 1, lab, task: job, strategy }}
                        apply={(next) => applyData(next.lab, next.task, next.strategy, true)}
                      />
                    }
                    scenario={scenario}
                    job={job}
                    setJob={setJob}
                    plans={plans}
                    detail={detail}
                    show={show}
                  />
                )}
              </div>
            </div>
          </>
        )}
        <footer>
          <span>
            EnergyStorageLab <b>v{version}</b>
          </span>
          <span>
            {benchPage
              ? t(
                  '合成参数 · 恒流教学模型 · 不用于真实电芯选型或安全判断',
                  'Synthetic constant-current model · No hardware or safety predictions',
                )
              : t(
                  '单日仿真 · 无上网 · 首尾电量一致 · 不含设备购置费',
                  'One day · No export · Cyclic SOC · Capex excluded',
                )}
          </span>
          <button className="text-btn" onClick={() => open('help')}>
            {t('模型说明', 'Assumptions')}
          </button>
        </footer>
      </main>
      {modal === 'balance' && (
        <Balance t={t} hour={hour} sim={sim} battery={lab.battery} onClose={close} />
      )}
      {modal === 'help' &&
        (benchPage ? (
          <CellGuide t={t} repo={repo} onClose={close} />
        ) : (
          <Guide t={t} onClose={close} />
        ))}
      {modal === 'edit' && <Editor lab={lab} t={t} onClose={close} apply={applyData} />}
      {modal === 'export' && (
        <Dialog title={t('导出实验', 'Export experiment')} onClose={close}>
          <div className="export-list">
            <button
              onClick={() => {
                download(
                  'eslab-' +
                    (page === 'lab' ? strategy : plans ? 'wattshift-' + detail : page) +
                    '.csv',
                  csv(),
                )
                close()
              }}
            >
              <FileSpreadsheet />
              <span>
                {t('计算结果', 'Results')} · CSV
                <small>
                  {pageLabel} ·{' '}
                  {page === 'compare'
                    ? t('汇总指标', 'Summary metrics')
                    : t('24 小时明细', '24 hourly rows')}
                </small>
              </span>
              <ArrowDownToLine />
            </button>
            <button
              onClick={() => {
                download(
                  'energy-storage-lab.json',
                  JSON.stringify({ version: 1, lab, task: job, strategy }, null, 2),
                )
                close()
              }}
            >
              <FileJson />
              <span>
                {t('可复现实验', 'Reproducible inputs')} · JSON
                <small>
                  {t(
                    '含基础曲线、电池参数、倍率、策略和 WattShift 任务。可在编辑数据中导入。',
                    'Includes inputs, scales, battery, policy and job. Restore with Edit data.',
                  )}
                </small>
              </span>
              <ArrowDownToLine />
            </button>
            <button onClick={exportReport}>
              <FileText />
              <span>
                {t('实验报告', 'Lab report')} · HTML
                <small>
                  {plans ? planNames(t)[detail] : label[reportChoice]} ·{' '}
                  {t(
                    '含四组方案、功率图和逐时数据，可打印为 PDF。',
                    'Four plans, power chart and hourly data. Print to PDF.',
                  )}
                </small>
              </span>
              <ArrowDownToLine />
            </button>
            <FeederExport
              t={t}
              sim={plans ? plans[detail].simulation : sims[reportChoice]}
              capacity={lab.battery.capacity}
              label={plans ? planNames(t)[detail] : label[reportChoice]}
            />
          </div>
        </Dialog>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
