// One recorded run as an SVG file that moves by itself. It holds no script, so it plays where scripts can't, such as an image in a README.
import { HANDS, LANDED, arrivals, base, convoy, countText, esc, level, parts, round, styles } from './draw.js'
import { layout } from './layout.js'
import { parse } from './parse.js'
import { start } from './run.js'

export const WORDS = {
  en: { away: (n) => `${n} turned away`, wait: (n) => `${n} waiting`, busy: (a, b) => `${a}/${b} busy` },
  zh: { away: (n) => `${n} 個進不來`, wait: (n) => `${n} 個在等`, busy: (a, b) => `${a}/${b} 忙` },
}

export const MOST_TICKS = 300

export function toSvg(text, { ticks, seed, theme = 'auto', direction = 'right', perSecond = 1.6, language = 'en', still = false } = {}) {
  const chart = typeof text === 'string' ? parse(text) : text
  const total = Math.min(ticks ?? chart.ticks, MOST_TICKS)
  const words = WORDS[language] ?? WORDS.en
  const plan = layout(chart, direction)
  const picture = base(chart, plan)
  const spots = parts(chart, plan)
  const run = start(chart, seed ?? chart.seed)
  const seconds = (total + 3) / perSecond // one tick to look at the start, two for the end
  const when = (tick) => Math.min(1, (tick + 1) / (total + 3))
  const time = (tick) => String(Math.round(when(tick) * 1e5) / 1e5)

  // Every text and hand gets a list of [time, value]; every arrow a list of trips.
  const shows = chart.nodes.map(() => ({ count: [], away: [], wait: [], busy: [], level: [], hands: [] }))
  const note = (list, at, value) => { if (!list.length || list.at(-1)[1] !== value) list.push([at, value]) }
  const look = (at, coming) => chart.nodes.forEach((node, i) => {
    const s = run.nodes[i]
    const state = { ...s, count: s.count - coming[i] }
    const show = shows[i]
    if (node.kind === 'step') {
      if (node.slots > HANDS) note(show.busy, at, words.busy(s.jobs.length, node.slots))
      else note(show.hands, at, s.jobs.length)
      if (plan.nodes[i].tray) note(show.wait, at, state.count ? words.wait(state.count) : '')
    } else note(show.count, at, countText(node, state))
    if (node.kind === 'source') note(show.away, at, s.away ? words.away(s.away) : '')
    if (node.kind === 'box') show.level.push([at, level(node, state)])
  })
  const none = chart.nodes.map(() => 0)
  const trips = chart.arrows.map(() => [])
  if (still) { for (let t = 0; t < total; t++) run.next() }
  look(-1, none)
  if (!still) for (let t = 0; t < total; t++) {
    run.next()
    look(t, arrivals(run))
    look(t + LANDED, none)
    for (const { arrow, n } of run.moves) trips[arrow].push([t, n])
  }

  const loop = `dur="${round(seconds)}s" repeatCount="indefinite"`
  const flip = (list, value) => {
    if (list.length === 1) return ''
    const states = list.map(([at, v]) => [at, v === value ? 'visible' : 'hidden']).filter((s, i, all) => !i || all[i - 1][1] !== s[1])
    return `<animate attributeName="visibility" calcMode="discrete" values="${states.map((s) => s[1]).join(';')}" keyTimes="${states.map((s) => time(s[0])).join(';')}" ${loop}/>`
  }
  const texts = (list, cls, [x, y]) => [...new Set(list.map((e) => e[1]))].filter((v) => v !== '').map((v) => `<text class="${cls}" x="${round(x)}" y="${round(y)}"${list[0][1] === v ? '' : ' visibility="hidden"'}>${esc(v)}${flip(list, v)}</text>`).join('')

  let nodes = picture.nodes
  chart.nodes.forEach((node, i) => {
    const show = shows[i]
    const p = plan.nodes[i]
    const spot = spots[i]
    if (node.kind === 'step') {
      nodes += texts(show.busy, 'time', spot.busy ?? [0, 0]) + texts(show.wait, 'wait', spot.wait)
      spot.hands.forEach(([x, y], h) => {
        const list = show.hands.map(([at, busy]) => [at, busy > h])
        nodes += `<circle class="busy" cx="${round(x)}" cy="${round(y)}" r="5"${list[0][1] ? '' : ' visibility="hidden"'}>${flip(list, true)}</circle>`
      })
    } else nodes += texts(show.count, node.kind === 'box' ? 'count' : 'count onend', spot.count)
    if (node.kind === 'source') nodes += texts(show.away, 'away', spot.away)
    if (node.kind === 'box') {
      // Keep only the corners of the line, not every point on a flat stretch.
      const list = show.level.filter((e, k, all) => !k || k === all.length - 1 || e[1] !== all[k - 1][1] || e[1] !== all[k + 1][1])
      const h = (l) => round(p.h * l)
      const grow = (name, f) => (list.length > 1 && !still ? `<animate attributeName="${name}" values="${[...list, list.at(-1)].map((e) => f(e[1])).join(';')}" keyTimes="${[...list.map((e) => time(e[0])), 1].join(';')}" ${loop}/>` : '')
      const juice = `<rect class="juice" x="${round(p.x)}" width="${round(p.w)}" y="${round(p.y + p.h - h(list[0][1]))}" height="${h(list[0][1])}">${grow('y', (l) => round(p.y + p.h - h(l)))}${grow('height', h)}</rect>`
      nodes = nodes.replace(`<!--juice ${i}-->`, juice)
    }
  })

  let drops = ''
  trips.forEach((list, k) => {
    const lanes = new Map()
    for (const [t, n] of list) convoy(n).forEach((c, lane) => { const key = c.many ? 'big' : lane; if (!lanes.has(key)) lanes.set(key, { r: c.r, legs: [] }); lanes.get(key).legs.push([t + c.from, t + c.to]) })
    for (const { r, legs } of lanes.values()) {
      const times = ['0', ...legs.flatMap(([a, b]) => [time(a), time(b)]), '1'].join(';')
      drops += `<circle class="drop" r="${r}" visibility="hidden"><animateMotion path="${plan.arrows[k].d}" calcMode="linear" keyPoints="0;${legs.map(() => '0;1').join(';')};1" keyTimes="${times}" ${loop}/><animate attributeName="visibility" calcMode="discrete" values="hidden;${legs.map(() => 'visible;hidden').join(';')}" keyTimes="${times.slice(0, -2)}" ${loop}/></circle>`
    }
  })

  const label = chart.title || chart.nodes.map((node) => node.name).join(', ')
  const bar = still ? '' : `<rect class="bar" x="0" y="${plan.h - 3}" height="3" width="0"><animate attributeName="width" values="0;0;${plan.w};${plan.w}" keyTimes="0;${time(0)};${time(total)};1" ${loop}/></rect>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${plan.w} ${plan.h}" width="${plan.w}" height="${plan.h}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><style>${styles(theme)}@media(prefers-reduced-motion:reduce){.drops{display:none}}</style><rect class="paper" width="${plan.w}" height="${plan.h}" rx="10"/>${picture.under}${picture.labels}<g class="drops">${drops}</g>${nodes}${bar}</svg>\n`
}
