export const T = {
  en: {
    title: 'glugchart', lead: 'Write a few lines. The chart runs.', text: 'Your chart', examples: 'Examples', speed: 'Speed', luck: 'New luck', seed: 'Luck number',
    link: 'Copy link', embed: 'Copy for a web page', svg: 'Copy moving picture (SVG)', copied: 'Copied', noLink: 'This page has no address of its own, so the text was copied instead.', failed: 'Copying was blocked. Select the text and copy it by hand.',
    results: 'So far', now: 'now', peak: 'most', average: 'average', busy: 'busy', stuck: 'blocked', done: 'finished', waiting: 'waiting', sent: 'sent', away: 'turned away', arrived: 'arrived', rate: 'per',
    many: 'Run it 200 times', usual: 'What usually happens', usualNote: (r, tick) => `${r.runs} runs of ${r.ticks} × ${tick}, each with its own luck. 9 out of 10 ended between these numbers.`, before: 'before', middle: 'middle', manyHint: 'One run can be lucky. Run many, change the text, and run them again to compare.',
    how: 'How to write one', kinds: ['Kind', 'You write', 'What it does'],
    rows: [['Source', '(Street)', 'Sends things in. It never runs out.'], ['Box', '[Queue: 2/8]', 'Holds things. Starts with 2, takes 8 at most.'], ['Step', '{Barista: 2 at once, 3-5 minutes}', 'Takes what it needs, works, then hands it on.'], ['Exit', '(Coffee in hand)', 'Counts what left. Round brackets with an arrow in.']],
    arrows: 'On an arrow', words: [['-->', 'one each tick'], ['--3-->', 'three each tick, or three for each job'], ['--1-3-->', 'one to three, by luck'], ['--60%-->', 'one, six ticks out of ten; out of a step, 60% go this way'], ['--5% each-->', 'everything waiting has a 5% chance to leave'], ['--6 every 5-->', 'six on every fifth tick'], ['--all-->', 'everything at once']],
  },
  zh: {
    title: 'glugchart', lead: '寫幾行字，圖就會自己跑。', text: '你的圖', examples: '範例', speed: '速度', luck: '換個運氣', seed: '運氣編號',
    link: '複製連結', embed: '複製給網頁用', svg: '複製會動的圖（SVG）', copied: '已複製', noLink: '這個頁面沒有自己的網址，所以改為複製文字。', failed: '瀏覽器不讓複製，請自己選取文字。',
    results: '目前結果', now: '現在', peak: '最多', average: '平均', busy: '忙碌', stuck: '卡住', done: '完成', waiting: '在等', sent: '送出', away: '進不來', arrived: '到達', rate: '每',
    many: '一次跑 200 遍', usual: '通常會怎樣', usualNote: (r, tick) => `跑了 ${r.runs} 遍，每遍 ${r.ticks} ${tick}，運氣都不同。10 遍裡有 9 遍落在這些數字之間。`, before: '之前', middle: '中間值', manyHint: '只跑一遍可能剛好走運。多跑幾遍，改幾個字再跑一次，就能比較。',
    how: '怎麼寫', kinds: ['種類', '寫法', '做什麼'],
    rows: [['來源', '(路人)', '把東西送進來，永遠用不完。'], ['盒子', '[排隊: 2/8]', '存放東西。一開始 2 個，最多 8 個。'], ['工作', '{店員: 2 at once, 3-5 分鐘}', '拿需要的東西，做一段時間，再交出去。'], ['出口', '(拿到咖啡)', '數離開的東西。圓括號，而且有箭頭指進來。']],
    arrows: '箭頭上可以寫', words: [['-->', '每格時間 1 個'], ['--3-->', '每格時間 3 個；進到工作時，是每次要用 3 個'], ['--1-3-->', '1 到 3 個，看運氣'], ['--60%-->', '每格時間有 60% 機率來 1 個；從工作出來時，是 60% 走這邊'], ['--5% each-->', '裡面每一個都有 5% 機率離開'], ['--6 every 5-->', '每 5 格時間來 6 個'], ['--all-->', '一次全部']],
  },
}
