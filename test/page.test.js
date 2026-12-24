// Loads the built page and the built library and uses them like a person would. jsdom has no layout, so this does not check looks.
import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { JSDOM } from 'jsdom'
import { makeLibrary, makePage } from '../build.mjs'
import { fromHash, toHash } from '../src/link.js'
import { simulate } from '../src/index.js'
import { EXAMPLES } from '../site/examples.js'
import { T } from '../site/text.js'

const [page, library] = await Promise.all([makePage(), makeLibrary()])
let dom

async function open(html, { hash = '', language = 'en', reduced = false, stored = {} } = {}) {
  const errors = []
  const copied = []
  const frames = new Map()
  let id = 0
  dom = new JSDOM(html, {
    url: `https://example.test/${hash}`, runScripts: 'dangerously', pretendToBeVisual: false,
    beforeParse(w) {
      w.addEventListener('error', (e) => errors.push(e.error ?? e.message))
      Object.defineProperty(w.navigator, 'language', { value: language })
      Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (t) => { copied.push(t) } } })
      Object.assign(w, { TextEncoder, TextDecoder })
      w.matchMedia = (q) => ({ matches: reduced && q.includes('reduce') })
      w.requestAnimationFrame = (f) => { frames.set(++id, f); return id }
      w.cancelAnimationFrame = (n) => frames.delete(n)
      for (const [k, v] of Object.entries(stored)) w.localStorage.setItem('glugchart-' + k, v)
    },
  })
  if (dom.window.document.readyState !== 'complete') await new Promise((r) => dom.window.addEventListener('load', r))
  let clock = 1000
  const { document } = dom.window
  return {
    document, errors, copied, window: dom.window, $: (i) => document.getElementById(i),
    chart: document.querySelector('glug-chart'),
    run(seconds) {
      for (let i = 0; i < seconds * 60; i++) { clock += 1000 / 60; for (const [n, f] of [...frames]) { frames.delete(n); f(clock) } }
      assert.deepEqual(errors, [])
    },
  }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const shown = (chart, cls = 'count') => [...chart.shadowRoot.querySelectorAll(`#live text.${cls}`)].map((t) => t.textContent)

