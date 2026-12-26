// Regression tests. Run: node --test tests/
const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('fs'),
  path = require('path');
const D = require('../js/data.js'),
  M = require('../js/engine.js'),
  A = M.A,
  migrateSave = require('../js/save-migration.js');
const seeded = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function start(level = 1, seed = 1) {
  M.setRandom(seeded(seed));
  M.newGame();
  A.endTutorial();
  M.S.level = level;
  M.S.money = 1e9;
  M.S.eventTimer = 1e9;
  return M.S;
}
const near = (a, b, tolerance, msg) => assert.ok(Math.abs(a - b) <= tolerance, `${msg}: ${a} vs ${b}`);

test('published pack odds match what packs really contain', () => {
  for (const level of [2, 6]) {
    const S = start(level),
      n = 9000,
      seen = [0, 1, 2].map(() => D.RARITIES.map(() => 0));
    for (let i = 0; i < n; i++) {
      const l = A.pack(i % 6);
      l.forEach((c, j) => {
        if (j === 0 || j > 3) seen[j === 5 ? 2 : j === 4 ? 1 : 0][D.CR[c.c].r]++;
      });
      S.items = [];
      S.album = [];
    }
    M.packOdds().forEach((odds, k) =>
      odds.forEach((p, r) => near(seen[k][r] / n, p, 0.02, `level ${level}, slot ${k}, rarity ${r}`)),
    );
  }
});

test('packs cost slightly more than they return, at every level', () => {
  for (const level of [2, 4, 6]) {
    const S = start(level, 5);
    let paid = 0,
      worth = 0;
    for (let i = 0; i < 12000; i++) {
      paid += M.packPrice(i % 6);
      worth += A.pack(i % 6).reduce((a, c) => a + M.marketValue(c), 0);
      S.items = [];
      S.album = [];
    }
    near(worth / paid, 0.92, 0.06, `level ${level} return`);
  }
});

test('a rival scared off by a jump bid stays out', () => {
  const S = start(4);
  S.upgrades.push('paddle');
  let checked = 0;
  for (let i = 0; i < 400 && checked < 40; i++) {
    M.advance(10);
    const l = S.lots.find(l => l.leader !== 'you' && l.rivals.some(r => r.st !== 'out'));
    if (!l) continue;
    if (!A.bidOn(l.id, M.minBid(l) * 1.3)) continue;
    const gone = l.rivals.filter(r => r.st === 'out').map(r => r.n);
    for (let k = 0; k < 40 && S.lots.includes(l); k++) {
      M.advance(0.5);
      for (const r of l.rivals) if (gone.includes(r.n)) assert.equal(r.st, 'out');
    }
    if (gone.length) checked++;
    S.items = [];
  }
  assert.ok(checked >= 20, 'enough auctions seen');
});

test('a buyout you cannot afford leaves your bid alone', () => {
  const S = start(4);
  S.upgrades.push('paddle');
  M.advance(10);
  const l = S.lots[0];
  assert.ok(A.bidOn(l.id));
  S.money = 0;
  const bid = l.price;
  assert.equal(A.buyOutLot(l.id), false);
  assert.equal(l.leader, 'you');
  assert.equal(S.money, 0);
  S.money = l.buyout - bid;
  assert.equal(A.buyOutLot(l.id), true);
  near(S.money, 0, 1e-6, 'pays only the difference');
});

test('the set bonus belongs to each save', () => {
  const card = { c: 0, v: 0, ed: 0 },
    full = D.ALBUM_SETS[0].k,
    other = D.ALBUM_SETS[1].k;
  start();
  M.S.album = [...full];
  assert.equal(M.setComplete(card), true);
  start();
  M.S.album = [...other];
  assert.equal(M.setComplete(card), false);
});

test('offline income follows the current sellers, not fired ones', () => {
  const S = start(5);
  S.stats.teamProfit = 5e6;
  S.stats.peakNetWorth = 1e9;
  for (const k of ['scout', 'seller']) A.hire(k);
  const v = S.team[1];
  v.tasks = 10;
  v.profit = 100;
  const r = M.advance(3600);
  assert.ok(r.g > 0 && r.g <= (3600 / 15) * 10 * 0.3 + 1, `offline gain ${r.g}`);
});

test('restoring never goes past 30 points', () => {
  const S = start(3);
  for (let k = 0; k < 60; k++) {
    S.listings = [];
    M.advance(130);
  }
  A.pack(0);
  const i = M.itemsIn('inv')[0];
  i.condition = 5;
  for (let k = 0; k < 40; k++) A.restore(i.id, 'clean', 2);
  assert.equal(i.restored, 30);
  assert.ok(i.condition <= 35);
});

test('replaying the tutorial gives the market back', () => {
  const S = start(2);
  M.advance(30);
  const ids = S.listings.map(a => a.id),
    rotation = S.rotation;
  A.startTutorial();
  assert.ok(S.listings.some(a => a.scripted));
  A.endTutorial(false);
  assert.deepEqual(
    S.listings.map(a => a.id),
    ids,
  );
  assert.equal(S.rotation, rotation);
});

test('repeated new cards in one lot count as new once', () => {
  start(3);
  let lots = 0;
  M.listen((t, d) => {
    if (t !== 'lotOpened') return;
    lots++;
    const k = d.a.its.filter(i => d.newCards.includes(i.id)).map(M.cardKey);
    assert.equal(new Set(k).size, k.length);
  });
  for (let i = 0; i < 60; i++) {
    M.S.rotation = 0;
    M.advance(1);
    const a = M.S.listings.find(a => a.its);
    if (a) A.buy(a.id);
    M.S.items = [];
  }
  M.listen(() => {});
  assert.ok(lots > 20);
});

test('time stands still while paused, in the tutorial and during a note', () => {
  const S = start(),
    snap = () => JSON.stringify([S.time, S.rotation, S.prices]);
  M.pause(true);
  let a = snap();
  M.advance(60);
  assert.equal(snap(), a);
  M.pause(false);
  M.setLessonOpen(true);
  M.advance(60);
  assert.equal(snap(), a);
  M.setLessonOpen(false);
  M.advance(1);
  assert.notEqual(snap(), a);
});

