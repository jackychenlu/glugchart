export const EXAMPLES = [
  {
    id: 'coffee', en: ['Coffee shop', `title: Coffee shop at eight
tick: minute

(Street) --60%--> [Queue: 0/8] --> {Barista: 2 at once, 3-5 minutes} --> (Coffee in hand)
[Queue] --3% each--> (Gave up)`],
    zh: ['咖啡店', `title: 早上八點的咖啡店
tick: 分鐘

(路人) --60%--> [排隊: 0/8] --> {店員: 2 at once, 3-5 分鐘} --> (拿到咖啡)
[排隊] --3% each--> (不等了)`],
  },
  {
    id: 'review', en: ['Code review', `title: Code review
tick: hour
seed: 4

(New work) --25%--> [Open] --> {Review: 1 at once, 2-6 hours}
{Review} --> (Merged)
{Review} --35%--> [Fixing] --15% each--> [Open]`],
    zh: ['程式審查', `title: 程式審查
tick: 小時
seed: 4

(新工作) --25%--> [待審] --> {審查: 1 at once, 2-6 小時}
{審查} --> (合併)
{審查} --35%--> [修改中] --15% each--> [待審]`],
  },
  {
    id: 'bakery', en: ['Bakery', `title: Bakery
tick: minute

(Mill) --6 every 5--> [Flour: 12/40]
(Hens) --1-2--> [Eggs: 4/24]
[Flour] --3--> {Oven: 2 at once, 6 minutes}
[Eggs] --2--> {Oven}
{Oven} --12--> [Shelf: 0/48]
[Shelf] --0-3--> (Eaten)`],
    zh: ['麵包店', `title: 麵包店
tick: 分鐘

(磨坊) --6 every 5--> [麵粉: 12/40]
(母雞) --1-2--> [雞蛋: 4/24]
[麵粉] --3--> {烤箱: 2 at once, 6 分鐘}
[雞蛋] --2--> {烤箱}
{烤箱} --12--> [架上: 0/48]
[架上] --0-3--> (吃掉)`],
  },
  {
    id: 'potion', en: ['Potion shop', `title: Potion shop
tick: day

(Forest) --2-4--> [Herbs: 6/30] --2--> {Brew: 3 days} --> {Taste test}
{Taste test} --80%--> [Potions: 0/10] --1-2--> (Sold)
{Taste test} --> (Exploded)`],
    zh: ['藥水店', `title: 藥水店
tick: 天

(森林) --2-4--> [草藥: 6/30] --2--> {熬煮: 3 天} --> {試喝}
{試喝} --80%--> [藥水: 0/10] --1-2--> (賣掉)
{試喝} --> (爆炸)`],
  },
]
