// <glug-chart>: the same chart, alive in a web page. Loading this file also turns ```glug code blocks into charts.
import { HANDS, LANDED, arrivals, base, convoy, countText, level, parts, round, styles } from './draw.js'
import { ChartError, explain } from './errors.js'
import { layout } from './layout.js'
import { parse } from './parse.js'
import { FULL, start } from './run.js'
import { WORDS } from './svg.js'

const UI = {
  en: { play: 'Play', pause: 'Pause', step: 'One step', again: 'Start over', line: (n, m) => `Line ${n}: ${m}` },
  zh: { play: '播放', pause: '暫停', step: '走一格', again: '重來', line: (n, m) => `第 ${n} 行：${m}` },
}
const ICON = {
  play: '<path d="M6 4l12 8-12 8z"/>', pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  step: '<path d="M5 4l9 8-9 8zM16 4h3v16h-3z"/>', again: '<path d="M12 5a7 7 0 1 0 6.7 5h-2.6A4.6 4.6 0 1 1 12 7.4V11l6-4.6L12 2z"/>',
}
const STYLE = `:host{display:block}:host([hidden]){display:none}figure{margin:0}
#stage{display:grid;justify-items:center}svg.chart{display:block;width:100%;height:auto}
nav{display:flex;align-items:center;gap:4px;margin-top:6px;color:light-dark(#1b1a23,#f4f2ee);font:14px "Helvetica Neue",Arial,sans-serif}
nav button{all:unset;box-sizing:border-box;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;cursor:pointer}
nav button:hover{background:light-dark(#0001,#fff2)}nav button:focus-visible{outline:3px solid light-dark(#0a7d74,#5fe3d6);outline-offset:-3px}
nav svg{width:22px;fill:currentColor}output{margin-left:8px;font-variant-numeric:tabular-nums}
p{margin:6px 0;color:light-dark(#b3300f,#ff8a68);font:15px/1.5 "Helvetica Neue",Arial,sans-serif}p:empty{display:none}`

const HTMLBase = globalThis.HTMLElement ?? class {}

export class GlugChart extends HTMLBase {
  static observedAttributes = ['direction', 'lang', 'speed']
  #text = null
  #last = 0
  #frame = 0
  #at = 0 // how far into the current tick, from 0 to 1
  #seen = true
  #drops = []

