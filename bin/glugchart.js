#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { ChartError, many, parse, simulate, toSvg } from '../src/index.js'

const HELP = `glugchart svg <file.glug> -o <file.svg>   make a moving picture for a README
glugchart run <file.glug>                 run it and print the numbers
glugchart run <file.glug> --runs 500      run it with 500 different lucks and print what usually happens
glugchart compare <a.glug> <b.glug>       the same for two versions, next to each other

  -o, --out <file>     where the picture goes (default: next to the text)
  -t, --ticks <n>      how long to run (default: "ticks:" in the text, or 60)
  -s, --seed <n>       which luck to use (default: "seed:" in the text, or 1)
  -r, --runs <n>       how many times to run (compare: default 500)
      --theme <name>   auto, light or dark (default: auto)
      --down           draw from top to bottom
      --lang <en|zh>   language of the small words in the picture
      --check          change nothing, fail if the picture is out of date
      --json           print the numbers as JSON`

const fail = (words) => { console.error(words); process.exit(1) }
let args
try {
  args = parseArgs({
    allowPositionals: true,
    options: { out: { type: 'string', short: 'o' }, ticks: { type: 'string', short: 't' }, seed: { type: 'string', short: 's' }, runs: { type: 'string', short: 'r' }, theme: { type: 'string' }, down: { type: 'boolean' }, lang: { type: 'string' }, check: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  })
} catch (error) { fail(`${error.message}\n\n${HELP}`) }
const { values, positionals: [command, file, other] } = args
if (values.help || !command) { console.log(HELP); process.exit(0) }
if (!['svg', 'run', 'compare'].includes(command) || !file || (command === 'compare') !== (other !== undefined)) fail(HELP)
if (values.theme && !['auto', 'light', 'dark'].includes(values.theme)) fail('--theme is auto, light or dark')
const number = (name, max) => {
  if (values[name] === undefined) return undefined
  if (!/^\d+$/.test(values[name]) || +values[name] > max) fail(`--${name} needs a whole number up to ${max}`)
  return +values[name]
}
const ticks = number('ticks', command === 'svg' ? 300 : 1e6)
const seed = number('seed', 2 ** 32 - 1)
const runs = number('runs', 1e5) ?? (command === 'compare' ? 500 : undefined)
if (runs === 0) fail('--runs needs at least 1')

const words = (key) => key.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase())
const range = ({ low, middle, high }) => (low === high ? `${low}` : `${low} to ${high}, middle ${middle}`)

let reading = file
const load = (path) => parse(readFileSync((reading = path), 'utf8'))

try {
  const chart = load(file)
  if (command === 'compare') {
    const second = load(other)
    const [a, b] = [chart, second].map((c) => many(c, { runs, ticks: ticks ?? chart.ticks, seed: seed ?? chart.seed }))
    if (values.json) console.log(JSON.stringify([a, b], null, 2))
    else {
      console.log(`${runs} runs of ${a.ticks} ticks each. 9 runs out of 10 ended between these numbers:\n  A = ${file}\n  B = ${other}`)
      const names = [...new Set([...a.nodes, ...b.nodes].map((n) => n.name))]
      for (const name of names) {
        const [x, y] = [a, b].map((r) => r.nodes.find((n) => n.name === name))
        console.log(`\n${name}`)
        const keys = [...new Set([x, y].flatMap((n) => Object.keys(n ?? {})))].filter((k) => k !== 'name' && k !== 'kind')
        const rows = keys.map((key) => [words(key), ...[x, y].map((n) => (n?.[key] ? range(n[key]) : 'not there'))])
        const wide = [0, 1].map((i) => Math.max(...rows.map((row) => row[i].length)))
        for (const [key, one, two] of rows) console.log(`  ${key.padEnd(wide[0])}  A ${one.padEnd(wide[1])}  B ${two}`)
      }
    }
  } else if (command === 'svg') {
    const out = values.out ?? file.replace(/\.\w+$/, '') + '.svg'
    const svg = toSvg(chart, { ticks, seed, theme: values.theme, direction: values.down ? 'down' : 'right', language: values.lang })
    if (values.check) {
      let old = ''
      try { old = readFileSync(out, 'utf8') } catch { /* a missing picture is out of date too */ }
      if (old !== svg) fail(`${out} is out of date. Run the same command without --check.`)
      console.log(`${out} is up to date`)
    } else {
      writeFileSync(out, svg)
      console.log(`${out}, ${Math.ceil(Buffer.byteLength(svg) / 1024)} KB`)
    }
  } else if (runs) {
    const result = many(chart, { runs, ticks, seed })
    if (values.json) console.log(JSON.stringify(result, null, 2))
    else {
      console.log(`${result.title || file}: ${result.runs} runs of ${result.ticks} ticks. 9 runs out of 10 ended between these numbers:`)
      for (const { name, kind, ...numbers } of result.nodes) {
        console.log(`  ${kind.padEnd(7)}${name}`)
        for (const [key, n] of Object.entries(numbers)) console.log(`           ${words(key)}: ${range(n)}`)
      }
    }
  } else {
    const result = simulate(chart, { ticks, seed })
    if (values.json) console.log(JSON.stringify(result, null, 2))
    else {
      console.log(`${result.title || file}: ${result.ticks} ticks, seed ${result.seed}`)
      for (const { name, kind, ...numbers } of result.nodes) console.log(`  ${kind.padEnd(7)}${name}: ${Object.entries(numbers).map(([k, v]) => `${words(k)} ${v}`).join(', ')}`)
    }
  }
} catch (error) {
  if (error instanceof ChartError) fail(`${reading}: ${error.message}`)
  if (error.code === 'ENOENT') fail(`${reading} is not there`)
  throw error
}
