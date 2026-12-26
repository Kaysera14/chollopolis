// Writes a sample save with a bit of everything, for tests/engine.test.js to load from then on.
// Run it with every release: node tools/make-fixture.js 1.3.3
// A second argument takes the game files from another folder, to sample an older version.
const fs = require('fs'),
  path = require('path');
const version = process.argv[2],
  source = path.resolve(process.argv[3] || path.join(__dirname, '..'));
if (!/^\d+\.\d+(\.\d+)?$/.test(version || '')) throw new Error('Which version? node tools/make-fixture.js 1.3.3');
const M = require(path.join(source, 'js/engine.js')),
  A = M.A;
let s = 7;
M.setRandom(() => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
});
M.newGame();
A.endTutorial();
Object.assign(M.S, { level: 4, money: 2e6, rep: 400 });
for (const id of ['filters', 'magnifier', 'bolt', 'noble', 'paddle', 'warehouse', 'autoWithdraw']) A.buyUpgrade(id);
for (const k of ['scout', 'seller', 'appraiser']) A.hire(k);
A.useStrategy?.('album');
for (let k = 0; k < 6; k++) A.pack(k);
for (let t = 0; t < 900; t += 0.25) {
  M.step(0.25);
  if (M.S.dayOver) A.nextDay();
  if (t % 60) continue;
  const cheap = M.S.listings.filter(a => a.ask < 500)[0],
    free = M.itemsIn('inv'),
    ready = M.S.grading.find(j => !j.team && j.t >= j.t0),
    lot = M.S.lots[0];
  if (cheap) A.buy(cheap.id);
  if (free[0]) A.submitForGrading(free[0].id, 'bolt');
  if (free[1]) A.listForSale(free[1].id, 1);
  if (free[2]) A.restore(free[2].id, 'clean', 1);
  if (free.length > 12) A.putOnDisplay(free[3].id);
  if (ready) A.reveal(ready.id, true);
  if (lot) A.bidOn(lot.id, M.minBid(lot));
}
const keep = M.itemsIn('inv')[0];
if (keep) A.showcase(keep.id);
const missing = require(path.join(source, 'js/data.js'))
  .ALBUM_SETS.flatMap(x => x.k)
  .find(k => !M.S.album.includes(k));
if (missing != null) A.toggleWish?.(missing);
const file = path.join(__dirname, `../tests/fixtures/save-${version}.json`),
  text = M.save(),
  d = JSON.parse(text);
fs.writeFileSync(file, text + '\n');
console.log(
  path.basename(file),
  Math.round(text.length / 1024) + ' KB',
  'day',
  d.day,
  'cards',
  d.items.length,
  'sales',
  d.stats.sales,
  'states',
  [...new Set(d.items.map(i => i.st))].join(),
);
