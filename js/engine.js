/* Chollópolis 2: motor del juego. Reglas y economía, sin nada de DOM (sirve en navegador y en Node). */
(function (root) {
  'use strict';
  const { tr, eur, cifra } = root.I18n || require('./i18n.js');
  const D = root.Datos || require('./data.js');
  const { CR, VARIANTES, RAREZAS, CASAS, MERCADOS, VENDEDORES, NIVELES, MEJORAS, LOCALES, EQUIPO, RANGOS, EVENTOS } = D;
  let rnd = Math.random, oye = () => { }, S;
  const entre = (a, b) => a + rnd() * (b - a), elige = a => a[Math.floor(rnd() * a.length)], lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const pesado = w => { let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) >= 0) i++; return i; };
  const red = x => x >= 100 ? Math.round(x) : Math.max(.5, Math.round(x * 100) / 100);
  const emite = (t, d) => oye(t, d || {}), aviso = (m, k = 'info') => emite('aviso', { m, k });
  const saca = (l, id) => { const k = l.findIndex(x => x.id === id); return k < 0 ? null : l.splice(k, 1)[0]; };
  const num = cifra;

  // ───────── Estado ─────────
  const VERSION = 2, DIA = 480, ROTA = 120; // el mercado cambia entero cada 2 minutos
  let leccion = false; // una explicación abierta detiene el tiempo
  let mirando = false; // con el mercado abierto en pantalla, la rotación espera
  function nuevo() {
    return {
      v: VERSION, dinero: 500, monedero: 0, rep: 0, nivel: 1, mej: [], local: 0, dia: 1, hora: 0, sig: 1, ts: Date.now(),
      items: [], anuncios: [], refresco: 0, rot: ROTA, pagos: [], cert: [], lotes: [], ofertasDia: [], subT: 0,
      equipo: [], reglas: { max: 80, minR: 0, minV: 3, tope: 25, nuevas: true, certMin: 40, casa: 'rayo' }, cinta: [],
      codice: [], mejorNota: {}, veces: {}, prices: CR.map(() => 1), hist: CR.map(() => [1]), modaT: 0, evento: null, evT: 70, noticias: [],
      sobres: 0, idioma: '', pausa: false, neto: [], beneficio: [], muestraT: 0, ventas: [], fama: [], logros: [], cobrados: [], estrellas: 0, guia: 0, tuto: 0, tutoHecho: false, lecciones: [],
      autoRetira: true, silencio: false, modo: '',
      stats: { compras: 0, ventas: 0, certs: 0, lotes: 0, tienda: 0, ofertas: 0, insultos: 0, evento: 0, busca: 0, sobres: 0, contratos: 0, restaura: 0, vitrina: 0, falsas: 0, liquida: 0, logo: 0, dieces: 0, negros: 0, subastas: 0, trasteros: 0, miticas: 0, netoMax: 500, mejor: 0, peor: 0, ganado: 0, gastado: 0, comisiones: 0, benef: 0, certGasto: 0, plantones: 0, equipoBenef: 0 },
    };
  }

  // ───────── Valores ─────────
  const tiene = id => S.mej.includes(id), nivel = () => NIVELES[S.nivel - 1];
  const clave = i => (i.ed ? 5000 : 0) + i.c * 10 + i.v;
  const nombre = i => CR[i.c].n + (i.v ? ` (${VARIANTES[i.v].n})` : '') + (i.ed ? tr(' [1st ed.]') : '');
  const estado = x => D.ESTADOS.find(e => x >= e[0]);
  const enCodice = i => S.codice.includes(clave(i));
  const factorEv = c => { const e = S.evento && EVENTOS[S.evento.k]; return e && (e.tags.some(t => CR[c].tags.includes(t)) || e.set && S.evento.set === CR[c].set) ? e.m : 1; };
  const mercado = i => S.prices[i.c] * factorEv(i.c) * (S.evento && EVENTOS[S.evento.k].ed && i.ed ? EVENTOS[S.evento.k].m : 1);
  const multi = () => 1 + .25 * S.estrellas;
  const base = i => CR[i.c].base * VARIANTES[i.v].m * (i.ed ? 2.2 : 1) * (i.fir ? 1.8 : 1) * (serieHecha(i) ? 1.1 : 1) * multi();
  let memoS = {}, memoDe = null; const serieHecha = i => { if (memoDe !== S) { memoS = {}; memoDe = S; } const k = CR[i.c].set + (i.ed ? 6 : 0), h = memoS[k]; if (h && h.n === S.codice.length) return h.v; const v = D.CODICE[k].k.every(x => S.codice.includes(x)); memoS[k] = { n: S.codice.length, v }; return v; };
  function valorDe(i, falsa) { // valor de mercado; si es falsa y ya se sabe, no vale nada
    const b = base(i) * mercado(i); if (falsa) return red(b * .03);
    return red(b * (i.nota != null ? D.NOTAS[i.nota] * CASAS.find(c => c.id === i.casa).m : estado(i.est)[2] * (.82 + .2 * i.cen / 100)));
  }
  const valor = i => valorDe(i, i.falsa && i.sabe);
  const rango = i => { const v = valorDe(i); return [red(v * (.8 + .14 * i.az)), red(v * (1.06 + .2 * i.az2))]; };
  const cap = () => nivel().slots + (tiene('estante') ? 20 : 0) + (tiene('nave') ? 40 : 0) + (tiene('ala') ? 100 : 0) + (tiene('centro') ? 300 : 0);
  const usados = () => S.items.reduce((a, i) => a + (i.st === 'inv' || i.st === 'venta' || i.st === 'cert'), 0);
  const en = st => S.items.filter(i => i.st === st);
  const comision = () => (.14 - nivel().desc / 100) * (tiene('bot') ? .75 : 1);
  const neto = () => S.dinero + S.monedero * (1 - comision()) + S.items.reduce((a, i) => a + valor(i), 0) + S.lotes.reduce((a, l) => a + (l.lider === 'tu' ? l.precio : 0), 0) + S.pagos.reduce((a, p) => a + valor(p.it), 0);
  const capFeed = () => 12 + nivel().feed, aMano = () => [...MEJORAS].reverse().find(m => m.rota && tiene(m.id)), espera = () => aMano()?.rota ?? 0;
  const fase = () => { const h = S.hora / DIA; return h < .28 ? 'Mañana' : h < .55 ? 'Tarde' : h < .78 ? 'Noche' : 'Madrugada'; };
  const abierto = k => S.rep >= MERCADOS[k].rep;

  // ───────── Generar cartas y anuncios ─────────
  const suerte = tilt => .1 * (S.nivel - 1) + tilt;
  const pesosRareza = (tilt, minR) => RAREZAS.map((r, i) => i < minR ? 0 : r.w * (1 + suerte(tilt) * 1.5) ** i);
  const SOBRE_TILT = .05, SOBRE_MIN = [0, 0, 0, 0, 1, 2]; // rareza mínima de cada carta de un sobre
  function carta(tilt = 0, minR = 0, set) {
    const t = suerte(tilt), w = pesosRareza(tilt, minR);
    const r = pesado(w), pos = CR.filter(c => c.r === r && (set == null || c.set === set)), c = elige(pos), vs = D.variantesDe(c.id);
    const v = vs[pesado(vs.map(k => VARIANTES[k].w * (k ? 1 + t : 1)))], cen = Math.round(100 - Math.abs(entre(-1, 1) + entre(-1, 1)) * 24);
    return { id: S.sig++, c: c.id, v, ed: rnd() < (c.set ? .05 : .1) ? 1 : 0, fir: rnd() < .015 ? 1 : 0, est: Math.round(lim(entre(8, 66) + entre(0, 38), 5, 100)), cen, lado: cen > 96 ? 0 : 1 + Math.floor(rnd() * 6), imp: Math.round(entre(35, 100)), az: rnd(), az2: rnd(), st: 'inv' };
  }
  function nota(i, casa) {
    const pot = CR[i.c].pot, p = i.est * .55 + i.cen * .2 + i.imp * .15 + pot * .1 + entre(-7, 7);
    if (rnd() < casa.caos) { const n = rnd() < .42 ? elige([9.5, 10, 10]) : elige([1, 2, 3, 5, 7]); return n === 10 && casa.id === 'cubeta' && rnd() < (tiene('caos') ? .1 : .05) ? 11 : n; }
    let n = p >= 87 ? 10 : p >= 82 ? 9.5 : p >= 76 ? 9 : p >= 68 ? 8 : p >= 59 ? 7 : p >= 50 ? 6 : p >= 41 ? 5 : p >= 33 ? 4 : p >= 25 ? 3 : p >= 17 ? 2 : 1;
    if (i.cen < 70) n = Math.min(n, 9); if (i.cen < 60) n = Math.min(n, 8);
    if (n === 10 && rnd() < (tiene('caos') ? .08 : .04)) n = 11; return n;
  }
  function capsula(i) { const c = elige(CASAS); i.est = Math.max(i.est, 45); i.nota = nota(i, c); i.casa = c.id; i.serie = serie(); return i; }
  const serie = () => Math.floor(entre(1e5, 1e6)).toString(36).toUpperCase().padStart(5, '0');
  function anuncio(k) {
    const M = MERCADOS[k], tipos = Object.keys(M.w), tipo = tipos[pesado(Object.values(M.w))], noche = fase() === 'Madrugada';
    const vt = k === 6 ? 'curador' : ['despistado', 'normal', 'flipado', 'estafador'][pesado([S.nivel < 2 ? 36 : 28, 42, 18, 12 * (noche ? 1.8 : 1)])], V = VENDEDORES[vt];
    const a = { id: S.sig++, k, tipo, vt, ui: Math.floor(rnd() * V.u.length), di: Math.floor(rnd() * V.d.length), ti: Math.floor(rnd() * 12), of: 0, um: V.um + entre(-.07, .07) };
    const f = entre(...V.pide) * M.pide;
    if (tipo === 'raw' || tipo === 'slab') {
      const i = carta(M.tilt, k === 6 ? 2 : 0); if (tipo === 'slab') capsula(i);
      const p = V.f * (M.fake ?? 1) * (tipo === 'slab' ? .35 : 1); i.falsa = rnd() < p ? 1 : 0; a.riesgo = Math.round(lim(p * 100 * entre(.75, 1.25), k === 6 ? 0 : 1, 95)); i.de = k;
      a.it = i; a.pide = Math.max(1, red(valorDe(i) / Math.sqrt(mercado(i)) * f));
    } else {
      const Lt = D.LOTES[tipo], n = tipo === 'bolsa' ? 1 : tipo === 'trastero' ? Math.round(entre(10, 16)) : tipo === 'archivador' ? elige([4, 6, 6, 9]) : Math.round(entre(3, 9));
      a.its = Array.from({ length: n }, (_, j) => { const i = carta(M.tilt + (tipo === 'archivador' ? .1 : 0), tipo === 'trastero' && j < 2 ? 2 : 0); if (tipo === 'bolsa') capsula(i); i.falsa = rnd() < .03 ? 1 : 0; i.de = k; return i; });
      const v = a.its.reduce((s, i) => s + valorDe(i), 0), g = a.its.reduce((s, i) => s + base(i) * (i.nota ? 1 : .8), 0);
      a.pide = Math.max(1, red((v * .45 + g * .35 + n * 1.2) * lim(f, .35, 1.7) * entre(.7, 1.1))); a.rango = [red(v * entre(.5, .85)), red(v * entre(1.15, 1.9))]; a.riesgo = Math.round(entre(2, 9));
    }
    return viste(a);
  }
  // Los textos de un anuncio no se guardan: se escriben en el idioma activo
  function viste(a) {
    const V = VENDEDORES[a.vt], G = D.GUION[a.guion], de = (l, k) => l[(k ?? 0) % l.length];
    if (G) return Object.assign(a, G);
    a.por = de(V.u, a.ui); a.d = de(V.d, a.di);
    if (a.it) a.tit = de(V.t, a.ti).replace('{c}', (a.tipo === 'slab' ? notaTxt(a.it) + ' · ' : '') + nombre(a.it)); else a.tit = de(D.LOTES[a.tipo].t, a.ti);
    return a;
  }
  const lado = i => D.LADOS[i.cen > 96 ? 0 : typeof i.lado === 'number' ? i.lado % 7 : 1 + i.id % 6];
  const notaN = n => n === 11 ? tr('black 10') : tr.dec(n);
  const notaTxt = i => `${CASAS.find(c => c.id === i.casa).n} ${notaN(i.nota)}`;
  function mkAzar() { const l = MERCADOS.map((_, k) => k).filter(abierto); return l[pesado(l.map(k => k === 6 ? .5 : k === 0 ? 1.6 : 1))]; }
  function llega(n = 1) { for (let j = 0; j < n; j++) S.anuncios.unshift(anuncio(mkAzar())); const m = capFeed(); if (S.anuncios.length > m) S.anuncios.length = m; marcaGangas(); }
  function rota() { S.anuncios = []; S.rot = ROTA; llega(capFeed()); if (enTuto()) montaGuion(); emite('rota'); }
  // ── Tutorial: una ganga honrada y una estafa de manual, siempre las mismas
  let reserva = null; // mercado apartado mientras se repite el tutorial
  const TUTO_FIN = 99, enTuto = () => S.tuto < TUTO_FIN;
  function montaGuion() {
    S.anuncios = S.anuncios.filter(a => !a.guion);
    const pieza = (c, v, est, falsa, guion) => ({ id: S.sig++, c, v, ed: 0, fir: 0, est, cen: 94, lado: 3, imp: 85, az: .5, az2: .5, st: 'inv', de: 0, falsa, guion });
    const pon = (it, x) => S.anuncios.unshift(viste({ id: S.sig++, k: 0, tipo: 'raw', of: 0, um: .3, it, ...x }));
    const e = pieza(9, 4, 96, 1, 0); pon(e, { guion: 'estafa', vt: 'estafador', riesgo: 78, pide: 35 });
    if (!S.items.some(i => i.guion) && S.tuto <= 3) { const g = pieza(44, 1, 84, 0, 1); pon(g, { guion: 'ganga', vt: 'despistado', riesgo: 2, pide: red(valorDe(g) * .45) }); }
    S.anuncios.length = Math.min(S.anuncios.length, capFeed());
  }
  function mirar(si) { mirando = si; if (!si && S.rot <= 0) rota(); }
  const estimate = a => a.it ? valorDe(a.it) : a.its.reduce((s, i) => s + valorDe(i), 0);
  function marcaGangas() { S.anuncios.forEach(a => a.ganga = 0); if (tiene('gangas')) S.anuncios.filter(a => a.vt !== 'estafador' && a.pide < estimate(a) * .75).sort((a, b) => estimate(b) - b.pide - estimate(a) + a.pide).slice(0, 1 + Math.floor(S.nivel / 2)).forEach(a => a.ganga = 1); }
  function llenaDeals() { S.ofertasDia = Array.from({ length: 4 }, (_, j) => { const i = carta(.25 + j * .12, j > 1 ? 2 : 1); if (j === 3) capsula(i); i.est = Math.max(i.est, 60); i.falsa = 0; i.de = -1; const v = valorDe(i); return { id: S.sig++, it: i, antes: red(v * 1.15), pide: red(v * entre(.58, .8)) }; }); }

  // ───────── Dinero ─────────
  const paga = c => { if (!(c >= 0) || S.dinero < c) return false; S.dinero -= c; S.stats.gastado += c; return true; };
  function cobra(it, p) { // registra una venta ya cobrada (p es lo que recibes)
    const g = p - (it.pagado || 0); S.stats.ventas++; S.stats.ganado += p; S.stats.benef += g; S.stats.mejor = Math.max(S.stats.mejor, g); S.stats.peor = Math.min(S.stats.peor, g);
    S.rep += lim(Math.log10(p + 1) * .32, .15, 1.6); S.ventas.unshift({ c: it.c, v: it.v, ed: it.ed, nota: it.nota, p: red(p), g: +g.toFixed(2) }); S.ventas.length = Math.min(S.ventas.length, 12);
  }
  function entra(i, pagado) {
    i.pagado = pagado; i.st = 'inv'; const k = clave(i); if (!i.falsa && !S.codice.includes(k)) { S.codice.push(k); emite('codice', { i }); }
    if (!i.falsa) { S.veces[k] = (S.veces[k] || 0) + 1; apuntaNota(i); if (CR[i.c].r === 5) S.stats.miticas++; } S.items.push(i);
  }
  function apuntaNota(i) { if (i.nota == null || i.falsa) return; const k = clave(i); S.mejorNota[k] = Math.max(S.mejorNota[k] || 0, i.nota); }
  const cabe = (n = 1) => usados() + n <= cap();
  const prob = r => .95 / 60 * Math.exp(-3.1 * (r - 1)) * (tiene('mega') ? 1.5 : 1) * (tiene('algo') ? 1.6 : 1) * (1 + .06 * S.nivel) * (fase() === 'Madrugada' ? .75 : 1);
  const porMin = r => 1 - Math.exp(-prob(r) * 60);
  function descubre(i) { i.sabe = 1; S.stats.falsas++; }
  const estrenos = l => { const v = new Set(); return l.filter(i => !enCodice(i) && !v.has(clave(i)) && v.add(clave(i))).map(i => i.id); };
  const cierra = (a, p) => { S.stats.compras++; if (S.evento) S.stats.evento++; saca(S.anuncios, a.id); if (a.it) { entra(a.it, p); return; } const t = a.its.reduce((s, i) => s + valorDe(i), 0) || 1; const nuevas = estrenos(a.its); a.its.forEach(i => entra(i, red(p * valorDe(i) / t))); S.stats.lotes++; if (a.tipo === 'trastero') S.stats.trasteros++; emite('lote', { a, p, nuevas }); };

  const A = {
    refrescar() { if (S.refresco > 0 || !aMano()) return false; S.refresco = espera(); rota(); return true; },
    tuto(n) { S.tuto = n; },
    tutoEmpieza() { reserva = { de: S, anuncios: S.anuncios, rot: S.rot }; S.tuto = 0; S.lecciones = []; S.items.forEach(i => { delete i.guion; }); S.pagos.forEach(p => { delete p.it.guion; }); rota(); },
    tutoMonta() { montaGuion(); },
    tutoComprador() { const i = S.items.find(x => x.guion === 1 && x.st === 'venta'); if (i) { i.guion = 2; i.t = 4; } },
    tutoFin(completo) { S.tuto = TUTO_FIN; S.items.forEach(i => { if (i.guion) { delete i.guion; if (i.st === 'venta') i.t = 240; } }); const p = completo && !S.tutoHecho ? 50 : 0; if (completo) S.tutoHecho = true; S.dinero += p; if (reserva?.de === S) { S.anuncios = reserva.anuncios; S.rot = reserva.rot; } else rota(); reserva = null; return p; },
    leccion(v) { if (!S.lecciones.includes(v)) S.lecciones.push(v); },
    comprar(id) { const a = S.anuncios.find(x => x.id === id); if (!a) return false; const n = a.its ? a.its.length : 1; if (!cabe(n)) { aviso(tr('Not enough room: you need {0} slots.', n), 'mal'); return false; } if (!paga(a.pide)) return false; cierra(a, a.pide); emite('compra', { a }); return true; },
    ofertar(id, p) {
      const a = S.anuncios.find(x => x.id === id); if (!a || a.of >= 2 || !(p > 0)) return null; p = red(Math.min(p, a.pide)); if (p > S.dinero) return null;
      if (!cabe(a.its ? a.its.length : 1)) { aviso(tr('It doesn\'t fit in your inventory.'), 'mal'); return null; }
      const x = p / a.pide, um = a.guion === 'ganga' ? 0 : a.um - (tiene('labia') ? .08 : 0); // la abuela del tutorial acepta siempre
      if (x >= um) { paga(p); S.stats.ofertas++; cierra(a, p); emite('compra', { a, p }); return 'si'; }
      if (x < um * .5) { saca(S.anuncios, id); S.stats.insultos++; return 'insulto'; }
      a.of++; if (x >= um - .18 && a.of < 2) { a.antes = a.pide; a.pide = red(a.pide * (um + (1 - um) * .45)); a.um = Math.min(.98, um + .06); return 'contra'; } a.of = 2; return 'no';
    },
    deal(id) { const d = S.ofertasDia.find(x => x.id === id); if (!d) return false; if (!cabe()) { aviso(tr('It doesn\'t fit in your inventory.'), 'mal'); return false; } if (!paga(d.pide)) return false; saca(S.ofertasDia, id); S.stats.compras++; if (S.evento) S.stats.evento++; entra(d.it, d.pide); emite('compra', { a: d }); return true; },
    anunciar(id, r = 1) { const i = S.items.find(x => x.id === id && x.st === 'inv'); if (!i) return false; i.st = 'venta'; i.precio = red(valor(i) * lim(r, .3, 2.5)); i.t = 240; emite('anunciada', { i }); return true; },
    anunciarTodo() { let n = 0; for (const i of en('inv')) { if (!(i.falsa && i.sabe)) { A.anunciar(i.id); n++; } } aviso(n ? tr('{0} cards listed at value.', n) : tr('No cards match that.'), n ? 'bien' : 'info'); return n; },
    retirarAnuncio(id) { const i = S.items.find(x => x.id === id && x.st === 'venta'); if (i) i.st = 'inv'; return !!i; },
    liquidar(ids) { const l = S.items.filter(i => ids.includes(i.id) && i.st === 'inv'); if (l.length < 3) { aviso(tr('Pick at least 3 cards.'), 'mal'); return false; } let t = 0; for (const i of l) { const p = red(valor(i) * .72); saca(S.items, i.id); cobra(i, p); S.dinero += p; t += p; } S.stats.liquida++; S.rep += .3; emite('liquida', { n: l.length, t }); return true; },
    retirarDinero(auto) { if (S.monedero <= 0) return false; const f = S.monedero * comision(), g = S.monedero - f; S.stats.comisiones += f; S.dinero += g; S.monedero = 0; if (!auto) emite('retira', { g, f }); return true; },
    vitrina(id) { const i = S.items.find(x => x.id === id && ['inv', 'vitrina'].includes(x.st)); if (!i) return false; if (i.st === 'vitrina') { if (!cabe()) { aviso(tr('It doesn\'t fit in your inventory.'), 'mal'); return false; } i.st = 'inv'; } else { if (i.falsa && i.sabe) { aviso(tr('A fake in the showcase, no. There are limits.'), 'mal'); return false; } i.st = 'vitrina'; S.stats.vitrina++; } return true; },
    exponer(id) { const i = S.items.find(x => x.id === id && x.st === 'inv'); if (!i || en('tienda').length >= LOCALES[S.local].h || S.nivel < 2) return false; i.st = 'tienda'; return true; },
    exponerMejores() { for (const i of en('inv').filter(i => !(i.falsa && i.sabe)).sort((a, b) => valor(b) - valor(a))) if (!A.exponer(i.id)) break; },
    descolgar(id) { if (!cabe()) { aviso(tr('It doesn\'t fit in your inventory.'), 'mal'); return false; } const i = S.items.find(x => x.id === id && x.st === 'tienda'); if (i) i.st = 'inv'; return !!i; },
    mejorarLocal() { const l = LOCALES[S.local + 1]; if (!l || !paga(l.c)) return false; S.local++; emite('hito', { m: tr('New premises: {0}', l.n) }); return true; },
    certificar(id, casa, auto) {
      const i = S.items.find(x => x.id === id && x.st === 'inv'), c = CASAS.find(x => x.id === casa); if (!i || !c || !tiene(c.mej) || i.nota != null || i.sabe) return false;
      const p = c.fee + c.envio; if (!paga(p)) return false; S.stats.certGasto += p; i.pagado = (i.pagado || 0) + p; i.st = 'cert'; S.cert.push({ id: i.id, casa, t: 0, t0: c.t * (tiene('insta') ? .5 : 1), auto }); return true;
    },
    cancelarCert(id) { const j = saca(S.cert, id), i = S.items.find(x => x.id === id); if (j && i) i.st = 'inv'; return !!j; },
    revelar(id, callado) {
      const j = S.cert.find(x => x.id === id && x.t >= x.t0), i = j && S.items.find(x => x.id === id); if (!i) return null; saca(S.cert, id);
      const c = CASAS.find(x => x.id === j.casa), antes = valorDe(i); i.st = 'inv'; S.stats.certs++; let n;
      if (i.falsa) { descubre(i); n = 0; } else { n = nota(i, c); i.nota = n; i.casa = c.id; i.serie = serie(); if (c.id === 'cubeta' && rnd() < .1) i.mal = Math.floor(rnd() * CR.length); if (n >= 10) S.stats.dieces++; if (n === 11) S.stats.negros++; apuntaNota(i); S.fama.push({ c: i.c, v: i.v, ed: i.ed, fir: i.fir, nota: n, casa: i.casa, serie: i.serie, val: valor(i), cen: i.cen, est: i.est }); S.fama.sort((a, b) => b.nota - a.nota || b.val - a.val); S.fama.length = Math.min(S.fama.length, 24); S.rep += n >= 10 ? 2 : .4; }
      const d = { i, n, casa: c, antes, val: valor(i), callado }; emite('nota', d); return d;
    },
    romper(id) { const i = S.items.find(x => x.id === id && x.st === 'inv' && x.nota != null); if (!i || !tiene('recert')) return false; delete i.nota; delete i.casa; delete i.mal; if (rnd() < .08) { i.est = Math.max(5, i.est - 15); aviso(tr('You scuffed the card opening the capsule.'), 'mal'); } else aviso(tr('{0} is raw again.', nombre(i)), 'bien'); return true; },
    restaurar(id, modo, punt) { // punt: 0 fallo, 1 bien, 2 perfecto (lo decide el minijuego)
      const i = S.items.find(x => x.id === id && x.st === 'inv'); if (!i || i.nota != null || S.nivel < 3 || (i.res || 0) >= 30) return null; const c = costeRest(i, modo); if (!paga(c)) return null; i.pagado = (i.pagado || 0) + c;
      const g = { limpiar: [1, 4, 7], planchar: [-14, 8, 14], pulir: [-6, 6, 11] }[modo][punt], q = Math.min(g, 30 - (i.res || 0)); if (modo === 'pulir') i.imp = lim(i.imp + q * 2, 5, 100); else i.est = lim(i.est + q, 3, 100); i.res = Math.min(30, (i.res || 0) + Math.max(3, q)); if (punt) S.stats.restaura++; return q;
    },
    pujar(id, p) { const l = S.lotes.find(x => x.id === id); if (!l || l.lider === 'tu') return false; const m = minPuja(l); p = p ? red(p) : m; if (p < m) { aviso(tr('The minimum bid is {0}.', eur(m)), 'mal'); return false; } if (!cabe()) { aviso(tr('Make room in your inventory before bidding.'), 'mal'); return false; } if (S.dinero < p) return false; S.dinero -= p; const salto = p >= m * 1.25; ponPuja(l, 'tu', p); if (salto) for (const b of l.riv) if (b.st !== 'fuera' && rnd() < .4) b.st = 'fuera'; l.dice = elige(salto ? [tr('Quite a jump. Someone gulped.'), tr('That wasn\'t a bid, that was a door slam.')] : [tr('You\'re winning. For now. I wouldn\'t sit down.'), tr('Pretty money. Shiny. Keep going.'), tr('The table is watching you. So am I.')]); emite('puja', { l }); return true; },
    comprarLote(id) { const l = S.lotes.find(x => x.id === id); if (!l) return false; if (!cabe()) { aviso(tr('It doesn\'t fit in your inventory.'), 'mal'); return false; } const puesto = l.lider === 'tu' ? l.precio : 0; if (S.dinero + puesto < l.ya) return false; S.dinero += puesto; l.lider = null; paga(l.ya); saca(S.lotes, id); gana(l, l.ya); return true; },
    tope(id, p) { const l = S.lotes.find(x => x.id === id); if (l && tiene('autopuja')) l.tope = p > 0 ? p : 0; },
    sobre(set) { const p = precioSobre(set); if (!cabe(6)) { aviso(tr('You need 6 free slots.'), 'mal'); return null; } if (!paga(p)) return null; const l = SOBRE_MIN.map((_, j) => { const i = carta(SOBRE_TILT, SOBRE_MIN[j], set); i.est = Math.max(i.est, Math.round(entre(66, 99))); if (j === 5 && !i.v) i.v = rnd() < .6 ? 1 : 2; i.falsa = 0; i.de = -2; return i; }); const nuevas = estrenos(l), t = l.reduce((a, i) => a + valorDe(i), 0); l.forEach(i => entra(i, red(p * valorDe(i) / t))); S.stats.sobres++; emite('sobre', { l, p, set, nuevas }); return l; },
    contratar(k) { const e = EQUIPO[k]; if (!e || S.equipo.length >= nivel().equipo || !paga(costeEquipo(k))) return false; const usados = S.equipo.map(x => x.n); S.equipo.push({ id: S.sig++, k, n: elige(D.NOMBRES.filter(n => !usados.includes(n))) || 'Alex', rango: 0, t: 0, benef: 0, tareas: 0, fallos: 0, ult: tr('Just clocked in.'), h: [] }); S.stats.contratos++; emite('hito', { m: tr('You hired {0}', S.equipo.at(-1).n) }); return true; },
    formar(id) { const e = S.equipo.find(x => x.id === id); if (!e || !RANGOS[e.rango + 1] || !paga(RANGOS[e.rango + 1].c)) return false; e.rango++; emite('hito', { m: tr('{0} is now a {1}', e.n, RANGOS[e.rango].n.toLowerCase()) }); return true; },
    despedir(id) { return !!saca(S.equipo, id); },
    rescatar(id) { const i = S.items.find(x => x.id === id && x.st === 'equipo'); if (!i) return false; if (!cabe()) { aviso(tr('It doesn\'t fit in your inventory.'), 'mal'); return false; } i.st = 'inv'; return true; },
    mejora(id) { const m = MEJORAS.find(x => x.id === id); if (!m || tiene(id) || S.nivel < m.lv || S.rep < m.rep || !paga(m.c)) return false; S.mej.push(id); marcaGangas(); if (id === 'paleta') { S.subT = 0; } emite('hito', { m: tr('Upgrade ready: {0}', m.n) }); return true; },
    subirNivel() { const n = NIVELES[S.nivel]; if (!n || S.rep < n.r || neto() < n.neto || !paga(n.c)) return false; S.nivel++; if (S.nivel === 3) llenaDeals(); emite('nivel', { n }); return true; },
    reclamar(k) { const l = D.LOGROS[k]; if (!l || !S.logros.includes(k) || S.cobrados.includes(k)) return 0; S.cobrados.push(k); S.dinero += l.eur; emite('cobro', { l }); return l.eur; },
    reclamarTodo() { let t = 0, n = 0; for (const k of S.logros) { const e = A.reclamar(k); if (e) { t += e; n++; } } if (n) aviso(tr(n === 1 ? 'You collect {0} from {1} achievement.' : 'You collect {0} from {1} achievements.', eur(t), n), 'bien'); },
    traspasar() { const k = estrellasPosibles(); if (!k) return false; const v = S, n = nuevo(); for (const c of ['codice', 'mejorNota', 'veces', 'fama', 'logros', 'cobrados', 'stats', 'sig', 'silencio', 'modo', 'guia', 'reglas', 'tuto', 'tutoHecho', 'lecciones', 'idioma']) n[c] = v[c]; n.items = v.items.filter(i => i.st === 'vitrina'); n.estrellas = v.estrellas + k; n.dinero = 500 * (1 + n.estrellas); n.stats.netoMax = v.stats.netoMax; S = n; llega(capFeed()); emite('traspaso', { k }); return true; },
  };
  const estrellasPosibles = () => S.nivel < 6 ? 0 : Math.floor(Math.sqrt(neto() / 5e6));
  const costeRest = (i, m) => red(Math.max(2, valorDe(i) * { limpiar: .03, planchar: .06, pulir: .05 }[m]));
  const costeEquipo = k => Math.round(EQUIPO[k].c * 1.6 ** S.equipo.length / 100) * 100;
  // Media de un cromo de sobre: rareza, acabado, edición, firma y estado (siempre entre 66 y 100)
  function mediaSobre(set, min, brillo) {
    const w = pesosRareza(SOBRE_TILT, min), T = w.reduce((a, b) => a + b), k = 1 + suerte(SOBRE_TILT);
    const extra = (1 + 1.2 * (set ? .05 : .1)) * 1.012 * 1.17;
    return w.reduce((tot, x, r) => {
      const cs = CR.filter(c => c.set === set && c.r === r), vs = D.variantesDe(cs[0].id), pv = vs.map(v => VARIANTES[v].w * (v ? k : 1)), pT = pv.reduce((a, b) => a + b);
      const acabado = vs.reduce((a, v, i) => a + pv[i] / pT * (v || !brillo ? VARIANTES[v].m : .6 * VARIANTES[1].m + .4 * VARIANTES[2].m), 0);
      return tot + x / T * acabado * cs.reduce((a, c) => a + c.base * S.prices[c.id] * factorEv(c.id), 0) / cs.length;
    }, 0) * extra;
  }
  const precioSobre = set => red(SOBRE_MIN.reduce((t, min, j) => t + mediaSobre(set, min, j === 5), 0) * 1.08 * multi());
  const oddsSobre = () => [0, 1, 2].map(min => { const w = pesosRareza(SOBRE_TILT, min), T = w.reduce((a, b) => a + b); return w.map(x => x / T); });

  // ───────── Subastas ─────────
  const minPuja = l => l.pujas.length ? red(l.precio * 1.06 + 1) : l.precio;
  function ponPuja(l, quien, p) { l.precio = p; l.lider = quien; l.pujas.unshift({ q: quien, p }); l.pujas.length = Math.min(l.pujas.length, 14); l.n = (l.n || 0) + 1; l.t = Math.max(l.t, 6); for (const b of l.riv) if (b.st !== 'fuera') b.st = b.max < p * 1.06 + 1 && b.n !== quien ? 'fuera' : b.max < p * 1.35 ? 'sudando' : 'dentro'; }
  function nuevoLote() {
    const i = carta(.3 + S.nivel * .05, 1); if (rnd() < .35) capsula(i); i.falsa = rnd() < (i.nota ? .01 : .05) ? 1 : 0; i.de = -3; const v = valorDe(i), baz = S.evento && EVENTOS[S.evento.k].urraca, n = Math.round(entre(2, baz ? 3 : 5.4));
    const nom = D.RIVALES.slice().sort(() => rnd() - .5).slice(0, n); return { id: S.sig++, it: i, val: v, precio: red(v * entre(.15, .35)), lider: null, pujas: [], t: entre(24, 48), riv: nom.map(x => ({ n: x, max: v * entre(.35, baz ? .85 : 1.08), st: 'dentro' })), ya: red(v * 1.3), tope: 0, mira: Math.round(entre(5, 60)), dice: elige([tr('Fresh goods. Step up, paddles ready.'), tr('I found this one. More or less.'), tr('Look at it shine. I haven\'t blinked since Tuesday.')]), sos: i.falsa ? rnd() < .8 : rnd() < .06 };
  }
  function gana(l, p) { S.stats.subastas++; S.stats.gastado += l.lider === 'tu' ? p : 0; S.rep += 1; entra(l.it, p); emite('ganada', { l, p }); }
  function subastas(dt) {
    if (!tiene('paleta')) return; const max = S.evento && EVENTOS[S.evento.k].urraca ? 8 : 5;
    if ((S.subT -= dt) <= 0 && S.lotes.length < max) { S.lotes.push(nuevoLote()); S.subT = max > 5 ? 4 : 9; }
    for (const l of S.lotes.slice()) {
      l.t -= dt; const viv = l.riv.filter(b => b.st !== 'fuera' && b.n !== l.lider && b.max >= minPuja(l));
      if (viv.length && rnd() < dt * (l.t < 8 ? .55 : .16) * Math.sqrt(viv.length)) { const era = l.lider === 'tu', dev = l.precio, b = elige(viv); if (era) S.dinero += dev; ponPuja(l, b.n, minPuja(l)); if (era) { l.dice = elige([tr('{0} stepped on your tail feathers.', b.n), tr('Ouch. I felt that from here.'), tr('Outbid. What a pity.')]); if (l.tope >= minPuja(l) && S.dinero >= minPuja(l)) { const m = minPuja(l); S.dinero -= m; ponPuja(l, 'tu', m); } else emite('superada', { l, b }); } else if (l.tope >= minPuja(l) && l.t < 10 && cabe() && S.dinero >= minPuja(l)) { const m = minPuja(l); S.dinero -= m; ponPuja(l, 'tu', m); } }
      else if (l.tope && l.lider !== 'tu' && l.t < 5 && l.tope >= minPuja(l) && cabe() && S.dinero >= minPuja(l)) { const m = minPuja(l); S.dinero -= m; ponPuja(l, 'tu', m); }
      if (l.t <= 0) { saca(S.lotes, l.id); if (l.lider === 'tu') gana(l, l.precio); }
    }
  }

  // ───────── Equipo ─────────
  const apunta = (e, txt, ben = 0, fallo) => { e.tareas++; e.ult = txt; e.benef += ben; if (fallo) e.fallos++; e.h.unshift(txt); e.h.length = Math.min(e.h.length, 6); };
  const velEquipo = () => 1 + S.equipo.filter(e => e.k === 'encargada').reduce((a, e) => a + .2 + e.rango * .12, 0);
  const promo = () => S.equipo.filter(e => e.k === 'promotora').reduce((a, e) => a + .25 + e.rango * .25, 0);
  const cinta = (i, m) => { S.cinta.unshift({ c: i.c, v: i.v, ed: i.ed, nota: i.nota, m }); S.cinta.length = Math.min(S.cinta.length, 14); };
  function trabaja(e) {
    const R = RANGOS[e.rango], enc = S.equipo.some(x => x.k === 'encargada'), falla = rnd() < R.e * (enc ? .5 : 1), G = S.reglas;
    if (e.k === 'ojeador') {
      if (en('equipo').length >= 12 * Math.max(1, S.equipo.filter(x => x.k === 'ojeador').length)) return apunta(e, tr('The team stock is full.')); let mejor;
      for (let j = 0; j < 4 + e.rango * 3; j++) { const i = carta(.15 + e.rango * .15), p = red(valorDe(i) * entre(.45, 1.2)); if (CR[i.c].r < G.minR || p < G.minV || p > S.dinero * G.tope / 100 || p > valorDe(i) * G.max / 100) continue; if (!mejor || valorDe(i) - p > mejor.g) mejor = { i, p, g: valorDe(i) - p }; }
      if (!mejor) return apunta(e, tr('Nothing that fits your rules.')); const { i, p } = mejor; paga(p); if (falla) i.falsa = 1; i.de = -4; const nueva = !enCodice(i); entra(i, p); if (!(G.nuevas && nueva && cabe())) i.st = 'equipo'; cinta(i, 'in'); apunta(e, tr('Bought {0} for {1}.', nombre(i), eur(p)));
    } else if (e.k === 'vendedor') {
      const l = en('equipo').sort((a, b) => valor(b) - valor(a)), i = l[0]; if (!i) return apunta(e, tr('No stock to sell.')); saca(S.items, i.id);
      if (i.falsa && rnd() < .5) { S.rep = Math.max(0, S.rep - 1); S.stats.falsas++; return apunta(e, tr('{0} was returned: it was fake.', nombre(i)), -(i.pagado || 0), 1); }
      const p = red(valorDe(i) * entre(.95, 1.12) * (falla ? .6 : 1) * (1 - comision())), g = p - i.pagado; cobra(i, p); S.dinero += p; S.stats.equipoBenef += g; cinta(i, 'out'); apunta(e, tr('Sold {0} for {1}.', nombre(i), eur(p)), g, falla);
    } else if (e.k === 'promotora') { const r = +(.6 + e.rango * .6).toFixed(1); S.rep += r; apunta(e, tr('A decent video: +{0} reputation.', num(r))); }
    else if (e.k === 'encargada') apunta(e, elige([tr('Hands out coffee and looks.'), tr('Reshuffles the shifts.'), tr('A meeting of exactly four minutes.')]));
    else { const lista = S.cert.find(j => j.t >= j.t0); if (lista) { const d = A.revelar(lista.id, true); return apunta(e, d.n ? tr('Opened {0}: grade {1}.', nombre(d.i), notaN(d.n)) : tr('{0} was fake.', nombre(d.i)), d.val - d.antes); }
      const i = en('inv').filter(x => x.nota == null && !x.sabe && x.est >= 66 && valorDe(x) >= G.certMin).sort((a, b) => valorDe(b) - valorDe(a))[0]; if (!i || !A.certificar(i.id, tiene(G.casa) ? G.casa : CASAS.find(c => tiene(c.mej))?.id, true)) return apunta(e, tr('Sees nothing worth a capsule.')); apunta(e, tr('Sent {0} for grading.', nombre(i))); }
  }

  // ───────── Tiempo ─────────
  function clientes(dt) {
    for (const i of en('venta')) {
      if ((i.t -= dt) <= 0) { i.st = 'inv'; aviso(tr('{0} didn\'t sell and is back in your inventory.', nombre(i))); continue; }
      if (rnd() < 1 - Math.exp(-prob(i.precio / valor(i)) * dt)) {
        const x = rnd(), planton = tiene('verif') ? .03 : .1, quien = elige([...VENDEDORES.normal.u, ...VENDEDORES.flipado.u]); i.st = 'pago'; saca(S.items, i.id);
        const tarda = x < (tiene('verif') ? .85 : .6) ? 0 : entre(8, tiene('verif') ? 14 : 28); S.pagos.push({ id: i.id, it: i, p: i.precio, quien, t: 0, t0: tarda || .1, falla: tarda && rnd() < planton / .4 }); if (tarda) emite('espera', { i, quien });
      }
    }
    for (const p of S.pagos.slice()) if ((p.t += dt) >= p.t0) {
      saca(S.pagos, p.id); const i = p.it;
      if (p.falla) { i.st = 'inv'; S.items.push(i); S.stats.plantones++; emite('planton', { i, quien: p.quien }); }
      else if (i.falsa && rnd() < (i.sabe ? .75 : .45)) { if (!i.sabe) descubre(i); i.st = 'inv'; S.items.push(i); S.rep = Math.max(0, S.rep - 2); emite('devuelta', { i, quien: p.quien }); }
      else { S.monedero += p.p; cobra(i, p.p * (1 - comision())); emite('venta', { i, p: p.p }); }
    }
    if (S.nivel >= 2) { const l = en('tienda'), L = LOCALES[S.local]; if (l.length && rnd() < dt / 60 * L.tr * (1 + promo()) * (fase() === 'Madrugada' ? .5 : 1) * Math.min(1, .4 + l.length / 10)) { const i = l[pesado(l.map(x => 1 / Math.sqrt(valor(x))))], p = red(valor(i) * (1 + L.m)); saca(S.items, i.id); S.dinero += p; S.stats.tienda++; cobra(i, p); emite('ventaTienda', { i, p }); } }
    if (S.monedero > 0 && tiene('retira') && S.autoRetira) A.retirarDinero(true);
  }
  function modas(dt) {
    if ((S.modaT -= dt) <= 0) {
      S.modaT = 7; CR.forEach((c, k) => { const v = c.vol / 100; S.prices[k] = lim(S.prices[k] * Math.exp(entre(-1, 1) * .055 * (.4 + v)) + (1 - S.prices[k]) * .03, .45, 2.2); S.hist[k].push(+(S.prices[k] * factorEv(k)).toFixed(3)); if (S.hist[k].length > 30) S.hist[k].shift(); });
      if (rnd() < .22) { const c = elige(CR), t = Math.floor(rnd() * D.RUMORES.length), sube = [1, 1, 0, 1, 0, 1][t]; S.prices[c.id] = lim(S.prices[c.id] * (sube ? entre(1.12, 1.4) : entre(.68, .88)), .45, 2.2); noticia(D.RUMORES[t].replace('{c}', c.n), sube, c.id); }
    }
    if (S.evento && (S.evento.t -= dt) <= 0) { noticia(tr('Over: {0}.', EVENTOS[S.evento.k].n), null); S.evento = null; S.evT = entre(80, 160); }
    if (!S.evento && (S.evT -= dt) <= 0) { const k = pesado(EVENTOS.map(e => e.urraca && !tiene('paleta') ? 0 : 1)), set = Math.floor(rnd() * 6), t = EVENTOS[k].t.replace('{s}', D.COLECCIONES[set].n); S.evento = { k, set, t: 180 }; noticia(t, EVENTOS[k].m >= 1); emite('evento', { e: EVENTOS[k], t }); }
  }
  function noticia(t, sube, c) { S.noticias.unshift({ t, sube, c, d: S.dia }); S.noticias.length = Math.min(S.noticias.length, 14); }
  function paso(dt) {
    S.refresco = Math.max(0, S.refresco - dt); S.rot = Math.max(0, S.rot - dt); if (S.rot <= 0 && (!mirando || !S.anuncios.length)) rota();
    modas(dt); clientes(dt); subastas(dt);
    for (const j of S.cert) if (j.t < j.t0 && (j.t += dt) >= j.t0) emite('lista', { i: S.items.find(x => x.id === j.id), auto: j.auto });
    const v = velEquipo(); for (const e of S.equipo.slice()) { const t0 = tEquipo(e); if ((e.t += dt * (e.k === 'encargada' ? 1 : v)) >= t0) { e.t = 0; trabaja(e); } }
    if ((S.hora += dt) >= DIA) { S.hora = 0; S.dia++; S.rep += nivel().rep; if (S.nivel >= 3) llenaDeals(); emite('dia', {}); }
    if ((S.muestraT -= dt) <= 0) { S.muestraT = 5; const n = neto(); S.stats.netoMax = Math.max(S.stats.netoMax, n); S.neto.push(Math.round(n)); S.beneficio.push(Math.round(S.stats.benef)); if (S.neto.length > 360) { S.neto.shift(); S.beneficio.shift(); } D.LOGROS.forEach((l, k) => { if (!S.logros.includes(k) && l.f(S)) { S.logros.push(k); emite('logro', { l, k }); } }); }
  }
  const tEquipo = e => EQUIPO[e.k].t * RANGOS[e.rango].v;
  // Con el tutorial abierto todo está quieto menos el comprador del guion
  function guion(dt) {
    const i = S.items.find(x => x.guion === 2 && x.st === 'venta');
    if (i && (i.t -= dt) <= 0) { saca(S.items, i.id); S.monedero += i.precio; cobra(i, i.precio * (1 - comision())); emite('venta', { i, p: i.precio }); }
  }
  function avanza(s) { if (enTuto()) { guion(Math.min(s, 1)); return null; } if (S.pausa || leccion || !(s > 0)) return null; if (s > 120) return ausencia(s); while (s > 0) { const d = Math.min(.25, s); paso(d); s -= d; } return null; }
  function ausencia(seg) { // sin ti, el equipo rinde al 30 % y como mucho 8 horas
    const s = Math.min(seg, 28800), par = Math.min(S.equipo.filter(e => e.k === 'ojeador').length, S.equipo.filter(e => e.k === 'vendedor').length); let g = 0;
    for (const l of S.lotes) if (l.lider === 'tu') S.dinero += l.precio; S.lotes = []; for (const j of S.cert) j.t = Math.min(j.t0, j.t + s);
    if (par) { const ven = S.equipo.filter(e => e.k === 'vendedor'), tar = ven.reduce((a, e) => a + e.tareas, 0), med = tar > 3 ? lim(ven.reduce((a, e) => a + e.benef, 0) / tar, 0, S.stats.netoMax * .02) : 0; g = Math.floor(par * s / 15 * velEquipo() * med * .3); S.dinero += g; S.stats.ganado += g; }
    const d = Math.floor(s / DIA); S.dia += d; S.rep += d * nivel().rep * .3; if (S.nivel >= 3 && d) llenaDeals(); S.refresco = Math.max(0, S.refresco - seg); if (S.evento && (S.evento.t -= seg) <= 0) S.evento = null; S.rot = 0; if (!mirando) rota(); return { seg, g };
  }

  // ───────── Guardado ─────────
  function guarda() { S.ts = Date.now(); const extra = S.lotes.reduce((a, l) => a + (l.lider === 'tu' ? l.precio : 0), 0); return JSON.stringify({ ...S, pat: Math.round(neto()), dinero: S.dinero + extra, lotes: [] }); }
  const ent = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const itemOk = i => i && ent(i.id, 1, 1e15) && ent(i.c, 0, CR.length - 1) && ent(i.v, 0, 4) && i.est >= 0 && i.est <= 100 && i.cen >= 0 && i.cen <= 100 && i.imp >= 0 && i.az >= 0 && i.az2 >= 0 && (i.nota == null || D.NOTAS[i.nota] != null && CASAS.some(c => c.id === i.casa)) && (i.pagado == null || Number.isFinite(i.pagado));
  function carga(d, ahora = Date.now()) {
    if (!d || typeof d !== 'object' || d.v !== VERSION) throw new Error('No es una partida de esta versión.');
    d = JSON.parse(JSON.stringify(d).replace(/[<>&]/g, '')); // un código pegado no puede colar etiquetas
    const n = nuevo(); n.idioma = ''; const mez = (a, b) => { for (const k in a) { const x = b?.[k]; if (x === undefined) continue; if (typeof a[k] === 'number') { if (Number.isFinite(x)) a[k] = ['peor', 'benef', 'equipoBenef'].includes(k) ? x : Math.max(0, x); } else if (typeof a[k] === 'boolean') a[k] = !!x; else if (typeof a[k] === 'string') { if (typeof x === 'string') a[k] = x.slice(0, 40); } else if (Array.isArray(a[k])) { if (Array.isArray(x)) a[k] = x; } else if (a[k] && typeof x === 'object' && x) mez(a[k], x); } };
    mez(n, d); const todas = new Set(D.CODICE.flatMap(c => c.k)); for (const k of ['mejorNota', 'veces']) for (const [c, x] of Object.entries(d[k] || {})) if (todas.has(+c) && Number.isFinite(x)) n[k][c] = x;
    n.items = n.items.filter(i => itemOk(i) && ['inv', 'venta', 'cert', 'tienda', 'vitrina', 'equipo'].includes(i.st)); n.cert = n.cert.filter(j => j && j.t >= 0 && j.t0 > 0 && CASAS.some(c => c.id === j.casa) && n.items.some(i => i.id === j.id && i.st === 'cert')); const enC = new Set(n.cert.map(j => j.id)); n.items.forEach(i => { if (i.st === 'cert' && !enC.has(i.id) || i.st === 'venta' && !(i.precio > 0 && i.t >= 0)) i.st = 'inv'; });
    n.pagos = n.pagos.filter(p => p && itemOk(p.it) && p.p > 0 && p.t >= 0 && p.t0 > 0 && typeof p.quien === 'string'); n.codice = [...new Set(n.codice)].filter(k => todas.has(k)); n.mej = [...new Set(n.mej)].filter(k => MEJORAS.some(m => m.id === k)); n.nivel = lim(Math.floor(n.nivel), 1, 6); n.local = lim(Math.floor(n.local), 0, 4); n.estrellas = Math.floor(n.estrellas);
    n.equipo = n.equipo.filter(e => e && EQUIPO[e.k] && ent(e.rango, 0, 2) && typeof e.n === 'string' && Array.isArray(e.h) && e.t >= 0).slice(0, 10); for (const k of ['logros', 'cobrados']) n[k] = [...new Set(n[k])].filter(x => ent(x, 0, D.LOGROS.length - 1));
    if (n.prices.length !== CR.length || !n.prices.every(x => x > 0 && x < 3)) n.prices = CR.map(() => 1); if (n.hist.length !== CR.length || !n.hist.every(h => Array.isArray(h) && h.length && h.every(Number.isFinite))) n.hist = CR.map(() => [1]);
    for (const k of ['neto', 'beneficio']) n[k] = n[k].filter(Number.isFinite); if (n.neto.length !== n.beneficio.length) n.neto = n.beneficio = []; n.ofertasDia = n.ofertasDia.filter(o => o && itemOk(o.it) && o.pide > 0); n.fama = n.fama.filter(f => f && ent(f.c, 0, 71) && D.NOTAS[f.nota] != null && CASAS.some(c => c.id === f.casa)); n.ventas = n.ventas.filter(f => f && ent(f.c, 0, 71)); n.cinta = n.cinta.filter(f => f && ent(f.c, 0, 71)); n.noticias = n.noticias.filter(x => x && typeof x.t === 'string');
    n.evento = d.evento && EVENTOS[d.evento.k] && d.evento.t > 0 ? { k: d.evento.k, set: ent(d.evento.set, 0, 5) ? d.evento.set : 0, t: Math.min(300, d.evento.t) } : null; n.reglas.casa = CASAS.some(c => c.id === n.reglas.casa) ? n.reglas.casa : 'rayo'; n.lotes = []; if (d.idioma !== tr.lang) { n.noticias = []; n.equipo.forEach(e => { e.ult = ''; e.h = []; }); } n.idioma = tr.lang; n.guia = n.guia >= 99 ? 99 : 0;
    if (d.tuto === undefined) { n.tuto = n.stats.compras ? TUTO_FIN : 0; if (n.nivel > 1) n.lecciones = ['todas']; } n.tuto = Math.floor(n.tuto); n.lecciones = n.lecciones.filter(x => typeof x === 'string').slice(0, 30);
    n.anuncios = n.anuncios.filter(a => a && ent(a.k, 0, 6) && ent(a.id, 1, 1e15) && VENDEDORES[a.vt] && a.pide > 0 && a.of >= 0 && a.um > 0 && a.riesgo >= 0 && (a.it ? itemOk(a.it) : D.LOTES[a.tipo] && Array.isArray(a.its) && a.its.length > 0 && a.its.every(itemOk) && Array.isArray(a.rango) && a.rango.length === 2 && a.rango.every(Number.isFinite)));
    S = n; S.subT = 0; S.anuncios.forEach(viste); if (!Array.isArray(d.anuncios) || d.rot === undefined || enTuto() && !S.anuncios.some(a => a.guion)) rota(); const seg = (ahora - n.ts) / 1000; mirando = leccion = false; if (enTuto() || S.pausa) return null; if (seg > 120) return ausencia(seg); S.rot = Math.max(0, S.rot - Math.max(0, seg)); S.refresco = Math.max(0, S.refresco - Math.max(0, seg)); return null;
  }
  function empieza(extra = 0) { mirando = leccion = false; S = nuevo(); S.idioma = tr.lang; S.dinero += extra; llega(capFeed()); if (!S.anuncios.some(a => a.it && a.pide < 40)) llega(3); montaGuion(); noticia(tr('A new seller opens in Chollópolis. Nobody blinks.'), null); }

  const Motor = { get S() { return S; }, A, ROTA, enTuto, lado, pausa: si => { S.pausa = !!si; }, enLeccion: si => { leccion = si; }, mirar, aMano, DIA, num, red, escucha: f => oye = f, azar: f => rnd = f, avanza, paso, carga, guarda, empieza, tiene, nivel, clave, nombre, estado, enCodice, mercado, factorEv, valor, valorDe, rango, estimate, cap, usados, en, comision, neto, capFeed, espera, fase, abierto, notaTxt, porMin, costeRest, costeEquipo, precioSobre, oddsSobre, minPuja, tEquipo, velEquipo, promo, estrellasPosibles, cabe, serieHecha, base };
  root.Motor = Motor; if (typeof module !== 'undefined') module.exports = Motor;
})(typeof window !== 'undefined' ? window : globalThis);
