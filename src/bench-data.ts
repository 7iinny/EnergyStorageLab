import { runCell } from './core/cell.ts'
import { runPack } from './core/pack.ts'
import { runThermal } from './core/thermal.ts'
import type { CellInput } from './core/cell.ts'

export interface BenchState {
  input: CellInput
  index: number
  conductance: number
  series: number
  parallel: number
}

export function calculate(state: Omit<BenchState, 'index'>) {
  const { input, series, parallel, conductance } = state
  return {
    cell: runCell(input),
    pack: runPack(input, series, parallel),
    heat: runThermal(input, conductance),
  }
}
export type Measures = ReturnType<typeof calculate>

/** Use precisely the same values as a PackReplay import of the 12-decimal pack CSV. */
export function packProfile(pack: Measures['pack']) {
  const { series, parallel } = pack
  const capacityKWh = Number(pack.capacityKWh.toFixed(12))
  return {
    series,
    parallel,
    capacityKWh,
    capacityAh: (1000 * capacityKWh) / (3.6 * series),
    roundTripEfficiency: Number(pack.roundTripEfficiency.toFixed(12)),
  }
}

const csv = (header: string, rows: number[][], decimals = 9) =>
  [
    header,
    ...rows.map((row) => row.map((value) => Number(value.toFixed(decimals))).join(',')),
  ].join('\r\n')

export function benchCSV(mode: 'cell' | 'thermal' | 'pack', m: Measures) {
  const { cell, pack, heat } = m
  if (mode === 'thermal')
    return csv(
      'progress_pct,minutes,heat_w,heat_capacity_j_k,conductance_w_k,rise_k,adiabatic_k,euler_k,error_k,input_j,stored_j,released_j',
      heat.points.map((p, i) => [
        i,
        p.minutes,
        heat.heatW,
        heat.heatCapacityJK,
        heat.conductanceWK,
        p.riseK,
        p.adiabaticK,
        p.eulerK,
        p.errorK,
        p.inputJ,
        p.storedJ,
        p.releasedJ,
      ]),
    )
  if (mode === 'pack')
    return csv(
      'progress_pct,minutes,series,parallel,current_a,soc_fraction,ocv_v,terminal_v,terminal_kw,loss_kw,terminal_kwh,loss_kwh,reference_kwh,round_trip_efficiency',
      pack.points.map((p, i) => [
        i,
        p.minutes,
        pack.series,
        pack.parallel,
        pack.currentA,
        p.soc,
        p.ocvV,
        p.terminalV,
        p.terminalKW,
        p.lossKW,
        p.terminalKWh,
        p.lossKWh,
        pack.capacityKWh,
        pack.roundTripEfficiency,
      ]),
      // Converting W and Wh into kW and kWh needs three more decimal places.
      12,
    )
  return csv(
    'progress_pct,minutes,current_a,soc_fraction,ocv_v,terminal_v,terminal_w,loss_w,moved_ah,terminal_wh,loss_wh',
    cell.points.map((p, i) => [
      i,
      p.minutes,
      cell.currentA,
      p.soc,
      p.ocvV,
      p.terminalV,
      p.terminalW,
      p.lossW,
      p.movedAh,
      p.terminalWh,
      p.lossWh,
    ]),
  )
}
