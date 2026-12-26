import { calculate, type BenchState } from './bench-data.ts'
import type { CellPoint } from './core/cell.ts'

type Fields = Record<string, number | string>

// Significant figures keep sub-milliwatt losses visible without binary round-off tails.
const show = (x: number | string) => (typeof x === 'number' ? String(Number(x.toPrecision(10))) : x)

type Study = 'cell' | 'thermal' | 'pack'
type Translate = (zh: string, en: string) => string

export function conditions(
  page: Study,
  { input, series, parallel, conductance }: BenchState,
  t: Translate,
) {
  // Only controls that affect this page count as changed variables.
  const settings: Fields = {
    [t('方向', 'Direction')]:
      input.direction === 'discharge'
        ? t('恒流放电', 'Discharge') + ' · 90% → 10%'
        : t('恒流充电', 'Charge') + ' · 10% → 90%',
    [t('电芯容量', 'Cell capacity') + ' (Ah)']: input.capacityAh,
    [t('充放电倍率', 'C-rate') + ' (C)']: input.cRate,
    [t('电芯内阻', 'Cell resistance') + ' (mΩ)']: input.resistanceMohm,
  }
  if (page === 'thermal') settings[t('等效热导', 'Conductance') + ' (W/K)'] = conductance
  if (page === 'pack') {
    settings[t('串联数', 'Series') + ' (S)'] = series
    settings[t('并联数', 'Parallel') + ' (P)'] = parallel
  }
  return settings
}

export function changed(a: Fields, b: Fields) {
  return Object.keys(a).filter((key) => a[key] !== b[key])
}

export function comparisonNote(
  page: Study,
  first: BenchState,
  second: BenchState,
  count: number,
  t: Translate,
) {
  if (count < 2) return ''
  if (
    page === 'pack' &&
    count === 2 &&
    first.series !== second.series &&
    first.series * first.parallel === second.series * second.parallel
  )
    return t('电芯总数相同，串并联方式改变。', 'Same cell count, different topology.')
  return t(
    '多个条件同时改变，无法单独归因。',
    'Several settings changed. Isolate one effect at a time.',
  )
}

export function cursorNote(page: Study, a: CellPoint, b: CellPoint, t: Translate) {
  if (page === 'thermal')
    return Math.abs(a.minutes - b.minutes) > 1e-8
      ? t(
          '两次读数的经过时间不同。比较同一时刻的温升时，请先对齐分钟数。',
          'Elapsed times differ. Match the minutes to compare temperature rises at the same time.',
        )
      : ''
  return Math.abs(a.soc - b.soc) > 1e-9
    ? t(
        '两次读数的 SOC 不同。比较端电压时，请先对齐 SOC。',
        'The cursor readings have different SOC. Match SOC before comparing terminal voltages.',
      )
    : ''
}

