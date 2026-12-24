import assert from 'node:assert/strict'
import { test } from 'node:test'
import { many, parse, sample, simulate } from '../src/index.js'

test('without luck every run is the same, and it is the run simulate gives', () => {
  const text = 'ticks: 20\n(A) --3--> [B: 0/9] --> {C: 2 ticks} --> (D)'
  const one = simulate(text)
  const all = many(text, { runs: 30 })
  assert.equal(all.runs, 30)
  assert.equal(all.ticks, 20)
  one.nodes.forEach(({ name, kind, ...numbers }, i) => {
    assert.equal(all.nodes[i].name, name)
    for (const [key, n] of Object.entries(numbers)) assert.deepEqual(all.nodes[i][key], { low: n, middle: n, high: n }, `${name} ${key}`)
  })
})

test('the spread is the one from the maths book', () => {
  // 100 coin throws: 50 on average, and 5% of the runs end at 42 or fewer.
  const { arrived } = many('ticks: 100\n(A) --50%--> (B)', { runs: 4000 }).nodes[1]
  assert.ok(Math.abs(arrived.middle - 50) <= 1, `${arrived.middle}`)
  assert.ok(Math.abs(arrived.low - 42) <= 1, `${arrived.low}`)
  assert.ok(Math.abs(arrived.high - 58) <= 1, `${arrived.high}`)
})

test('starts with the run on the picture, and can stop early', () => {
  const chart = parse('seed: 4294967295\n(A) --50%--> [B] --10% each--> (C)')
  const steps = sample(chart, { runs: 50 })
  const first = steps.next().value.summary()
  assert.equal(first.nodes[2].arrived.middle, simulate(chart).nodes[2].arrived)
  assert.equal(steps.next().value.summary().runs, 2)
})
