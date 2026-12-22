import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from '../src/index.js'
import { layout, wrap } from '../src/layout.js'
import { randomChart } from './charts.js'

const folder = new URL('../examples/', import.meta.url)
const texts = [...readdirSync(folder).filter((f) => f.endsWith('.glug')).map((f) => readFileSync(new URL(f, folder), 'utf8')), ...Array.from({ length: 150 }, (_, i) => randomChart(i + 1))]

test('nodes never overlap, everything is inside, and arrows start and end at their nodes', () => {
  for (const text of texts) for (const direction of ['right', 'down']) {
    const chart = parse(text)
    const plan = layout(chart, direction)
    const inside = (x, y) => x >= -0.5 && y >= -0.5 && x <= plan.w + 0.5 && y <= plan.h + 0.5
    plan.nodes.forEach((a, i) => {
      assert.ok(inside(a.x, a.y) && inside(a.x + a.w, a.y + a.h), text)
      plan.nodes.slice(0, i).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${direction}\n${text}`))
    })
    plan.arrows.forEach((path, k) => {
      for (let t = 0; t <= 1; t += 0.05) assert.ok(inside(...path.at(t)), text)
      const touches = ([x, y], n) => x >= n.x - 4 && x <= n.x + n.w + 4 && y >= n.y - 4 && y <= n.y + n.h + 4
      assert.ok(touches(path.at(0), plan.nodes[chart.arrows[k].from]), text)
      assert.ok(touches(path.at(1), plan.nodes[chart.arrows[k].to]), text)
    })
  }
})

test('the most a text may hold is still placed quickly', () => {
  const lines = Array.from({ length: 119 }, (_, i) => `[b${i % 60}] --> [b${(i * 7 + 1 + Math.floor(i / 60)) % 60 === i % 60 ? (i + 1) % 60 : (i * 7 + 1 + Math.floor(i / 60)) % 60}]`)
  const chart = parse(lines.join('\n'))
  const began = performance.now()
  layout(chart)
  assert.ok(performance.now() - began < 3000)
})

test('long names break into lines, Chinese between any two characters', () => {
  assert.deepEqual(wrap('Coffee in hand'), ['Coffee in hand'])
  assert.ok(wrap('A very long name for a box').length > 1)
  assert.deepEqual(wrap('一二三四五六七八九十甲乙'), ['一二三四五六七八九', '十甲乙'])
})
