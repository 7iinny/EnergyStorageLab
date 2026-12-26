import { schedule } from '../src/core/wattshift.ts'
import { effective, preset, task } from '../src/lab.ts'

// The same synthetic industrial-park profile and rendering job as the web lab.
// A window exactly as long as the job forces an immediate start.
const scenario = effective(preset())
const fixed = { ...task, deadline: task.earliest + task.duration }
const plans = {
  immediate: schedule(scenario, fixed, 'baseline'),
  shiftOnly: schedule(scenario, task, 'baseline'),
  batteryOnly: schedule(scenario, fixed),
  joint: schedule(scenario, task),
}

const clock = (hour) => String(hour).padStart(2, '0') + ':00'
const summaries = Object.entries(plans).map(([plan, { start, simulation }]) => ({
  plan,
  start: clock(start),
  end: clock(start + task.duration),
  billCNY: simulation.summary.bill.toFixed(2),
  wearCNY: simulation.summary.degradation.toFixed(2),
  totalCNY: simulation.summary.cost.toFixed(2),
  savedCNY: (plans.immediate.simulation.summary.cost - simulation.summary.cost).toFixed(2),
}))
console.log(
  `WattShift | ${task.power} kW × ${task.duration} h | ${clock(task.earliest)}–${clock(task.deadline)}`,
)
console.table(summaries)