export function studyRecord(
  page: Study,
  first: BenchState,
  second: BenchState,
  en: boolean,
  version: string,
): string {
  const t = (zh: string, english: string) => (en ? english : zh)
  const thermal = page === 'thermal'
  const isPack = page === 'pack'
  const title = thermal
    ? t('电芯发热与散热', 'Cell heating and cooling')
    : isPack
      ? t('从单电芯到电池包', 'From cell to pack')
      : t('锂离子电池充放电', 'Li-ion charge and discharge')

  function snapshot(state: BenchState) {
    const { index } = state
    const { cell, pack, heat } = calculate(state)
    if (!Number.isInteger(index) || index < 0 || index >= cell.points.length)
      throw new RangeError('index must be an integer from 0 to 100')

    const settings = conditions(page, state, t)
    const c = cell.points[index]
    const p = pack.points[index]
    const h = heat.points[index]
    const full: Fields = {
      [t('时长', 'Duration') + ' (min)']: cell.durationMin,
      [(isPack ? t('整包电流', 'Pack current') : t('电芯电流', 'Cell current')) + ' (A)']: isPack
        ? pack.currentA
        : cell.currentA,
    }
    const cursor: Fields = {
      [t('进度', 'Progress') + ' (%)']: index,
      [t('经过时间', 'Elapsed time') + ' (min)']: c.minutes,
      'SOC (%)': c.soc * 100,
    }
    if (thermal) {
      full[t('热容', 'Heat capacity') + ' (J/K)'] = heat.heatCapacityJK
      full[t('发热功率', 'Heat generation') + ' (W)'] = heat.heatW
      full[t('末端温升', 'Final rise') + ' (K)'] = heat.riseK
      full[t('总发热', 'Heat generated') + ' (J)'] = heat.inputJ
      full[t('末端储热', 'Heat stored') + ' (J)'] = heat.storedJ
      full[t('总散热', 'Heat released') + ' (J)'] = heat.releasedJ
      cursor[t('解析温升', 'Analytical rise') + ' (K)'] = h.riseK
      cursor[t('绝热温升', 'Adiabatic rise') + ' (K)'] = h.adiabaticK
      cursor[t('欧拉温升', 'Euler rise') + ' (K)'] = h.eulerK
      cursor[t('欧拉绝对误差', 'Euler absolute error') + ' (K)'] = h.errorK
      cursor[t('累计储热', 'Heat stored so far') + ' (J)'] = h.storedJ
      cursor[t('累计散热', 'Heat released so far') + ' (J)'] = h.releasedJ
    } else {
      const power = isPack ? ' (kW)' : ' (W)'
      const energy = isPack ? ' (kWh)' : ' (Wh)'
      if (isPack) {
        full[t('电芯总数', 'Cell count')] = pack.cells
        full[t('参考电压', 'Reference voltage') + ' (V)'] = pack.referenceV
        full[t('等效内阻', 'Pack resistance') + ' (mΩ)'] = pack.resistanceOhm * 1000
        full[t('参考容量', 'Reference rating') + energy] = pack.capacityKWh
        full[t('直流往返效率', 'DC round-trip efficiency') + ' (%)'] =
          pack.roundTripEfficiency * 100
      } else {
        full[t('转移电量', 'Charge moved') + ' (Ah)'] = cell.movedAh
        cursor[t('累计电量', 'Charge moved so far') + ' (Ah)'] = c.movedAh
      }
      full[t('窗口理想能量', 'Ideal window energy') + energy] = isPack
        ? pack.idealKWh
        : cell.idealWh
      full[t('端口能量', 'Terminal energy') + energy] = isPack ? pack.terminalKWh : cell.terminalWh
      full[t('欧姆损耗', 'Ohmic loss') + energy] = isPack ? pack.lossKWh : cell.lossWh
      cursor[t('开路电压', 'Open-circuit voltage') + ' (V)'] = isPack ? p.ocvV : c.ocvV
      cursor[t('端电压', 'Terminal voltage') + ' (V)'] = isPack ? p.terminalV : c.terminalV
      cursor[t('端口功率', 'Terminal power') + power] = isPack ? p.terminalKW : c.terminalW
      cursor[t('发热功率', 'Heat generation') + power] = isPack ? p.lossKW : c.lossW
      cursor[t('累计端口能量', 'Terminal energy so far') + energy] = isPack
        ? p.terminalKWh
        : c.terminalWh
      cursor[t('累计损耗', 'Loss so far') + energy] = isPack ? p.lossKWh : c.lossWh
    }
    return { settings, full, cursor, point: c }
  }

  const a = snapshot(first),
    b = snapshot(second)
  const changes = changed(a.settings, b.settings)
  const sampling = cursorNote(page, a.point, b.point, t)
  const note = comparisonNote(page, first, second, changes.length, t)
  const table = (left: Fields, right: Fields) =>
    [
      '| ' + t('项目', 'Quantity') + ' | A | B |',
      '| --- | ---: | ---: |',
      ...Object.keys(left).map(
        (key) => '| ' + key + ' | ' + show(left[key]) + ' | ' + show(right[key]) + ' |',
      ),
    ].join('\n')
  const formula = thermal
    ? 'I²Rt = CΔT + Q_out ' + t('（t 用秒，R 用 Ω）', '(t in seconds, R in Ω)')
    : isPack
      ? 'V_pack = S × V_cell, I_pack = P × I_cell, R_pack = S × R_cell / P'
      : 'V = 3.1 + SOC − IR, E_loss = I²Rt ' +
        t('（SOC 取 0–1，R 用 Ω，t 用小时）', '(SOC as a fraction, R in Ω, t in hours)')
  const release = version
    .trim()
    .replace(/^v/i, '')
    .replace(/[^A-Za-z0-9.+-]/g, '')
  return (
    [
      '# ' + title + ' · ' + t('实验记录', 'Lab record'),
      'EnergyStorageLab v' +
        release +
        ' · `#' +
        page +
        '` · ' +
        t('A 为已保存条件，B 为当前条件。', 'A is the saved run. B is the current run.'),
      '**' + t('问题与预测', 'Question and prediction') + '**　…',
      '## ' + t('实验条件', 'Settings'),
      t('变化的变量', 'Changed variables') +
        ' · ' +
        (changes.join(en ? ', ' : '、') || t('无', 'None')),
      ...(note ? [note] : []),
      table(a.settings, b.settings),
      '## ' + t('全程结果', 'Full run'),
      table(a.full, b.full),
      t(
        '放电电流和端口功率为正，充电时为负。累计能量均取非负值。',
        'Current and terminal power are positive on discharge and negative on charge. Energy totals are magnitudes.',
      ),
      '## ' + t('游标读数', 'Cursor readings'),
      ...(sampling ? [sampling] : []),
      table(a.cursor, b.cursor),
      '## ' + t('独立复算', 'Independent check'),
      formula,
      t('计算步骤、误差与可能来源', 'Calculation, error and possible sources') + '　…',
      t(
        '结果是否支持预测？请用数据解释。',
        'Does the evidence support your prediction? Explain with data.',
      ) + '　…',
      t('合成模型的限制与下一步', 'Limits of the synthetic model and next steps') + '　…',
    ].join('\n\n') + '\n'
  )
}
