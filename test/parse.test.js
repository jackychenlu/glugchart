import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { ChartError, explain, parse } from '../src/index.js'
import { CODES, translated } from '../src/errors.js'

const error = (text) => { try { parse(text) } catch (e) { assert.ok(e instanceof ChartError, e.stack); return e } assert.fail(`no mistake found in ${text}`) }

describe('reading the text', () => {
  test('one line can hold a whole chain', () => {
    const c = parse('(Street) --60%--> [Queue: 2/12] --> {Barista: 2 at once, 3-5 ticks} --> (Happy)')
    assert.deepEqual(c.nodes.map((n) => [n.kind, n.name]), [['source', 'Street'], ['box', 'Queue'], ['step', 'Barista'], ['exit', 'Happy']])
    assert.deepEqual([c.nodes[1].start, c.nodes[1].max, c.nodes[2].slots, c.nodes[2].time], [2, 12, 2, [3, 5]])
    assert.deepEqual(c.arrows.map((a) => [a.from, a.to, a.label]), [[0, 1, '60%'], [1, 2, ''], [2, 3, '']])
  })

  test('settings, comments and empty lines', () => {
    const c = parse('# a note\ntitle: My #1 shop\n\nseed: 7\r\nticks: 90\ntick: hour\n(Issue #5) --> [B]   # another note')
    assert.deepEqual([c.title, c.seed, c.ticks, c.tick, c.nodes[0].name], ['My #1 shop', 7, 90, 'hour', 'Issue #5'])
  })

  test('full-width signs and phone dashes mean the same', () => {
    const a = parse('(街上) --60%--> [隊伍: 0/12] --> {店員: 2 at once, 3 分鐘} --> (走了)')
    const b = parse('（街上） —６０％—> 【隊伍：0／12】 －－＞ ｛店員：2 at once，3 分鐘｝ ——＞ （走了）')
    assert.deepEqual(b, a)
  })

  test('numbers may stand on a later line, but only once', () => {
    assert.equal(parse('(A) --> [B]\n[B: 3]').nodes[1].start, 3)
    assert.equal(error('[B: 3]\n[B: 4]').code, 'twice')
  })
})

describe('mistakes', () => {
  const cases = {
    long: 'x'.repeat(8001), many: Array.from({ length: 61 }, (_, i) => `[b${i}]`).join('\n'), manyArrows: '(a) --> [b]\n'.repeat(121),
    line: 'hello', setting: 'seed: many', arrow: '(a) -> [b]', node: '(a) -->', close: '(a --> [b]', name: '()', nameLong: `(${'n'.repeat(41)})`,
    twoKinds: '(a) --> [b]\n{b} --> (c)', twice: '[a: 1]\n[a: 2]', endSpec: '(a: 3) --> [b]', boxSpec: '[a: lots]', stepSpec: '{a: fast}', number: '[a: 10000]', overfull: '[a: 5/3]',
    slots: '[a] --> {b: 0 at once} --> (c)', time: '[a] --> {b: 5-2 ticks} --> (c)', label: '(a) --some--> [b]', range: '(a) --5-2--> [b]', over100: '(a) --120%--> [b]', self: '[a] --> [a]',
    fromSource: '(a) --all--> [b]', recipe: '[a] --50%--> {b} --> (c)', made: '[a] --> {b} --all--> (c)', never: '[a: 0/2] --3--> {b} --> (c)', inAndOut: '(a) --> (b) --> (c)',
    nothingIn: '{a} --> (b)', nowhere: '(a) --> {b}', shares: '(a) --> {b} --70%--> (c)\n{b} --20%--> (d)',
  }
  for (const code of CODES) {
    test(code, () => {
      assert.ok(cases[code], 'every mistake needs an example')
      const e = error(cases[code])
      assert.equal(e.code, code)
      assert.ok(translated(code))
      for (const language of ['en', 'zh-TW']) assert.doesNotMatch(explain(e, language), /\{(max|near|name|label|sum|line|close)\}|undefined/)
    })
  }
  test('says which line', () => assert.match(error('(a) --> [b]\n\n[b] --> [b]').message, /^Line 3: “b” points at itself/))

  test('strange text ends in a clear mistake, never in a crash or a hang', () => {
    const bits = ['(', ')', '[', ']', '{', '}', '--', '>', '-->', ':', '%', 'each', '1-3', '9'.repeat(30), 'a', ' ', '\n', '#', '，', '\u0000', '😀', '__proto__', 'every']
    let state = 1
    for (let i = 0; i < 20000; i++) {
      let text = ''
      for (let k = 0; k < 12; k++) text += bits[(state = (state * 48271) % 2147483647) % bits.length]
      try { parse(text) } catch (e) { assert.ok(e instanceof ChartError, `${JSON.stringify(text)}\n${e.stack}`) }
    }
  })
})
