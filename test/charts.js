import { dice } from '../src/dice.js'

// Makes a random chart where every step passes on exactly what it took, so nothing may be lost or invented.
export function randomChart(seed) {
  const d = dice(seed, 'chart')
  const pick = (list) => list[Math.floor(d.next() * list.length)]
  const boxes = Array.from({ length: d.between([1, 5]) }, (_, i) => `[B${i}]`)
  const lines = boxes.map((b, i) => `[B${i}: ${pick(['3', '0/4', '2/9', '7'])}]`)
  const rate = () => pick(['-->', '--2-->', '--0-3-->', '--40%-->', '--2 every 3-->'])
  const leave = () => pick([rate(), '--20% each-->', '--all-->'])
  for (let i = 0; i < d.between([1, 3]); i++) lines.push(`(S${i}) ${rate()} ${pick(boxes)}`)
  for (let i = 0; i < d.between([0, 4]); i++) {
    lines.push(`${pick(boxes)} --> {W${i}: ${d.between([1, 3])} at once, 1-4 ticks}`)
    if (d.hit(0.5)) lines.push(`{W${i}} --> ${pick(boxes)}`)
    else lines.push(`{W${i}} --30%--> ${pick(boxes)}`, `{W${i}} --> ${pick([...boxes, '(X)'])}`)
  }
  for (let i = 0; i < d.between([0, 4]); i++) {
    const [a, b] = [pick(boxes), pick([...boxes, '(X)', '(Y)'])]
    if (a !== b) lines.push(`${a} ${leave()} ${b}`)
  }
  return lines.join('\n')
}
