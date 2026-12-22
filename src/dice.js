// Whole-number arithmetic only, so every machine and browser rolls the same.
// Each arrow and step has its own dice, named after itself: adding a line elsewhere doesn't change its luck.
export function dice(seed, name) {
  let h = 2166136261 ^ seed
  for (const c of name) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  const mix = () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return (h ^= h >>> 16) >>> 0
  }
  let [a, b, c, d] = [mix(), mix(), mix(), 1] // sfc32, a public-domain generator by Chris Doty-Humphrey
  const next = () => {
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = ((c << 21) | (c >>> 11)) + t | 0
    return (t >>> 0) / 4294967296
  }
  for (let i = 0; i < 12; i++) next()
  return { next, hit: (p) => next() < p, between: ([low, high]) => (low === high ? low : low + Math.floor(next() * (high - low + 1))) }
}
