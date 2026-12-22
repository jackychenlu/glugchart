import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, test } from 'node:test'
import { parse, start, toSvg } from '../src/index.js'
import { countText, parts } from '../src/draw.js'
import { layout } from '../src/layout.js'
import { player } from './smil.js'

const folder = new URL('../examples/', import.meta.url)
const examples = readdirSync(folder).filter((f) => f.endsWith('.glug')).map((f) => [f, readFileSync(new URL(f, folder), 'utf8')])

describe('the moving picture', () => {
  for (const [name, text] of examples) test(`${name}: shows the numbers of the run, tick by tick`, () => {
    const chart = parse(text)
    const p = player(toSvg(text))
    const run = start(chart)
    const spots = parts(chart, layout(chart))
    const texts = [...p.document.querySelectorAll('text.count')]
    const busy = [...p.document.querySelectorAll('circle.busy')]
    const drops = [...p.document.querySelectorAll('circle.drop')]
    for (let tick = 0; tick <= chart.ticks; tick++) {
      const share = (tick + 0.95) / (chart.ticks + 3) // just before the next tick
      chart.nodes.forEach((node, i) => {
        const near = (el, [x, y]) => Math.abs(el.getAttribute('x') - x) < 0.1 && Math.abs(el.getAttribute('y') - y) < 0.1
        if (node.kind === 'step') {
          const on = spots[i].hands.filter(([x, y]) => busy.some((c) => Math.abs(c.getAttribute('cx') - x) < 0.1 && Math.abs(c.getAttribute('cy') - y) < 0.1 && p.visible(c, share)))
          assert.equal(on.length, run.nodes[i].jobs.length, `${node.name}, tick ${tick}`)
        } else {
          const shown = texts.filter((t) => near(t, spots[i].count) && p.visible(t, share)).map((t) => t.firstChild.data)
          assert.deepEqual(shown, [countText(node, run.nodes[i])], `${node.name}, tick ${tick}`)
        }
      })
      if (tick < chart.ticks) {
        run.next()
        const moving = drops.filter((d) => [0.1, 0.3, 0.5, 0.65].some((f) => p.visible(d, (tick + 1 + f) / (chart.ticks + 3))))
        assert.equal(moving.length > 0, run.moves.length > 0, `drops in tick ${tick + 1}`)
      }
    }
  })

  test('drops travel from the start of the arrow to its end', () => {
    const p = player(toSvg('(A) --> [B]', { ticks: 3 }))
    const drop = p.document.querySelector('circle.drop')
    const motion = drop.querySelector('animateMotion')
    const at = (tick) => p.valueAt(motion, tick / 6)
    assert.ok(at(1.001) < 0.01 && Math.abs(at(1.215) - 0.5) < 0.01 && at(1.429) > 0.99)
    assert.ok(p.visible(drop, 1.2 / 6) && !p.visible(drop, 1.8 / 6))
  })

  test('holds no script, no link and no outside file, whatever the names are', () => {
    const bad = `title: </title><script>alert(1)</script>\ntick: "><b\n(</text><script>alert</script>) --> [" onload="x] --> {&amp;<!--} --> (]]>)`
    for (const svg of [toSvg(bad), toSvg(bad, { still: true })]) {
      const { document } = player(svg.includes('<animate') ? svg : svg.replace('</svg>', '<animate dur="1s" values="1;1" keyTimes="0;1"/></svg>'))
      assert.equal(document.querySelectorAll('script, a, image, use, foreignObject').length, 0)
      for (const el of document.querySelectorAll('*')) for (const { name } of el.attributes) assert.doesNotMatch(name, /^on|href/)
      assert.equal(document.querySelector('.name').textContent.slice(0, 8), '</text><')
    }
  })

  test('the same text gives the same file', () => assert.equal(toSvg(examples[0][1]), toSvg(examples[0][1])))
  test('light, dark and following the reader', () => {
    assert.doesNotMatch(toSvg('(a) --> [b]', { theme: 'light' }), /color-scheme/)
    assert.doesNotMatch(toSvg('(a) --> [b]', { theme: 'dark' }), /color-scheme/)
    assert.match(toSvg('(a) --> [b]'), /prefers-color-scheme:dark/)
  })
  test('many hands are written as a number', () => {
    const p = player(toSvg('(A) --9--> {W: 20 at once, 5 ticks} --> (B)', { ticks: 9 }))
    assert.ok([...p.document.querySelectorAll('text.time')].some((t) => t.textContent.startsWith('20/20 busy')))
  })
})
