// Regression tests. Run: node --test tests/
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const D = require('../js/data.js'), M = require('../js/engine.js'), A = M.A;
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function start(level = 1, seed = 1) { M.azar(seeded(seed)); M.empieza(); A.tutoFin(); M.S.nivel = level; M.S.dinero = 1e9; M.S.evT = 1e9; return M.S; }
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('published pack odds match what packs really contain', () => {
  for (const level of [2, 6]) {
    const S = start(level), n = 9000, seen = [0, 1, 2].map(() => D.RAREZAS.map(() => 0));
    for (let i = 0; i < n; i++) { const l = A.sobre(i % 6); l.forEach((c, j) => { if (j === 0 || j > 3) seen[j === 5 ? 2 : j === 4 ? 1 : 0][D.CR[c.c].r]++; }); S.items = []; S.codice = []; }
    M.oddsSobre().forEach((odds, k) => odds.forEach((p, r) => near(seen[k][r] / n, p, .02, `level ${level}, slot ${k}, rarity ${r}`)));
  }
});

test('packs cost slightly more than they return, at every level', () => {
  for (const level of [2, 4, 6]) {
    const S = start(level, 5); let paid = 0, worth = 0;
    for (let i = 0; i < 12000; i++) { paid += M.precioSobre(i % 6); worth += A.sobre(i % 6).reduce((a, c) => a + M.valorDe(c), 0); S.items = []; S.codice = []; }
    near(worth / paid, .92, .06, `level ${level} return`);
  }
});

test('a rival scared off by a jump bid stays out', () => {
  const S = start(4); S.mej.push('paleta'); let checked = 0;
  for (let i = 0; i < 400 && checked < 40; i++) {
    M.avanza(10); const l = S.lotes.find(l => l.lider !== 'tu' && l.riv.some(r => r.st !== 'fuera')); if (!l) continue;
    if (!A.pujar(l.id, M.minPuja(l) * 1.3)) continue; const gone = l.riv.filter(r => r.st === 'fuera').map(r => r.n);
    for (let k = 0; k < 40 && S.lotes.includes(l); k++) { M.avanza(.5); for (const r of l.riv) if (gone.includes(r.n)) assert.equal(r.st, 'fuera'); } if (gone.length) checked++; S.items = [];
  }
  assert.ok(checked >= 20, 'enough auctions seen');
});

test('a buyout you cannot afford leaves your bid alone', () => {
  const S = start(4); S.mej.push('paleta'); M.avanza(10); const l = S.lotes[0]; assert.ok(A.pujar(l.id)); S.dinero = 0; const bid = l.precio;
  assert.equal(A.comprarLote(l.id), false); assert.equal(l.lider, 'tu'); assert.equal(S.dinero, 0); S.dinero = l.ya - bid; assert.equal(A.comprarLote(l.id), true); near(S.dinero, 0, 1e-6, 'pays only the difference');
});

test('the set bonus belongs to each save', () => {
  const card = { c: 0, v: 0, ed: 0 }, full = D.CODICE[0].k, other = D.CODICE[1].k; start(); M.S.codice = [...full]; assert.equal(M.serieHecha(card), true);
  start(); M.S.codice = [...other]; assert.equal(M.serieHecha(card), false);
});

test('offline income follows the current sellers, not fired ones', () => {
  const S = start(5); S.stats.equipoBenef = 5e6; S.stats.netoMax = 1e9; for (const k of ['ojeador', 'vendedor']) A.contratar(k); const v = S.equipo[1]; v.tareas = 10; v.benef = 100;
  const r = M.avanza(3600); assert.ok(r.g > 0 && r.g <= 3600 / 15 * 10 * .3 + 1, `offline gain ${r.g}`);
});

test('restoring never goes past 30 points', () => {
  const S = start(3); for (let k = 0; k < 60; k++) { S.anuncios = []; M.avanza(130); } A.sobre(0); const i = M.en('inv')[0]; i.est = 5; for (let k = 0; k < 40; k++) A.restaurar(i.id, 'limpiar', 2); assert.equal(i.res, 30); assert.ok(i.est <= 35);
});

test('replaying the tutorial gives the market back', () => {
  const S = start(2); M.avanza(30); const ids = S.anuncios.map(a => a.id), rot = S.rot; A.tutoEmpieza(); assert.ok(S.anuncios.some(a => a.guion)); A.tutoFin(false);
  assert.deepEqual(S.anuncios.map(a => a.id), ids); assert.equal(S.rot, rot);
});

test('repeated new cards in one lot count as new once', () => {
  start(3); let lots = 0; M.escucha((t, d) => { if (t !== 'lote') return; lots++; const k = d.a.its.filter(i => d.nuevas.includes(i.id)).map(M.clave); assert.equal(new Set(k).size, k.length); });
  for (let i = 0; i < 60; i++) { M.S.rot = 0; M.avanza(1); const a = M.S.anuncios.find(a => a.its); if (a) A.comprar(a.id); M.S.items = []; } M.escucha(() => { }); assert.ok(lots > 20);
});

test('time stands still while paused, in the tutorial and during a note', () => {
  const S = start(), snap = () => JSON.stringify([S.hora, S.rot, S.prices]); M.pausa(true); let a = snap(); M.avanza(60); assert.equal(snap(), a);
  M.pausa(false); M.enLeccion(true); M.avanza(60); assert.equal(snap(), a); M.enLeccion(false); M.avanza(1); assert.notEqual(snap(), a);
});

test('saves survive a round trip and negative totals are kept', () => {
  const S = start(4, 9); S.stats.equipoBenef = -50; M.avanza(60); A.comprar(S.anuncios[0].id); const g = JSON.parse(M.guarda()); M.carga(g, g.ts); assert.equal(M.S.stats.equipoBenef, -50); assert.equal(M.S.items.length, S.items.length); assert.equal(M.S.dinero, S.dinero);
});

test('a save from version 1.0 still loads in full', () => {
  const g = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/save-v2.json'), 'utf8')); M.carga(structuredClone(g), g.ts); const S = M.S;
  assert.equal(S.items.length, 202); assert.equal(Math.round(S.dinero), Math.round(g.dinero)); assert.equal(S.codice.length, g.codice.length); assert.equal(S.equipo.length, 5); assert.equal(S.mej.length, g.mej.length);
});

test('broken or hostile saves are refused or repaired', () => {
  for (const bad of [null, {}, { v: 1 }, { v: 99 }, 'x']) assert.throws(() => M.carga(bad));
  M.carga({ v: 2, dinero: NaN, items: [{ id: 1, c: 999 }, null], nivel: 88, equipo: [{}], prices: [1], noticias: [{ t: '<img src=x>' }], idioma: 'en' }); assert.equal(M.S.dinero, 500); assert.equal(M.S.items.length, 0); assert.equal(M.S.nivel, 6); assert.doesNotMatch(JSON.stringify(M.S), /[<>]/);
});

test('every text has a Spanish translation', () => {
  require('../lang/es.js'); const same = new Set(['meta', 'cosmos', 'DracoCon']), missing = [];
  for (const f of ['data', 'engine', 'ui', 'tutorial']) for (const m of fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8').matchAll(/\btr\(\s*(?:[\w.]+ === 1 \? '((?:[^'\\]|\\.)*)' : )?'((?:[^'\\]|\\.)*)'/g)) for (const k of [m[1], m[2]]) { const key = k?.replace(/\\'/g, "'"); if (key && !(key in globalThis.IDIOMA_ES) && !same.has(key)) missing.push(key); }
  assert.deepEqual(missing, []);
});
