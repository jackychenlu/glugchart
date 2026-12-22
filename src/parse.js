// Turns the text into a plain object: nodes and arrows. Nothing in the text is ever run as code.
import { ChartError } from './errors.js'

export const LIMITS = { text: 8000, nodes: 60, arrows: 120, name: 40, number: 9999, slots: 99, ticks: 9999 }

const KINDS = { '(': ['end', ')'], '[': ['box', ']'], '{': ['step', '}'] }

// Chinese keyboards type full-width signs, and phones turn "--" into a long dash. Both mean the plain sign.
const WIDE = { '（': '(', '）': ')', '［': '[', '］': ']', '【': '[', '】': ']', '｛': '{', '｝': '}', '：': ':', '，': ',', '％': '%', '＃': '#', '－': '-', '–': '-', '＞': '>', '／': '/', '　': ' ' }
const plain = (text) => text.replace(/—+/g, '--').replace(/[（）［］【】｛｝：，％＃－–＞／　]/g, (c) => WIDE[c]).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))

export function parse(text) {
  if (text.length > LIMITS.text) throw new ChartError('long', 0, { max: LIMITS.text })
  const chart = { title: '', seed: 1, ticks: 60, tick: 'tick', nodes: [], arrows: [] }
  const byName = new Map()
  const chains = []

  plain(text).split(/\r\n?|\n/).forEach((raw, i) => {
    const line = raw.replace(/^\s*#.*$|\s#(\s.*)?$/, '').trim()
    if (!line) return
    if (KINDS[line[0]]) chains.push([line, i + 1])
    else setting(chart, line, i + 1)
  })

  for (const [line, at] of chains) {
    let rest = line
    let from = null
    let label = null
    for (;;) {
      const node = readNode(rest, at)
      rest = rest.slice(node.length).trimStart()
      const to = addNode(chart, byName, node, at)
      if (from !== null) chart.arrows.push({ from, to, label, line: at })
      if (!rest) break
      const arrow = /^--(?:>|(.+?)-->)\s*/.exec(rest)
      if (!arrow) throw new ChartError('arrow', at, { near: rest.slice(0, 20) })
      label = (arrow[1] ?? '').trim()
      from = to
      rest = rest.slice(arrow[0].length)
      if (!KINDS[rest[0]]) throw new ChartError('node', at, { near: rest.slice(0, 20) })
    }
  }
  if (chart.nodes.length > LIMITS.nodes) throw new ChartError('many', 0, { max: LIMITS.nodes })
  if (chart.arrows.length > LIMITS.arrows) throw new ChartError('manyArrows', 0, { max: LIMITS.arrows })
  check(chart)
  return chart
}

function setting(chart, line, at) {
  const [, key, value] = /^(title|seed|ticks|tick)\s*:\s*(.+)$/i.exec(line) ?? []
  if (!key) throw new ChartError('line', at, { near: line.slice(0, 20) })
  const name = key.toLowerCase()
  if (name === 'title') chart.title = value.slice(0, 80)
  else if (name === 'tick') chart.tick = value.slice(0, 12)
  else {
    const max = name === 'ticks' ? LIMITS.ticks : 2 ** 32 - 1
    if (!/^\d+$/.test(value) || +value > max || (name === 'ticks' && +value < 1)) throw new ChartError('setting', at, { name, max })
    chart[name] = +value
  }
}

function readNode(rest, at) {
  const [kind, close] = KINDS[rest[0]]
  const end = rest.indexOf(close)
  if (end < 0) throw new ChartError('close', at, { close })
  const inside = rest.slice(1, end)
  const colon = inside.indexOf(':')
  const name = (colon < 0 ? inside : inside.slice(0, colon)).replace(/\s+/g, ' ').trim()
  if (!name) throw new ChartError('name', at)
  if (name.length > LIMITS.name) throw new ChartError('nameLong', at, { max: LIMITS.name })
  return { kind, name, spec: colon < 0 ? null : inside.slice(colon + 1).trim(), length: end + 1 }
}

function addNode(chart, byName, { kind, name, spec }, at) {
  let index = byName.get(name)
  if (index === undefined) {
    index = chart.nodes.length
    byName.set(name, index)
    const node = { kind, name, line: at }
    if (kind === 'box') Object.assign(node, { start: 0, max: null })
    if (kind === 'step') Object.assign(node, { slots: 1, time: [1, 1] })
    chart.nodes.push(node)
  }
  const node = chart.nodes[index]
  if (node.kind !== kind) throw new ChartError('twoKinds', at, { name, line: node.line })
  if (spec !== null) {
    if (node.specLine) throw new ChartError('twice', at, { name, line: node.specLine })
    node.specLine = at
    if (kind === 'end') throw new ChartError('endSpec', at, { name })
    ;(kind === 'box' ? boxSpec : stepSpec)(node, spec, at, chart)
  }
  return index
}

function boxSpec(node, spec, at) {
  const [, start, , max] = /^(\d*)\s*(\/\s*(\d+))?$/.exec(spec) ?? []
  if (start === undefined || (!start && !max)) throw new ChartError('boxSpec', at, { name: node.name })
  node.start = +start
  node.max = max === undefined ? null : +max
  if (node.start > LIMITS.number || node.max > LIMITS.number) throw new ChartError('number', at, { max: LIMITS.number })
  if (node.max !== null && (node.max < 1 || node.start > node.max)) throw new ChartError('overfull', at, { name: node.name })
}

function stepSpec(node, spec, at) {
  for (const part of spec.split(',')) {
    const [, low, , high, word] = /^\s*(\d+)\s*(-\s*(\d+))?\s*(.*?)\s*$/.exec(part) ?? []
    if (/^(at once|個?同時)$/i.test(word) && high === undefined) {
      node.slots = +low
      if (node.slots < 1 || node.slots > LIMITS.slots) throw new ChartError('slots', at, { max: LIMITS.slots })
    } else if (low !== undefined && word && !/\d/.test(word)) {
      node.time = [+low, +(high ?? low)]
      if (node.time[0] < 1 || node.time[1] < node.time[0] || node.time[1] > LIMITS.number) throw new ChartError('time', at, { max: LIMITS.number })
    } else throw new ChartError('stepSpec', at, { name: node.name })
  }
}

// What the words on an arrow mean. Every form gives { how, ... } with whole numbers or a chance from 0 to 1.
export function readLabel(label) {
  if (label === '') return { how: 'plain', n: [1, 1] }
  let m
  if (label === 'all') return { how: 'all' }
  if ((m = /^(\d+)(?:\s*-\s*(\d+))?(?:\s+every\s+(\d+))?$/.exec(label))) return { how: 'count', n: [+m[1], +(m[2] ?? m[1])], every: +(m[3] ?? 1) }
  if ((m = /^(\d+(?:\.\d+)?)\s*%(\s*each)?$/.exec(label))) return { how: m[2] ? 'each' : 'chance', p: +m[1] / 100 }
  return null
}

function check(chart) {
  const into = chart.nodes.map(() => [])
  const out = chart.nodes.map(() => [])
  for (const a of chart.arrows) {
    const from = chart.nodes[a.from]
    const to = chart.nodes[a.to]
    into[a.to].push(a)
    out[a.from].push(a)
    if (a.from === a.to && from.kind !== 'step') throw new ChartError('self', a.line, { name: from.name })
    const rule = readLabel(a.label)
    if (!rule) throw new ChartError('label', a.line, { label: a.label })
    if (rule.n && (rule.n[1] < rule.n[0] || rule.n[1] < 1 || rule.n[1] > LIMITS.number || rule.every < 1 || rule.every > LIMITS.number)) throw new ChartError('range', a.line, { label: a.label, max: LIMITS.number })
    if (rule.p > 1) throw new ChartError('over100', a.line, { label: a.label })
    const recipe = from.kind === 'box' && to.kind === 'step'
    if (from.kind === 'end' && (rule.how === 'all' || rule.how === 'each')) throw new ChartError('fromSource', a.line, { label: a.label, name: from.name })
    if (recipe && !(rule.n && rule.n[0] === rule.n[1] && rule.n[0] > 0 && (rule.every ?? 1) === 1)) throw new ChartError('recipe', a.line, { label: a.label, name: to.name })
    if (from.kind === 'step' && (rule.how === 'all' || rule.how === 'each' || rule.every > 1)) throw new ChartError('made', a.line, { label: a.label, name: from.name })
    if (recipe && from.max !== null && rule.n[0] > from.max) throw new ChartError('never', a.line, { name: from.name })
    if (from.kind === 'step' && to.kind === 'box' && to.max !== null && rule.n?.[1] > to.max) throw new ChartError('never', a.line, { name: to.name })
    a.rule = rule
  }
  chart.nodes.forEach((node, i) => {
    if (node.kind === 'end') {
      if (into[i].length && out[i].length) throw new ChartError('inAndOut', node.line, { name: node.name })
      node.kind = into[i].length ? 'exit' : 'source'
    }
    if (node.kind !== 'step') return
    if (!into[i].length) throw new ChartError('nothingIn', node.line, { name: node.name })
    if (!out[i].length) throw new ChartError('nowhere', node.line, { name: node.name })
    shares(node, out[i])
  })
}

// Percentages out of a step pick one way for each finished thing, so they have to cover every case.
function shares(node, out) {
  const chances = out.filter((a) => a.rule.how === 'chance')
  if (!chances.length) return
  const rest = out.filter((a) => a.rule.how === 'plain')
  const sum = Math.round(chances.reduce((s, a) => s + a.rule.p, 0) * 1e6) / 1e6
  if (sum > 1 || rest.length > 1 || (rest.length === 1) === (sum === 1)) throw new ChartError('shares', chances[0].line, { name: node.name, sum: Math.round(sum * 1e4) / 100 })
  if (rest.length) rest[0].rule = { how: 'chance', p: 1 - sum, rest: true }
}
