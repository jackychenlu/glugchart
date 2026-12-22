// The simulation. One tick goes like this, and a reader can follow it with pencil and paper:
//   1. Steps whose time is up hand over what they made. If it doesn't fit, they wait and stay busy.
//   2. Steps with a free hand take what they need and start.
//   3. The other arrows move things, in the order they were written.
// Only what was there when the tick began can leave, so nothing passes through two places in one tick.
import { dice } from './dice.js'
import { parse } from './parse.js'

export const FULL = 99999 // a box without a limit still stops here

export function start(chart, seed = chart.seed) {
  const { nodes, arrows } = chart
  const names = new Map()
  const rollers = arrows.map((a) => {
    const name = `${nodes[a.from].name}>${nodes[a.to].name}`
    const nth = names.get(name) ?? 0
    names.set(name, nth + 1)
    return dice(seed, `${name}>${nth}`)
  })
  const steps = nodes.flatMap((node, i) => {
    if (node.kind !== 'step') return []
    const into = arrows.flatMap((a, k) => (a.to === i ? [k] : []))
    const out = arrows.flatMap((a, k) => (a.from === i ? [k] : []))
    return [{
      i, node, dice: dice(seed, node.name),
      needs: into.filter((k) => nodes[arrows[k].from].kind === 'box'),
      tray: into.some((k) => nodes[arrows[k].from].kind !== 'box'),
      always: out.filter((k) => arrows[k].rule.how !== 'chance'),
      shares: out.filter((k) => arrows[k].rule.how === 'chance'),
    }]
  })
  const movers = arrows.flatMap((a, k) => (nodes[a.from].kind === 'source' || (nodes[a.from].kind === 'box' && nodes[a.to].kind !== 'step') ? [k] : []))

  // count: what a box, a source or an exit has seen or holds, and what waits in front of a step.
  const run = {
    chart, seed, tick: 0, moves: [],
    nodes: nodes.map((n) => ({ count: n.start ?? 0, jobs: [], away: 0, in: 0, out: 0, peak: n.start ?? 0, sum: 0, busy: 0, stuck: 0 })),
    next,
  }
  const at = run.nodes
  const room = (i) => (nodes[i].kind === 'box' ? (nodes[i].max ?? FULL) : nodes[i].kind === 'step' ? FULL : Infinity) - at[i].count

  function arrive(k, n) {
    const to = at[arrows[k].to]
    to.count += n
    to.in += n
    run.moves.push({ arrow: k, n })
  }

  function decide(step) {
    const made = step.always.map((k) => [k, rollers[k].between(arrows[k].rule.n)])
    if (step.shares.length) {
      let roll = step.dice.next()
      made.push([step.shares.find((k) => (roll -= arrows[k].rule.p) < 0) ?? step.shares.at(-1), 1])
    }
    return made.filter(([, n]) => n > 0)
  }

  function fits(made) {
    const wanted = new Map()
    for (const [k, n] of made) wanted.set(arrows[k].to, (wanted.get(arrows[k].to) ?? 0) + n)
    return [...wanted].every(([to, n]) => room(to) >= n)
  }

  function next() {
    const t = ++run.tick
    run.moves = []
    const free = at.map((s) => s.count)

    for (const step of steps) {
      const s = at[step.i]
      s.jobs = s.jobs.filter((job) => {
        if (job.done > t) return true
        job.made ??= decide(step)
        if (!fits(job.made)) return (job.stuck = true)
        for (const [k, n] of job.made) arrive(k, n)
        s.out++
        return false
      })
    }

    for (const step of steps) {
      const s = at[step.i]
      while (s.jobs.length < step.node.slots && step.needs.every((k) => free[arrows[k].from] >= needed(step, k)) && (!step.tray || free[step.i] > 0)) {
        for (const k of step.needs) {
          const n = arrows[k].rule.n[0]
          free[arrows[k].from] -= n
          at[arrows[k].from].count -= n
          at[arrows[k].from].out += n
          run.moves.push({ arrow: k, n })
        }
        if (step.tray) { free[step.i]--; s.count-- }
        s.jobs.push({ done: t + step.dice.between(step.node.time) })
      }
    }

    for (const k of movers) {
      const { from, to, rule } = arrows[k]
      const source = nodes[from].kind === 'source'
      const has = source ? Infinity : free[from]
      let n
      if (rule.how === 'all') n = has
      else if (rule.how === 'chance') n = rollers[k].hit(rule.p) ? 1 : 0
      else if (rule.how === 'each') { n = 0; for (let i = 0; i < has; i++) if (rollers[k].hit(rule.p)) n++ }
      else n = t % (rule.every ?? 1) === 0 ? rollers[k].between(rule.n) : 0
      const wanted = Math.min(n, has)
      n = Math.min(wanted, room(to))
      if (source) { at[from].count += wanted; at[from].away += wanted - n }
      else { free[from] -= n; at[from].count -= n }
      at[from].out += n
      if (n) arrive(k, n)
    }

    // Two hands may use the same arrow in one tick. That is one trip with more on it.
    const trips = new Map()
    for (const { arrow, n } of run.moves) trips.set(arrow, (trips.get(arrow) ?? 0) + n)
    run.moves = [...trips].map(([arrow, n]) => ({ arrow, n }))

    nodes.forEach((node, i) => {
      const s = at[i]
      s.peak = Math.max(s.peak, s.count)
      s.sum += s.count
      s.busy += s.jobs.length
      s.stuck += s.jobs.filter((j) => j.stuck).length
    })
    return run
  }
  // Two arrows from the same box into one step add up.
  function needed(step, k) {
    return step.needs.reduce((n, other) => n + (arrows[other].from === arrows[k].from ? arrows[other].rule.n[0] : 0), 0)
  }
  return run
}

// What happened so far, one entry per node.
export function report(run) {
  const t = Math.max(run.tick, 1)
  const two = (n) => Math.round(n * 100) / 100
  return run.chart.nodes.map((node, i) => {
    const s = run.nodes[i]
    const base = { name: node.name, kind: node.kind }
    if (node.kind === 'source') return { ...base, sent: s.count, turnedAway: s.away }
    if (node.kind === 'exit') return { ...base, arrived: s.count, perTick: two(s.count / t) }
    if (node.kind === 'box') return { ...base, now: s.count, peak: s.peak, average: two(s.sum / t) }
    return { ...base, finished: s.out, busyPercent: two((100 * s.busy) / t / node.slots), blockedPercent: two((100 * s.stuck) / t / node.slots), waiting: s.count, waitingPeak: s.peak }
  })
}

export function simulate(text, { ticks, seed } = {}) {
  const chart = typeof text === 'string' ? parse(text) : text
  const run = start(chart, seed ?? chart.seed)
  for (let i = ticks ?? chart.ticks; i > 0; i--) run.next()
  return { title: chart.title, seed: run.seed, ticks: run.tick, nodes: report(run) }
}