test('saves survive a round trip and negative totals are kept', () => {
  const S = start(4, 9);
  S.stats.teamProfit = -50;
  M.advance(60);
  A.buy(S.listings[0].id);
  const g = JSON.parse(M.save());
  M.load(g, g.ts);
  assert.equal(M.S.stats.teamProfit, -50);
  assert.equal(M.S.items.length, S.items.length);
  assert.equal(M.S.money, S.money);
});

test('a save from version 1.0 loads with nothing missing', () => {
  const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/save-v2.json'), 'utf8')),
    before = JSON.stringify(old);
  // every value of the old save must still be there after renaming its fields
  const leaves = x => (x !== null && typeof x === 'object' ? Object.values(x).flatMap(leaves) : [x]),
    next = migrateSave(old);
  const data = x => leaves({ ...x, v: 0 }).filter(v => typeof v !== 'string');
  assert.deepEqual(data(next), data(old));
  assert.equal(leaves(next).length, leaves(old).length);
  assert.equal(JSON.stringify(old), before, 'the original is untouched');
  M.newGame();
  const known = new Set(['worth', 'cuando', 'vitrina', 'empezado', 'autoRevela', 'packs', 'sobres']);
  for (const key of Object.keys(next)) assert.ok(key in M.S || known.has(key), `unknown field ${key}`);
  for (const key of Object.keys(next.stats)) assert.ok(key in M.S.stats, `unknown stat ${key}`);
  for (const key of Object.keys(next.rules)) assert.ok(key in M.S.rules, `unknown rule ${key}`);

  M.load(old, old.ts);
  const S = M.S;
  assert.equal(S.items.length, 202);
  assert.equal(S.money, old.dinero);
  assert.equal(S.wallet, old.monedero);
  assert.equal(Math.round(M.netWorth()), old.pat);
  assert.deepEqual(S.album, old.codice);
  assert.deepEqual(S.bestGrade, old.mejorNota);
  assert.deepEqual(S.timesOwned, old.veces);
  assert.deepEqual(S.achievements, old.logros);
  assert.deepEqual(S.claimed, old.cobrados);
  for (const [mine, theirs] of [
    ['team', 'equipo'],
    ['upgrades', 'mej'],
    ['payments', 'pagos'],
    ['grading', 'cert'],
    ['hallOfFame', 'fama'],
    ['recentSales', 'ventas'],
    ['listings', 'anuncios'],
    ['dailyDeals', 'ofertasDia'],
    ['trades', 'cinta'],
  ])
    assert.equal(S[mine].length, old[theirs].length, mine);
  for (const [mine, theirs] of [
    ['showcase', 'vitrina'],
    ['grading', 'cert'],
    ['listed', 'venta'],
    ['shop', 'tienda'],
    ['team', 'equipo'],
    ['inv', 'inv'],
  ])
    assert.equal(M.itemsIn(mine).length, old.items.filter(i => i.st === theirs).length, mine);
  assert.equal(S.mode, 'light');
  assert.equal(S.muted, true);
  assert.equal(S.rules.house, 'noble');
  assert.equal(S.level, old.nivel);
  assert.equal(S.premises, old.local);
  assert.equal(S.stats.sales, old.st.ventas);
  assert.ok(S.team.every(e => D.ROLES[e.k]));
  assert.ok(S.upgrades.every(id => D.UPGRADES.some(u => u.id === id)));
  const again = JSON.parse(M.save());
  assert.equal(again.v, 3);
  M.load(again, again.ts);
  assert.equal(M.S.items.length, 202);
});

test('broken or hostile saves are refused or repaired', () => {
  for (const bad of [null, {}, { v: 1 }, { v: 99 }, 'x']) assert.throws(() => M.load(bad));
  M.load({
    v: 3,
    money: NaN,
    items: [{ id: 1, c: 999 }, null],
    level: 88,
    team: [{}],
    prices: [1],
    news: [{ t: '<img src=x>' }],
    language: 'en',
  });
  assert.equal(M.S.money, 500);
  assert.equal(M.S.items.length, 0);
  assert.equal(M.S.level, 6);
  assert.doesNotMatch(JSON.stringify(M.S), /[<>]/);
});