  connectedCallback() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' }).innerHTML = `<style>${STYLE}</style><figure><div id="stage"></div><p role="status"></p><nav></nav></figure>`
    }
    this.still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    this.playing = !this.hasAttribute('paused') && !this.still
    // While the page is still arriving, the text inside may not be there yet.
    if (this.ownerDocument.readyState === 'loading' && this.#text === null) this.ownerDocument.addEventListener('DOMContentLoaded', () => this.#begin(), { once: true })
    else this.#begin()
  }

  #begin() {
    if (!this.isConnected) return
    if (!this.run) {
      this.#text ??= this.querySelector('script')?.textContent ?? this.textContent
      this.restart()
    }
    if (!this.watch && globalThis.ResizeObserver) (this.watch = new ResizeObserver(() => this.#fit())).observe(this)
    if (!this.eye && globalThis.IntersectionObserver) (this.eye = new IntersectionObserver((all) => { this.#seen = all.at(-1).isIntersecting })).observe(this)
    this.#loop()
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.#frame)
    this.#frame = 0
    this.watch?.disconnect()
    this.eye?.disconnect()
    this.watch = this.eye = null
  }

  attributeChangedCallback(name) {
    if (!this.run || name === 'speed') return
    this.#draw()
  }

  get text() { return this.#text ?? this.textContent }
  set text(value) {
    this.#text = String(value)
    if (this.shadowRoot && this.isConnected) this.restart()
  }

  get #zh() { return (this.closest?.('[lang]')?.getAttribute('lang') ?? '').startsWith('zh') }
  get #ui() { return this.#zh ? UI.zh : UI.en }

  // Reads the text again and starts from tick 0. A text with a mistake leaves the last good chart in place.
  restart(seed) {
    try {
      this.chart = parse(this.text)
      this.error = null
    } catch (error) {
      if (!(error instanceof ChartError)) throw error
      this.error = error
    }
    if (this.chart && !this.error) {
      this.run = start(this.chart, seed ?? this.chart.seed)
      this.#at = 1
      this.#draw()
    }
    const words = this.error && explain(this.error, this.#zh ? 'zh' : 'en')
    this.shadowRoot.querySelector('p').textContent = this.error ? (this.error.line ? this.#ui.line(this.error.line, words) : words) : ''
    this.dispatchEvent(new CustomEvent(this.error ? 'glug-error' : 'glug-start', { detail: this.error ?? this.run }))
  }

  play() { this.playing = true; this.#buttons() }
  pause() { this.playing = false; this.#buttons() }
  step() {
    this.pause()
    if (this.run) { this.#next(); this.#at = this.still ? 1 : 0; this.stepping = true; this.#show() }
  }

  #fit() {
    if (this.chart && this.#pick() !== this.plan?.direction) this.#draw()
  }

  #pick() {
    const asked = this.getAttribute('direction')
    if (asked === 'right' || asked === 'down') return asked
    const width = this.clientWidth
    if (!width) return 'right'
    const scale = (d) => Math.min(1, width / layout(this.chart, d).w)
    return scale('right') >= 0.8 || scale('right') >= scale('down') ? 'right' : 'down'
  }

  #draw() {
    const plan = (this.plan = layout(this.chart, this.#pick()))
    const picture = base(this.chart, plan, 'live')
    let nodes = picture.nodes
    this.chart.nodes.forEach((node, i) => {
      const p = plan.nodes[i]
      if (node.kind === 'box') nodes = nodes.replace(`<!--juice ${i}-->`, `<rect class="juice" id="juice-${i}" x="${round(p.x)}" width="${round(p.w)}"/>`)
    })
    const label = this.chart.title || this.chart.nodes.map((n) => n.name).join(', ')
    this.shadowRoot.getElementById('stage').innerHTML = `<svg class="chart" viewBox="0 0 ${plan.w} ${plan.h}" style="max-width:${Math.round(plan.w * 1.25)}px" role="img"><style>${styles('live')}</style>${picture.under}${picture.labels}<g id="drops"></g>${nodes}<g id="live"></g></svg>`
    const svg = this.shadowRoot.querySelector('svg.chart')
    svg.setAttribute('aria-label', label)
    const make = (parent, tag, set) => {
      const el = this.ownerDocument.createElementNS('http://www.w3.org/2000/svg', tag)
      for (const [k, v] of Object.entries(set)) el.setAttribute(k, v)
      return parent.appendChild(el)
    }
    const live = svg.getElementById('live')
    const word = (cls, at) => at && make(live, 'text', { class: cls, x: at[0], y: at[1] })
    this.marks = parts(this.chart, plan).map((spot, i) => {
      const node = this.chart.nodes[i]
      if (node.kind === 'step') return { hands: spot.hands.map(([x, y]) => make(live, 'circle', { class: 'busy', cx: x, cy: y, r: 5 })), busy: node.slots > HANDS ? word('time', spot.busy) : null, wait: plan.nodes[i].tray ? word('wait', spot.wait) : null }
      return { count: word(node.kind === 'box' ? 'count' : 'count onend', spot.count), away: node.kind === 'source' ? word('away', spot.away) : null, juice: svg.getElementById(`juice-${i}`) }
    })
    this.dropLayer = svg.getElementById('drops')
    this.make = make
    this.#pack()
    this.#buttons()
    this.#show()
  }

  #buttons() {
    const nav = this.shadowRoot?.querySelector('nav')
    if (!nav) return
    if (this.hasAttribute('nocontrols')) { nav.hidden = true; nav.style.display = 'none'; return }
    if (!nav.firstChild) {
      nav.innerHTML = '<button type="button" id="play"></button><button type="button" id="step"></button><button type="button" id="again"></button><output></output>'
      nav.querySelector('#play').onclick = () => (this.playing ? this.pause() : this.play())
      nav.querySelector('#step').onclick = () => this.step()
      nav.querySelector('#again').onclick = () => this.restart(this.run?.seed)
    }
    const set = (id, name) => {
      const b = nav.querySelector(id)
      if (b.dataset.is === name + this.#zh) return
      b.dataset.is = name + this.#zh
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`
      b.setAttribute('aria-label', this.#ui[name])
      b.title = this.#ui[name]
    }
    set('#play', this.playing ? 'pause' : 'play')
    set('#step', 'step')
    set('#again', 'again')
  }

  #next() {
    if (this.run.tick >= FULL) return this.pause()
    this.run.next()
    this.#pack()
    this.dispatchEvent(new CustomEvent('glug-tick', { detail: this.run }))
  }

  // The drops for the current tick.
  #pack() {
    this.coming = arrivals(this.run)
    this.dropLayer.replaceChildren()
    this.#drops = this.still ? [] : this.run.moves.flatMap(({ arrow, n }) => convoy(n).map((c) => {
      const g = this.make(this.dropLayer, 'g', { visibility: 'hidden' })
      this.make(g, 'circle', { class: 'drop', r: c.r })
      if (c.many) this.make(g, 'text', { class: 'many', y: 4 }).textContent = c.many
      return { ...c, g, path: this.plan.arrows[arrow] }
    }))
  }

  #show() {
    const landed = this.#at >= LANDED
    const words = this.#zh ? WORDS.zh : WORDS.en
    this.chart.nodes.forEach((node, i) => {
      const s = this.run.nodes[i]
      const m = this.marks[i]
      const state = { ...s, count: s.count - (landed ? 0 : this.coming[i]) }
      const put = (el, value) => { if (el && el.textContent !== value) el.textContent = value }
      put(m.count, countText(node, state))
      put(m.away, s.away ? words.away(s.away) : '')
      put(m.busy, words.busy(s.jobs.length, node.slots))
      put(m.wait, state.count ? words.wait(state.count) : '')
      m.hands?.forEach((h, k) => h.setAttribute('visibility', k < s.jobs.length ? 'visible' : 'hidden'))
      if (m.juice) {
        const p = this.plan.nodes[i]
        const want = p.h * level(node, state)
        m.level = m.level === undefined || this.still || !this.playing ? want : m.level + (want - m.level) * 0.2
        m.juice.setAttribute('y', round(p.y + p.h - m.level))
        m.juice.setAttribute('height', round(m.level))
      }
    })
    for (const { g, path, from, to } of this.#drops) {
      const t = (this.#at - from) / (to - from)
      const on = t > 0 && t < 1
      g.setAttribute('visibility', on ? 'visible' : 'hidden')
      if (on) g.setAttribute('transform', `translate(${path.at(t).map(round).join(' ')})`)
    }
    const out = this.shadowRoot.querySelector('output')
    if (out) out.textContent = `${this.chart.tick} ${this.run.tick}`
  }

  #loop() {
    if (this.#frame) return
    this.#last = 0
    const turn = (now) => {
      this.#frame = requestAnimationFrame(turn)
      const passed = this.#last ? Math.min((now - this.#last) / 1000, 0.1) : 0
      this.#last = now
      if (!this.run || !this.#seen || !(this.playing || (this.stepping && this.#at < 1))) return
      const speed = Math.min(Math.max(Number(this.getAttribute('speed')) || 1.6, 0.1), 200)
      this.#at += passed * speed
      // A heavy chart runs slower than asked instead of freezing the page.
      for (const began = performance.now(); this.#at >= 1 && this.playing && performance.now() - began < 12;) { this.#at -= 1; this.#next() }
      this.#at = Math.min(this.#at, 1)
      if (this.#at >= 1) this.stepping = false
      this.#show()
    }
    this.#frame = requestAnimationFrame(turn)
  }
}

// ```glug blocks: most Markdown tools turn them into <pre><code class="language-glug">.
export function upgrade(root = document) {
  for (const code of root.querySelectorAll('pre > code.language-glug, pre > code.glug, pre.glug')) {
    const chart = root.createElement('glug-chart')
    chart.text = code.textContent
    ;(code.closest('pre') ?? code).replaceWith(chart)
  }
}

export function install() {
  if (!customElements.get('glug-chart')) customElements.define('glug-chart', GlugChart)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => upgrade())
  else upgrade()
}
