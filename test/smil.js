// Works out what an animated SVG shows at a given moment, the way a browser would: discrete and linear <animate>, and <animateMotion>.
import { JSDOM } from 'jsdom'

export function player(svg) {
  const { document } = new JSDOM(svg, { contentType: 'image/svg+xml' }).window // throws if the XML is broken
  const list = (el, name) => el.getAttribute(name).split(';')
  const seconds = parseFloat(document.querySelector('animate').getAttribute('dur'))
  for (const el of document.querySelectorAll('animate, animateMotion')) {
    const times = list(el, 'keyTimes').map(Number)
    const values = list(el, el.tagName === 'animate' ? 'values' : 'keyPoints')
    if (times.length !== values.length) throw new Error(`${times.length} times for ${values.length} values`)
    if (times[0] !== 0 || times.some((t, i) => t > 1 || t < (times[i - 1] ?? 0))) throw new Error('times out of order: ' + times)
    if (el.getAttribute('calcMode') !== 'discrete' && times.at(-1) !== 1) throw new Error('a smooth change has to end at 1')
    if (parseFloat(el.getAttribute('dur')) !== seconds) throw new Error('parts with different lengths drift apart')
  }
  const valueAt = (el, share) => {
    const times = list(el, 'keyTimes').map(Number)
    const values = list(el, el.tagName === 'animate' ? 'values' : 'keyPoints')
    let i = times.length - 1
    while (times[i] > share) i--
    if (el.getAttribute('calcMode') === 'discrete') return values[i]
    if (i === times.length - 1) return +values[i]
    return +values[i] + ((+values[i + 1] - +values[i]) * (share - times[i])) / (times[i + 1] - times[i] || 1)
  }
  const visible = (el, share) => {
    const change = [...el.children].find((c) => c.getAttribute('attributeName') === 'visibility')
    return (change ? valueAt(change, share) : el.getAttribute('visibility') ?? 'visible') === 'visible'
  }
  return { document, seconds, visible, valueAt }
}
