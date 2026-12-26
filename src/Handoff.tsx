import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, Download, LoaderCircle } from 'lucide-react'
import { receiveProfile, sendProfile } from './bridge.ts'
import { Dialog } from './Controls.tsx'
import {
  download,
  fmt,
  transferMode,
  names,
  presetNames,
  transferNote,
  time,
  validProfile,
  type I18n,
  type LabProfile,
  type Transfer,
} from './lab.ts'
import './handoff.css'

type Review = { profile: LabProfile; mode: Transfer }
type Props = { t: I18n; current: LabProfile; apply: (next: LabProfile) => void }
type Status =
  | 'sending'
  | 'sent'
  | 'applied'
  | 'invalid'
  | 'offline'
  | 'blocked'
  | 'timeout'
  | 'closed'
  | 'unsupported'

function Preview({
  t,
  current,
  review,
  close,
  apply,
}: Props & { review: Review; close: () => void }) {
  const incoming = review.profile
  const { lab } = incoming
  const b = lab.battery
  const entries: [string, (p: LabProfile) => string][] = [
    [t('场景', 'Scenario'), (p) => presetNames(t)[p.lab.preset]],
    [
      t('负荷与光伏倍率', 'Load / solar scale'),
      (p) => fmt(p.lab.loadScale * 100, 0) + '% / ' + fmt(p.lab.pvScale * 100, 0) + '%',
    ],
    [
      t('容量 / 功率', 'Battery size'),
      (p) => p.lab.battery.capacity + '\u00a0kWh / ' + p.lab.battery.power + '\u00a0kW',
    ],
    [t('任务窗口', 'Job window'), (p) => time(p.task.earliest) + '–' + time(p.task.deadline)],
    [t('连续任务', 'Job'), (p) => p.task.power + ' kW × ' + p.task.duration + ' h'],
    [t('微网策略', 'Grid policy'), (p) => names(t)[p.strategy]],
  ]
  return (
    <Dialog
      title={t('预览来自 WattShift 的场景', 'Review profile from WattShift')}
      onClose={close}
      kind="handoff-preview"
    >
      <div className="handoff-body">
        <p>
          {t(
            '确认后将替换当前微网的 24 小时曲线、倍率、电池、策略和任务。',
            'Applying replaces your 24-hour profile, scales, battery, grid policy and job.',
          )}
        </p>
        {review.mode && <p className="handoff-note">{transferNote(review.mode, t)}</p>}
        <table className="handoff-compare">
          <thead>
            <tr>
              <th>{t('参数', 'Setting')}</th>
              <th>{t('当前', 'Current')}</th>
              <th>WattShift</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([label, read]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{read(current)}</td>
                <td>{read(incoming)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <details>
          <summary>
            {t(
              '查看待应用的电池参数和 24 小时原始数据',
              'Review incoming battery and 24 unscaled hours',
            )}
          </summary>
          <p>
            SOC {fmt(b.minSoc * 100, 0)}%–{fmt(b.maxSoc * 100, 0)}% · {t('往返效率', 'Round trip')}{' '}
            {+(b.efficiency * 100).toFixed(1)}% · {t('放电折旧', 'Wear')} ¥{b.wear}/kWh
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('时刻', 'Hour')}</th>
                  <th>{t('负荷', 'Load')} kW</th>
                  <th>{t('光伏', 'PV')} kW</th>
                  <th>¥/kWh</th>
                </tr>
              </thead>
              <tbody>
                {lab.hours.map((r, i) => (
                  <tr key={i}>
                    <td>{time(i)}</td>
                    <td>{r.load}</td>
                    <td>{r.pv}</td>
                    <td>{r.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
      <div className="dialog-actions">
        <button className="btn" onClick={close}>
          {t('保留当前', 'Keep current')}
        </button>
        <button className="btn primary" onClick={() => apply(incoming)}>
          <Check />
          {t('确认应用', 'Apply profile')}
        </button>
      </div>
    </Dialog>
  )
}

export function Handoff({ t, current, apply }: Props) {
  const [review, setReview] = useState<Review | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  useEffect(
    () =>
      receiveProfile('lab', (raw) => {
        try {
          const profile = validProfile(raw, (zh) => zh)
          setReview({ profile, mode: transferMode(raw) })
        } catch {
          setStatus('invalid')
        }
      }),
    [],
  )

  async function send() {
    setStatus('sending')
    try {
      await sendProfile('wattshift', validProfile(current, t))
      setStatus('sent')
    } catch (error) {
      const reason = error instanceof Error ? error.message : ''
      setStatus(
        reason === 'offline' || reason === 'blocked' || reason === 'closed' || reason === 'timeout'
          ? reason
          : 'unsupported',
      )
    }
  }
  const messages = {
    sending: t('正在连接新页面…', 'Connecting to the new tab…'),
    sent: t(
      '已送到 WattShift 预览，请在新页面确认应用。',
      'Sent to WattShift for preview. Confirm in the new tab to apply.',
    ),
    applied: t('已应用来自 WattShift 的场景。', 'Applied the profile from WattShift.'),
    invalid: t(
      '收到的场景格式或数值无效。当前实验没有改变。',
      'The incoming profile is invalid. Your current run is unchanged.',
    ),
    offline: t('离线文件无法直接发送。', 'Direct transfer is unavailable in an offline file.'),
    blocked: t(
      '浏览器阻止了新页面。可允许弹出窗口后重试。',
      'The browser blocked the new tab. Allow pop-ups to retry.',
    ),
    timeout: t('25 秒内未收到确认。', 'No reply within 25 seconds.'),
    closed: t('新页面已关闭或两页连接中断。', 'The new tab closed or lost the connection.'),
    unsupported: t(
      '此地址或浏览器不支持直接发送。',
      'Direct transfer is unavailable at this address or in this browser.',
    ),
  }
  const fallback = status && !['sent', 'sending', 'invalid', 'applied'].includes(status)
  return (
    <>
      <button
        className="btn primary handoff-send"
        disabled={status === 'sending'}
        onClick={send}
        title={t(
          '在新页面预览当前微网、电池和任务',
          'Preview this microgrid, battery and job in a new tab',
        )}
      >
        {t('发送到 WattShift', 'Send to WattShift')}
        {status === 'sending' ? <LoaderCircle /> : <ArrowUpRight />}
      </button>
      {status && (
        <div role="status" className={'handoff-status' + (fallback ? ' fallback' : '')}>
          <span>
            {messages[status]}
            {fallback &&
              t(
                ' 请下载 JSON，在 WattShift 中导入。',
                ' Download the JSON file and import it in WattShift.',
              )}
          </span>
          {fallback && (
            <>
              <button
                className="text-btn"
                onClick={() =>
                  download(
                    'energy-storage-lab.json',
                    JSON.stringify(validProfile(current, t), null, 2),
                  )
                }
              >
                <Download />
                {t('下载 JSON', 'Download JSON')}
              </button>
              <a
                className="text-btn"
                href="https://7iinny.github.io/WattShift/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('打开 WattShift', 'Open WattShift')}
                <ArrowUpRight />
              </a>
            </>
          )}
        </div>
      )}
      {review && (
        <Preview
          t={t}
          current={current}
          review={review}
          close={() => setReview(null)}
          apply={(profile) => {
            apply(profile)
            setReview(null)
            setStatus('applied')
          }}
        />
      )}
    </>
  )
}
