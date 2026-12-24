# glugchart

**Flowcharts that run.** Write a few lines, watch things queue up, and put the moving picture in a README.

![A coffee shop: people come in, wait in a queue, get coffee or give up](docs/coffee.svg)

That picture is this text, played for 60 minutes:

```glug
title: Coffee shop at eight
tick: minute
ticks: 60

(Street) --60%--> [Queue: 0/8] --> {Barista: 2 at once, 3-5 minutes} --> (Coffee in hand)
[Queue] --3% each--> (Gave up)
```

Nobody drew those numbers by hand. Each one comes from a simulated run, and the same text with the same seed always gives the same run.

[繁體中文說明](README.zh-TW.md)

## Try it

You need Node 20.11 or newer. It isn't on npm yet, so clone this repository.

```sh
node bin/glugchart.js run examples/coffee.glug     # print the numbers
node bin/glugchart.js svg examples/coffee.glug     # make the moving picture

npm install && npm run dev                         # the playground, at http://localhost:8080
```

In the playground you type on one side and the chart runs on the other. **Copy link** puts the whole text into the address after `#`, so nothing is stored on a server.

## Four kinds of things

| You write | It is | It does |
|---|---|---|
| `(Street)` | a source | sends things in, and never runs out |
| `[Queue: 2/8]` | a box | holds things: starts with 2, takes 8 at most |
| `{Barista: 2 at once, 3-5 minutes}` | a step | takes what it needs, works, then hands it on |
| `(Coffee in hand)` | an exit | counts what left; round brackets with an arrow going in |

The part after the colon can be left out. A box then starts empty with no limit, and a step does one at a time in one tick.

| On an arrow | Means |
|---|---|
| `-->` | one each tick |
| `--3-->` | three each tick; into a step, three for each job; out of a step, three made |
| `--1-3-->` | one to three, by luck |
| `--60%-->` | one, six ticks out of ten; out of a step, 60% go this way |
| `--5% each-->` | everything waiting has a 5% chance to leave |
| `--6 every 5-->` | six on every fifth tick |
| `--all-->` | everything at once |

Settings go on lines of their own: `title:`, `tick:` (what to call one tick), `ticks:` (how long the picture and the command run) and `seed:` (which luck to use). `# ` starts a note. Full-width signs such as `（路人）－－＞【排隊】` work too.

## What happens in one tick

1. Steps whose time is up hand over what they made. If it doesn't fit, they wait and stay busy.
2. Steps with a free hand take what they need and start.
3. The other arrows move things, in the order you wrote them.

Only what was there when the tick began can leave. So nothing passes through two places in one tick, and when two arrows want the last thing, the one written first gets it. Small charts can be checked with pencil and paper, and [the tests](test/run.test.js) do exactly that.

Every arrow and step has its own dice. Adding a line somewhere else doesn't change the luck of the rest.

## Does it usually go like that?

One run can be lucky. Run the same chart 500 times, each with other luck, and see where the numbers usually end up:

```sh
node bin/glugchart.js run examples/coffee.glug --runs 500
```

Or change something and compare. [`more-staff.glug`](examples/more-staff.glug) is the same coffee shop with `3 at once`:

```sh
node bin/glugchart.js compare examples/coffee.glug examples/more-staff.glug
```

```
Coffee in hand
  arrived   A 24 to 29, middle 27       B 26 to 38, middle 33

Gave up
  arrived   A 1 to 7, middle 4           B 0 to 2, middle 0
```

9 runs out of 10 are between the two numbers. The rest were luckier or unluckier. In the playground, press **Run it 200 times**, change the text and press it again. It says how many people your chart loses, not how many a real shop would.

## Put it somewhere

**In a GitHub README.** GitHub doesn't run code in a README, so make a picture. The SVG moves by itself and holds no script.

```sh
node bin/glugchart.js svg docs/shop.glug -o docs/shop.svg
node bin/glugchart.js svg docs/shop.glug -o docs/shop.svg --check   # fails if the picture is older than the text
```

**In your own web page.** `npm run build` makes `dist/glugchart.js`, one file with nothing else to load.

```html
<script src="glugchart.js"></script>
<glug-chart>
  (Tickets) --40%--> {Fix: 2 at once, 4 ticks} --> (Closed)
</glug-chart>
```

The tag takes `speed="5"` (ticks each second), `direction="right"` or `"down"`, `paused` and `nocontrols`. If a name contains `<` or `&`, put the text in `<script type="text/plain">` inside the tag.

**In Markdown pages you host.** With that script on the page, every ` ```glug ` block turns into a running chart.

**In code.**

```js
import { simulate, toSvg } from './src/index.js'
simulate('(A) --50%--> [B] --> (C)', { ticks: 100, seed: 7 }).nodes
```

## When something else fits better

- [mechflow](https://github.com/Yalton/mechflow) is for balancing a game economy: many runs at once, stress tests and an MCP server. It runs as a local server with YAML files.
- [Meadows](https://github.com/lorezzed/meadows) draws stock-and-flow models from text, with formulas and delays, for amounts that change smoothly.
- [Loopy](https://github.com/ncase/loopy) shows how causes feed back into each other, and you draw it with the mouse.
- [Mermaid](https://github.com/mermaid-js/mermaid) draws many more kinds of diagrams, which stand still or have moving lines, but nothing is counted.

glugchart is for single things that wait, take time and depend on luck, in a picture that lives inside a document. It has no formulas. The moving picture shows one run, and one lucky run is not a forecast: ask for [many runs](#does-it-usually-go-like-that) before you believe it.

## What has been checked

`npm test` compares hand-worked examples, checks that nothing gets lost in 400 random charts, reads every moment of the SVG animation back against the simulation, and uses the playground in a simulated browser.

No person has looked at the playground or tried it on a phone yet. If something looks wrong, please open an issue.

## License

[MIT](LICENSE). The random numbers use sfc32, a public-domain generator by Chris Doty-Humphrey.
