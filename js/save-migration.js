/* Converts saves from version 2 to version 3.
   Version 2 used Spanish field names, so this table is the only place where they remain.
   The game never writes the old format, it only reads it. */
(function (root) {
  'use strict';
  const names = list =>
    Object.fromEntries(
      list
        .trim()
        .split(/\s+/)
        .map(pair => pair.split(':')),
    );

  const STATE = names(`dinero:money monedero:wallet nivel:level mej:upgrades local:premises dia:day hora:time sig:nextId
    anuncios:listings refresco:cooldown rot:rotation pagos:payments cert:grading lotes:lots ofertasDia:dailyDeals subT:auctionTimer
    equipo:team reglas:rules cinta:trades codice:album mejorNota:bestGrade veces:timesOwned m:prices hist:priceHistory
    modaT:trendTimer evento:event evT:eventTimer noticias:news idioma:language pausa:pause neto:worthHistory
    beneficio:profitHistory muestraT:sampleTimer ventas:recentSales fama:hallOfFame logros:achievements cobrados:claimed
    estrellas:stars guia:goal tuto:tutorialStep tutoHecho:tutorialDone lecciones:lessons autoRetira:withdrawAutomatically
    silencio:muted modo:mode st:stats pat:worth`);
  const STATS =
    names(`compras:purchases ventas:sales certs:cardsGraded lotes:lotsOpened tienda:shopSales ofertas:offersAccepted
    insultos:insults evento:eventPurchases busca:searches sobres:packsOpened contratos:hires restaura:restorations
    vitrina:showcased falsas:fakesFound liquida:bundlesSold logo:logoClicks dieces:tens negros:blackSeals
    subastas:auctionsWon trasteros:storageUnits miticas:mythics netoMax:peakNetWorth mejor:bestSale peor:worstSale
    ganado:earned gastado:spent comisiones:feesPaid benef:profit certGasto:gradingSpend plantones:noShows
    equipoBenef:teamProfit`);
  const RULES = names('tope:ceiling nuevas:keepNew certMin:gradingMin casa:house');
  const CARD =
    names(`fir:signed est:condition cen:centring lado:lean imp:print az:rollLow az2:rollHigh falsa:fake de:origin
    pagado:paid nota:grade casa:house serie:serial sabe:known precio:price res:restored mal:wrongName guion:scripted val:valueThen`);
  const LISTING = names(`tipo:type vt:sellerType um:minOffer riesgo:risk pide:ask por:sellerName tit:title ganga:bargain
    rango:range antes:before guion:scripted`);
  const PAYMENT = names('quien:who falla:fails');
  const JOB = names('casa:house');
  const MEMBER = names('rango:rank benef:profit tareas:tasks fallos:mistakes ult:last');
  const NEWS = names('sube:rising');

  const HOUSE = names('rayo:bolt cubeta:dart');
  const PLACE = names('venta:listed cert:grading tienda:shop vitrina:showcase equipo:team');
  const LOT = names('lote:lot archivador:binder bolsa:bag trastero:storageUnit carta:raw');
  const SELLER = names('despistado:clueless flipado:hype estafador:scammer curador:curator');
  const SCRIPT = names('ganga:bargain estafa:scam');
  const ROLE = names('ojeador:scout vendedor:seller promotora:promoter tasadora:appraiser encargada:manager');
  const LESSON = names(
    'tienda:shop equipo:team cert:grading sobres:packs subastas:auctions ofertas:deals trast:backRoom todas:all',
  );
  const MODE = names('claro:light oscuro:dark');
  const UPGRADE =
    names(`filtros:filters lupa:magnifier estante:shelves silbato:whistle cubeta:dart rayo:bolt labia:smoothTalk
    carrito:trolley retira:autoWithdraw codice:album gangas:bargains paleta:paddle nave:storage verif:verified
    masivo:bulkReveal ala:warehouse soplon:tipsters autopuja:proxyBid linea:hotline centro:logistics caos:chaos`);

  const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const word = (table, x) => (typeof x === 'string' && Object.hasOwn(table, x) ? table[x] : x);
  const list = (x, convert) => (Array.isArray(x) ? x.map(convert) : x);
  function rename(x, table, convert) {
    if (!isObject(x)) return x;
    const out = {};
    for (const [key, value] of Object.entries(x)) out[word(table, key)] = value;
    convert?.(out);
    return out;
  }

  const card = x =>
    rename(x, CARD, i => {
      if ('st' in i) i.st = word(PLACE, i.st);
      if ('house' in i) i.house = word(HOUSE, i.house);
    });
  const listing = x =>
    rename(x, LISTING, a => {
      if ('type' in a) a.type = word(LOT, a.type);
      if ('sellerType' in a) a.sellerType = word(SELLER, a.sellerType);
      if ('scripted' in a) a.scripted = word(SCRIPT, a.scripted);
      if ('it' in a) a.it = card(a.it);
      if ('its' in a) a.its = list(a.its, card);
    });
  const job = x =>
    rename(x, JOB, j => {
      j.house = word(HOUSE, j.house);
    });
  const payment = x =>
    rename(x, PAYMENT, p => {
      p.it = card(p.it);
    });
  const member = x =>
    rename(x, MEMBER, e => {
      e.k = word(ROLE, e.k);
    });

  /** Takes a parsed version 2 save and returns it as version 3. The original is not modified. */
  function migrateSave(old) {
    return rename(old, STATE, s => {
      s.v = 3;
      s.items = list(s.items, card);
      s.listings = list(s.listings, listing);
      s.dailyDeals = list(s.dailyDeals, listing);
      s.payments = list(s.payments, payment);
      s.grading = list(s.grading, job);
      s.team = list(s.team, member);
      s.trades = list(s.trades, card);
      s.recentSales = list(s.recentSales, card);
      s.hallOfFame = list(s.hallOfFame, card);
      s.news = list(s.news, x => rename(x, NEWS));
      s.upgrades = list(s.upgrades, x => word(UPGRADE, x));
      s.lessons = list(s.lessons, x => word(LESSON, x));
      s.mode = word(MODE, s.mode);
      s.rules = rename(s.rules, RULES, r => {
        r.house = word(HOUSE, r.house);
      });
      s.stats = rename(s.stats, STATS);
      for (const key of Object.keys(s)) if (s[key] === undefined) delete s[key];
    });
  }

  root.migrateSave = migrateSave;
  if (typeof module !== 'undefined') module.exports = migrateSave;
})(typeof window !== 'undefined' ? window : globalThis);
