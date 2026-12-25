/* Tutorial guionizado de Chollópolis. Cada paso apunta a un elemento real de la pantalla.
   Los pasos con «hecho» avanzan cuando haces la acción; los demás, con el botón Siguiente. */
(function () {
  'use strict';
  const { tr } = window.I18n;
  const M = window.Motor, A = M.A, $ = i => document.getElementById(i), q = s => document.querySelector(s);
  const an = g => M.S.anuncios.find(a => a.guion === g), item = () => M.S.items.find(i => i.guion);
  const enDlg = (g) => { const a = an(g); return a && $('dlg').open && !!q(`#dlg [data-action=ofertar][data-id="${a.id}"]`); };
  const ficha = g => () => { const a = an(g); return a && q(`#feed [data-action=comprar][data-id="${a.id}"]`)?.closest('.an'); };
  const mirar = g => () => { const a = an(g); return a ? `[data-action=ver1][data-id="${a.id}"]` : null; };
  let U = null; // lo que ui.js nos presta: ver, vista, filtros

  const PASOS = [
    { v: 'mercado', t: tr('Hello, I\'m the Magpie'), d: tr('I\'ve been selling shiny things for years. I\'ll show you how to buy low, sell well and dodge your first scam. It takes two minutes.'), b: tr('Start'), antes: () => U.limpia() },
    { v: 'mercado', foco: ficha('ganga'), deja: mirar('ganga'), t: tr('This is a listing'), d: tr('Granny Connie is selling “a green critter”. People who don\'t know what they have tend to ask for little. Press “Look”.'), hecho: () => enDlg('ganga') },
    { v: 'mercado', dlg: 'ganga', vuelve: 1, foco: () => q('#dlg .ar1'), t: tr('Always read the description'), d: tr('It was her nephew\'s and it\'s a bit shiny. It\'s a Trunkmander, a rare with foil. She doesn\'t know that. You do.') },
    { v: 'mercado', dlg: 'ganga', vuelve: 1, foco: () => q('#dlg .of'), deja: () => '#dlg .of', t: tr('Offer less'), d: tr('Move the slider and send your offer. Connie is a sweetheart and will say yes. Others take offence if you push it, so be careful.'), hecho: () => !!item() },
    { v: 'mercado', foco: () => q('#nav [data-id=vender]'), t: tr('It\'s all yours'), d: tr('What you buy goes to “My cards”. Open it.'), antes: () => U.olvida('vender'), hecho: () => U.vista() === 'inventario' },
    { v: 'inventario', foco: () => item() && q(`#il [data-action=vender][data-id="${item().id}"]`)?.closest('.it'), deja: () => item() && `[data-action=vender][data-id="${item().id}"]`, t: tr('Paid, value and margin'), d: tr('Margin is what you\'d make right now. Press “Sell” to list it at value.'), antes: () => U.limpia(), hecho: () => !item() || item().st === 'venta' },
    { v: 'inventario', foco: () => q('#subnav [data-id=online]'), t: tr('Your listing is live'), d: tr('Everything you have for sale is under “Listings”.'), hecho: () => U.vista() === 'online' },
    { v: 'online', foco: () => q('#o2 .it'), t: tr('Now we wait'), d: tr('Near its value it sells soon. Pricier, maybe never. Give it a few seconds, someone is looking.'), antes: () => A.tutoComprador(), hecho: () => !item() && !M.S.pagos.some(p => p.it.guion), mudo: true },
    { v: 'online', foco: () => q('#o1 > :last-child'), deja: () => '[data-action=retirar]', t: tr('Sold'), d: tr('The money lands in your wallet and Chollópolis takes its fee. Withdraw your share.'), hecho: () => M.S.monedero <= 0 },
    { v: 'online', foco: () => q('#nav [data-id=comprar]'), t: tr('First profit made'), d: tr('Buy below value, sell at value. That\'s the whole business. Go back to “Buy”, there\'s an ugly side to see.'), antes: () => U.olvida('comprar'), hecho: () => U.vista() === 'mercado' },
    { v: 'mercado', foco: ficha('estafa'), deja: mirar('estafa'), t: tr('Too good to be true'), d: tr('A gold card for €35. My eyes light up, and that\'s why I\'m wary. Press “Look”.'), antes: () => U.limpia(), hecho: () => enDlg('estafa') },
    { v: 'mercado', dlg: 'estafa', vuelve: 10, foco: () => q('#dlg .ar1'), t: tr('This is what a scam smells like'), d: tr('Capital letters, “100% authentic” and no returns. Sell a fake and get caught, and the card comes back while your reputation drops.') },
    { v: 'mercado', dlg: 'estafa', foco: () => q('#dlg .dos'), deja: () => '#dlg .dos [data-action=cerrar]', t: tr('Let it go'), d: tr('Knowing when to say no makes money too. Press “Pass”.'), hecho: () => !$('dlg').open },
    { v: 'mercado', foco: () => q('.giro'), t: tr('The market rotates'), d: tr('Every 2 minutes it changes completely. While you have it open it waits for you to leave, so take your time.') },
    { v: 'mercado', foco: () => q('#nav [data-id=negocio]'), t: tr('Time to invest'), d: tr('Open “Business”, where upgrades are sold.'), antes: () => U.olvida('negocio'), hecho: () => U.vista() === 'mejoras' },
    { v: 'mejoras', foco: () => q('#m2 .mej'), deja: () => '[data-action=mejora][data-id=filtros]', t: tr('Your first upgrade'), d: tr('Filters tell you what each listing is worth. Without them you\'re guessing. Buy them.'), hecho: () => M.tiene('filtros') },
    { v: 'mejoras', foco: () => q('#m1 .pan'), t: tr('Your goal'), d: tr('Cash, net worth and reputation level you up. At level 2 you open a shop, hire people and grade cards.') },
    { v: 'mejoras', t: tr('You know what you need to know'), d: tr('Buy low, distrust perfect bargains and withdraw your money. When you open a new section, I\'ll drop by to explain it.'), b: tr('Get to work'), fin: true },
  ];

  // Una lección corta la primera vez que abres cada apartado
  const LECCIONES = {
    tienda: [[() => q('#t1 .pan'), tr('Your shop window'), tr('Here you sell above value with no fee, but you depend on who walks through the door.')], [() => q('[data-action=expMej]'), tr('Fill it up'), tr('This button puts up your most valuable cards. Anything on display takes no inventory slot.')]],
    equipo: [[() => q('#e1'), tr('Hire in pairs'), tr('The scout buys and the seller moves what comes in. Together they make money even when you close the game.')], [() => q('#reg-max')?.closest('.pan'), tr('Give them rules'), tr('Decide the most they can pay and what rarity to look for. Without rules, they buy very cheerfully.')]],
    cert: [[() => q('#c1'), tr('Three houses, three risks'), tr('Bolt is fast, Noble adds prestige and Dart is a lottery. You need a membership for each, under Upgrades.')], [() => q('#c5')?.closest('.pan'), tr('What\'s worth it'), tr('Send cards that are “Pristine” or better and well centred. A 10 is worth six times more; a 5, less than raw.')]],
    sobres: [[() => q('#s1'), tr('Packs'), tr('Six authentic cards in good shape. On average they return a bit less than they cost.')], [() => q('#s2')?.closest('.pan'), tr('Clear numbers'), tr('Here are the odds for each rarity. Good for filling your album.')]],
    subastas: [[() => q('#ll')?.closest('.pan'), tr('Welcome to my place'), tr('Every lot has its own clock. Pick one and see who\'s bidding.')], [() => q('#pit:not([hidden]) #lr') || q('#pit:not([hidden])'), tr('Read the table'), tr('Whoever is sweating is near their limit. If you\'re outbid, your money comes back at once.')]],
    ofertas: [[() => q('#ol'), tr('Daily deals'), tr('Four checked, authentic cards at a discount. They change every morning, so stop by daily.')]],
    trast: [[() => q('#x1'), tr('The back room'), tr('Restore a card before grading it. Stop the marker in the green zone: cleaning is safe, pressing can ruin it.')]],
  };

  let capa = null, actual = -1, sin = 0, lec = null, tras = 0;
  const activo = () => M.enTuto() || !!lec;
  const paso = () => lec ? { foco: lec.l[lec.i][0], t: lec.l[lec.i][1], d: lec.l[lec.i][2], b: lec.i + 1 < lec.l.length ? tr('Next') : tr('Got it') } : PASOS[M.S.tuto];
  function crea() {
    capa = document.createElement('div'); capa.id = 'tuto';
    capa.innerHTML = `<div class="foco"></div><section class="voz" role="dialog" aria-live="polite" aria-labelledby="tt"><div class="cara">${U.retrato}</div><div class="crece"><small id="tn"></small><h2 id="tt"></h2><p id="td"></p><div class="fila entre"><button class="txt" data-tour="salta" id="ts"></button><button class="b azul" data-tour="sigue" id="tb"></button></div></div></section>`;
  }
  function pinta() { // solo al cambiar de paso
    const p = paso(); $('tn') || document.body.append(capa);
    capa.querySelector('#tn').textContent = lec || !M.S.tuto || p.fin ? '' : tr('Step {0} of {1}', M.S.tuto, PASOS.length - 2); capa.querySelector('#tt').textContent = p.t; capa.querySelector('#td').textContent = p.d + (p.fin && !M.S.tutoHecho ? tr(' Here\'s €50 to get you started.') : '');
    const b = capa.querySelector('#tb'); b.hidden = !!p.hecho; b.textContent = p.b || tr('Next'); const s = capa.querySelector('#ts'); s.textContent = !M.S.tuto && !lec ? tr('I know how to play') : tr('Skip tutorial'); s.hidden = !!lec || !!p.fin;
    const v = capa.querySelector('.voz'); v.style.animation = 'none'; void v.offsetWidth; v.style.animation = ''; if (!p.hecho) b.focus({ preventScroll: true });
  }
  function ir(n) { A.tuto(n); actual = -1; }
  function coloca() {
    const p = paso(), padre = $('dlg').open ? $('dlg') : document.body; if (capa.parentNode !== padre) padre.append(capa);
    const el = p.foco?.(), f = capa.querySelector('.foco'), v = capa.querySelector('.voz'), W = innerWidth, H = innerHeight;
    if (!el) { f.className = 'foco nada'; f.style.cssText = ''; v.style.left = Math.max(12, (W - v.offsetWidth) / 2) + 'px'; v.style.top = Math.max(12, (H - v.offsetHeight) / 2) + 'px'; return; }
    if (tras !== actual) { tras = actual; const r = el.getBoundingClientRect(); if (r.top < 110 || r.bottom > H - 24) el.scrollIntoView({ block: r.height > H * .5 ? 'start' : 'center' }); if (r.height > H * .5 && padre === document.body) scrollBy(0, -130); }
    const r = el.getBoundingClientRect(), m = 6, x = Math.max(2, r.left - m), y = Math.max(2, r.top - m), w = Math.min(W - 2, r.right + m) - x, h = Math.min(H - 2, r.bottom + m) - y;
    f.className = 'foco'; f.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const vw = v.offsetWidth, vh = v.offsetHeight, g = 14; let X = Math.min(Math.max(12, r.left + r.width / 2 - vw / 2), W - vw - 12), Y;
    if (y + h + g + vh < H - 8) Y = y + h + g; else if (y - g - vh > 8) Y = y - g - vh; else if (x + w + g + vw < W - 8) { X = x + w + g; Y = Math.min(Math.max(12, y), H - vh - 12); } else if (x - g - vw > 8) { X = x - g - vw; Y = Math.min(Math.max(12, y), H - vh - 12); } else Y = r.top + r.height / 2 > H / 2 ? 12 : H - vh - 12;
    v.style.left = X + 'px'; v.style.top = Y + 'px';
  }
  function tic() {
    if (!activo()) { capa?.remove(); actual = -1; return; }
    if (!capa) crea(); if (lec) { if (U.vista() !== lec.v || $('dlg').open) { cierraLec(); return; } }
    else {
      const p = PASOS[M.S.tuto]; if (!p) return fin(false);
      if (p.hecho?.() && actual === M.S.tuto) { ir(M.S.tuto + 1); return tic(); }
      if (p.dlg && p.vuelve && !enDlg(p.dlg)) { if (++sin > 4) { sin = 0; ir(p.vuelve); } return; } sin = 0;
      if (actual !== M.S.tuto) { // entra en el paso: deja la pantalla como la pide el guion
        if (!p.dlg && $('dlg').open) $('dlg').close(); if (p.v !== U.vista() && !p.dlg) U.ver(p.v); p.antes?.(); if (p.hecho?.()) { ir(M.S.tuto + 1); return tic(); }
        if (M.S.tuto === 1 && !an('ganga') || M.S.tuto === 10 && !an('estafa')) { A.tutoMonta(); U.limpia(); }
      }
    }
    const k = lec ? 1000 + lec.i : M.S.tuto; if (actual !== k) { actual = k; pinta(); } coloca();
  }
  function fin(completo) { const p = A.tutoFin(completo); actual = -1; capa?.remove(); if ($('dlg').open) $('dlg').close(); U.fin(completo, p); }
  function cierraLec() { A.leccion(lec.v); lec = null; M.enLeccion(false); actual = -1; capa?.remove(); }
  function sigue() { if (lec) { if (++lec.i >= lec.l.length) cierraLec(); } else if (PASOS[M.S.tuto].fin) return fin(true); else ir(M.S.tuto + 1); tic(); }

  // Mientras hay foco, solo responde lo que el paso permite
  function permite(e) {
    const t = e.target; if (capa?.contains(t)) return true; if (lec) return false; const p = paso(), d = p.deja?.(); if (!p.hecho) return false;
    if (d) return !!t.closest?.(d); const el = p.foco?.(); return !!el && el.contains(t);
  }
  const frena = e => { if (!activo() || !capa || permite(e)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'click') { const v = capa.querySelector('.foco:not(.nada)') || capa.querySelector('.voz'); v.classList.remove('aqui'); void v.offsetWidth; v.classList.add('aqui'); } };
  for (const t of ['click', 'submit', 'change']) document.addEventListener(t, frena, true);
  document.addEventListener('pointerdown', e => { if (activo() && capa && !permite(e) && e.target.matches?.('input,select,textarea')) e.preventDefault(); }, true);
  document.addEventListener('cancel', e => { if (activo()) e.preventDefault(); }, true);
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-tour]'); if (!b) return; if (b.dataset.tour === 'sigue') sigue(); else fin(false); });
  addEventListener('scroll', () => activo() && capa?.isConnected && coloca(), { passive: true }); addEventListener('resize', () => activo() && capa?.isConnected && coloca());

  window.Tutorial = {
    inicia(u) { U = u; setInterval(tic, 100); tic(); }, activo, PASOS, LECCIONES,
    abre(v) { if (M.enTuto() || lec || !LECCIONES[v] || M.S.lecciones.includes(v) || M.S.lecciones.includes('todas')) return; setTimeout(() => { if (U.vista() === v && !$('dlg').open && !M.enTuto()) { lec = { v, i: 0, l: LECCIONES[v] }; M.enLeccion(true); actual = -1; tic(); } }, 250); },
    repite() { lec = null; M.enLeccion(false); M.pausa(false); A.tutoEmpieza(); actual = -1; tic(); },
  };
})();
