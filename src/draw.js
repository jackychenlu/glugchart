// The picture. base() draws everything that holds still; the page and the README picture add the moving parts.
import { stepWords } from './layout.js'

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, '')

const LIGHT = { paper: '#ffffff', ink: '#1b1a23', soft: '#5d5a6b', line: '#8d8a99', box: '#eef7f6', juice: '#7fd8cf', step: '#fff0ea', edge: '#d8431f', idle: '#ffffff', drop: '#0a7d74', label: '#ffffff', lost: '#ffa287' }
const DARK = { paper: '#17161d', ink: '#f4f2ee', soft: '#b3afbf', line: '#7c788a', box: '#1f2b2d', juice: '#12766e', step: '#33211d', edge: '#ff8a68', idle: '#17161d', drop: '#5fe3d6', label: '#17161d', lost: '#a82c0c' }

const css = (c) => `text{font:400 13px "Helvetica Neue",Arial,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif;fill:${c.ink};text-anchor:middle}
.name{font-size:15px;font-weight:600}.count{font-size:20px;font-weight:700}.max,.time,.wait{fill:${c.soft}}.away{fill:${c.lost}}
.paper{fill:${c.paper}}.arrow{fill:none;stroke:${c.line};stroke-width:2}.head{fill:${c.line}}
.end{fill:${c.ink}}.onend{fill:${c.paper}}.box{fill:${c.box};stroke:${c.ink};stroke-width:2}.glass{fill:none;stroke:${c.ink};stroke-width:2}.juice{fill:${c.juice}}
.step{fill:${c.step};stroke:${c.edge};stroke-width:2}.hand{fill:${c.idle};stroke:${c.edge};stroke-width:1.5}.busy{fill:${c.edge}}
.tag{fill:${c.label}}.drop{fill:${c.drop};stroke:${c.paper};stroke-width:1.5}.many{fill:${c.paper};font-size:11px;font-weight:700}.bar{fill:${c.drop}}`

export function styles(theme) {
  if (theme === 'live') return css(Object.fromEntries(Object.keys(LIGHT).map((k) => [k, `light-dark(${LIGHT[k]},${DARK[k]})`])))
  if (theme === 'dark') return css(DARK)
  if (theme === 'light') return css(LIGHT)
  return `${css(LIGHT)}@media(prefers-color-scheme:dark){${css(DARK)}}`
}

export const HANDS = 8 // more slots than this are written as a number

export function parts(chart, plan) {
  return chart.nodes.map((node, i) => {
    const p = plan.nodes[i]
    const mid = p.x + p.w / 2
    const names = p.y + (node.kind === 'box' ? 23 : 22)
    const below = names + (p.lines.length - 1) * 19
    if (node.kind === 'box') return { mid, names, count: [mid, below + 24], glass: { x: p.x + 1, y: p.y + 1, w: p.w - 2, h: p.h - 2 } }
    if (node.kind === 'step') {
      const shown = node.slots > HANDS ? 0 : node.slots
      const y = below + 34
      return { mid, names, time: [mid, below + 17], hands: Array.from({ length: shown }, (_, h) => [mid + (h - (shown - 1) / 2) * 15, y]), busy: [mid, y + 5], wait: [mid, y + 22] }
    }
    return { mid, names, count: [mid, below + 22], away: [mid, below + 40] }
  })
}

const text = (cls, [x, y], s, more = '') => `<text class="${cls}" x="${n(x)}" y="${n(y)}"${more}>${esc(s)}</text>`
const n = (v) => Math.round(v * 10) / 10

export function base(chart, plan, id = 'g') {
  const spots = parts(chart, plan)
  let s = `<defs><marker id="${id}-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto"><path class="head" d="M0 0 10 5 0 10z"/></marker>`
  chart.nodes.forEach((node, i) => { if (node.kind === 'box') s += `<clipPath id="${id}-${i}"><rect ${rect(plan.nodes[i])} rx="8"/></clipPath>` })
  s += '</defs>'
  plan.arrows.forEach((a) => { s += `<path class="arrow" d="${a.d}" marker-end="url(#${id}-head)"/>` })
  const nodes = chart.nodes.map((node, i) => {
    const p = plan.nodes[i]
    const spot = spots[i]
    const names = p.lines.map((l, k) => text(node.kind === 'source' || node.kind === 'exit' ? 'name onend' : 'name', [spot.mid, spot.names + k * 19], l)).join('')
    if (node.kind === 'box') return `<rect class="box" ${rect(p)} rx="8"/><g clip-path="url(#${id}-${i})"><!--juice ${i}--></g><rect class="glass" ${rect(p)} rx="8"/>${names}`
    if (node.kind === 'step') return `<rect class="step" ${rect(p)} rx="3"/>${names}${text('time', spot.time, stepWords(node, chart.tick))}${spot.hands.map(([x, y]) => `<circle class="hand" cx="${n(x)}" cy="${n(y)}" r="5"/>`).join('')}`
    return `<rect class="end" ${rect(p)} rx="${n(p.h / 2)}"/>${names}`
  }).join('')
  const labels = plan.arrows.map((a, k) => (a.label ? `<rect class="tag" ${rect(a.label)} rx="4"/>${text('on', [a.label.x + a.label.w / 2, a.label.y + 14.5], chart.arrows[k].label)}` : '')).join('')
  return { under: s, nodes, labels, spots }
}

const rect = (r) => `x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}"`

// How full a box looks. Without a limit it is measured against the most it has held.
export const level = (node, state) => Math.min(1, state.count / (node.max ?? Math.max(10, state.peak)))
export const countText = (node, state) => (node.max === null || node.max === undefined ? `${state.count}` : `${state.count}/${node.max}`)
export { n as round }

// Things that arrived in this tick, per node. They are shown on the way first, and counted when they get there.
export function arrivals(run) {
  const sums = run.chart.nodes.map(() => 0)
  for (const { arrow, n: many } of run.moves) if (run.chart.nodes[run.chart.arrows[arrow].to].kind !== 'step' || run.chart.nodes[run.chart.arrows[arrow].from].kind !== 'box') sums[run.chart.arrows[arrow].to] += many
  return sums
}

// Up to four things travel one by one, more travel as one big drop with a number.
export const convoy = (many) => (many <= 4 ? Array.from({ length: many }, (_, i) => ({ from: i * 0.09, to: 0.43 + i * 0.09, r: 6 })) : [{ from: 0, to: 0.6, r: 10, many }])
export const LANDED = 0.72 // this far into a tick, everything has arrived
