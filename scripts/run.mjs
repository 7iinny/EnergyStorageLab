import { createReadStream } from 'node:fs'
import { parseArgs } from 'node:util'
import { simulate } from '../src/core/engine.ts'
import { schedule } from '../src/core/wattshift.ts'
import { scanStarts, startCSV } from '../src/core/sweep.ts'
import {
  decodeCSV,
  effective,
  preset,
  resultCSV,
  strategies,
  task,
  validLab,
  validTask,
} from '../src/lab.ts'

const help = `EnergyStorageLab | 24-hour battery dispatch
Usage: node scripts/run.mjs [options] [FILE | -]

Read a UTF-8 web export (v1 JSON) or hourly template CSV, up to 1 MiB.
Use - for stdin. Omit FILE to run the industrial park example.

  -s, --strategy NAME  ${strategies.join(' | ')}
                       Defaults to the saved strategy, otherwise optimal.
      --wattshift      Schedule the saved job (default strategy: optimal).
      --sweep          Compare no storage vs least cost at each feasible start.
                       Cannot combine with --strategy, --profile or --wattshift.
      --csv            Output CSV: one row per start for --sweep, else 24 hours.
      --profile        Print reusable web input JSON, without simulating.
  -h, --help           Show this help.

Examples:
  node scripts/run.mjs --strategy solar examples/park.csv
  node scripts/run.mjs --wattshift examples/park.json
  node scripts/run.mjs --sweep --csv examples/park.json
  node scripts/run.mjs --profile | node scripts/run.mjs - --csv
`

class InputError extends Error {}

function validateInput(validate, input) {
  try {
    return validate(input, (_zh, en) => en)
  } catch (error) {
    throw new InputError(error.message)
  }
}

function options() {
  let parsed
  try {
    parsed = parseArgs({
      options: {
        strategy: { type: 'string', short: 's' },
        wattshift: { type: 'boolean' },
        sweep: { type: 'boolean' },
        csv: { type: 'boolean' },
        profile: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
      tokens: true,
      allowPositionals: true,
    })
  } catch (error) {
    throw new InputError(error.message.split(/\n|\. To specify/)[0])
  }
  const { positionals, tokens, values } = parsed
  if (positionals.length > 1) throw new InputError('Expected a single file or - for stdin.')
  const names = tokens.filter((token) => token.kind === 'option').map((token) => token.name)
  if (new Set(names).size !== names.length) throw new InputError('Each option may be used once.')
  if (values.strategy !== undefined && !strategies.includes(values.strategy)) {
    throw new InputError(`Choose --strategy from ${strategies.join(', ')}.`)
  }
  if (values.sweep && (values.strategy !== undefined || values.profile || values.wattshift)) {
    throw new InputError('--sweep cannot be combined with --strategy, --profile or --wattshift.')
  }
  if (values.profile && (values.csv || values.wattshift)) {
    throw new InputError('--profile cannot be combined with --csv or --wattshift.')
  }
  return { ...values, file: positionals[0] }
}

async function readText(file) {
  const chunks = []
  let size = 0
  try {
    const stream = file === '-' ? process.stdin : createReadStream(file)
    for await (const chunk of stream) {
      size += chunk.length
      if (size > 1024 * 1024) throw new InputError('Input exceeds the web limit of 1 MiB.')
      chunks.push(chunk)
    }
  } catch (error) {
    if (error instanceof InputError) throw error
    throw new InputError(`Cannot read input (${error.code ?? 'I/O error'}).`)
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)).trim()
  } catch {
    throw new InputError('Expected UTF-8 input.')
  }
}

async function loadProfile(file) {
  const defaults = { version: 1, lab: preset(), strategy: 'optimal', task }
  if (file === undefined) return defaults
  const text = await readText(file)
  if (!text) throw new InputError('Input is empty.')
  if (!text.startsWith('{') && !text.startsWith('[')) {
    return {
      ...defaults,
      lab: { ...defaults.lab, preset: 4, hours: validateInput(decodeCSV, text) },
    }
  }
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new InputError('Invalid JSON. Expected an EnergyStorageLab v1 profile.')
  }
  if (data.version !== 1 || !strategies.includes(data.strategy) || !validTask(data.task)) {
    throw new InputError('Expected a v1 profile with a valid strategy and task.')
  }
  // Only return the fields understood by the application.
  const { earliest, deadline, duration, power } = data.task
  return {
    version: 1,
    lab: validateInput(validLab, data.lab),
    strategy: data.strategy,
    task: { earliest, deadline, duration, power },
  }
}

async function main() {
  const args = options()
  if (args.help) return process.stdout.write(help)
  const profile = await loadProfile(args.file)
  const strategy = args.strategy ?? (args.wattshift ? 'optimal' : profile.strategy)
  if (args.profile) {
    return process.stdout.write(JSON.stringify({ ...profile, strategy }) + '\n')
  }
  const scenario = effective(profile.lab)
  if (args.sweep) {
    const rows = scanStarts(scenario, profile.task)
    return process.stdout.write(args.csv ? startCSV(rows) + '\r\n' : JSON.stringify(rows) + '\n')
  }
  const result = args.wattshift
    ? schedule(scenario, profile.task, strategy)
    : simulate(scenario, strategy)
  const output = args.csv
    ? resultCSV(args.wattshift ? result.simulation : result) + '\r\n'
    : JSON.stringify(result) + '\n'
  process.stdout.write(output)
}

try {
  await main()
} catch (error) {
  console.error(`EnergyStorageLab: ${error.message}`)
  process.exitCode = error instanceof InputError ? 2 : 1
}
