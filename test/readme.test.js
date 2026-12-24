import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { parse, simulate, toSvg } from '../src/index.js'
import { readLabel } from '../src/parse.js'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

for (const [file, example, picture, language] of [['README.md', 'coffee', 'coffee', 'en'], ['README.zh-TW.md', 'coffee-zh', 'coffee-zh', 'zh']]) {
  test(`${file} shows what the program does today`, () => {
    const text = read(file)
    const [first] = [...text.matchAll(/```glug\n([^]*?)```/g)].map((m) => m[1])
    assert.equal(first, read(`examples/${example}.glug`))
    assert.equal(read(`docs/${picture}.svg`), toSvg(first, { language }), 'make the picture in docs/ again')
    const arrows = [...text.matchAll(/^\| `--(?:(.+)--)?>` \|/gm)].map((m) => m[1] ?? '')
    assert.equal(arrows.length, 7)
    for (const a of arrows) assert.ok(readLabel(a), a)
    for (const [, path] of text.matchAll(/ (examples\/\S+\.glug)/g)) simulate(read(path))
    parse(/<glug-chart[^>]*>\n([^]*?)<\/glug-chart>/.exec(text)[1])
    for (const [, path] of text.matchAll(/\]\((?!http|#)([^)]+)\)/g)) read(path)
  })
}

test('every example runs', () => {
  for (const f of readdirSync(new URL('../examples/', import.meta.url))) assert.ok(simulate(read('examples/' + f)).nodes.some((n) => n.arrived > 0), f)
})
