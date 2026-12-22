// Every message says what to change. The page shows Chinese or English, the library English.
const TEXT = {
  en: {
    long: 'The text is too long. The limit is {max} characters.',
    many: 'That is too many boxes. The limit is {max}.',
    manyArrows: 'That is too many arrows. The limit is {max}.',
    line: 'I can’t read “{near}”. A line starts with (a source), [a box] or {a step}, or it is a setting such as “title: Coffee shop”.',
    setting: '“{name}” needs a whole number up to {max}.',
    arrow: 'I expected an arrow at “{near}”. Write --> or --60%-->.',
    node: 'The arrow needs something after it: (an exit), [a box] or {a step}.',
    close: 'A closing {close} is missing.',
    name: 'Something here has no name.',
    nameLong: 'That name is too long. The limit is {max} characters.',
    twoKinds: '“{name}” has other brackets on line {line}. One name can only be one kind.',
    twice: '“{name}” already has its numbers on line {line}.',
    endSpec: '“{name}” is in round brackets, so it takes no numbers. Use [ ] for something that holds things.',
    boxSpec: 'Write a box as [{name}: 5] to start with 5, or [{name}: 0/12] to hold 12 at most.',
    stepSpec: 'Write a step as {{name}: 2 at once, 3 ticks}. Either part can be left out.',
    number: 'Numbers go up to {max}.',
    overfull: '“{name}” starts with more than it can hold.',
    slots: '“at once” goes from 1 to {max}.',
    time: 'The time goes from 1 to {max}, and a range needs the smaller number first.',
    label: 'I can’t read “{label}” on the arrow. Try 3, 1-3, 60%, 5% each, 2 every 10 or all.',
    range: '“{label}” is out of range. Use whole numbers from 1 to {max}, the smaller one first.',
    over100: '“{label}” is more than 100%.',
    self: '“{name}” points at itself.',
    fromSource: '“{label}” counts what is waiting, and “{name}” is a source that never runs out. Use a number or a chance such as 60%.',
    recipe: 'An arrow from a box into the step “{name}” says how many it needs each time, so “{label}” has to be one whole number.',
    made: 'An arrow out of the step “{name}” takes a number, a range or a share such as 80%, not “{label}”.',
    never: 'This can never happen, because “{name}” can’t hold that many.',
    inAndOut: '“{name}” has arrows both in and out. Round brackets are for the outside world. Use [ ] or { } in the middle.',
    nothingIn: 'Nothing goes into “{name}”, so it would never start.',
    nowhere: '“{name}” has no arrow out. Send what it finishes somewhere, such as (Done).',
    shares: 'The shares out of “{name}” add up to {sum}%. Make them 100%, or leave exactly one arrow bare to take the rest.',
  },
  zh: {
    long: '文字太長了，上限是 {max} 個字元。',
    many: '東西太多了，上限是 {max} 個。',
    manyArrows: '箭頭太多了，上限是 {max} 條。',
    line: '看不懂「{near}」。每一行要用（來源）、[盒子] 或 {工作} 開頭，或是像「title: 咖啡店」的設定。',
    setting: '「{name}」要填整數，最多 {max}。',
    arrow: '「{near}」這裡應該是箭頭，請寫 --> 或 --60%-->。',
    node: '箭頭後面還缺東西：（出口）、[盒子] 或 {工作}。',
    close: '少了結尾的 {close}。',
    name: '這裡有東西沒有名字。',
    nameLong: '名字太長了，上限是 {max} 個字。',
    twoKinds: '「{name}」在第 {line} 行用的是別種括號。同一個名字只能是一種東西。',
    twice: '「{name}」的數字已經寫在第 {line} 行了。',
    endSpec: '「{name}」用的是圓括號，不能填數字。會存放東西的請用 [ ]。',
    boxSpec: '盒子寫成 [{name}: 5] 是一開始有 5 個，[{name}: 0/12] 是最多放 12 個。',
    stepSpec: '工作寫成 {{name}: 2 at once, 3 ticks}，意思是同時做 2 個、每個 3 格時間。兩段都可以省略。',
    number: '數字最大是 {max}。',
    overfull: '「{name}」一開始的數量超過它的上限。',
    slots: '同時做的數量要在 1 到 {max} 之間。',
    time: '時間要在 1 到 {max} 之間，範圍要小的寫前面。',
    label: '看不懂箭頭上的「{label}」。可以寫 3、1-3、60%、5% each、2 every 10 或 all。',
    range: '「{label}」超出範圍。請用 1 到 {max} 的整數，小的寫前面。',
    over100: '「{label}」超過 100% 了。',
    self: '「{name}」指向自己了。',
    fromSource: '「{label}」是看現場有多少個，但「{name}」是用不完的來源。請寫數字，或像 60% 的機率。',
    recipe: '從盒子進到「{name}」的箭頭是每次要用幾個，所以「{label}」要改成一個整數。',
    made: '從「{name}」出來的箭頭可以寫數字、範圍或 80% 這種比例，不能寫「{label}」。',
    never: '這永遠不會發生，因為「{name}」放不下那麼多。',
    inAndOut: '「{name}」同時有進有出。圓括號代表外面的世界，中間的東西請用 [ ] 或 { }。',
    nothingIn: '沒有東西進到「{name}」，它永遠不會開始。',
    nowhere: '「{name}」沒有往外的箭頭。做完的東西要有地方去，例如（完成）。',
    shares: '從「{name}」出來的比例加起來是 {sum}%。請湊滿 100%，或只留一條不寫字的箭頭收剩下的。',
  },
}

export function explain(error, language = 'en') {
  const words = language.startsWith('zh') ? TEXT.zh : TEXT.en
  return words[error.code].replace(/\{(\w+)\}/g, (all, key) => (key in error.args ? error.args[key] : all))
}

export class ChartError extends Error {
  constructor(code, line, args = {}) {
    super()
    this.name = 'ChartError'
    Object.assign(this, { code, line, args })
    this.message = (line ? `Line ${line}: ` : '') + explain(this)
  }
}
export const CODES = Object.keys(TEXT.en)
export const translated = (code) => code in TEXT.zh
