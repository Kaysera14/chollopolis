// Plays the game with a bot that acts about 40 times a minute, to check pacing, saves and formats.
// It uses every system a player has, and ends with what each one gives back for the money put in.
// Usage: node tools/simulate.js [seed] [hours]     GAME_LANG=es runs it in Spanish
require('../lang/es.js');
const D = require('../js/data.js'),
  M = require('../js/engine.js'),
  I = require('../js/i18n.js');
let s = +(process.argv[2] || 1);
const H = +(process.argv[3] || 5);
M.setRandom(() => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
});
M.newGame();
M.A.endTutorial();
let t = 0;
const hh = () => `${Math.floor(t / 3600)}h${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`;
const di = m =>
  console.log(
    hh().padEnd(7),
    m.padEnd(40),
    ('net ' + M.num(M.netWorth())).padEnd(18),
    ('cash ' + M.num(M.S.money)).padEnd(18),
    'rep',
    Math.round(M.S.rep),
    ' album',
    M.S.album.length,
    ' inv',
    M.usedSlots() + '/' + M.capacity(),
  );
// Value received and money paid, by where the cards came from
const returns = {},
  note = (k, worth, paid) => {
    const r = (returns[k] ??= { n: 0, worth: 0, paid: 0 });
    r.n++;
    r.worth += worth;
    r.paid += paid;
  },
  worthOf = l => l.reduce((a, i) => a + M.value(i), 0);
let boughtDeal = null;
M.listen((e, d) => {
  if (e === 'purchase' && d.a.it && d.a !== boughtDeal)
    note(d.p ? 'haggled' : 'single cards', worthOf([d.a.it]), d.p || d.a.ask);
  if (e === 'lotOpened') note('lot: ' + d.a.type, worthOf(d.a.its), d.p);
  if (e === 'packOpened') note('pack ' + (d.set + 1), worthOf(d.l), d.p);
  if (e === 'auctionWon') note('auctions', worthOf([d.l.it]), d.p);
  if (e === 'levelUp') di('LEVEL ' + M.S.level + ' ' + d.n.n);
  if (e === 'milestone') di('  ' + d.m);
});
while (t < H * 3600) {
  M.advance(1.5);
  M.A.nextDay();
  t += 1.5;
  const S = M.S,
    A = M.A;
  if (!Number.isFinite(S.money) || S.money < -1e-6 || !Number.isFinite(M.netWorth()))
    throw new Error('invalid money ' + S.money);
  if (S.wallet > 0) A.withdrawMoney();
  S.achievements.forEach(k => A.claimAchievement(k));
  const goodBuys = S.listings
    .filter(
      a =>
        (a.it
          ? a.sellerType !== 'scammer' && a.ask < M.estimate(a) * 0.8
          : a.ask < ((a.range[0] + a.range[1]) / 2) * 0.8) &&
        a.ask <= S.money * 0.7 &&
        M.usedSlots() + (a.its?.length || 1) <= M.capacity(),
    )
    .sort((a, b) => M.estimate(b) - b.ask - M.estimate(a) + a.ask);
  // a listing priced fairly is worth an offer; one that is already cheap is bought before it goes
  const fair = S.listings.find(
    a =>
      a.it &&
      !a.of &&
      a.sellerType !== 'scammer' &&
      a.ask >= M.estimate(a) * 0.8 &&
      a.ask < M.estimate(a) * 1.1 &&
      a.ask <= S.money * 0.4 &&
      M.usedSlots() < M.capacity(),
  );
  if (goodBuys[0]) A.buy(goodBuys[0].id);
  else if (!fair || !A.makeOffer(fair.id, fair.ask * 0.72)) A.rotateNow();
  const deal = S.dailyDeals.find(o => o.ask < S.money * 0.3);
  if (deal && M.usedSlots() < M.capacity()) {
    boughtDeal = deal;
    note('daily deals', worthOf([deal.it]), deal.ask);
    A.deal(deal.id);
  }
  // bids in the last seconds, never above three quarters of what the card is worth
  const lot = S.lots.find(
    l => l.leader !== 'you' && l.t < 6 && M.minBid(l) < M.value(l.it) * 0.75 && M.minBid(l) < S.money * 0.3,
  );
  if (lot && M.usedSlots() < M.capacity()) A.bidOn(lot.id);
  if (t % 120 === 0 && S.level >= 2 && M.packPrice((t / 120) % 6) < S.money * 0.05) A.pack((t / 120) % 6);
  const inv = M.itemsIn('inv'),
    house = ['noble', 'bolt'].find(M.has),
    c =
      house &&
      inv.find(i => i.grade == null && !i.known && i.condition >= 72 && M.value(i) > (house === 'noble' ? 70 : 28));
  // cleans what is about to be graded, stopping the marker well two times out of three
  if (c && S.level >= 3 && !c.restored && M.restoreCost(c, 'clean') < M.value(c) * 0.05) {
    const before = M.value(c),
      cost = M.restoreCost(c, 'clean');
    if (A.restore(c.id, 'clean', (t / 1.5) % 3 ? 1 : 0) != null) note('cleaning', M.value(c) - before, cost);
  }
  if (c && S.money > 150) A.submitForGrading(c.id, house);
  const l = M.submissions().find(j => j.t >= j.t0);
  if (l) {
    const j = D.HOUSES.find(h => h.id === l.house),
      r = A.reveal(l.id);
    note('grading, ' + j.n, r.valueThen - r.before, j.fee + j.shipping);
  }
  // half way through the album it starts asking for what is missing
  if (t % 60 === 0 && S.album.length > D.TOTAL / 2 && S.wishes.length < M.MAX_WISHES) {
    const missing = D.ALBUM_SETS.flatMap(x => x.k).filter(k => !S.album.includes(k) && !S.wishes.includes(k));
    if (missing.length) A.toggleWish(missing[(t / 60) % missing.length]);
  }
  // orders: deliver what fits, unless the card is worth more than what they pay
  for (const o of S.orders.slice()) {
    const i = M.orderCards(o)[0];
    if (!i || M.value(i) > o.pay) continue;
    const worth = M.value(i);
    if (A.deliverOrder(o.id, i.id) === 'done') note('orders', o.pay, worth);
    else note('orders, fake', 0, worth);
  }
  const bulk = inv.filter(i => i.st === 'inv' && M.value(i) < 4 + S.level ** 2 * 1.5);
  if (bulk.length > 5) A.sellBundle(bulk.map(i => i.id));
  else if (S.level >= 2 && M.itemsIn('shop').length < D.PREMISES[S.premises].h && inv[0]) A.displayTheBest();
  else {
    const asked = M.orderedCards(),
      v = inv.find(
        i => i.st === 'inv' && !asked.has(i.id) && !(house && i.grade == null && i.condition >= 72 && M.value(i) > 28),
      );
    if (v) A.listForSale(v.id, 1);
  }
  if (t % 6) continue;
  if (A.levelUp()) continue;
  const m = D.UPGRADES.filter(m => !M.has(m.id) && m.lv <= S.level && S.rep >= m.rep).sort((a, b) => a.c - b.c)[0],
    loc = D.PREMISES[S.premises + 1],
    savings = S.level < 6 && S.rep >= D.LEVELS[S.level].r ? D.LEVELS[S.level].c * 0.5 : 0;
  if (m && m.c < S.money * 0.45) A.buyUpgrade(m.id);
  else if (loc && S.level >= 2 && loc.c < S.money * 0.4 - savings) A.upgradePremises();
  else {
    const q = ['scout', 'seller', 'promoter', 'scout', 'seller', 'manager', 'appraiser', 'scout', 'seller', 'manager'][
      S.team.length
    ];
    if (q && M.hireCost(q) < S.money * 0.3) A.hire(q);
    else {
      const e = S.team.find(e => D.RANKS[e.rank + 1] && D.RANKS[e.rank + 1].c < S.money * 0.25);
      if (e) A.train(e.id);
    }
  }
}
di('END');
console.log('\nWhat each thing gives back for every euro put into it');
for (const [k, r] of Object.entries(returns).sort((a, b) => b[1].worth / b[1].paid - a[1].worth / a[1].paid))
  console.log(
    k.padEnd(22),
    (r.worth / r.paid).toFixed(2).padStart(6),
    String(r.n).padStart(7) + ' times',
    ('spent ' + M.num(r.paid)).padStart(18),
  );