describe('the playground', () => {
  afterEach(() => dom.window.close())

  test('starts by itself in the reader’s language', async () => {
    const p = await open(page, { language: 'zh-TW' })
    p.run(5)
    assert.ok(p.chart.run.tick >= 7)
    assert.equal(p.$('luck').textContent, '換個運氣')
    assert.match(p.$('results').textContent, /排隊現在 \d+，最多 \d+，平均/)
    p.$('lang').click()
    p.run(1)
    assert.equal(p.$('luck').textContent, 'New luck')
    assert.match(p.$('text').value, /Coffee shop/)
    assert.doesNotMatch(p.document.body.textContent.split('(() =>')[0], /undefined|NaN/)
  })

  test('both languages have the same texts, and every example runs', async () => {
    assert.deepEqual(Object.keys(T.en), Object.keys(T.zh))
    for (const e of EXAMPLES) {
      const [en, zh] = ['en', 'zh'].map((l) => simulate(e[l][1], { ticks: 200 }))
      assert.deepEqual(en.nodes.map((n) => n.kind), zh.nodes.map((n) => n.kind), e.id)
      assert.ok(en.nodes.filter((n) => n.kind === 'exit').every((n) => n.arrived > 0), e.id)
    }
  })

  test('the numbers on the page are the numbers of the simulation', async () => {
    const p = await open(page)
    p.run(12)
    p.chart.pause()
    p.chart.step()
    p.run(2)
    const { nodes } = simulate(p.$('text').value, { ticks: p.chart.run.tick })
    assert.deepEqual(shown(p.chart), nodes.filter((n) => n.kind !== 'step').map((n) => String(n.sent ?? n.arrived ?? `${n.now}/8`)))
    assert.equal(p.chart.shadowRoot.querySelectorAll('#drops [visibility=visible]').length, 0)
  })

  test('typing changes the chart, a mistake keeps the last one and says why', async () => {
    const p = await open(page)
    const type = async (text) => { p.$('text').value = text; p.$('text').dispatchEvent(new p.window.Event('input')); await wait(420) }
    await type('(A) --> [B] --> (C)')
    assert.equal(p.chart.chart.nodes.length, 3)
    assert.equal(fromHash(p.window.location.hash), '(A) --> [B] --> (C)')
    await type('(A) --> [B] -> (C)')
    assert.equal(p.$('text').getAttribute('aria-invalid'), 'true')
    assert.match(p.chart.shadowRoot.querySelector('p').textContent, /^Line 1: I expected an arrow/)
    assert.equal(p.chart.chart.nodes.length, 3)
    await type('(A) --> [B]')
    assert.equal(p.chart.shadowRoot.querySelector('p').textContent, '')
    assert.equal(p.$('text').hasAttribute('aria-invalid'), false)
  })

  test('a link brings back the same text and the same run, a broken link does no harm', async () => {
    const text = 'title: 測試 😀\nseed: 5\n(來) --50%--> [排隊] --> (走)'
    const p = await open(page, { hash: '#' + toHash(text) })
    assert.equal(p.$('text').value, text)
    assert.equal(p.chart.run.seed, 5)
    p.$('link').click()
    await wait(5)
    assert.equal(p.copied[0], 'https://example.test/#' + toHash(text))
    for (const hash of ['#g1-%%%', '#g1-_____w', '#other']) {
      dom.window.close()
      assert.match((await open(page, { hash })).$('text').value, /Coffee shop/)
    }
  })

  test('new luck is written into the text', async () => {
    const p = await open(page)
    p.$('luck').click()
    p.$('luck').click()
    assert.equal(p.$('text').value.match(/seed: \d+/g).length, 1)
    assert.match(p.$('seed').textContent, new RegExp(`${p.chart.run.seed}$`))
  })

  test('runs many times, and keeps the last result to compare with', async () => {
    const p = await open(page, { hash: '#' + toHash('tick: day\n(A) --50%--> [B: 0/9] --1--> (C)') })
    const again = async () => { p.$('many').click(); while (!p.$('progress').hidden) await wait(10) }
    assert.match(p.$('usual-note').textContent, /can be lucky/)
    await again()
    assert.match(p.$('usual-note').textContent, /^200 runs of 60 × day/)
    assert.match(p.$('usual').textContent, /Carrived 2\d – 3\d \(middle (29|30)\)$/)
    await again()
    assert.doesNotMatch(p.$('usual').textContent, /before/)
    p.$('text').value = 'tick: day\n(A) --10%--> [B: 0/9] --1--> (C)'
    await again()
    assert.match(p.$('usual').textContent, /Carrived \d – \d+ \(middle [56]\) · before 2\d – 3\d/)
    p.$('lang').click()
    assert.match(p.$('usual').textContent, /到達 .*之前/)
    p.$('examples').children[1].click()
    assert.equal(p.$('usual').children.length, 0)
  })

  test('copies a moving picture and a piece for web pages that both work', async () => {
    const p = await open(page)
    p.$('svg').click()
    p.$('embed').click()
    await wait(5)
    assert.match(p.copied[0], /^<svg[^]*<animateMotion/)
    dom.window.close()
    const q = await open(p.copied[1].replace(/<script src.*?<\/script>/, () => `<script>${library}</script>`))
    q.run(2)
    assert.match(q.chart.text, /Coffee shop/)
    assert.ok(q.chart.run.tick > 1)
  })

  test('names with tags in them stay plain text', async () => {
    const p = await open(page, { hash: '#' + toHash('(<img src=x onerror=alert`1`>) --> [<script>alert</script>]') })
    p.run(1)
    assert.equal(p.chart.error, null)
    assert.equal(p.chart.shadowRoot.querySelectorAll('img, script').length, 0)
    assert.equal(p.$('results').querySelectorAll('img, script').length, 0)
  })

  test('holds still for people who asked for less motion, until they press play', async () => {
    const p = await open(page, { reduced: true })
    p.run(3)
    assert.equal(p.chart.run.tick, 0)
    p.chart.shadowRoot.querySelector('#play').click()
    p.run(3)
    assert.ok(p.chart.run.tick > 3)
    assert.equal(p.chart.shadowRoot.querySelectorAll('.drop').length, 0)
  })
})

describe('in other pages', () => {
  afterEach(() => dom.window.close())
  const script = () => `<script>${library}</script>`

  test('```glug blocks become charts, other code stays', async () => {
    const p = await open(`<html><head>${script()}</head><body><pre><code class="language-glug">(A) --> [B: 0/3] --> {C} --> (D)</code></pre><pre><code class="language-js">1</code></pre></body></html>`)
    p.run(3)
    const chart = p.document.querySelector('glug-chart')
    assert.ok(chart.run.tick > 2)
    assert.equal(p.document.querySelectorAll('pre').length, 1)
  })

  test('the tag works from the head, from the end, several times, and after moving', async () => {
    const tags = '<glug-chart id="a">(A) --> [B]</glug-chart><glug-chart id="b" nocontrols paused lang="zh"><script type="text/plain">(A) --2--> [B: 0/1]</script></glug-chart>'
    for (const html of [`<html><head>${script()}</head><body>${tags}</body></html>`, `<body>${tags}${script()}</body>`]) {
      const p = await open(html)
      p.run(2)
      const [a, b] = [p.$('a'), p.$('b')]
      assert.ok(a.run.tick > 1)
      assert.equal(b.run.tick, 0)
      assert.equal(b.shadowRoot.querySelector('nav').hidden, true)
      b.step()
      b.step()
      p.run(2)
      assert.deepEqual(shown(b, 'away'), ['3 個進不來'])
      const tick = a.run.tick
      p.document.body.append(a)
      p.run(2)
      assert.ok(a.run.tick > tick && a.run.tick < tick + 5, 'one clock, not two')
      dom.window.close()
    }
  })

  test('drops follow the arrows while a tick passes', async () => {
    const p = await open(`<body><glug-chart>(A) --6--> [B]</glug-chart>${script()}</body>`)
    const spots = new Set()
    for (let i = 0; i < 40; i++) { p.run(1 / 60); for (const g of p.chart.shadowRoot.querySelectorAll('#drops [visibility=visible]')) { spots.add(g.getAttribute('transform')); assert.equal(g.textContent, '6') } }
    assert.ok(spots.size > 10)
  })
})