test('every text has a Spanish translation', () => {
  require('../lang/es.js');
  const same = new Set(['meta', 'cosmos', 'DracoCon']),
    missing = [];
  const js = path.join(__dirname, '../js'),
    files = fs.readdirSync(js, { recursive: true }).filter(f => f.endsWith('.js'));
  assert.ok(files.length > 12);
  for (const f of files)
    for (const m of fs
      .readFileSync(path.join(js, f), 'utf8')
      .matchAll(/\btr\(\s*(?:[\w.]+ === 1 \? '((?:[^'\\]|\\.)*)' : )?(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g))
      for (const k of m.slice(1)) {
        const key = k?.replace(/\\(['"])/g, '$1');
        if (key && !(key in globalThis.LANG_ES) && !same.has(key)) missing.push(key);
      }
  assert.deepEqual(missing, []);
});

test('nothing can be done while paused, and everything can afterwards', () => {
  const S = start(3),
    before = () => JSON.stringify([S.money, S.items.length, S.listings.length, S.team.length, S.upgrades, S.level]);
  M.pause(true);
  const seen = before();
  A.buy(S.listings[0].id);
  A.pack(0);
  A.hire('scout');
  A.buyUpgrade('filters');
  A.levelUp();
  A.rotateNow();
  assert.equal(before(), seen);
  assert.ok(A.useStrategy('rare'), 'planning is allowed');
  assert.ok(A.useOwnRules());
  M.pause(false);
  assert.ok(A.hire('scout'));
});

test('each day ends with a summary that stops time until the next one starts', () => {
  const S = start(3);
  A.hire('promoter');
  M.advance(100);
  for (let i = 0; i < 5; i++) M.advance(100);
  assert.equal(S.dayOver, true);
  assert.equal(S.day, 2);
  assert.equal(S.report.to, 1);
  const parts = Object.values(S.report.rep).reduce((a, x) => a + x, 0);
  near(parts, S.rep, 1e-6, 'reputation adds up');
  const t = S.time;
  M.advance(60);
  assert.equal(S.time, t);
  const g = JSON.parse(M.save());
  M.load(g, g.ts);
  assert.equal(M.S.dayOver, true);
  assert.equal(M.S.report.to, 1);
  A.nextDay();
  M.advance(5);
  assert.ok(M.S.time > 0);
});

test('no days go by while you are not playing', () => {
  const S = start(3);
  // a hidden tab all night: the day waits at its end, and closes when you are back
  M.setBackground(true);
  for (let i = 0; i < 300; i++) M.advance(110);
  assert.equal(S.day, 1);
  assert.equal(S.dayOver, false);
  M.setBackground(false);
  M.advance(1);
  assert.equal(S.day, 2);
  assert.equal(S.dayOver, true);
  A.nextDay();
  // the computer asleep, or the game closed, for ten hours
  M.advance(36000);
  assert.equal(S.day, 2);
  const g = JSON.parse(M.save());
  M.load(g, g.ts + 36e6);
  assert.equal(M.S.day, 2);
});

test('the day ends at night', () => {
  const S = start(1);
  S.time = 0;
  assert.equal(M.phase(), 'Morning');
  S.time = M.DAY_LENGTH - 1;
  assert.equal(M.phase(), 'Night');
});

test('every listing can get a new price at once', () => {
  const S = start(3);
  A.pack(0);
  A.listAll(null, 100);
  S.items.forEach(i => (i.t = 5));
  assert.equal(A.repriceAll(130), 6);
  for (const i of S.items) {
    near(i.price, M.roundPrice(M.value(i) * 1.3), 0.01, 'price');
    assert.equal(i.t, 240);
  }
});

test('a strategy locks the rules and gives yours back', () => {
  const S = start(3);
  S.rules.max = 55;
  A.useStrategy('rare');
  assert.equal(S.rules.minR, 2);
  A.useStrategy('fast');
  const g = JSON.parse(M.save());
  M.load(g, g.ts);
  assert.equal(M.S.strategy, 'fast');
  A.useOwnRules();
  assert.equal(M.S.rules.max, 55);
  assert.equal(M.S.strategy, '');
});

test('list everything uses the chosen percentage and only the cards given', () => {
  const S = start(3);
  A.pack(0);
  const ids = M.itemsIn('inv').map(i => i.id),
    v = M.value(S.items[0]);
  assert.equal(A.listAll(ids.slice(0, 2), 130), 2);
  near(S.items[0].price, M.roundPrice(v * 1.3), 0.01, 'price');
  assert.equal(M.itemsIn('listed').length, 2);
});

test("Dart's errors can make a bad card beat a normal 10", () => {
  const S = start(3);
  S.upgrades.push('dart');
  A.pack(0);
  const i = { ...S.items[0], grade: 10, house: 'bolt' },
    bad = { ...S.items[0], grade: 1, house: 'dart', misprint: 'swap', wrongName: 3 };
  assert.ok(M.value(bad) > M.value(i));
  assert.equal(M.value({ ...bad, misprint: undefined }) < M.value(i), true);
});

test('revealing every grade at once gets cheaper with upgrades, down to nothing', () => {
  const S = start(4);
  S.upgrades.push('bolt');
  for (const [upgrade, price] of [
    [null, 6],
    ['letterOpener', 4],
    ['openingTable', 2],
    ['bulkReveal', 0],
  ]) {
    if (upgrade) S.upgrades.push(upgrade);
    S.items = [];
    A.pack(0);
    M.itemsIn('inv')
      .slice(0, 3)
      .forEach(i => A.submitForGrading(i.id, 'bolt'));
    S.grading.forEach(j => (j.t = j.t0));
    const before = S.money,
      r = A.revealAll();
    assert.equal(r.grades.length, 3);
    near(before - S.money, price * 3, 1e-6, `price with ${upgrade}`);
    assert.equal(S.grading.length, 0);
  }
  S.money = 0;
  assert.equal(A.revealAll(), null);
});

test('the parts of net worth add up, and buying upgrades explains the drop in the day summary', () => {
  const S = start(3);
  S.money = 1e5;
  A.pack(0);
  S.wallet = 1000;
  const parts = M.worthParts();
  near(
    Object.values(parts).reduce((a, x) => a + x, 0),
    M.netWorth(),
    1e-6,
    'sum',
  );
  near(parts.wallet, 1000 * (1 - M.sellingFee()), 1e-6, 'wallet without the fee');
  S.today = null; // the day starts here
  M.today();
  assert.ok(A.buyUpgrade('shelves'));
  A.listAll(null, 50);
  S.dayOver = false;
  for (let i = 0; i < 4000 && !S.report; i++) M.step(0.25);
  const r = S.report;
  assert.equal(r.invested, D.UPGRADES.find(m => m.id === 'shelves').c);
  assert.ok(Number.isFinite(r.prizes) && Number.isFinite(r.profit));
});

test('a day saved by an older version still gets a summary', () => {
  const S = start(3);
  M.today();
  delete S.today.start.invested;
  delete S.today.start.prizes;
  const g = JSON.parse(M.save());
  M.load(g, g.ts);
  for (let i = 0; i < 4000 && !M.S.report; i++) M.step(0.25);
  for (const k of ['profit', 'invested', 'prizes', 'endWorth', 'startWorth'])
    assert.ok(Number.isFinite(M.S.report[k]), k);
});

test('a market that opens has listings at once', () => {
  const S = start(2);
  S.rep = 69.99;
  S.listings = S.listings.filter(a => a.k !== 3);
  A.pack(0);
  A.sellBundle(M.itemsIn('inv').map(i => i.id));
  assert.ok(S.rep >= 70);
  assert.equal(S.listings.filter(a => a.k === 3).length, 2);
  assert.ok(S.listings.length <= M.feedCapacity());
});

test('filling the shop window says why it does nothing', () => {
  const S = start(3),
    said = [];
  M.listen((t, d) => t === 'notice' && said.push(d.m));
  A.pack(0);
  const n = A.displayTheBest();
  assert.equal(n, M.itemsIn('shop').length);
  assert.ok(n > 0);
  S.items.forEach(i => (i.st = 'listed'));
  assert.equal(A.displayTheBest(), 0);
  assert.equal(said.length, 1);
});

test('known fakes can be recycled or destroyed, and nothing else can', () => {
  const S = start(3);
  A.pack(0);
  const [a, b, c, real] = S.items;
  for (const i of [a, b, c]) i.fake = 1;
  a.known = b.known = true;
  const money = S.money,
    rep = S.rep,
    paper = M.value(a);
  assert.equal(A.scrapFakes([a.id, c.id, real.id], 'recycle'), 1); // c has not been found out yet
  near(S.money - money, paper, 1e-6, 'paper value');
  assert.equal(A.scrapFakes([b.id], 'destroy'), 1);
  near(S.rep - rep, 0.2, 1e-9, 'reputation');
  assert.equal(S.items.length, 4);
});

test('the team works with its own cards and never touches yours', () => {
  const S = start(5);
  S.upgrades.push('bolt');
  A.useStrategy('album');
  S.rules.gradingMin = 1;
  for (const k of ['scout', 'seller', 'appraiser']) A.hire(k);
  A.pack(0);
  const mine = S.items.map(i => i.id);
  S.items.forEach(i => (i.condition = 95));
  const slots = M.usedSlots();
  let graded = 0;
  for (let i = 0; i < 12000; i++) {
    S.dayOver = false;
    M.step(0.25);
    if (S.grading.some(j => j.team)) graded++;
    assert.equal(M.submissions().length, 0);
  }
  assert.ok(graded > 0, 'the appraiser grades the team stock');
  assert.ok(S.stats.cardsGraded > 0);
  assert.deepEqual(
    M.itemsIn('inv').map(i => i.id),
    mine,
  );
  assert.ok(S.items.every(i => i.grade == null || i.st === 'team' || i.team));
  assert.equal(M.usedSlots(), slots);
  // a card at the grading house comes back to the team after loading, even if the submission is lost
  const t = M.itemsIn('team')[0] || S.items.find(i => i.team);
  if (t.st === 'team') assert.ok(t.grade != null || A.submitForGrading(t.id, 'bolt'));
  const g = JSON.parse(M.save());
  g.grading = [];
  M.load(g, g.ts);
  assert.deepEqual(
    M.itemsIn('inv').map(i => i.id),
    mine,
  );
});
test('what the player keeps is left out of the shop window, and the rest is not', () => {
  const S = start(4);
  for (let k = 0; k < 4; k++) A.pack(0);
  const free = M.itemsIn('inv');
  assert.equal(M.keptIds().size, 0);
  S.keep.one = true;
  const kept = M.keptIds();
  assert.equal(kept.size, new Set(free.filter(i => !(i.fake && i.known)).map(M.cardKey)).size);
  S.keep.minV = 0.01;
  assert.equal(A.displayTheBest(), 0);
  Object.assign(S.keep, { one: false, minV: 0, minR: 2 });
  assert.ok(free.every(i => M.keptIds().has(i.id) === D.CR[i.c].r >= 2));
  const g = JSON.parse(M.save());
  M.load(g, g.ts);
  assert.equal(M.S.keep.minR, 2);
});
test('the inventory assistant needs its upgrade and follows the rules', () => {
  const S = start(4);
  S.money = 1e6;
  S.upgrades.push('bolt');
  for (let k = 0; k < 4; k++) A.pack(0);
  Object.assign(S.auto, { grade: true, gradeMin: 5, sell: true, sellMax: 4 });
  S.keep.minR = 1;
  const before = M.itemsIn('inv').length;
  M.step(0.25);
  assert.equal(M.itemsIn('inv').length, before);
  const kept = M.keptIds();
  A.buyUpgrade('autopilot');
  S.autoTimer = 0;
  M.step(0.25);
  assert.ok(M.itemsIn('listed').length > 0);
  assert.ok(M.itemsIn('listed').every(i => !kept.has(i.id) && i.price < 6));
  // a card taken down by hand stays down
  const i = M.itemsIn('listed')[0];
  A.cancelListing(i.id);
  S.autoTimer = 0;
  M.step(0.25);
  assert.equal(i.st, 'inv');
});
test('the inventory view is saved with the game', () => {
  const S = start(4);
  assert.deepEqual([S.inventoryShow, S.inventorySort], ['all', 'recent']);
  Object.assign(S, { inventoryShow: 'slab', inventorySort: 'value' });
  const g = JSON.parse(M.save());
  M.load(g, g.ts);
  assert.deepEqual([M.S.inventoryShow, M.S.inventorySort], ['slab', 'value']);
  // a game saved by an older version has neither
  delete g.inventoryShow;
  delete g.inventorySort;
  M.load(g, g.ts);
  assert.deepEqual([M.S.inventoryShow, M.S.inventorySort], ['all', 'recent']);
});
test('each notice can be turned off, and the choice is saved', () => {
  const S = start(4);
  assert.ok(Object.values(S.notices).every(x => x === true));
  S.notices.sold = false;
  const g = JSON.parse(M.save());
  M.load(g, g.ts);
  assert.equal(M.S.notices.sold, false);
  assert.equal(M.S.notices.shop, true);
  delete g.notices; // a game from before the switches keeps them all
  M.load(g, g.ts);
  assert.ok(Object.values(M.S.notices).every(x => x === true));
});
test('the assistant grades every card worth it, and none of them ends up on display', () => {
  for (const money of [1e6, 300]) {
    const S = start(4);
    S.money = 1e6;
    S.upgrades.push('noble', 'autopilot', 'warehouse');
    for (let k = 0; k < 6; k++) A.pack(k);
    M.itemsIn('inv').forEach((i, k) => Object.assign(i, { condition: k % 2 ? 90 : 30, fake: 0 }));
    const due = M.itemsIn('inv').filter(i => M.value(i) >= 50);
    assert.ok(
      due.some(i => i.condition < 64),
      'worn cards count too',
    );
    S.money = money;
    Object.assign(S.auto, { grade: true, gradeMin: 50, house: 'noble', display: true, sell: true, sellMax: 60 });
    S.autoTimer = 0;
    M.step(0.25);
    // with little cash they wait in the inventory instead
    assert.ok(due.every(i => i.st === (money > 1000 ? 'grading' : 'inv')));
    assert.ok(M.itemsIn('listed').length > 0);
  }
});
test('saves from every published version load with nothing missing', () => {
  const files = fs.readdirSync(path.join(__dirname, 'fixtures')).filter(f => /^save-\d/.test(f));
  assert.ok(files.length >= 6);
  for (const f of files) {
    const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
    M.newGame();
    const known = new Set(['worth']);
    for (const k of Object.keys(old)) assert.ok(k in M.S || known.has(k), `${f}: unknown field ${k}`);
    M.load(old, old.ts);
    const S = M.S;
    for (const k of [
      'money',
      'wallet',
      'rep',
      'day',
      'level',
      'premises',
      'stars',
      'album',
      'upgrades',
      'achievements',
    ])
      assert.deepEqual(S[k], old[k], `${f}: ${k}`);
    for (const k of ['items', 'team', 'payments', 'grading', 'listings', 'dailyDeals', 'hallOfFame', 'trades'])
      assert.equal(S[k].length, old[k].length, `${f}: ${k}`);
    for (const st of ['inv', 'listed', 'grading', 'shop', 'showcase', 'team'])
      assert.equal(M.itemsIn(st).length, old.items.filter(i => i.st === st).length, `${f}: cards in ${st}`);
    for (const k of Object.keys(old.stats)) assert.equal(S.stats[k], old.stats[k], `${f}: stat ${k}`);
    // and it can be played on
    M.advance(60);
    assert.ok(Number.isFinite(M.netWorth()) && S.money >= 0, f);
  }
});
test('the version being released has its sample save', () => {
  globalThis.window = globalThis;
  require('../js/changelog.js');
  const { v } = globalThis.CHANGELOG[0];
  assert.ok(fs.existsSync(path.join(__dirname, `fixtures/save-${v}.json`)), `run: node tools/make-fixture.js ${v}`);
});
test('the assistant either acts on a card or says why not', () => {
  const S = start(4);
  S.upgrades.push('noble', 'autopilot', 'warehouse');
  for (let k = 0; k < 6; k++) A.pack(k);
  const inv = M.itemsIn('inv');
  assert.ok(
    inv.every(i => M.assistantReason(i) === ''),
    'nothing to say while it is off',
  );
  inv.forEach((i, k) => Object.assign(i, { fake: k === 0 ? 1 : 0, known: k === 0 ? 1 : 0, byHand: k === 1 ? 1 : 0 }));
  const run = () => {
    S.autoTimer = 0;
    M.step(0.25);
  };
  Object.assign(S.auto, { grade: true, gradeMin: 100, house: 'noble', display: true, sell: true, sellMax: 20 });
  S.keep.minR = 3;
  S.money = 300;
  run();
  const left = M.itemsIn('inv');
  assert.ok(left.length > 3);
  assert.ok(
    left.every(i => M.assistantReason(i)),
    'whatever it leaves has a reason',
  );
  assert.ok(new Set(left.map(i => M.assistantReason(i))).size >= 4, 'and not always the same');
  assert.ok(M.assistantRuleReason('grade') && M.assistantRuleReason('display'));
  // with cash the cards waiting to be graded go, so they no longer need explaining
  S.money = 1e6;
  const waiting = left.filter(i => i.grade == null && !i.known && !i.byHand && M.value(i) >= 100);
  assert.ok(waiting.length && waiting.every(i => M.assistantReason(i) === ''));
  run();
  assert.ok(waiting.every(i => i.st === 'grading'));
  assert.equal(M.assistantRuleReason('grade'), '');
});
test('a price alert goes off once, when the price gets there', () => {
  const S = start(3),
    seen = [];
  M.listen((t, d) => t === 'priceAlert' && seen.push(d));
  const tick = p => {
    S.prices.fill(p);
    S.trendTimer = 0;
    M.step(0.01);
  };
  tick(1);
  assert.equal(A.toggleAlert(5, true), true);
  A.toggleAlert(5, false);
  A.toggleAlert(6, true);
  assert.equal(A.toggleAlert(6, true), false, 'asking again takes it back');
  tick(1.05);
  assert.equal(seen.length, 0);
  tick(1.4);
  tick(1.5);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].c, 5);
  assert.ok(seen[0].change >= 0.15);
  const g = JSON.parse(M.save());
  g.alerts.push({ c: 999, up: true, from: 1 }, null);
  M.load(g, g.ts);
  assert.deepEqual(
    M.S.alerts.map(a => [a.c, a.up]),
    [[5, false]],
  );
  M.listen(() => {});
});
test("a card taken back by hand is the assistant's again once it has been graded", () => {
  const S = start(4);
  S.upgrades.push('noble', 'autopilot', 'warehouse');
  A.pack(0);
  const l = M.itemsIn('inv').slice(0, 4);
  S.items = [...l]; // nothing else competes for the window
  l.forEach(i => (i.fake = 0));
  const run = () => {
    S.autoTimer = 0;
    M.step(0.25);
  };
  l.forEach(i => A.putOnDisplay(i.id));
  l.forEach(i => A.takeOffDisplay(i.id));
  Object.assign(S.auto, { display: true, sell: true, sellMax: 0 });
  run();
  assert.ok(
    l.every(i => i.st === 'inv'),
    'until then it is left alone',
  );
  l.forEach(i => A.submitForGrading(i.id, 'noble'));
  S.grading.forEach(j => (j.t = j.t0));
  l.forEach(i => A.reveal(i.id, true));
  run();
  assert.ok(l.every(i => i.st === 'shop'));
  // with the window full the rest can be listed, if the player wants that
  l.forEach(i => A.takeOffDisplay(i.id));
  A.handOver();
  Object.assign(S.auto, { display: false, sellGraded: true });
  run();
  assert.ok(l.every(i => i.st === 'listed'));
  // games saved with the stuck mark are set free
  const g = JSON.parse(M.save());
  delete g.volume;
  g.items.forEach(i => (i.byHand = 1));
  M.load(g, g.ts);
  assert.ok(M.S.items.every(i => !i.byHand));
});
test('what the team page promises is what the team does', () => {
  const S = start(6);
  const speed = () => M.teamSpeed();
  assert.equal(speed(), 1);
  A.hire('manager');
  const promised = r => parseFloat(M.workerStats('manager', r)[0][1].replace('+', '')) / 100;
  near(speed(), 1 + promised(0), 1e-9, 'one manager');
  A.hire('manager');
  A.train(S.team[1].id);
  near(speed(), 1 + promised(0) + promised(1), 1e-9, 'two managers add up');
  A.hire('promoter');
  near(M.promo(), parseFloat(M.workerStats('promoter', 0)[0][1].replace('+', '')) / 100, 1e-9, 'promoter');
  for (const k of Object.keys(D.ROLES)) assert.ok(M.roleStacking(k) && M.workerStats(k, 2).length);
});
test('the restoring kit gives the normal result and nothing better', () => {
  const S = start(4);
  A.pack(0);
  const [i, j] = M.itemsIn('inv');
  Object.assign(i, { condition: 50, restored: 0 });
  Object.assign(j, { condition: 50, restored: 0 });
  assert.equal(A.restoreWithKit(i.id, 'clean'), null, 'not without the upgrade');
  A.buyUpgrade('restoreKit');
  assert.equal(A.restoreWithKit(i.id, 'clean'), A.restore(j.id, 'clean', 1));
  assert.equal(i.condition, j.condition);
});
test('with market sense the assistant waits for a price to recover, and then sells', () => {
  const S = start(5);
  S.upgrades.push('autopilot', 'warehouse');
  A.pack(0);
  const [low, high] = M.itemsIn('inv').filter((i, k, l) => l.findIndex(x => x.c === i.c) === k);
  S.items = [low, high];
  Object.assign(S.auto, { sell: true, sellMax: 1e9 });
  const run = () => {
    S.autoTimer = 0;
    S.trendTimer = 1e9;
    M.step(0.001);
  };
  S.prices[low.c] = 0.6;
  S.prices[high.c] = 1.1;
  S.upgrades.push('marketSense');
  run();
  assert.deepEqual([low.st, high.st], ['inv', 'listed']);
  assert.ok(M.assistantReason(low));
  // what is already listed keeps up with the market
  const before = high.price;
  S.prices[high.c] = 1.6;
  run();
  near(high.price / before, 1.6 / 1.1, 0.03, 'the listing goes up too');
  S.prices[low.c] = 0.99;
  run();
  assert.equal(low.st, 'listed');
  assert.equal(M.assistantReason(low), '');
  // switched off, or short of room, it sells as always
  A.cancelListing(low.id);
  A.handOver();
  S.prices[low.c] = 0.6;
  S.auto.wait = false;
  run();
  assert.equal(low.st, 'listed');
});
test('the assistant can be stopped without losing its rules', () => {
  const S = start(4);
  S.upgrades.push('autopilot', 'warehouse');
  A.pack(0);
  Object.assign(S.auto, { sell: true, sellMax: 1e9, on: false });
  S.autoTimer = 0;
  M.step(0.25);
  assert.equal(M.itemsIn('listed').length, 0);
  assert.ok(M.itemsIn('inv').every(i => M.assistantReason(i) === ''));
  const g = JSON.parse(M.save());
  delete g.auto.on; // games from before the switch keep it working
  M.load(g, g.ts);
  assert.deepEqual([M.S.auto.on, M.S.auto.sell, M.S.auto.sellMax], [true, true, 1e9]);
  M.S.autoTimer = 0;
  M.step(0.25);
  assert.ok(M.itemsIn('listed').length > 0);
});
test('sellers remember how they are treated, and forget with time', () => {
  const S = start(3);
  const sample = A.pack(0)[0];
  const listing = () => {
    M.S.items = []; // always room for one more
    const it = { ...sample, fake: 0, id: 90000 + M.S.nextId++ };
    const a = {
      id: M.S.nextId++,
      k: 0,
      type: 'raw',
      sellerType: 'normal',
      ui: 2,
      ti: 0,
      di: 0,
      of: 0,
      minOffer: 0.72,
      risk: 1,
      ask: 100,
      it,
    };
    M.S.listings.push(a);
    return a;
  };
  assert.equal(M.relation(listing()), null, 'nobody knows you at first');
  A.buy(listing().id);
  A.buy(listing().id);
  assert.equal(M.relation(listing()).trust, 1, 'only once a day');
  assert.equal(M.relation(listing()).deals, 2);
  for (let d = 0; d < 6; d++) {
    M.S.day++;
    A.buy(listing().id);
  }
  const friend = M.relation(listing());
  assert.equal(friend.trust, 5);
  assert.ok(friend.mood === 'friend' && friend.says && friend.ask < 1 && friend.offers > 0);
  // an offer a stranger would refuse is taken by a friend
  assert.equal(A.makeOffer(listing().id, 64), 'yes');
  assert.notEqual(A.makeOffer(Object.assign(listing(), { ui: 4 }).id, 64), 'yes');
  // insults are not limited to one a day, and end the haggling
  for (let k = 0; k < 4; k++) A.makeOffer(listing().id, 5);
  const enemy = listing();
  assert.equal(M.relation(enemy).mood, 'enemy');
  assert.equal(M.takesOffers(enemy), false);
  assert.equal(A.makeOffer(enemy.id, 99), null);
  assert.equal(M.contacts().length, 1, 'a counter-offer that comes to nothing leaves no trace');
  A.buy(Object.assign(listing(), { ui: 4 }).id);
  assert.ok(M.contacts().length === 2 && M.contacts()[0].trust >= M.contacts().at(-1).trust);
  // it is saved, and what does not make sense is dropped
  const g = JSON.parse(M.save());
  g.sellers.nobody9 = { trust: 3, deals: 1 };
  g.sellers.normal1 = { trust: 'a lot', deals: 1 };
  g.sellers.scammer0 = { trust: 5, deals: 1 };
  M.load(g, g.ts);
  assert.ok(!('nobody9' in M.S.sellers) && !('normal1' in M.S.sellers) && !('scammer0' in M.S.sellers));
  const was = M.relation(enemy).trust;
  M.S.time = M.DAY_LENGTH - 0.1;
  M.step(0.25);
  assert.ok(M.relation(enemy).trust > was, 'time heals');
});
// The first order that comes up and meets the condition
function orderOf(S, ok = () => true) {
  S.stats.sales = 3;
  for (let k = 0; k < 400; k++) {
    S.orders = [];
    S.orderTimer = 0;
    M.step(0.25);
    if (S.orders[0] && ok(S.orders[0])) return S.orders[0];
  }
  assert.fail('no such order');
}
const cardFor = (S, o, more = {}) => {
  const i = { id: S.nextId++, c: o.c, v: o.v, ed: 0, signed: 0, condition: 95, centring: 95, lean: 1, print: 90 };
  Object.assign(i, { rollLow: 0.5, rollHigh: 0.5, st: 'inv', paid: 1 }, more);
  S.items.push(i);
  return i;
};

test('an order pays more than the card is worth, without a fee, and is kept from being sold', () => {
  const S = start(4),
    o = orderOf(S, x => !x.grade),
    i = cardFor(S, o);
  assert.ok(M.keptIds().has(i.id), 'selling everything leaves it alone');
  const money = S.money,
    rep = S.rep;
  assert.equal(A.deliverOrder(o.id, i.id), 'done');
  near(S.money, money + o.pay, 1e-6, 'paid in full');
  assert.ok(S.rep > rep && S.stats.orders === 1 && S.served.includes(o.who));
  assert.ok(!S.items.includes(i) && !S.orders.includes(o));
  assert.equal(A.deliverOrder(o.id, i.id), null, 'only once');
});

test('an order only takes what it asked for', () => {
  const S = start(4);
  S.upgrades.push('bolt');
  const o = orderOf(S, x => x.grade >= 8),
    raw = cardFor(S, o),
    low = cardFor(S, o, { grade: 7, house: 'bolt' }),
    shown = cardFor(S, o, { grade: 10, house: 'bolt', st: 'showcase' }),
    good = cardFor(S, o, { grade: 9, house: 'bolt' });
  for (const i of [raw, low, shown]) assert.equal(A.deliverOrder(o.id, i.id), null);
  assert.deepEqual(M.orderCards(o), [good]);
});

test('collectors notice fakes', () => {
  const S = start(4),
    o = orderOf(S, x => !x.grade),
    i = cardFor(S, o, { fake: 1 });
  S.rep = 10;
  const money = S.money;
  assert.equal(A.deliverOrder(o.id, i.id), 'fake');
  assert.ok(i.known && S.items.includes(i) && !S.orders.length);
  near(S.rep, 8, 1e-6, 'reputation');
  assert.equal(S.money, money);
});

test('orders run out, never pile up, stay within reach of the level and survive a save', () => {
  for (const level of [1, 3, 6]) {
    const S = start(level);
    S.stats.sales = 3;
    let seen = 0,
      most = 0;
    for (let k = 0; k < 4000; k++) {
      M.step(0.5);
      most = Math.max(most, S.orders.length);
      for (const o of S.orders) {
        seen = Math.max(seen, o.id);
        assert.ok(D.CR[o.c].r <= level && o.t > 0 && o.pay >= 10);
      }
    }
    assert.ok(seen && most <= 1 + Math.ceil(level / 2));
    const g = JSON.parse(M.save());
    M.load(g, g.ts);
    assert.deepEqual(M.S.orders, g.orders);
    g.orders = [{ id: 1, c: 999 }, null, { ...g.orders[0], who: 99 }];
    M.load(g, g.ts);
    assert.deepEqual(M.S.orders, []);
  }
});

test('wishes are missing cards, up to ten, and go away once they are in the album', () => {
  const S = start(4),
    keys = D.ALBUM_SETS[0].k;
  S.album.push(keys[0]);
  assert.ok(!A.toggleWish(keys[0]), 'you have it already');
  assert.ok(!A.toggleWish(123456));
  for (const k of keys.slice(1, 14)) A.toggleWish(k);
  assert.equal(S.wishes.length, M.MAX_WISHES);
  A.toggleWish(keys[1]);
  assert.ok(!S.wishes.includes(keys[1]));
  const k = keys[2];
  S.dailyDeals = [{ id: 1, it: cardFor(S, { c: Math.floor(k / 10), v: k % 10 }), before: 9, ask: 5 }];
  S.items.pop();
  assert.ok(A.deal(1) && S.album.includes(k) && !S.wishes.includes(k));
  const g = JSON.parse(M.save());
  g.wishes.push(keys[0], 'x', null);
  M.load(g, g.ts);
  assert.deepEqual(M.S.wishes, S.wishes);
});

test('what is wished for turns up more often', () => {
  const S = start(4),
    k = D.ALBUM_SETS[6].k.at(-1),
    count = () => {
      let n = 0;
      for (let j = 0; j < 400; j++) {
        S.rotation = 0;
        M.setViewing(false);
        n += S.listings.filter(a => a.it && M.cardKey(a.it) === k).length;
      }
      return n;
    };
  const before = count();
  A.toggleWish(k);
  const after = count();
  assert.ok(after > before + 10, `${before} without asking, ${after} asking`);
});

// Puts one card on sale and nothing else
const onSale = (S, i, ask, more = {}) => {
  S.items = S.items.filter(x => x !== i);
  S.listings = [
    {
      id: S.nextId++,
      k: 0,
      type: 'raw',
      sellerType: 'normal',
      ui: 0,
      di: 0,
      ti: 0,
      of: 0,
      minOffer: 0.8,
      it: i,
      ask,
      risk: 2,
      ...more,
    },
  ];
};

test('the errand runner delivers, buys what is wanted at a good price and respects its switches', () => {
  const S = start(4);
  S.eventTimer = 1e9;
  M.setViewing(true);
  const o = orderOf(S, x => !x.grade);
  let i = cardFor(S, o);
  o.pay = M.value(i) * 2;
  M.step(3);
  assert.ok(S.orders.includes(o), 'not without the upgrade');
  S.upgrades.push('errands');
  S.errands.deliver = false;
  M.step(3);
  assert.ok(S.orders.includes(o), 'not with the switch off');
  S.errands.deliver = true;
  o.pay = M.value(i) / 2;
  M.step(3);
  assert.ok(S.orders.includes(o), 'never at a loss');
  // the same card, now on sale for less than they pay
  onSale(S, i, 1);
  o.pay = M.value(i) * 2;
  S.orderTimer = 1e9;
  M.step(3);
  assert.ok(S.items.includes(i), 'buys it');
  M.step(3);
  assert.ok(!S.items.includes(i) && !S.orders.includes(o), 'and delivers it');

  const k = D.ALBUM_SETS[0].k.find(x => !S.album.includes(x));
  A.toggleWish(k);
  i = cardFor(S, { c: Math.floor(k / 10), v: k % 10 });
  const v = M.value(i);
  for (const [ask, more] of [
    [v * 1.3, {}],
    [v * 0.9, { risk: 60 }],
  ]) {
    onSale(S, i, ask, more);
    M.step(3);
    assert.ok(!S.album.includes(k), 'too dear or too risky');
  }
  onSale(S, i, v * 0.9);
  S.money = v;
  M.step(3);
  assert.ok(!S.album.includes(k), 'more than a quarter of the cash');
  S.money = 1e6;
  S.errands.on = false;
  M.step(3);
  assert.ok(!S.album.includes(k), 'switched off');
  S.errands.on = true;
  M.step(3);
  assert.ok(S.album.includes(k));
});

test('the errand runner gets cards graded for an order and collects them', () => {
  const S = start(4);
  S.upgrades.push('bolt', 'errands');
  M.setViewing(true);
  const o = orderOf(S, x => x.grade),
    i = cardFor(S, o, { condition: 100, centring: 100, print: 100 });
  o.pay = 1e6;
  o.t = 1e4;
  S.orderTimer = 1e9;
  M.step(3);
  assert.equal(i.st, 'grading');
  for (let k = 0; k < 400 && i.st === 'grading'; k++) M.step(0.5);
  assert.ok(i.grade != null, 'opened on its own');
  if (i.grade >= o.grade && !i.fake) {
    M.step(3);
    M.step(3);
    assert.ok(!S.items.includes(i), 'and delivered');
  }
});

test('progress says 100% only when nothing is missing, and it can be reached', () => {
  M.newGame();
  A.endTutorial();
  const s = M.S,
    all = D.ALBUM_SETS.flatMap(x => x.k);
  assert.ok(M.completion().total < 0.01, 'a new game starts at nothing');
  Object.assign(s, { level: 6, premises: 4, upgrades: D.UPGRADES.map(u => u.id), album: [...all] });
  s.achievements = D.ACHIEVEMENTS.map((_, k) => k);
  assert.equal(M.completion().total, 1);
  for (const [n, of] of Object.values(M.completion().parts)) assert.equal(n, of);
  s.album.pop();
  assert.ok(M.completion().total < 1);
});

test('fakes can be told by looking, with one try each', () => {
  const S = start(3);
  const own = x => {
    const i = Object.assign(A.pack(0)[0], x);
    return i;
  };
  // about three in four show something, and genuine cards never do
  S.listings = [];
  let fakes = 0,
    seen = 0;
  for (let k = 0; k < 400; k++) {
    M.S.rotation = 0;
    M.step(0.01);
    for (const i of M.S.listings.flatMap(a => a.its || [a.it])) {
      if (i.fake) {
        fakes++;
        if (i.tell) seen++;
      } else assert.ok(!i.tell);
    }
  }
  near(seen / fakes, 0.75, 0.08, 'fakes that show');
  const rep = S.rep,
    bad = S.listings.find(a => a.it);
  Object.assign(bad.it, { fake: 1, tell: 2 });
  assert.equal(A.accuse(bad.it.id, 2), 'right');
  assert.ok(!S.listings.includes(bad) && S.rep > rep);
  const honest = Object.assign(
    S.listings.find(a => a.it),
    { sellerType: 'normal', ui: 1, of: 0 },
  );
  Object.assign(honest.it, { fake: 0, tell: undefined });
  assert.equal(A.accuse(honest.it.id, 1), 'wrong');
  assert.equal(A.accuse(honest.it.id, 2), null, 'no second try');
  assert.ok(M.relation(honest).trust < 0 && honest.of === 2);
  // in the inventory: naming the right thing exposes it; a good fake says nothing
  const mine = own({ fake: 1, tell: 4 }),
    good = own({ fake: 1, tell: undefined });
  assert.equal(A.accuse(mine.id, 4), 'right');
  assert.equal(mine.known, 1);
  assert.equal(A.accuse(good.id, 4), 'wrong');
  assert.ok(!good.known);
});
