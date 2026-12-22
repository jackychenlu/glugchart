import { install } from '../src/element.js'
import { fromHash, toHash } from '../src/link.js'
import { report } from '../src/run.js'
import { toSvg } from '../src/svg.js'
import { EXAMPLES } from './examples.js'
import { T } from './text.js'

const $ = (id) => document.getElementById(id)
const saved = {
  get: (key) => { try { return localStorage.getItem('glugchart-' + key) } catch { return null } },
  set: (key, value) => { try { localStorage.setItem('glugchart-' + key, value) } catch { /* private windows may refuse */ } },
}
const chart = $('chart')
const area = $('text')
let lang = saved.get('lang') ?? (navigator.language.startsWith('zh') ? 'zh' : 'en')
let history = []
// Inside another page the address belongs to that page, so a link made here would lead nowhere.
const framed = (() => { try { return window.top !== window } catch { return true } })()

install()

function speak() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en'
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T[lang][el.dataset.t]
  $('lang').textContent = lang === 'zh' ? 'English' : '中文'
  $('examples').setAttribute('aria-label', T[lang].examples)
  const list = (id, rows) => $(id).replaceChildren(...rows.map(([code, words, kind]) => {
    const [div, dt, dd] = ['div', 'dt', 'dd'].map((t) => document.createElement(t))
    if (kind) dt.append(Object.assign(document.createElement('i'), { textContent: kind }))
    dt.append(code)
    dd.textContent = words
    div.append(dt, dd)
    return div
  }))
  list('kinds', T[lang].rows.map(([kind, code, words]) => [code, words, kind]))
  list('words', T[lang].words)
  $('examples').replaceChildren(...EXAMPLES.map((e) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: e[lang][0] })
    b.dataset.id = e.id
    b.onclick = () => use(e[lang][1])
    return b
  }))
  mark()
}

function mark() {
  for (const b of $('examples').children) b.setAttribute('aria-pressed', String(EXAMPLES.some((e) => e.id === b.dataset.id && e[lang][1] === area.value)))
}

function use(text) {
  area.value = text
  chart.text = text
  mark()
  if (!chart.error) saved.set('text', text)
  if (!framed) window.history.replaceState(null, '', '#' + toHash(text))
}

function results(run) {
  const t = T[lang]
  const rows = report(run)
  const show = [...rows.keys()].filter((i) => rows[i].kind === 'box' || rows[i].kind === 'step').concat([...rows.keys()].filter((i) => rows[i].kind === 'exit' || rows[i].kind === 'source'))
  const list = $('results')
  if (list.children.length !== show.length) list.replaceChildren(...show.map(() => {
    const li = document.createElement('li')
    li.innerHTML = '<b></b><span></span><svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><path/></svg>'
    return li
  }))
  show.forEach((i, k) => {
    const r = rows[i]
    const li = list.children[k]
    const words = {
      box: () => [`${t.now} ${r.now}`, `${t.peak} ${r.peak}`, `${t.average} ${r.average.toFixed(1)}`],
      step: () => [`${t.busy} ${Math.round(r.busyPercent)}%`, `${t.done} ${r.finished}`, r.blockedPercent > 0 && `${t.stuck} ${Math.round(r.blockedPercent)}%`, r.waitingPeak > 0 && `${t.waiting} ${r.waiting}`],
      exit: () => [`${t.arrived} ${r.arrived}`, `${r.perTick.toFixed(2)} ${t.rate} ${run.chart.tick}`],
      source: () => [`${t.sent} ${r.sent}`, r.turnedAway > 0 && `${t.away} ${r.turnedAway}`],
    }[r.kind]()
    li.children[0].textContent = r.name
    li.children[1].textContent = words.filter(Boolean).join(lang === 'zh' ? '，' : ', ')
    const line = history.map((h) => h[i])
    const top = Math.max(...line, 1)
    li.querySelector('path').setAttribute('d', line.length < 2 ? '' : 'M' + line.map((v, x) => `${((x / (line.length - 1)) * 100).toFixed(1)} ${(34 - (v / top) * 32).toFixed(1)}`).join('L'))
  })
}

// The small lines: how full a box was, how busy a step was, how many had come or gone. Long runs keep every second point.
let every = 1
function remember(run) {
  if (run.tick % every) return
  history.push(run.nodes.map((s, i) => (run.chart.nodes[i].kind === 'step' ? s.jobs.length : s.count)))
  if (history.length > 240) { history = history.filter((_, i) => i % 2 === 0); every *= 2 }
}

chart.addEventListener('glug-start', ({ detail: run }) => {
  history = []
  every = 1
  remember(run)
  area.removeAttribute('aria-invalid')
  $('seed').textContent = `${T[lang].seed} ${run.seed}`
  results(run)
})
chart.addEventListener('glug-error', () => area.setAttribute('aria-invalid', 'true'))
let due = 0
chart.addEventListener('glug-tick', ({ detail: run }) => {
  remember(run)
  if (!due) due = requestAnimationFrame(() => { due = 0; results(chart.run) })
})

let typing
area.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => use(area.value), 350) })
$('speed').onchange = () => chart.setAttribute('speed', $('speed').value)
$('luck').onclick = () => {
  // Written into the text, so the link and the picture show the same run.
  const seed = `seed: ${1 + Math.floor(Math.random() * 9999)}`
  use(/^\s*seed\s*[:：].*$/im.test(area.value) ? area.value.replace(/^\s*seed\s*[:：].*$/im, seed) : `${seed}\n${area.value}`)
}
$('lang').onclick = () => {
  const known = EXAMPLES.find((e) => e[lang][1] === area.value)
  lang = lang === 'zh' ? 'en' : 'zh'
  saved.set('lang', lang)
  speak()
  if (known) use(known[lang][1])
  else chart.restart(chart.run?.seed)
}

async function copy(text, words = T[lang].copied) {
  try {
    await navigator.clipboard.writeText(text)
    $('note').textContent = words
  } catch {
    $('note').textContent = T[lang].failed
  }
}
const now = () => { clearTimeout(typing); if (area.value !== chart.text) use(area.value) }
$('link').onclick = () => { now(); return framed ? copy(area.value, T[lang].noLink) : copy(location.href.split('#')[0] + '#' + toHash(area.value)) }
$('svg').onclick = () => { now(); if (!chart.error) copy(toSvg(chart.chart, { language: lang })) }
$('embed').onclick = () => { now(); if (!chart.error) copy(`<script src="glugchart.js"></script>\n<glug-chart lang="${document.documentElement.lang}">\n${area.value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}\n</glug-chart>`) }
window.addEventListener('hashchange', () => { const text = fromHash(location.hash); if (text !== null && text !== area.value) use(text) })

speak()
use(fromHash(location.hash) ?? saved.get('text') ?? EXAMPLES[0][lang][1])
