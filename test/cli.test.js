import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { many, simulate, toSvg } from '../src/index.js'

const tool = fileURLToPath(new URL('../bin/glugchart.js', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'glugchart-'))
after(() => rmSync(dir, { recursive: true }))
const run = (...args) => new Promise((done) => execFile(process.execPath, [tool, ...args], (error, out, err) => done({ code: error?.code ?? 0, out, err })))
const text = '(A) --50%--> [B: 0/4] --> (C)'
const file = join(dir, 'a.glug')
writeFileSync(file, text)

test('makes the picture and notices when it is out of date', async () => {
  assert.equal((await run('svg', file, '--check')).code, 1)
  assert.equal((await run('svg', file)).code, 0)
  assert.equal(readFileSync(join(dir, 'a.svg'), 'utf8'), toSvg(text))
  assert.equal((await run('svg', file, '--check')).code, 0)
  writeFileSync(file, text.replace('50', '60'))
  assert.equal((await run('svg', file, '--check')).code, 1)
  writeFileSync(file, text)
})

test('prints the numbers', async () => {
  assert.deepEqual(JSON.parse((await run('run', file, '-t', '30', '-s', '3', '--json')).out), simulate(text, { ticks: 30, seed: 3 }))
  assert.match((await run('run', file)).out, /60 ticks, seed 1\n {2}source A: sent \d+, turned away 0/)
})

test('runs many times and compares two texts', async () => {
  assert.deepEqual(JSON.parse((await run('run', file, '-r', '20', '--json')).out), many(text, { runs: 20 }))
  assert.match((await run('run', file, '--runs', '20')).out, /20 runs of 60 ticks[^]*box {4}B\n[^]*peak: \d/)
  const slow = join(dir, 'slow.glug')
  writeFileSync(slow, 'ticks: 5\n(A) --50%--> [B: 0/1]\n[B] --5%--> (Late)')
  const { out, code } = await run('compare', file, slow, '--runs', '40')
  assert.equal(code, 0)
  assert.match(out, /40 runs of 60 ticks each/, 'both run equally long')
  assert.match(out, /\nLate\n {2}arrived +A not there +B \d/)
  assert.match(out, /\nC\n {2}arrived +A \d.* B not there/)
})

test('explains what went wrong', async () => {
  const bad = join(dir, 'b.glug')
  writeFileSync(bad, '(A) -> [B]')
  const cases = [[['run', bad], /b\.glug: Line 1: I expected an arrow/], [['run', join(dir, 'none.glug')], /is not there/], [['svg', file, '--ticks', '999'], /up to 300/], [['svg', file, '--theme', 'pink'], /auto, light or dark/], [['dance', file], /glugchart svg/], [['compare', file], /glugchart svg/], [['compare', file, bad], /b\.glug: Line 1/], [['run', file, '--runs', '0'], /at least 1/], [['run', file, '--nope'], /nope/]]
  await Promise.all(cases.map(async ([args, words]) => { const r = await run(...args); assert.equal(r.code, 1); assert.match(r.err, words); assert.doesNotMatch(r.err, /at .*\.js:\d+/) }))
  assert.equal((await run('--help')).code, 0)
})
