import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, CSSProperties } from 'react'
import {
  ArrowDownToLine,
  FileUp,
  RotateCcw,
  SlidersHorizontal,
  X,
  Check,
  Table2,
  Info,
} from 'lucide-react'
import { time, encodeCSV, decodeCSV, download, fmt, validLab, validTask, cleanTask } from './lab.ts'
import type { Lab, I18n } from './lab.ts'
import type { Battery, Task, Strategy } from './core/types.ts'
import { strategies } from './lab.ts'

export function NumberField({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  label,
}: {
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
  unit: string
  label: string
}) {
  const [draft, set] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null && draft.trim().length && Number.isFinite(+draft)) {
      const v = Math.max(min, Math.min(max, +draft))
      onChange(Math.max(min, Math.min(max, +(Math.round(v / step) * step).toFixed(6))))
    }
    set(null)
  }
  return (
    <span className="num">
      <input
        aria-label={label}
        type="number"
        step={step}
        value={draft ?? +value.toFixed(6)}
        min={min}
        max={max}
        onChange={(e) => set(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
          if (e.key === 'Escape') {
            e.stopPropagation()
            set(null)
          }
        }}
      />
      <small>{unit}</small>
    </span>
  )
}
export function Control({
  label,
  unit,
  value,
  min,
  max,
  step = 1,
  onChange,
  color,
  scaleMax,
}: {
  label: string
  unit: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (n: number) => void
  color?: string
  scaleMax?: number
}) {
  const limit = Math.max(scaleMax ?? max, value)
  return (
    <div className="control">
      <div className="spaced">
        <span>{label}</span>
        <NumberField {...{ label, unit, min, max, step, value, onChange }} />
      </div>
      <input
        type="range"
        min={min}
        max={limit}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={value + ' ' + unit}
        style={
          {
            '--fill': ((value - min) / (limit - min || 1)) * 100 + '%',
            '--color': color,
          } as CSSProperties
        }
        onChange={(e) => onChange(+e.target.value)}
      />
    </div>
  )
}
export function Settings({
  lab,
  set,
  t,
  reset,
}: {
  lab: Lab
  set: (v: Lab) => void
  t: I18n
  reset: () => void
}) {
  const b = lab.battery
  const patch = (p: Partial<Battery>) => set({ ...lab, battery: { ...b, ...p } })
  return (
    <aside className="panel params">
      <div className="panel-heading">
        <h2>
          <SlidersHorizontal />
          {t('实验参数', 'Parameters')}
        </h2>
        <button className="text-btn" onClick={reset}>
          <RotateCcw />
          {t('重置', 'Reset')}
        </button>
      </div>
      <div className="fields">
        <Control
          label={t('电池容量', 'Battery capacity')}
          unit="kWh"
          min={0}
          max={10000}
          scaleMax={600}
          value={b.capacity}
          onChange={(capacity) => patch({ capacity })}
        />
        <Control
          label={t('充放电功率', 'Power limit')}
          unit="kW"
          min={0}
          max={5000}
          scaleMax={300}
          value={b.power}
          onChange={(power) => patch({ power })}
        />
        <Control
          label={t('往返效率', 'Round-trip efficiency')}
          unit="%"
          min={50}
          max={100}
          step={0.1}
          value={+(b.efficiency * 100).toFixed(4)}
          onChange={(v) => patch({ efficiency: v / 100 })}
        />
        <Control
          label={t('放电折旧', 'Battery wear')}
          unit="¥/kWh"
          min={0}
          max={5}
          scaleMax={0.6}
          step={0.01}
          value={b.wear}
          onChange={(wear) => patch({ wear })}
        />
        <div className="soc-edit">
          <span>{t('可用电量范围', 'SOC limits')}</span>
          <div className="range-pair">
            <NumberField
              label={t('SOC 下限', 'Minimum SOC')}
              unit="%"
              min={0}
              max={Math.round(b.maxSoc * 100)}
              value={b.minSoc * 100}
              onChange={(v) => patch({ minSoc: Math.min(b.maxSoc, v / 100) })}
            />
            <span>–</span>
            <NumberField
              label={t('SOC 上限', 'Maximum SOC')}
              unit="%"
              min={Math.round(b.minSoc * 100)}
              max={100}
              value={b.maxSoc * 100}
              onChange={(v) => patch({ maxSoc: Math.max(b.minSoc, v / 100) })}
            />
          </div>
        </div>
        <div className="energy-strip">
          <span style={{ left: b.minSoc * 100 + '%', width: (b.maxSoc - b.minSoc) * 100 + '%' }} />
        </div>
        <div className="caption">
          {t('可用容量', 'Usable')} {fmt(b.capacity * (b.maxSoc - b.minSoc))} kWh ·{' '}
          {t('首尾', 'Start/end')} {+(b.minSoc * 100).toFixed(2)}%
        </div>
        <hr />
        <Control
          label={t('光伏出力倍率', 'Solar generation')}
          unit="%"
          min={0}
          max={300}
          value={Math.round(lab.pvScale * 100)}
          color="var(--sun)"
          onChange={(v) => set({ ...lab, pvScale: v / 100 })}
        />
        <Control
          label={t('负荷倍率', 'Electric demand')}
          unit="%"
          min={0}
          max={300}
          value={Math.round(lab.loadScale * 100)}
          color="var(--blue)"
          onChange={(v) => set({ ...lab, loadScale: v / 100 })}
        />
      </div>
    </aside>
  )
}
export function Dialog({
  title,
  onClose,
  children,
  kind = '',
}: {
  title: string
  onClose: () => void
  children: ReactNode
  kind?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      className={kind}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            onClose()
        }
      }}
    >
      <div className="dialog-head spaced">
        <h2>{title}</h2>
        <button className="icon-btn" aria-label="关闭 / Close" onClick={onClose}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function Editor({
  lab,
  t,
  apply,
  onClose,
}: {
  lab: Lab
  t: I18n
  apply: (v: Lab, job?: Task, strategy?: Strategy) => void
  onClose: () => void
}) {
  const toDraft = (v: Lab) => v.hours.map((h) => [h.load, h.pv, h.price].map(String))
  const [draft, change] = useState(() => toDraft(lab))
  type Profile = { lab: Lab; task?: Task; strategy?: Strategy }
  const [msg, error] = useState('')
  const [file, setFile] = useState<Profile | null>(null)
  const [dirty, setDirty] = useState(false)
  const [invalidImport, block] = useState('')
  const [reading, setReading] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const readId = useRef(0)
  // A late file read must never replace a newer draft, paste or file selection.
  useLayoutEffect(
    () => () => {
      readId.current++
    },
    [],
  )
  const stopReading = () => {
    readId.current++
    setReading(false)
  }
  const labels = [t('负荷', 'load'), t('光伏', 'pv'), t('电价', 'price')]
  const info = file?.task
    ? t(
        '确认后同时恢复电池、倍率、策略和任务。',
        'Applying also restores battery, scaling, strategy and task.',
      )
    : file
      ? t(
          '已读取 24 行，应用后两个倍率均为 100%。',
          '24 rows read. Both scales will reset to 100%.',
        )
      : ''
  const importText = (text: string) => {
    let next: Profile
    try {
      if (text.trim().startsWith('{')) {
        const data = JSON.parse(text)
        if (data.version !== 1 || !validTask(data.task) || !strategies.includes(data.strategy))
          throw Error(
            t(
              '请选择 EnergyStorageLab 导出的 v1 场景。',
              'Choose an exported EnergyStorageLab v1 profile.',
            ),
          )
        next = { lab: validLab(data.lab, t), task: cleanTask(data.task), strategy: data.strategy }
      } else {
        next = { lab: { ...lab, hours: decodeCSV(text, t), pvScale: 1, loadScale: 1, preset: 4 } }
      }
    } catch (e) {
      block(e instanceof SyntaxError ? t('JSON 格式有误。', 'Invalid JSON.') : (e as Error).message)
      return
    }
    block('')
    if (
      (dirty || file) &&
      !confirm(t('用新数据替换尚未应用的草稿？', 'Replace your unapplied draft with the new data?'))
    )
      return
    setFile(next)
    change(toDraft(next.lab))
    setDirty(false)
    error('')
  }
  const save = () => {
    try {
      const hours = decodeCSV(draft.map((r, i) => [i, ...r].join(',')).join('\n'), t)
      const base = file?.lab ?? lab
      apply({ ...base, preset: dirty ? 4 : base.preset, hours }, file?.task, file?.strategy)
      onClose()
    } catch (e) {
      error((e as Error).message)
    }
  }
  const close = () => {
    stopReading()
    if (!(dirty || file) || confirm(t('放弃未应用的更改？', 'Discard unapplied edits?'))) onClose()
  }
  return (
    <Dialog title={t('编辑逐时数据', 'Edit hourly profile')} onClose={close} kind="editor">
      <div className="dialog-tools">
        <button className="btn" onClick={() => download('profile.csv', encodeCSV(lab.hours))}>
          <ArrowDownToLine />
          {t('下载 CSV 模板', 'CSV template')}
        </button>
        <button className="btn" onClick={() => ref.current?.click()}>
          <FileUp />
          {t('导入 CSV / JSON', 'Import CSV / JSON')}
        </button>
        <input
          type="file"
          ref={ref}
          aria-label="CSV / JSON"
          hidden
          accept=".csv,.tsv,.json,.txt"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            stopReading()
            if (f.size > 1024 * 1024)
              return block(t('文件不能超过 1 MB。', 'Maximum file size is 1 MB.'))
            const id = readId.current
            setReading(true)
            try {
              const text = await f.text()
              if (id === readId.current) importText(text)
            } catch {
              if (id === readId.current) block(t('无法读取文件。', 'Cannot read file.'))
            } finally {
              if (id === readId.current) setReading(false)
            }
          }}
        />
      </div>
      <p className="dialog-note">
        {t(
          '下表为倍率调整前的数据。支持粘贴 24 行四列，按小时、负荷、光伏、电价排列。文件仅在本机处理。',
          'Values before scaling. Paste 24 rows of hour, load, solar and price. All processing stays on this device.',
        )}
      </p>
      <div
        className="editor-scroll"
        onPaste={(e) => {
          const s = e.clipboardData.getData('text')
          if (s.trim().includes('\n')) {
            e.preventDefault()
            stopReading()
            importText(s)
          }
        }}
      >
        <table>
          <thead>
            <tr>
              <th>{t('小时', 'Hour')}</th>
              <th>{t('负荷', 'Load')} kW</th>
              <th>{t('光伏', 'PV')} kW</th>
              <th>{t('电价', 'Price')} ¥/kWh</th>
            </tr>
          </thead>
          <tbody>
            {draft.map((row, i) => (
              <tr key={i}>
                <td>{time(i)}</td>
                {row.map((v, j) => (
                  <td key={j}>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={v}
                      aria-label={time(i) + ' ' + labels[j]}
                      onChange={(e) => {
                        stopReading()
                        const next = draft.map((r) => [...r])
                        next[i][j] = e.target.value
                        change(next)
                        setDirty(true)
                        error('')
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {reading ? (
        <p role="status" className="notice">
          {t(
            '正在读取文件，编辑表格将停止读取。',
            'Reading file. Editing a cell cancels this import.',
          )}
        </p>
      ) : invalidImport ? (
        <div className="error" role="alert">
          {invalidImport}{' '}
          <button type="button" className="btn" onClick={() => block('')}>
            {t('忽略失败的导入', 'Dismiss failed import')}
          </button>
        </div>
      ) : msg ? (
        <p className="error" role="alert">
          {msg}
        </p>
      ) : info ? (
        <p className="notice" role="status">
          {info}
        </p>
      ) : null}
      <div className="dialog-actions">
        <button className="btn" onClick={close}>
          {t('取消', 'Cancel')}
        </button>
        <button className="btn primary" disabled={reading || !!invalidImport} onClick={save}>
          <Check />
          {t('应用数据', 'Apply data')}
        </button>
      </div>
    </Dialog>
  )
}

export function Guide({ t, onClose }: { t: I18n; onClose: () => void }) {
  return (
    <Dialog title={t('实验指南与模型边界', 'Guide & assumptions')} onClose={onClose}>
      <article className="guide">
        <h3>
          <Table2 />
          {t('先做一个反事实实验', 'Try a counterfactual')}
        </h3>
        <p>
          {t(
            '选择工商业园区，把容量调到 0，观察无储能的电费。恢复容量，比较峰谷套利和成本最优，再提高放电折旧。切换到策略对比，找出继续增加容量开始失效的位置。',
            'Select Industrial park. Set capacity to zero and note the bill. Restore it, compare time of use with least cost, then increase wear. In Compare, look for the point where adding storage stops helping.',
          )}
        </p>
        <p>
          {t(
            '拖动时间轴或点选曲线可查看对应时段。光伏倍率和负荷倍率作用于逐时数据，WattShift 任务在缩放后叠加。参数和已应用的数据会保存在当前浏览器中。',
            'Scrub the timeline or select a chart hour. Scaling applies before adding the WattShift task. Settings and applied inputs persist in this browser.',
          )}
        </p>
        <h3>{t('四种调度策略', 'Four policies')}</h3>
        <ul>
          <li>
            {t(
              '无储能：禁止电池充放电，图中的 SOC 仅显示保底电量。光伏优先供给负荷，剩余需求购电。',
              'No storage disables charging and discharging. The SOC display stays at the reserve. Solar serves demand first and the grid covers deficits.',
            )}
          </li>
          <li>
            {t(
              '光伏自用：只充多余光伏，遇到负荷缺口优先放电。',
              'Solar first stores surplus PV and discharges into deficits.',
            )}
          </li>
          <li>
            {t(
              '峰谷套利会在有剩余容量时储存余光。若价差能覆盖损耗和折旧，就在最低价补电。只在最高价且电价高于折旧时放电。',
              'Time of use stores surplus PV when space permits. It buys at the lowest tariff if the spread covers losses and wear, and discharges only at the highest tariff when it exceeds wear.',
            )}
          </li>
          <li>
            {t(
              '成本最优：在已知全日曲线的假设下求解最低成本。它不预测天气，也不保证真实运行收益。',
              'Least cost assumes perfect foresight over the full day. It makes no weather prediction or guarantee of real savings.',
            )}
          </li>
        </ul>
        <h3>
          <Info />
          {t('能量与成本核算', 'Energy and cost accounting')}
        </h3>
        <p>
          {t(
            '每步 1 小时。光伏先自用，余量可充电或弃光，不出售。充放电效率均取往返效率的平方根 η。电池起止电量均为 SOC 下限，避免透支次日电量。',
            'Each interval is one hour. PV serves demand first. Surplus can be stored or curtailed, never exported. Both one-way efficiencies η are the square root of round-trip efficiency. The battery begins and ends at minimum SOC.',
          )}
        </p>
        <code>Eₜ₊₁ = Eₜ + η · Pᶜₜ · Δt − Pᵈₜ · Δt / η</code>
        <p>
          {t(
            '运行成本 = 分时购电费 + 交流侧放电量 × 单位折旧。节省率相对于同样负荷与光伏的无储能方案。光伏利用率按未弃光比例计算，含储能损耗。等效循环按电芯放出电量除以铭牌容量计算。',
            'Operating cost = import bill + AC discharge × wear rate. Savings use no storage with the same load and PV. Solar use includes conversion losses. Equivalent cycles divide internal discharge by nameplate capacity.',
          )}
        </p>
        <p>
          {t(
            '示例均为教学合成数据，货币为人民币。未含需量电费、投资、税费、辅助耗电及热约束。仅限离线分析，无设备控制功能。',
            'Synthetic examples in CNY. Excludes demand charges, capex, taxes, auxiliary loads and thermal limits. For simulation only, with no hardware control.',
          )}
        </p>
      </article>
    </Dialog>
  )
}
