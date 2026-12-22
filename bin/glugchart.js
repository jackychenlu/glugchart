#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { ChartError, parse, simulate, toSvg } from '../src/index.js'

const HELP = `glugchart svg <file.glug> -o <file.svg>   make a moving picture for a README
glugchart run <file.glug>                 run it and print the numbers

  -o, --out <file>     where the picture goes (default: next to the text)
  -t, --ticks <n>      how long to run (default: "ticks:" in the text, or 60)
  -s, --seed <n>       which luck to use (default: "seed:" in the text, or 1)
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
    options: { out: { type: 'string', short: 'o' }, ticks: { type: 'string', short: 't' }, seed: { type: 'string', short: 's' }, theme: { type: 'string' }, down: { type: 'boolean' }, lang: { type: 'string' }, check: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  })
} catch (error) { fail(`${error.message}\n\n${HELP}`) }
const { values, positionals: [command, file] } = args
if (values.help || !command) { console.log(HELP); process.exit(0) }
if (!['svg', 'run'].includes(command) || !file) fail(HELP)
if (values.theme && !['auto', 'light', 'dark'].includes(values.theme)) fail('--theme is auto, light or dark')
const number = (name, max) => {
  if (values[name] === undefined) return undefined
  if (!/^\d+$/.test(values[name]) || +values[name] > max) fail(`--${name} needs a whole number up to ${max}`)
  return +values[name]
}
const ticks = number('ticks', command === 'svg' ? 300 : 1e6)
const seed = number('seed', 2 ** 32 - 1)

try {
  const chart = parse(readFileSync(file, 'utf8'))
  if (command === 'svg') {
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
  } else {
    const result = simulate(chart, { ticks, seed })
    if (values.json) console.log(JSON.stringify(result, null, 2))
    else {
      console.log(`${result.title || file}: ${result.ticks} ticks, seed ${result.seed}`)
      for (const { name, kind, ...numbers } of result.nodes) console.log(`  ${kind.padEnd(7)}${name}: ${Object.entries(numbers).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase())} ${v}`).join(', ')}`)
    }
  }
} catch (error) {
  if (error instanceof ChartError) fail(`${file}: ${error.message}`)
  if (error.code === 'ENOENT') fail(`${file} is not there`)
  throw error
}
