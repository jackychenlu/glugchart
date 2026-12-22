// Places the nodes in ranks and draws the arrows as curves. No browser needed, so the page and the command line agree.
const LINE = 19
const wide = (c) => c.codePointAt(0) > 0x2e7f

// A close guess at text width in ems, because there is nothing here to measure with.
export const ems = (text) => [...text].reduce((w, c) => w + (wide(c) ? 1 : /[MW@%m]/.test(c) ? 0.88 : /[ilj.,:;'|! ]/.test(c) ? 0.32 : /[A-Z]/.test(c) ? 0.68 : 0.58), 0)

export function wrap(text, max = 9) {
  const lines = ['']
  for (const word of text.match(/[\u2e80-\uffff]|[^\s\u2e80-\uffff]+\s*/g) ?? []) {
    let last = lines.at(-1)
    if (last && ems(last + word.trimEnd()) > max) lines.push((last = ''))
    lines[lines.length - 1] = last + word
  }
  return lines.map((l) => l.trim())
}

export const stepWords = (node, tick) => {
  const time = node.time[0] === node.time[1] ? node.time[0] : node.time.join('–')
  return `${time} ${tick}${/^[a-z]*[a-rt-z]$/i.test(tick) && node.time[1] !== 1 ? 's' : ''}`
}

function size(node, tick, hasTray, mayLose) {
  const lines = wrap(node.name)
  const text = Math.max(...lines.map(ems)) * 15
  if (node.kind === 'box') return { lines, w: Math.max(108, text + 28), h: 50 + lines.length * LINE }
  if (node.kind === 'step') return { lines, w: Math.max(104, text + 28, ems(stepWords(node, tick)) * 13 + 28, Math.min(node.slots, 8) * 15 + 24), h: 46 + lines.length * LINE + (hasTray ? 17 : 0) }
  return { lines, w: Math.max(mayLose ? 150 : 96, text + 44), h: 40 + lines.length * LINE + (mayLose ? 17 : 0), mayLose }
}

export function layout(chart, direction = 'right') {
  const across = direction === 'right'
  const { nodes, arrows } = chart
  const tray = nodes.map((n, i) => n.kind === 'step' && arrows.some((a) => a.to === i && nodes[a.from].kind !== 'box'))
  const items = nodes.map((node, i) => {
    const s = size(node, chart.tick, tray[i], node.kind === 'source' && arrows.some((a) => a.from === i && nodes[a.to].max))
    return { ...s, tray: tray[i], main: across ? s.w : s.h, cross: across ? s.h : s.w }
  })

  // Arrows that would close a circle are turned around for placing only.
  const seen = nodes.map(() => 0)
  const flipped = new Set()
  const visit = (i) => {
    seen[i] = 1
    arrows.forEach((a, k) => {
      if (a.from !== i || a.to === i) return
      if (seen[a.to] === 1) flipped.add(k)
      else if (!seen[a.to]) visit(a.to)
    })
    seen[i] = 2
  }
  nodes.forEach((n, i) => { if (n.kind === 'source') visit(i) })
  nodes.forEach((_, i) => { if (!seen[i]) visit(i) })
  const links = arrows.flatMap((a, k) => (a.from === a.to ? [] : [flipped.has(k) ? { k, a: a.to, b: a.from } : { k, a: a.from, b: a.to }]))

  const rank = nodes.map(() => 0)
  for (let pass = 0; pass < nodes.length; pass++) for (const l of links) rank[l.b] = Math.max(rank[l.b], rank[l.a] + 1)
  nodes.forEach((_, i) => {
    const after = links.filter((l) => l.a === i)
    if (after.length && !links.some((l) => l.b === i)) rank[i] = Math.min(...after.map((l) => rank[l.b])) - 1
  })

  // An arrow that skips a rank gets a small place holder there, so it goes around the nodes.
  const ranks = Array.from({ length: Math.max(0, ...rank) + 1 }, () => [])
  const cells = items.map((it, i) => ({ ...it, rank: rank[i], next: [], prev: [] }))
  cells.forEach((c) => ranks[c.rank].push(c))
  const chains = new Map()
  for (const l of links) {
    const chain = [cells[l.a]]
    for (let r = rank[l.a] + 1; r < rank[l.b]; r++) {
      const cell = { main: 0, cross: 26, rank: r, next: [], prev: [], bend: true }
      ranks[r].push(cell)
      chain.push(cell)
    }
    chain.push(cells[l.b])
    for (let i = 1; i < chain.length; i++) { chain[i - 1].next.push(chain[i]); chain[i].prev.push(chain[i - 1]) }
    chains.set(l.k, chain)
  }

  const number = () => ranks.forEach((r) => r.forEach((c, i) => { c.order = i }))
  const crossings = () => ranks.reduce((total, r) => {
    const ends = r.flatMap((c) => c.next.map((n) => [c.order, n.order]))
    for (let i = 0; i < ends.length; i++) for (let j = 0; j < i; j++) if ((ends[i][0] - ends[j][0]) * (ends[i][1] - ends[j][1]) < 0) total++
    return total
  }, 0)
  number()
  let best = { n: crossings(), ranks: ranks.map((r) => [...r]) }
  for (let sweep = 0; sweep < 12 && best.n; sweep++) {
    const side = sweep % 2 ? 'next' : 'prev'
    for (const r of sweep % 2 ? [...ranks].reverse() : ranks) {
      const want = new Map(r.map((c) => [c, c[side].length ? c[side].reduce((s, o) => s + o.order, 0) / c[side].length : c.order]))
      r.sort((x, y) => want.get(x) - want.get(y))
      r.forEach((c, i) => { c.order = i })
    }
    const n = crossings()
    if (n < best.n) best = { n, ranks: ranks.map((r) => [...r]) }
  }
  best.ranks.forEach((r, i) => { ranks[i] = r })
  number()

  // Slide every rank toward its neighbours without letting anything touch.
  const gap = (x, y) => (x.cross + y.cross) / 2 + (x.bend && y.bend ? 6 : 26)
  for (const r of ranks) r.forEach((c, i) => { c.c = i ? r[i - 1].c + gap(r[i - 1], c) : 0 })
  for (let pass = 0; pass < 80; pass++) {
    for (const r of pass % 2 ? [...ranks].reverse() : ranks) {
      const want = r.map((c) => { const near = [...c.next, ...c.prev]; return near.length ? near.reduce((s, o) => s + o.c, 0) / near.length : c.c })
      const low = []
      const high = []
      r.forEach((c, i) => { low[i] = i ? Math.max(want[i], low[i - 1] + gap(r[i - 1], c)) : want[i] })
      for (let i = r.length - 1; i >= 0; i--) high[i] = i < r.length - 1 ? Math.min(want[i], high[i + 1] - gap(r[i], r[i + 1])) : want[i]
      r.forEach((c, i) => { c.c = (low[i] + high[i]) / 2 })
    }
  }

  const words = Math.max(0, ...arrows.map((a) => ems(a.label) * 13))
  const between = across ? Math.max(66, words + 40) : 62
  let main = 0
  ranks.forEach((r) => {
    const w = Math.max(...r.map((c) => c.main))
    r.forEach((c) => { c.m = main + w / 2 })
    main += w + between
  })

  // Arrow ends are spread along the side they touch, in the order of where they go.
  const ends = new Map()
  const end = (cell, side, k, toward) => {
    const key = cell
    if (!ends.has(key)) ends.set(key, { '-1': [], 1: [] })
    ends.get(key)[side].push({ k, toward })
  }
  for (const [k, chain] of chains) { end(chain[0], 1, k, chain[1].c); end(chain.at(-1), -1, k, chain.at(-2).c) }
  const port = (cell, side, k) => {
    const all = ends.get(cell)[side].sort((x, y) => x.toward - y.toward || x.k - y.k)
    const span = Math.min(cell.cross * 0.6, (all.length - 1) * 22)
    const i = all.findIndex((e) => e.k === k)
    return [cell.m + (side * cell.main) / 2, cell.c + (all.length > 1 ? (i / (all.length - 1) - 0.5) * span : 0)]
  }
  const paths = arrows.map((a, k) => {
    if (a.from === a.to) {
      const c = cells[a.from]
      const far = c.c + c.cross / 2
      return [[[c.m + c.main * 0.25, far], [c.m + c.main * 0.25, far + 40], [c.m - c.main * 0.25, far + 40], [c.m - c.main * 0.25, far + 3]]]
    }
    const chain = chains.get(k)
    const back = flipped.has(k)
    const points = [port(chain[0], 1, k), ...chain.slice(1, -1).map((c) => [c.m, c.c]), port(chain.at(-1), -1, k)]
    if (back) points.reverse()
    points.at(-1)[0] += back ? 3 : -3 // room for the arrow head
    return points.slice(1).map((q, i) => {
      const p = points[i]
      const pull = (q[0] - p[0]) / 2
      return [p, [p[0] + pull, p[1]], [q[0] - pull, q[1]], q]
    })
  })

  // Shift to positive numbers, then name the two axes x and y.
  const low = Math.min(...cells.map((c) => c.c - c.cross / 2), ...paths.flat(2).map((p) => p[1]))
  const high = Math.max(...cells.map((c) => c.c + c.cross / 2), ...paths.flat(2).map((p) => p[1]))
  const pad = 16
  const xy = ([m, c]) => (across ? [m + pad, c - low + pad] : [c - low + pad, m + pad]).map((v) => Math.round(v * 10) / 10)
  const placed = cells.slice(0, nodes.length).map((c) => {
    const [x, y] = xy([c.m, c.c])
    return { x: x - c.w / 2, y: y - c.h / 2, w: c.w, h: c.h, lines: c.lines, tray: c.tray }
  })
  const out = {
    direction, nodes: placed,
    arrows: paths.map((segments) => curve(segments.map((s) => s.map(xy)))),
    w: Math.ceil(across ? main - between + 2 * pad : high - low + 2 * pad),
    h: Math.ceil(across ? high - low + 2 * pad : main - between + 2 * pad),
  }
  placeLabels(chart, out)
  return out
}

export function curve(segments) {
  const steps = 20
  const table = [{ d: 0, at: segments[0][0] }]
  for (const [p, a, b, q] of segments) {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const u = 1 - t
      const at = [0, 1].map((j) => u * u * u * p[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * q[j])
      const last = table.at(-1)
      table.push({ d: last.d + Math.hypot(at[0] - last.at[0], at[1] - last.at[1]), at })
    }
  }
  const total = table.at(-1).d || 1
  return {
    d: `M${segments[0][0]}` + segments.map((s) => `C${s.slice(1).join(' ')}`).join(''),
    at(t) {
      const want = Math.min(Math.max(t, 0), 1) * total
      let i = 1
      while (i < table.length - 1 && table[i].d < want) i++
      const [p, q] = [table[i - 1], table[i]]
      const f = (want - p.d) / (q.d - p.d || 1)
      return [p.at[0] + (q.at[0] - p.at[0]) * f, p.at[1] + (q.at[1] - p.at[1]) * f]
    },
  }
}

const touch = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

function placeLabels(chart, out) {
  const taken = [...out.nodes]
  chart.arrows.forEach((a, k) => {
    if (!a.label) return
    const w = ems(a.label) * 13 + 12
    const boxAt = (t) => { const [x, y] = out.arrows[k].at(t); return { x: x - w / 2, y: y - 10, w, h: 20 } }
    const tries = [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78, 0.15, 0.85].map(boxAt)
    const spot = tries.find((b) => b.x > 1 && b.x + b.w < out.w && !taken.some((o) => touch(b, o))) ?? tries[0]
    out.arrows[k].label = spot
    taken.push(spot)
  })
  // A label wider than its place would be cut off at the edge.
  out.w = Math.ceil(Math.max(out.w, ...out.arrows.flatMap((a) => (a.label ? [a.label.x + a.label.w + 4] : []))))
}
