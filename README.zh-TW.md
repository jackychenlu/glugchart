# glugchart

**會自己跑的流程圖。** 寫幾行字，看東西排隊、等待、離開，再把會動的圖放進 README。

![咖啡店：路人進來排隊，拿到咖啡，或是不等了](docs/coffee-zh.svg)

上面這張圖就是這幾行字，跑了 60 分鐘：

```glug
title: 早上八點的咖啡店
tick: 分鐘
ticks: 60

(路人) --60%--> [排隊: 0/8] --> {店員: 2 at once, 3-5 分鐘} --> (拿到咖啡)
[排隊] --3% each--> (不等了)
```

圖上的數字都是模擬跑出來的。同一份文字加上同一個運氣編號，每次結果都一樣。

[English](README.md)

## 試試看

需要 Node 20.11 以上。目前還沒放上 npm，請先下載這個 repo。

```sh
node bin/glugchart.js run examples/coffee-zh.glug             # 印出數字
node bin/glugchart.js svg examples/coffee-zh.glug --lang zh   # 做出會動的圖

npm install && npm run dev                                    # 試玩頁，在 http://localhost:8080
```

試玩頁一邊打字，另一邊的圖就會跟著跑。**複製連結**會把整份文字放進網址的 `#` 後面，不會存到任何伺服器。

## 四種東西

| 寫法 | 是什麼 | 做什麼 |
|---|---|---|
| `(路人)` | 來源 | 把東西送進來，永遠用不完 |
| `[排隊: 2/8]` | 盒子 | 存放東西，一開始 2 個，最多 8 個 |
| `{店員: 2 at once, 3-5 分鐘}` | 工作 | 拿需要的東西，做一段時間，再交出去 |
| `(拿到咖啡)` | 出口 | 數離開的東西；圓括號，而且有箭頭指進來 |

冒號後面可以不寫。盒子就從 0 開始、沒有上限，工作就一次做一個、一格時間做完。`2 at once` 也可以寫成 `2 同時`。

| 箭頭 | 意思 |
|---|---|
| `-->` | 每格時間 1 個 |
| `--3-->` | 每格時間 3 個；進到工作時是每次要用 3 個，從工作出來時是做出 3 個 |
| `--1-3-->` | 1 到 3 個，看運氣 |
| `--60%-->` | 每格時間有 60% 機率來 1 個；從工作出來時是 60% 走這邊 |
| `--5% each-->` | 裡面每一個都有 5% 機率離開 |
| `--6 every 5-->` | 每 5 格時間來 6 個 |
| `--all-->` | 一次全部 |

設定各寫一行：`title:` 標題、`tick:` 一格時間叫什麼、`ticks:` 圖和指令要跑多久、`seed:` 運氣編號。`# ` 後面是備註。全形符號也看得懂，例如 `（路人）－－＞【排隊】`。

## 一格時間裡的順序

1. 時間到的工作先交出成品。放不下就等著，這時不能接新的。
2. 有空的工作拿走需要的東西，開始做。
3. 其他箭頭照你寫的順序搬東西。

只有這格時間開始時就在的東西才能離開，所以沒有東西會在一格時間內連過兩關。兩條箭頭搶最後一個時，先寫的先拿。小張的圖可以用紙筆算，[測試](test/run.test.js)就是這樣對的。

每條箭頭和每個工作都有自己的骰子，在別處多加一行不會改變其他地方的運氣。

## 通常會這樣嗎？

只跑一遍可能剛好走運。同一張圖用不同的運氣跑 500 遍，看數字通常落在哪裡：

```sh
node bin/glugchart.js run examples/coffee-zh.glug --runs 500
```

也可以改一個地方再比較。[`more-staff-zh.glug`](examples/more-staff-zh.glug) 是同一家咖啡店，改成 `3 at once`：

```sh
node bin/glugchart.js compare examples/coffee-zh.glug examples/more-staff-zh.glug
```

10 遍裡有 9 遍落在印出來的兩個數字之間，其他的是特別走運或特別倒楣。在試玩頁按**一次跑 200 遍**，改幾個字再按一次，就會和之前的結果並排。它說的是你這張圖會流失多少人，不是真的店會流失多少人。

## 放到別的地方

**GitHub README。** GitHub 不會執行 README 裡的程式，所以要先做成圖。這個 SVG 會自己動，裡面沒有程式。

```sh
node bin/glugchart.js svg docs/shop.glug -o docs/shop.svg
node bin/glugchart.js svg docs/shop.glug -o docs/shop.svg --check   # 圖比文字舊就會失敗
```

**自己的網頁。** `npm run build` 會做出 `dist/glugchart.js`，只要這一個檔案。

```html
<script src="glugchart.js"></script>
<glug-chart lang="zh-Hant">
  (客訴) --40%--> {處理: 2 at once, 4 ticks} --> (結案)
</glug-chart>
```

這個標籤可以加 `speed="5"`（每秒幾格）、`direction="right"` 或 `"down"`、`paused`、`nocontrols`。名字裡有 `<` 或 `&` 時，請把文字放進標籤裡的 `<script type="text/plain">`。

**自己架的 Markdown 網站。** 頁面載入那個檔案後，每個 ` ```glug ` 區塊都會變成會跑的圖。

**程式裡。**

```js
import { simulate, toSvg } from './src/index.js'
simulate('(A) --50%--> [B] --> (C)', { ticks: 100, seed: 7 }).nodes
```

## 這些情況用別的更好

- [mechflow](https://github.com/Yalton/mechflow)：調整遊戲經濟的平衡，能一次跑很多遍、做壓力測試，也有 MCP。它是在自己電腦上開的伺服器，用 YAML 檔。
- [Meadows](https://github.com/lorezzed/meadows)：用文字畫存量流量圖，有公式和延遲，適合連續變化的量。
- [Loopy](https://github.com/ncase/loopy)：用滑鼠畫出事情怎麼互相影響。
- [Mermaid](https://github.com/mermaid-js/mermaid)：圖的種類多很多，線條可以動，但不會計算數量。

glugchart 適合一個一個、會排隊、要花時間、看運氣的東西，而且圖要放在文件裡。它沒有公式。會動的圖只跑一遍，一次好運不能當成預測，要先[多跑幾遍](#通常會這樣嗎)再相信。

## 檢查過什麼

`npm test` 會對照手算的例子、確認 400 張隨機的圖沒有東西憑空消失、把 SVG 動畫的每一刻和模擬結果比對，並在模擬的瀏覽器裡操作試玩頁。

試玩頁的畫面還沒有真人看過，也還沒在手機上試過。看起來怪怪的話，歡迎開 issue。

## 授權

[MIT](LICENSE)。亂數使用 Chris Doty-Humphrey 放到公眾領域的 sfc32。