if (H >= 4)
  for (const k of ['offersAccepted', 'auctionsWon', 'packsOpened', 'restorations', 'lotsOpened', 'shopSales', 'orders'])
    if (!M.S.stats[k]) throw new Error('the bot never got to use: ' + k);
console.log();
console.log(
  JSON.stringify(M.S.stats),
  'achievements',
  M.S.achievements.length + '/' + D.ACHIEVEMENTS.length,
  'save',
  Math.round(M.save().length / 1024) + ' KB',
);
const g = M.save(),
  d0 = JSON.parse(g);
M.load(JSON.parse(g));
if (
  Math.abs(M.S.money - d0.money) > 1 ||
  M.S.items.length !== d0.items.length ||
  M.S.album.length !== d0.album.length ||
  M.S.team.length !== d0.team.length
)
  throw new Error('saving loses data');
for (const badSave of [null, {}, { v: 1 }, { v: 99 }]) {
  let f;
  try {
    M.load(badSave);
  } catch {
    f = 1;
  }
  if (!f) throw new Error('accepts garbage');
}
M.load({ v: 3, money: NaN, items: [{ id: 1, c: 999 }, null], level: 88, team: [{}], prices: [1] });
M.advance(30);
if (M.S.money < 0 || M.S.items.length || M.S.level !== 6) throw new Error('does not repair');
const F =
  I.lang === 'es'
    ? [
        [1234.5, '1.235'],
        [5.5, '5,50'],
        [12, '12'],
        [12.5e6, '12,50 M'],
        [3.2e9, '3,20 mil M'],
        [9999999, '9.999.999'],
      ]
    : [
        [1234.5, '1,235'],
        [5.5, '5.50'],
        [12, '12'],
        [12.5e6, '12.50M'],
        [3.2e9, '3.20B'],
        [9999999, '9,999,999'],
      ];
for (const [x, y] of F) if (M.num(x) !== y) throw new Error(`num(${x}) = ${M.num(x)}, expected ${y}`);
// Pause: nothing moves, neither by hand nor while a tutorial is open
{
  M.newGame();
  const S = M.S,
    snap = () => JSON.stringify([S.time, S.rotation, S.money, S.prices, S.listings.length]);
  let a = snap();
  M.advance(60);
  if (snap() !== a) throw new Error('time moves during the tutorial');
  M.A.endTutorial();
  M.pause(true);
  a = snap();
  M.advance(60);
  M.advance(9999);
  if (snap() !== a) throw new Error('time moves while paused');
  const g = JSON.parse(M.save());
  g.ts -= 7200e3;
  if (M.load(g) !== null || !M.S.pause) throw new Error('pause is not kept');
  M.pause(false);
  M.setLessonOpen(true);
  M.advance(60);
  if (M.S.time !== S.time) throw new Error('time moves during a lesson');
  M.setLessonOpen(false);
  M.advance(10);
  if (M.S.time === S.time) throw new Error('time does not resume');
}
console.log('Saves, repair, formats and pause: OK');
