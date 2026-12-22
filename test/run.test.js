import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { parse, simulate, start } from '../src/index.js'
import { randomChart } from './charts.js'

const after = (text, ticks, seed) => Object.fromEntries(simulate(text, { ticks, seed }).nodes.map((n) => [n.name, n]))
const boxes = (text, ticks, name) => { const run = start(parse(text)); return Array.from({ length: ticks }, () => { run.next(); return run.nodes[run.chart.nodes.findIndex((n) => n.name === name)].count }) }

describe('worked out by hand', () => {
  test('a thing needs one tick for every place it stops', () => {
    const r = after('(A) --> [B] --> (C)', 5)
    assert.deepEqual([r.A.sent, r.B.now, r.C.arrived], [5, 1, 4])
  })

  // tick   1  2  3  4  5  6
  // queue  2  3  3  3  3  3    two come, three fit, one job takes two ticks
  // away   0  0  2  3  5  6
  // done   0  0  0  1  1  2
  test('a queue that fills up turns things away', () => {
    const text = '(A) --2--> [Q: 0/3] --> {W: 2 ticks} --> (D)'
    assert.deepEqual(boxes(text, 6, 'Q'), [2, 3, 3, 3, 3, 3])
    const run = start(parse(text))
    assert.deepEqual(Array.from({ length: 6 }, () => run.next().nodes[0].away), [0, 0, 2, 3, 5, 6])
    const r = after(text, 6)
    assert.deepEqual([r.A.sent, r.A.turnedAway, r.Q.now, r.D.arrived], [12, 6, 3, 2])
    assert.equal(r.Q.average, 2.83) // 17 / 6
    assert.equal(r.W.busyPercent, 83.33) // idle in the first tick only
  })

  // tick   1  2  3  4  5  6  7
  // F      3  0  0  0  0  0  0    three go in, four come out
  // S      0  4  3  2  1  0  4    the second four wait until all four fit
  // E      0  0  1  2  3  4  4
  test('a recipe takes three, makes four, and waits while they do not fit', () => {
    const text = '[F: 6] --3--> {O} --4--> [S: 0/4] --> (E)'
    assert.deepEqual(boxes(text, 7, 'F'), [3, 0, 0, 0, 0, 0, 0])
    assert.deepEqual(boxes(text, 7, 'S'), [0, 4, 3, 2, 1, 0, 4])
    assert.deepEqual(boxes(text, 7, 'E'), [0, 0, 1, 2, 3, 4, 4])
    assert.equal(after(text, 7).O.blockedPercent, 57.14) // 4 of 7
  })

  test('a step waits until every part of the recipe is there', () => {
    const r = after('[Bolts: 5] --2--> {Make}\n(Nuts) --1 every 3--> [Tray] --> {Make} --> (Out)', 10)
    assert.deepEqual([r.Bolts.now, r.Tray.now, r.Out.arrived], [1, 1, 2])
  })

  test('things that go straight into a step wait in front of it', () => {
    const r = after('(In) --2--> {Check: 1 at once, 1 tick} --> (Out)', 5)
    assert.deepEqual([r.In.sent, r.Check.waiting, r.Check.finished, r.Out.arrived], [10, 6, 3, 3])
  })

  test('the arrow written first wins the last thing', () => {
    assert.equal(after('[A: 1] --> (X)\n[A] --> (Y)', 1).X.arrived, 1)
    assert.equal(after('[A: 1] --> (Y)\n[A] --> (X)', 1).X.arrived, 0)
  })

  test('all, and every', () => {
    assert.deepEqual(boxes('[A: 7] --all--> [B: 0/5]', 2, 'A'), [2, 2])
    assert.deepEqual(boxes('(S) --4 every 3--> [A]', 7, 'A'), [0, 0, 4, 4, 4, 8, 8])
  })

  test('a box without a limit stops at 99999', () => {
    const r = after('[A: 9] --> {Grow: 9 at once} --9999--> [A]', 50)
    assert.ok(r.A.now <= 99999 && r.A.now > 90000)
  })
})

describe('luck', () => {
  const coffee = readFileSync(new URL('../examples/coffee.glug', import.meta.url), 'utf8')

  test('the same text and seed give the same run', () => {
    assert.deepEqual(simulate(coffee, { ticks: 2000 }), simulate(coffee, { ticks: 2000 }))
    assert.notDeepEqual(simulate(coffee, { ticks: 2000, seed: 2 }).nodes, simulate(coffee, { ticks: 2000, seed: 3 }).nodes)
  })

  test('the numbers stay the same from version to version', () => {
    const r = after(coffee, 60)
    assert.deepEqual([r.Street.sent, r.Queue.peak, r['Coffee in hand'].arrived, r['Gave up'].arrived], [40, 6, 29, 7])
  })

  // Allowed distance: five standard deviations, so a fair die fails about once in two million.
  const near = (got, p, n) => assert.ok(Math.abs(got - p * n) < 5 * Math.sqrt(n * p * (1 - p)), `${got} of ${n}, expected about ${p * n}`)
  test('chances come out as written', () => {
    const n = 40000
    for (const seed of [1, 2, 3]) {
      near(after('(A) --30%--> (B)', n, seed).B.arrived, 0.3, n)
      const r = after('(A) --> {Sort} --80%--> (Good)\n{Sort} --15%--> (Fix)\n{Sort} --> (Bad)', n, seed)
      const done = r.Sort.finished
      near(r.Good.arrived, 0.8, done)
      near(r.Fix.arrived, 0.15, done)
      near(r.Bad.arrived, 0.05, done)
      near(after('[A: 9999] --25% each--> (B)', 1, seed).B.arrived, 0.25, 9999)
    }
  })

  test('a range uses every number about equally', () => {
    const run = start(parse('(A) --2-5--> (B)'))
    const seen = {}
    for (let i = 0; i < 40000; i++) { run.next(); seen[run.moves[0].n] = (seen[run.moves[0].n] ?? 0) + 1 }
    assert.deepEqual(Object.keys(seen), ['2', '3', '4', '5'])
    for (const k in seen) near(seen[k], 0.25, 40000)
  })

  test('a new line elsewhere does not change the luck of the others', () => {
    const a = after('(A) --50%--> [B]', 200)
    const b = after('(Z) --50%--> [Y]\n(A) --50%--> [B]', 200)
    assert.equal(a.B.now, b.B.now)
    assert.notEqual(b.Y.now, b.B.now)
  })
})

test('nothing gets lost or invented in 400 random charts', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const text = randomChart(seed)
    const chart = parse(text)
    const run = start(chart, seed)
    const begin = chart.nodes.reduce((s, n) => s + (n.start ?? 0), 0)
    for (let t = 0; t < 60; t++) {
      run.next()
      let [came, here] = [begin, 0]
      chart.nodes.forEach((n, i) => {
        const s = run.nodes[i]
        if (n.kind === 'source') came += s.count - s.away
        else here += s.count + s.jobs.length
        assert.ok(s.count >= 0 && s.count <= (n.max ?? Infinity), text)
        assert.ok(s.jobs.length <= (n.slots ?? 0), text)
      })
      assert.equal(here, came, `seed ${seed}, tick ${run.tick}\n${text}`)
    }
  }
})
