import { validateScenario } from './engine.ts'
import type { Scenario, Summary, Task } from './types.ts'
import { schedule, validateTask } from './wattshift.ts'

export interface StartCase {
  start: number
  end: number
  baseline: Summary
  optimal: Summary
}

/** Hold the job's start fixed within each pair. Both summaries cover the full day. */
export function scanStarts(scenario: Scenario, task: Task): StartCase[] {
  validateScenario(scenario)
  validateTask(task)
  const rows: StartCase[] = []
  for (let start = task.earliest; start + task.duration <= task.deadline; start++) {
    const end = start + task.duration
    const fixed = { ...task, earliest: start, deadline: end }
    rows.push({
      start,
      end,
      baseline: schedule(scenario, fixed, 'baseline').simulation.summary,
      optimal: schedule(scenario, fixed, 'optimal').simulation.summary,
    })
  }
  return rows
}

/** Each saving compares storage with no storage at the same start hour. */
export function startCSV(rows: StartCase[]): string {
  return [
    'start_hour,end_hour,baseline_cost_cny,optimal_cost_cny,savings_cny,optimal_peak_kw,optimal_curtailed_kwh,optimal_wear_cny',
    ...rows.map(({ start, end, baseline, optimal }) =>
      [
        start,
        end,
        baseline.cost,
        optimal.cost,
        baseline.cost - optimal.cost,
        optimal.peak,
        optimal.curtailed,
        optimal.degradation,
      ]
        .map((n) => +n.toFixed(9))
        .join(','),
    ),
  ].join('\r\n')
}
