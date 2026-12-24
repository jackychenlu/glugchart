// The same chart with many different lucks. One run is a story, many runs say what usually happens.
import { parse } from './parse.js'
import { report, start } from './run.js'

// Does the work in small pieces: every next() plays one more run. The first run is the one the chart itself shows.
export function* sample(chart, { runs = 200, ticks = chart.ticks, seed = chart.seed } = {}) {
  const seen = []
  for (let r = 0; r < runs; r++) {
    const run = start(chart, (seed + r) % 2 ** 32)
    for (let i = ticks; i > 0; i--) run.next()
    report(run).forEach(({ name, kind, ...numbers }, i) => {
      seen[i] ??= { name, kind, numbers: {} }
      for (const [key, n] of Object.entries(numbers)) (seen[i].numbers[key] ??= []).push(n)
    })
    yield { done: r + 1, summary: () => ({ title: chart.title, runs: r + 1, ticks, seed, nodes: seen.map(spread) }) }
  }
}

// low and high leave out the luckiest and the unluckiest twentieth, so 9 runs out of 10 are between them.
function spread({ name, kind, numbers }) {
  const node = { name, kind }
  for (const [key, all] of Object.entries(numbers)) {
    const sorted = [...all].sort((a, b) => a - b)
    const at = (share) => sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)]
    node[key] = { low: at(0.05), middle: at(0.5), high: at(0.95) }
  }
  return node
}

export function many(text, options) {
  let last
  for (last of sample(typeof text === 'string' ? parse(text) : text, options)) { /* play them all */ }
  return last.summary()
}
