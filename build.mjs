// dist/glugchart.js is the file for other web pages, dist/index.html the playground in one file.
// With --serve it also shows the playground at http://localhost:8080.
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const bundle = async (path, options) => (await build({ entryPoints: [here(path)], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, ...options })).outputFiles[0].text

export const makeLibrary = () => bundle('src/browser.js', { globalName: 'glugchart', minify: true })
export async function makePage() {
  const script = (await bundle('site/page.js')).replaceAll('</script', '<\\/script')
  return readFileSync(here('site/index.html'), 'utf8').replace('<!-- script -->', () => `<script>\n${script}</script>`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [library, page] = await Promise.all([makeLibrary(), makePage()])
  mkdirSync(here('dist'), { recursive: true })
  for (const [name, text] of [['glugchart.js', library], ['index.html', page]]) {
    writeFileSync(here(`dist/${name}`), text)
    console.log(`dist/${name}, ${Math.round(Buffer.byteLength(text) / 1024)} KB`)
  }
  if (process.argv.includes('--serve')) {
    createServer(async (_, res) => res.setHeader('content-type', 'text/html; charset=utf-8').end(await makePage())).listen(8080, () => console.log('http://localhost:8080'))
  }
}
