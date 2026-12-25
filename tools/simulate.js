// Plays the game with a bot that acts about 40 times a minute, to check pacing, saves and formats.
// Usage: node tools/simulate.js [seed] [hours]     GAME_LANG=es runs it in Spanish
require('../lang/es.js'); const D = require('../js/data.js'), M = require('../js/engine.js'), I = require('../js/i18n.js'); let s = +(process.argv[2] || 1); const H = +(process.argv[3] || 5);
M.azar(() => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; });
M.empieza(); M.A.tutoFin(); let t = 0; const hh = () => `${Math.floor(t / 3600)}h${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`;
const di = m => console.log(hh().padEnd(7), m.padEnd(40), ('net ' + M.num(M.neto())).padEnd(18), ('cash ' + M.num(M.S.dinero)).padEnd(18), 'rep', Math.round(M.S.rep), ' album', M.S.codice.length, ' inv', M.usados() + '/' + M.cap());
M.escucha((e, d) => { if (e === 'nivel') di('LEVEL ' + M.S.nivel + ' ' + d.n.n); if (e === 'hito') di('  ' + d.m); if (e === 'traspaso') di('FRANCHISE +' + d.k); });
while (t < H * 3600) {
  M.avanza(1.5); t += 1.5; const S = M.S, A = M.A; if (!Number.isFinite(S.dinero) || S.dinero < -1e-6 || !Number.isFinite(M.neto())) throw new Error('invalid money ' + S.dinero);
  if (S.monedero > 0) A.retirarDinero(); S.logros.forEach(k => A.reclamar(k));
  const buenos = S.anuncios.filter(a => (a.it ? a.vt !== 'estafador' && a.pide < M.estimate(a) * .8 : a.pide < (a.rango[0] + a.rango[1]) / 2 * .8) && a.pide <= S.dinero * .7 && M.usados() + (a.its?.length || 1) <= M.cap()).sort((a, b) => M.estimate(b) - b.pide - M.estimate(a) + a.pide);
  if (buenos[0]) A.comprar(buenos[0].id); else A.refrescar();
  const inv = M.en('inv'), casa = ['noble', 'rayo'].find(M.tiene), c = casa && inv.find(i => i.nota == null && !i.sabe && i.est >= 72 && M.valor(i) > (casa === 'noble' ? 70 : 28)); if (c && S.dinero > 150) A.certificar(c.id, casa);
  const l = S.cert.find(j => j.t >= j.t0); if (l) A.revelar(l.id);
  const morr = inv.filter(i => M.valor(i) < 4 + S.nivel ** 2 * 1.5); if (morr.length > 5) A.liquidar(morr.map(i => i.id)); else if (S.nivel >= 2 && M.en('tienda').length < D.LOCALES[S.local].h && inv[0]) A.exponerMejores(); else { const v = inv.find(i => !(casa && i.nota == null && i.est >= 72 && M.valor(i) > 28)); if (v) A.anunciar(v.id, 1); }
  if (t % 6) continue; if (A.subirNivel()) continue;
  const m = D.MEJORAS.filter(m => !M.tiene(m.id) && m.lv <= S.nivel && S.rep >= m.rep).sort((a, b) => a.c - b.c)[0], loc = D.LOCALES[S.local + 1], caro = S.nivel < 6 && S.rep >= D.NIVELES[S.nivel].r ? D.NIVELES[S.nivel].c * .5 : 0;
  if (m && m.c < S.dinero * .45) A.mejora(m.id); else if (loc && S.nivel >= 2 && loc.c < S.dinero * .4 - caro) A.mejorarLocal(); else { const q = ['ojeador', 'vendedor', 'promotora', 'ojeador', 'vendedor', 'encargada', 'tasadora', 'ojeador', 'vendedor', 'encargada'][S.equipo.length]; if (q && M.costeEquipo(q) < S.dinero * .3) A.contratar(q); else { const e = S.equipo.find(e => D.RANGOS[e.rango + 1] && D.RANGOS[e.rango + 1].c < S.dinero * .25); if (e) A.formar(e.id); } }
}
di('END'); console.log(JSON.stringify(M.S.stats), 'achievements', M.S.logros.length + '/' + D.LOGROS.length, 'save', Math.round(M.guarda().length / 1024) + ' KB');
const g = M.guarda(), d0 = JSON.parse(g); M.carga(JSON.parse(g)); if (Math.abs(M.S.dinero - d0.dinero) > 1 || M.S.items.length !== d0.items.length || M.S.codice.length !== d0.codice.length || M.S.equipo.length !== d0.equipo.length) throw new Error('saving loses data');
for (const malo of [null, {}, { v: 1 }, { v: 99 }]) { let f; try { M.carga(malo); } catch { f = 1; } if (!f) throw new Error('accepts garbage'); }
M.carga({ v: 2, dinero: NaN, items: [{ id: 1, c: 999 }, null], nivel: 88, equipo: [{}], m: [1] }); M.avanza(30); if (M.S.dinero < 0 || M.S.items.length || M.S.nivel !== 6) throw new Error('does not repair');
const F = I.lang === 'es' ? [[1234.5, '1.235'], [5.5, '5,50'], [12, '12'], [12.5e6, '12,50 M'], [3.2e9, '3,20 mil M'], [9999999, '9.999.999']] : [[1234.5, '1,235'], [5.5, '5.50'], [12, '12'], [12.5e6, '12.50M'], [3.2e9, '3.20B'], [9999999, '9,999,999']];
for (const [x, y] of F) if (M.num(x) !== y) throw new Error(`num(${x}) = ${M.num(x)}, expected ${y}`);
// Pause: nothing moves, neither by hand nor while a tutorial is open
{ M.empieza(); const S = M.S, foto = () => JSON.stringify([S.hora, S.rot, S.dinero, S.m, S.anuncios.length]); let a = foto(); M.avanza(60); if (foto() !== a) throw new Error('time moves during the tutorial'); M.A.tutoFin(); M.pausa(true); a = foto(); M.avanza(60); M.avanza(9999); if (foto() !== a) throw new Error('time moves while paused'); const g = JSON.parse(M.guarda()); g.ts -= 7200e3; if (M.carga(g) !== null || !M.S.pausa) throw new Error('pause is not kept'); M.pausa(false); M.enLeccion(true); M.avanza(60); if (M.S.hora !== S.hora) throw new Error('time moves during a lesson'); M.enLeccion(false); M.avanza(10); if (M.S.hora === S.hora) throw new Error('time does not resume'); }
console.log('Saves, repair, formats and pause: OK');
