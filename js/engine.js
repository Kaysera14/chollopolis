/* Game engine: rules and economy. It never touches the DOM, so it runs in the browser and in Node. */
(function (root) {
  'use strict';
  const { tr, eur, pct, formatNumber } = root.I18n || require('./i18n.js');
  const D = root.GameData || require('./data.js');
  const migrateSave = root.migrateSave || require('./save-migration.js');
  const {
    CR,
    VARIANTS,
    RARITIES,
    HOUSES,
    MARKETS,
    SELLERS,
    LEVELS,
    UPGRADES,
    PREMISES,
    ROLES,
    RANKS,
    EVENTS,
    MISPRINTS,
    STRATEGIES,
  } = D;
  let rnd = Math.random,
    listener = () => {},
    S;
  const between = (a, b) => a + rnd() * (b - a),
    pick = a => a[Math.floor(rnd() * a.length)],
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const weightedPick = w => {
    let r = rnd() * w.reduce((a, b) => a + b, 0),
      i = 0;
    while (i < w.length - 1 && (r -= w[i]) >= 0) i++;
    return i;
  };
  const roundPrice = x => (x >= 100 ? Math.round(x) : Math.max(0.5, Math.round(x * 100) / 100));
  const emit = (t, d) => listener(t, d || {}),
    notice = m => emit('notice', { m });
  const removeById = (l, id) => {
    const k = l.findIndex(x => x.id === id);
    return k < 0 ? null : l.splice(k, 1)[0];
  };
  const num = formatNumber;

  // ───────── State ─────────
  const VERSION = 3,
    DAY_LENGTH = 480,
    ROTATION_SECONDS = 120; // the whole market changes every 2 minutes
  let background = false; // the page is hidden: business goes on, but the day waits for the player to end
  let lesson = false; // an open lesson stops time
  let viewing = false; // while the market is on screen, rotation waits
  function newState() {
    return {
      v: VERSION,
      money: 500,
      wallet: 0,
      rep: 0,
      level: 1,
      upgrades: [],
      premises: 0,
      day: 1,
      time: 0,
      nextId: 1,
      ts: Date.now(),
      items: [],
      listings: [],
      cooldown: 0,
      rotation: ROTATION_SECONDS,
      payments: [],
      grading: [],
      lots: [],
      dailyDeals: [],
      orders: [], // what collectors are asking for
      orderTimer: 45,
      served: [], // collectors who have had something from you
      wishes: [], // cards missing from the album that the player is after
      errands: { on: true, deliver: true, grade: true, buyOrders: true, buyWishes: true, max: 100 },
      auctionTimer: 0,
      team: [],
      rules: { max: 80, minR: 0, minV: 3, ceiling: 25, keepNew: false, gradingMin: 40, house: 'bolt' },
      strategy: '',
      ownRules: null,
      listing: { percent: 100, ask: true },
      keep: { one: false, graded: false, minR: 0, minV: 0 }, // 0 turns the last two off
      auto: {
        on: true, // stops it all without touching the rules
        grade: false,
        gradeMin: 100,
        house: 'bolt',
        reveal: false,
        display: false,
        sell: false,
        sellMax: 20,
        sellGraded: false,
        wait: true, // needs the market sense upgrade
        recycle: false,
      },
      autoTimer: 0,
      warnGradingCost: true,
      trades: [],
      album: [],
      bestGrade: {},
      timesOwned: {},
      prices: CR.map(() => 1),
      priceHistory: CR.map(() => [1]),
      trendTimer: 0,
      sellers: {}, // how each one has been treated, by kind and name
      alerts: [], // creatures whose price the player is waiting for
      event: null,
      eventTimer: 70,
      news: [],
      language: '',
      pause: false,
      dayOver: false,
      today: null,
      report: null,
      worthHistory: [],
      profitHistory: [],
      sampleTimer: 0,
      recentSales: [],
      hallOfFame: [],
      achievements: [],
      claimed: [],
      stars: 0,
      goal: 0,
      tutorialStep: 0,
      tutorialDone: false,
      lessons: [],
      withdrawAutomatically: true,
      muted: false,
      volume: 100,
      textSize: 100,
      contrast: false,
      mode: '',
      filterSide: 'right',
      onlyFree: true,
      // which notices pop up on their own
      notices: {
        sold: true,
        paying: true,
        shop: true,
        unsold: true,
        returned: true,
        withdrawn: true,
        grades: true,
        outbid: true,
        won: true,
        events: true,
        album: true,
        achievements: true,
        prices: true,
        orders: true,
        wishes: true,
        errands: true,
      },
      inventoryShow: 'all',
      inventorySort: 'recent',
      stats: {
        purchases: 0,
        sales: 0,
        cardsGraded: 0,
        lotsOpened: 0,
        shopSales: 0,
        offersAccepted: 0,
        insults: 0,
        eventPurchases: 0,
        searches: 0,
        packsOpened: 0,
        hires: 0,
        restorations: 0,
        showcased: 0,
        fakesFound: 0,
        fakesSpotted: 0,
        bundlesSold: 0,
        logoClicks: 0,
        tens: 0,
        blackSeals: 0,
        misprints: 0,
        orders: 0,
        auctionsWon: 0,
        storageUnits: 0,
        mythics: 0,
        peakNetWorth: 500,
        bestSale: 0,
        worstSale: 0,
        earned: 0,
        spent: 0,
        invested: 0,
        prizes: 0,
        feesPaid: 0,
        profit: 0,
        gradingSpend: 0,
        noShows: 0,
        teamProfit: 0,
      },
    };
  }

  // ───────── Values ─────────
  const has = id => S.upgrades.includes(id),
    level = () => LEVELS[S.level - 1];
  const cardKey = i => (i.ed ? 5000 : 0) + i.c * 10 + i.v;
  const name = i => CR[i.c].n + (i.v ? ` (${VARIANTS[i.v].n})` : '') + (i.ed ? tr(' [1st ed.]') : '');
  const conditionOf = x => D.CONDITIONS.find(e => x >= e[0]);
  const inAlbum = i => S.album.includes(cardKey(i));
  const eventFactor = c => {
    const e = S.event && EVENTS[S.event.k];
    return e && (e.tags.some(t => CR[c].tags.includes(t)) || (e.set && S.event.set === CR[c].set)) ? e.m : 1;
  };
  const market = i =>
    S.prices[i.c] * eventFactor(i.c) * (S.event && EVENTS[S.event.k].ed && i.ed ? EVENTS[S.event.k].m : 1);
  // Stars come from the franchises of versions up to 1.4. Whoever earned them keeps the bonus.
  const starFactor = () => 1 + 0.25 * S.stars;
  const base = i =>
    CR[i.c].base *
    VARIANTS[i.v].m *
    (i.ed ? 2.2 : 1) *
    (i.signed ? 1.8 : 1) *
    (setComplete(i) ? 1.1 : 1) *
    starFactor();
  let setMemo = {},
    memoOwner = null;
  const setComplete = i => {
    if (memoOwner !== S) {
      setMemo = {};
      memoOwner = S;
    }
    const k = CR[i.c].set + (i.ed ? 6 : 0),
      h = setMemo[k];
    if (h && h.n === S.album.length) return h.v;
    const v = D.ALBUM_SETS[k].k.every(x => S.album.includes(x));
    setMemo[k] = { n: S.album.length, v };
    return v;
  };
  // A printing error sets a floor: a bad card in an absurd capsule can beat a normal 10
  const gradeFactor = i =>
    Math.max(D.GRADE_FACTORS[i.grade] * HOUSES.find(c => c.id === i.house).m, MISPRINTS[i.misprint]?.m || 0);
  function marketValue(i, fake) {
    // a fake that has been found out is worth next to nothing
    const b = base(i) * market(i);
    if (fake) return roundPrice(b * 0.03);
    return roundPrice(
      b * (i.grade != null ? gradeFactor(i) : conditionOf(i.condition)[2] * (0.82 + (0.2 * i.centring) / 100)),
    );
  }
  const value = i => marketValue(i, i.fake && i.known);
  const range = i => {
    const v = marketValue(i);
    return [roundPrice(v * (0.8 + 0.14 * i.rollLow)), roundPrice(v * (1.06 + 0.2 * i.rollHigh))];
  };
  const capacity = () =>
    level().slots +
    (has('shelves') ? 20 : 0) +
    (has('storage') ? 40 : 0) +
    (has('warehouse') ? 100 : 0) +
    (has('logistics') ? 300 : 0);
  const usedSlots = () =>
    S.items.reduce((a, i) => a + (i.st === 'inv' || i.st === 'listed' || (i.st === 'grading' && !i.team)), 0);
  // Cards the team sent for grading are its own business: you neither see them among yours nor open them
  const submissions = () => S.grading.filter(j => !j.team);
  const itemsIn = st => S.items.filter(i => i.st === st);
  const sellingFee = () => (0.14 - level().discount / 100) * (has('bot') ? 0.75 : 1);
  const afterFee = p => p * (1 - sellingFee());
  // Everything that counts as net worth. The kiosk shows these same parts, so they always add up.
  const worthParts = () => ({
    cash: S.money,
    cards: S.items.reduce((a, i) => a + value(i), 0),
    wallet: afterFee(S.wallet),
    pending:
      S.lots.reduce((a, l) => a + (l.leader === 'you' ? l.price : 0), 0) +
      S.payments.reduce((a, p) => a + value(p.it), 0),
  });
  const netWorth = () => Object.values(worthParts()).reduce((a, x) => a + x, 0);
  // How much of the game is done. The four parts count the same, and new content only adds to them.
  function completion() {
    const parts = {
      album: [S.album.length, D.TOTAL],
      achievements: [S.achievements.length, D.ACHIEVEMENTS.length],
      upgrades: [S.upgrades.length, UPGRADES.length],
      business: [S.level - 1 + S.premises, D.LEVELS.length - 1 + PREMISES.length - 1],
    };
    const l = Object.values(parts);
    return { parts, total: l.reduce((a, [n, of]) => a + n / of, 0) / l.length };
  }
  const feedCapacity = () => 12 + level().feed,
    manualRotation = () => [...UPGRADES].reverse().find(m => m.rotate && has(m.id)),
    cooldownLength = () => manualRotation()?.rotate ?? 0;
  const phase = () => {
    const h = S.time / DAY_LENGTH;
    return h < 0.39 ? 'Morning' : h < 0.78 ? 'Afternoon' : 'Night';
  };
  // Every change of reputation has a reason, so the day summary can tell them apart
  function changeRep(x, reason) {
    const before = S.rep;
    S.rep = Math.max(0, S.rep + x);
    const t = today().rep;
    t[reason] = (t[reason] || 0) + S.rep - before;
    if (!inTutorial())
      MARKETS.forEach((m, k) => {
        if (before < m.rep && S.rep >= m.rep) openMarket(k);
      });
  }
  // A market that has just opened gets its first listings at once instead of waiting for the next rotation
  function openMarket(k) {
    if (S.listings.some(a => a.k === k)) return;
    S.listings.unshift(makeListing(k), makeListing(k));
    // while you are looking, nothing is taken away
    if (!viewing) S.listings.length = Math.min(S.listings.length, feedCapacity());
    flagBargains();
    emit('marketOpened', { m: MARKETS[k] });
  }
  const newDay = () => ({ rep: {}, start: dayStart(), best: null });
  const dayStart = () => {
    const { sales, profit, spent, teamProfit, purchases, invested, prizes } = S.stats;
    return { sales, profit, spent, teamProfit, purchases, invested, prizes, netWorth: netWorth() };
  };
  const today = () => (S.today ||= newDay());
  const isMarketOpen = k => S.rep >= MARKETS[k].rep;

  // ───────── Cards and listings ─────────
  const luck = tilt => 0.1 * (S.level - 1) + tilt;
  const rarityWeights = (tilt, minR) => RARITIES.map((r, i) => (i < minR ? 0 : r.w * (1 + luck(tilt) * 1.5) ** i));
  const PACK_TILT = 0.05,
    PACK_MIN = [0, 0, 0, 0, 1, 2]; // minimum rarity of each card in a pack
  function card(tilt = 0, minR = 0, set) {
    const t = luck(tilt),
      w = rarityWeights(tilt, minR);
    const r = weightedPick(w),
      pool = CR.filter(c => c.r === r && (set == null || c.set === set)),
      c = pick(pool),
      vs = D.variantsOf(c.id);
    const v = vs[weightedPick(vs.map(k => VARIANTS[k].w * (k ? 1 + t : 1)))],
      centring = Math.round(100 - Math.abs(between(-1, 1) + between(-1, 1)) * 24);
    return {
      id: S.nextId++,
      c: c.id,
      v,
      ed: rnd() < (c.set ? 0.05 : 0.1) ? 1 : 0,
      signed: rnd() < 0.015 ? 1 : 0,
      condition: Math.round(clamp(between(8, 66) + between(0, 38), 5, 100)),
      centring,
      lean: centring > 96 ? 0 : 1 + Math.floor(rnd() * 6),
      print: Math.round(between(35, 100)),
      rollLow: rnd(),
      rollHigh: rnd(),
      st: 'inv',
    };
  }
  function grade(i, house) {
    const potential = CR[i.c].potential,
      p = i.condition * 0.55 + i.centring * 0.2 + i.print * 0.15 + potential * 0.1 + between(-7, 7);
    if (rnd() < house.chaos) {
      const n = rnd() < (house.id === 'dart' ? 0.26 : 0.42) ? pick([9.5, 10, 10]) : pick([1, 2, 3, 5, 7]);
      return n === 10 && house.id === 'dart' && rnd() < (has('chaos') ? 0.2 : 0.1) ? 11 : n;
    }
    let n =
      p >= 87
        ? 10
        : p >= 82
          ? 9.5
          : p >= 76
            ? 9
            : p >= 68
              ? 8
              : p >= 59
                ? 7
                : p >= 50
                  ? 6
                  : p >= 41
                    ? 5
                    : p >= 33
                      ? 4
                      : p >= 25
                        ? 3
                        : p >= 17
                          ? 2
                          : 1;
    if (i.centring < 70) n = Math.min(n, 9);
    if (i.centring < 60) n = Math.min(n, 8);
    if (n === 10 && rnd() < (has('chaos') ? 0.08 : 0.04)) n = 11;
    return n;
  }
  function encapsulate(i) {
    const c = pick(HOUSES);
    i.condition = Math.max(i.condition, 45);
    i.grade = grade(i, c);
    i.house = c.id;
    i.serial = serial();
    return i;
  }
  // Dart sometimes gets the capsule wrong, and some collectors pay for that
  function misprint(i) {
    let x = rnd();
    const k = Object.keys(MISPRINTS).find(k => (x -= MISPRINTS[k].chance) < 0);
    if (!k) return;
    i.misprint = k;
    if (k === 'name' || k === 'swap') i.wrongName = (i.c + 1 + Math.floor(rnd() * (CR.length - 1))) % CR.length;
    S.stats.misprints++;
  }
  const serial = () => Math.floor(between(1e5, 1e6)).toString(36).toUpperCase().padStart(5, '0');
  // Most fakes have something wrong in plain sight. The rest only a grading house can tell.
  function makeFake(i) {
    i.fake = 1;
    if (rnd() < 0.75) i.tell = 1 + Math.floor(rnd() * (D.TELLS.length - 1));
  }

  // ───────── Sellers who remember ─────────
  // Trust goes from -5 to 5. It changes at most one good turn a day, and fades by itself.
  const sellerKey = a => `${a.sellerType}${a.ui ?? 0}`,
    trustOf = a => (a.sellerType === 'scammer' || a.scripted ? 0 : S.sellers[sellerKey(a)]?.trust || 0),
    lowersOffers = a => clamp(trustOf(a), 0, 5) * 0.02,
    takesOffers = a => a.of < 2 && trustOf(a) > -3;
  function remember(a, change, deal) {
    if (a.sellerType === 'scammer' || a.scripted) return;
    const s = (S.sellers[sellerKey(a)] ??= { trust: 0, deals: 0, day: 0 });
    if (deal) s.deals++;
    if (change > 0) {
      if (s.day === S.day) return;
      s.day = S.day;
    }
    s.trust = clamp(s.trust + change, -5, 5);
  }
  function fadeMemories() {
    for (const [k, s] of Object.entries(S.sellers)) {
      s.trust = Math.sign(s.trust) * Math.max(0, Math.abs(s.trust) - 0.2);
      if (!s.trust && !s.deals) delete S.sellers[k];
    }
  }
  const mood = t => (t >= 3 ? 'friend' : t >= 1 ? 'known' : t <= -3 ? 'enemy' : t <= -1 ? 'cold' : '');
  // How things are with whoever posts a listing, for the interface to say it
  function relation(a) {
    const s = S.sellers[sellerKey(a)],
      trust = trustOf(a),
      m = mood(trust);
    if (!s || a.sellerType === 'scammer') return null;
    const lines = D.GREETINGS[m]?.[a.sellerType];
    return {
      trust,
      mood: m,
      deals: s.deals,
      says: lines ? lines[a.id % lines.length] : '',
      ask: 1 - clamp(trust, -4, 5) * 0.015,
      offers: lowersOffers(a),
      haggles: trust > -3,
    };
  }
  // Everybody who has an opinion about the player, best first
  const contacts = () =>
    Object.keys(S.sellers)
      .map(k => {
        const [, type, ui] = k.match(/^([a-z]+)(\d+)$/),
          a = { sellerType: type, ui: +ui, id: 0, of: 0 };
        return { name: SELLERS[type].u[ui], ...relation(a) };
      })
      .sort((a, b) => b.trust - a.trust || b.deals - a.deals);

  // ───────── Collector orders ─────────
  const ORDER_HELP = 0.06; // how often a card on sale is one that somebody has asked you for
  const WISH_HELP = 0.007, // the same for the wish list, so the last cards do not depend on luck alone
    MAX_WISHES = 10;
  function wishedFor(i) {
    const k = pick(S.wishes);
    Object.assign(i, { c: Math.floor((k % 5000) / 10), v: k % 10, ed: k >= 5000 ? 1 : 0 });
  }
  const isWished = i => S.wishes.includes(cardKey(i));
  const noticeWish = (i, place) => isWished(i) && !inTutorial() && emit('wishFound', { i, place });
  const maxOrders = () => 1 + Math.ceil(S.level / 2);
  function askedFor(i) {
    const o = pick(S.orders);
    i.c = o.c;
    if (o.v || !D.variantsOf(o.c).includes(i.v)) i.v = o.v;
  }
  const orderFits = (o, i) =>
    i.c === o.c &&
    (!o.v || i.v === o.v) &&
    !(i.fake && i.known) &&
    (o.grade ? i.grade >= o.grade : i.condition >= o.condition);
  // The cards that would do, cheapest first. Showcase and grading stay out of it.
  const orderCards = o =>
    S.items
      .filter(i => ['inv', 'listed', 'shop'].includes(i.st) && orderFits(o, i))
      .sort((a, b) => value(a) - value(b));
  // One free card for each order, so nobody sells it by accident
  function orderedCards() {
    const m = new Map();
    for (const o of S.orders) {
      const i = orderCards(o).find(x => x.st === 'inv' && !m.has(x.id));
      if (i) m.set(i.id, o);
    }
    return m;
  }
  function makeOrder() {
    const low = [0, 0, 0, 1, 1, 2, 2][S.level],
      busy = S.orders.map(o => o.who),
      wants = k =>
        CR.filter(
          c =>
            c.tags.includes(D.COLLECTORS[k].tag) && c.r >= low && c.r <= S.level && !S.orders.some(o => o.c === c.id),
        );
    const who = pick(D.COLLECTORS.map((_, k) => k).filter(k => !busy.includes(k) && wants(k).length));
    if (who == null) return null;
    const l = wants(who),
      w = rarityWeights(0, low),
      c = l[weightedPick(l.map(x => w[x.r]))],
      graded = HOUSES.some(h => has(h.membership)) && rnd() < 0.5,
      minGrade = graded ? pick(S.level >= 4 ? [7, 8, 8, 9] : [7, 7, 8]) : 0,
      condition = graded ? 0 : pick([0, 64, 64]),
      v = S.level >= 4 && rnd() < 0.3 ? 1 + Math.floor(rnd() * 2) : 0,
      // what a card that just meets the request is worth, plus something for the search
      sample = { c: c.id, v, condition: Math.max(condition, 50), centring: 90 };
    if (graded) Object.assign(sample, { grade: minGrade, house: 'bolt' });
    const t = graded ? 1500 : 900;
    return {
      id: S.nextId++,
      who,
      c: c.id,
      v,
      grade: minGrade,
      condition,
      pay: roundPrice(Math.max(6, marketValue(sample) * between(1.25, 1.5) + (graded ? 35 : 0))),
      says: Math.floor(rnd() * 2),
      t,
      t0: t,
    };
  }
  function tickOrders(dt) {
    for (const o of S.orders.slice())
      if ((o.t -= dt) <= 0) {
        removeById(S.orders, o.id);
        emit('orderExpired', { o });
      }
    // they start asking once you have shown that you sell
    if (S.stats.sales < 3 || S.orders.length >= maxOrders() || (S.orderTimer -= dt) > 0) return;
    S.orderTimer = between(110, 190);
    const o = makeOrder();
    if (!o) return;
    S.orders.push(o);
    emit('orderPlaced', { o });
  }

  function makeListing(k) {
    const M = MARKETS[k],
      types = Object.keys(M.w),
      type = types[weightedPick(Object.values(M.w))],
      night = phase() === 'Night';
    const sellerType =
        k === 6
          ? 'curator'
          : ['clueless', 'normal', 'hype', 'scammer'][
              weightedPick([S.level < 2 ? 36 : 28, 42, 18, 12 * (night ? 1.8 : 1)])
            ],
      V = SELLERS[sellerType];
    const a = {
      id: S.nextId++,
      k,
      type,
      sellerType,
      ui: Math.floor(rnd() * V.u.length),
      di: Math.floor(rnd() * V.d.length),
      ti: Math.floor(rnd() * 12),
      of: 0,
      minOffer: V.minOffer + between(-0.07, 0.07),
    };
    const known = trustOf(a);
    // friends ask for less and enemies for more
    const f = between(...V.ask) * M.ask * (1 - clamp(known, -4, 5) * 0.015);
    if (type === 'raw' || type === 'slab') {
      const i = card(M.tilt, k === 6 ? 2 : 0);
      if (S.orders.length && rnd() < ORDER_HELP) askedFor(i);
      else if (S.wishes.length && rnd() < WISH_HELP) wishedFor(i);
      if (type === 'slab') encapsulate(i);
      const p = V.f * (M.fakeFactor ?? 1) * (type === 'slab' ? 0.35 : 1);
      if (rnd() < p) makeFake(i);
      a.risk = Math.round(clamp(p * 100 * between(0.75, 1.25), k === 6 ? 0 : 1, 95));
      i.origin = k;
      a.it = i;
      a.ask = Math.max(1, roundPrice((marketValue(i) / Math.sqrt(market(i))) * f));
      noticeWish(i, M.n);
    } else {
      const Lt = D.LOT_TYPES[type],
        n =
          type === 'bag'
            ? 1
            : type === 'storageUnit'
              ? Math.round(between(10, 16))
              : type === 'binder'
                ? pick([4, 6, 6, 9])
                : Math.round(between(3, 9));
      a.its = Array.from({ length: n }, (_, j) => {
        const i = card(M.tilt + (type === 'binder' ? 0.1 : 0), type === 'storageUnit' && j < 2 ? 2 : 0);
        if (type === 'bag') encapsulate(i);
        if (rnd() < 0.03) makeFake(i);
        i.origin = k;
        return i;
      });
      const v = a.its.reduce((s, i) => s + marketValue(i), 0),
        g = a.its.reduce((s, i) => s + base(i) * (i.grade ? 1 : 0.8), 0);
      a.ask = Math.max(1, roundPrice((v * 0.45 + g * 0.35 + n * 1.2) * clamp(f, 0.35, 1.7) * between(0.7, 1.1)));
      a.range = [roundPrice(v * between(0.5, 0.85)), roundPrice(v * between(1.15, 1.9))];
      a.risk = Math.round(between(2, 9));
    }
    // now and then a friend keeps something for you
    if (known >= 3 && rnd() < 0.15) {
      a.reserved = 1;
      a.ask = Math.max(1, roundPrice(a.ask * 0.85));
    }
    return addText(a);
  }
  // Listing texts are rebuilt on load, so they follow the current language
  function addText(a) {
    const V = SELLERS[a.sellerType],
      G = D.SCRIPTED[a.scripted],
      at = (l, k) => l[(k ?? 0) % l.length];
    if (G) return Object.assign(a, G);
    a.sellerName = at(V.u, a.ui);
    a.d = at(V.d, a.di);
    if (a.it) a.title = at(V.t, a.ti).replace('{c}', (a.type === 'slab' ? gradeText(a.it) + ' · ' : '') + name(a.it));
    else a.title = at(D.LOT_TYPES[a.type].t, a.ti);
    return a;
  }
  const lean = i => D.LEANS[i.centring > 96 ? 0 : typeof i.lean === 'number' ? i.lean % 7 : 1 + (i.id % 6)];
  const gradeNumber = n => (n === 11 ? tr('black 10') : tr.dec(n));
  const gradeText = i => `${HOUSES.find(c => c.id === i.house).n} ${gradeNumber(i.grade)}`;
  function randomMarket() {
    const l = MARKETS.map((_, k) => k).filter(isMarketOpen);
    return l[weightedPick(l.map(k => (k === 6 ? 0.5 : k === 0 ? 1.6 : 1)))];
  }
  function restock(n = 1) {
    for (let j = 0; j < n; j++) S.listings.unshift(makeListing(randomMarket()));
    const m = feedCapacity();
    if (S.listings.length > m) S.listings.length = m;
    flagBargains();
  }
  function rotate() {
    S.listings = [];
    S.rotation = ROTATION_SECONDS;
    restock(feedCapacity());
    if (inTutorial()) addScriptedListings();
    emit('marketRotated');
  }
  // ── Tutorial: one honest bargain and one textbook scam, always the same
  let savedMarket = null; // market set aside while the tutorial is replayed
  const TUTORIAL_DONE = 99,
    inTutorial = () => S.tutorialStep < TUTORIAL_DONE;
  function addScriptedListings() {
    S.listings = S.listings.filter(a => !a.scripted);
    const makePiece = (c, v, condition, fake, scripted) => ({
      id: S.nextId++,
      c,
      v,
      ed: 0,
      signed: 0,
      condition,
      centring: 94,
      lean: 3,
      print: 85,
      rollLow: 0.5,
      rollHigh: 0.5,
      st: 'inv',
      origin: 0,
      fake,
      scripted,
    });
    const put = (it, x) =>
      S.listings.unshift(addText({ id: S.nextId++, k: 0, type: 'raw', of: 0, minOffer: 0.3, it, ...x }));
    const e = makePiece(9, 4, 96, 1, 0);
    put(e, { scripted: 'scam', sellerType: 'scammer', risk: 78, ask: 35 });
    if (!S.items.some(i => i.scripted) && S.tutorialStep <= 3) {
      const g = makePiece(44, 1, 84, 0, 1);
      put(g, { scripted: 'bargain', sellerType: 'clueless', risk: 2, ask: roundPrice(marketValue(g) * 0.45) });
    }
    S.listings.length = Math.min(S.listings.length, feedCapacity());
  }
  function setViewing(yes) {
    viewing = yes;
    if (!yes && S.rotation <= 0) rotate();
  }
  const estimate = a => (a.it ? marketValue(a.it) : a.its.reduce((s, i) => s + marketValue(i), 0));
  function flagBargains() {
    S.listings.forEach(a => (a.bargain = 0));
    if (has('bargains'))
      S.listings
        .filter(a => a.sellerType !== 'scammer' && a.ask < estimate(a) * 0.75)
        .sort((a, b) => estimate(b) - b.ask - estimate(a) + a.ask)
        .slice(0, 1 + Math.floor(S.level / 2))
        .forEach(a => (a.bargain = 1));
  }
  function refillDeals() {
    S.dailyDeals = Array.from({ length: 4 }, (_, j) => {
      const i = card(0.25 + j * 0.12, j > 1 ? 2 : 1);
      if (j === 3) encapsulate(i);
      i.condition = Math.max(i.condition, 60);
      i.fake = 0;
      i.origin = -1;
      const v = marketValue(i);
      noticeWish(i, tr('Daily deals'));
      return { id: S.nextId++, it: i, before: roundPrice(v * 1.15), ask: roundPrice(v * between(0.58, 0.8)) };
    });
  }

  // ───────── Money ─────────
  const pay = c => {
    if (!(c >= 0) || S.money < c) return false;
    S.money -= c;
    S.stats.spent += c;
    return true;
  };
  // Money put into the business itself: it leaves your net worth for good
  const invest = c => {
    if (!pay(c)) return false;
    S.stats.invested += c;
    return true;
  };
  function recordSale(it, p) {
    // p is what you receive after fees
    const g = p - (it.paid || 0);
    S.stats.sales++;
    S.stats.earned += p;
    S.stats.profit += g;
    S.stats.bestSale = Math.max(S.stats.bestSale, g);
    S.stats.worstSale = Math.min(S.stats.worstSale, g);
    changeRep(clamp(Math.log10(p + 1) * 0.32, 0.15, 1.6), 'sales');
    if (!today().best || g > today().best.g)
      today().best = {
        c: it.c,
        v: it.v,
        ed: it.ed,
        grade: it.grade,
        house: it.house,
        p: roundPrice(p),
        g: +g.toFixed(2),
      };
    S.recentSales.unshift({ c: it.c, v: it.v, ed: it.ed, grade: it.grade, p: roundPrice(p), g: +g.toFixed(2) });
    S.recentSales.length = Math.min(S.recentSales.length, 12);
  }
  function addCard(i, paid, st = 'inv') {
    i.paid = paid;
    i.st = st;
    const k = cardKey(i);
    if (!i.fake && !S.album.includes(k)) {
      S.album.push(k);
      if (S.wishes.includes(k)) S.wishes = S.wishes.filter(x => x !== k);
      emit('newInAlbum', { i });
    }
    if (!i.fake) {
      S.timesOwned[k] = (S.timesOwned[k] || 0) + 1;
      recordGrade(i);
      if (CR[i.c].r === 5) S.stats.mythics++;
    }
    S.items.push(i);
  }
  function recordGrade(i) {
    if (i.grade == null || i.fake) return;
    const k = cardKey(i);
    S.bestGrade[k] = Math.max(S.bestGrade[k] || 0, i.grade);
  }
  const fits = (n = 1) => usedSlots() + n <= capacity();
  const saleRate = r =>
    (0.95 / 60) *
    Math.exp(-3.1 * (r - 1)) *
    (has('mega') ? 1.5 : 1) *
    (has('algo') ? 1.6 : 1) *
    (1 + 0.06 * S.level) *
    (phase() === 'Night' ? 0.75 : 1);
  const chancePerMinute = r => 1 - Math.exp(-saleRate(r) * 60);
  function exposeFake(i) {
    i.known = 1;
    S.stats.fakesFound++;
  }
  const newToAlbum = l => {
    const v = new Set();
    return l.filter(i => !inAlbum(i) && !v.has(cardKey(i)) && v.add(cardKey(i))).map(i => i.id);
  };
  const completePurchase = (a, p) => {
    S.stats.purchases++;
    if (S.event) S.stats.eventPurchases++;
    removeById(S.listings, a.id);
    if (a.it) {
      addCard(a.it, p);
      return;
    }
    const t = a.its.reduce((s, i) => s + marketValue(i), 0) || 1;
    const newCards = newToAlbum(a.its);
    a.its.forEach(i => addCard(i, roundPrice((p * marketValue(i)) / t)));
    S.stats.lotsOpened++;
    if (a.type === 'storageUnit') S.stats.storageUnits++;
    emit('lotOpened', { a, p, newCards });
  };

  const A = {
    rotateNow() {
      if (S.cooldown > 0 || !manualRotation()) return false;
      S.cooldown = cooldownLength();
      rotate();
      return true;
    },
    tutorialStep(n) {
      S.tutorialStep = n;
    },
    startTutorial() {
      savedMarket = { owner: S, listings: S.listings, rotation: S.rotation };
      S.tutorialStep = 0;
      S.lessons = [];
      S.items.forEach(i => {
        delete i.scripted;
      });
      S.payments.forEach(p => {
        delete p.it.scripted;
      });
      rotate();
    },
    setUpTutorial() {
      addScriptedListings();
    },
    tutorialBuyer() {
      const i = S.items.find(x => x.scripted === 1 && x.st === 'listed');
      if (i) {
        i.scripted = 2;
        i.t = 4;
      }
    },
    endTutorial(completed) {
      S.tutorialStep = TUTORIAL_DONE;
      S.items.forEach(i => {
        if (i.scripted) {
          delete i.scripted;
          if (i.st === 'listed') i.t = 240;
        }
      });
      const p = completed && !S.tutorialDone ? 50 : 0;
      if (completed) S.tutorialDone = true;
      S.money += p;
      S.stats.prizes += p;
      if (savedMarket?.owner === S) {
        S.listings = savedMarket.listings;
        S.rotation = savedMarket.rotation;
      } else rotate();
      savedMarket = null;
      return p;
    },
    lesson(v) {
      if (!S.lessons.includes(v)) S.lessons.push(v);
    },
    buy(id) {
      const a = S.listings.find(x => x.id === id);
      if (!a) return false;
      const n = a.its ? a.its.length : 1;
      if (!fits(n)) {
        notice(tr('Not enough room: you need {0} slots.', n));
        return false;
      }
      if (!pay(a.ask)) return false;
      remember(a, 1, true);
      completePurchase(a, a.ask);
      emit('purchase', { a });
      return true;
    },
    makeOffer(id, p) {
      const a = S.listings.find(x => x.id === id);
      if (!a || !takesOffers(a) || !(p > 0)) return null;
      p = roundPrice(Math.min(p, a.ask));
      if (p > S.money) return null;
      if (!fits(a.its ? a.its.length : 1)) {
        notice(tr("It doesn't fit in your inventory."));
        return null;
      }
      const x = p / a.ask,
        minOffer = a.scripted === 'bargain' ? 0 : a.minOffer - (has('smoothTalk') ? 0.08 : 0) - lowersOffers(a); // the tutorial granny always accepts
      if (x >= minOffer) {
        pay(p);
        S.stats.offersAccepted++;
        remember(a, 0.6, true);
        completePurchase(a, p);
        emit('purchase', { a, p });
        return 'yes';
      }
      if (x < minOffer * 0.5) {
        removeById(S.listings, id);
        S.stats.insults++;
        remember(a, -2.5);
        return 'insulted';
      }
      a.of++;
      if (x >= minOffer - 0.18 && a.of < 2) {
        a.before = a.ask;
        a.ask = roundPrice(a.ask * (minOffer + (1 - minOffer) * 0.45));
        a.minOffer = Math.min(0.98, minOffer + 0.06);
        return 'counter';
      }
      a.of = 2;
      remember(a, -0.5);
      return 'no';
    },
    // Points at what is wrong with a card. One try each: right, and a listing is reported or a card
    // of yours exposed; wrong, and the seller takes it badly.
    accuse(id, tell) {
      const a = S.listings.find(x => x.it?.id === id),
        i = a ? a.it : S.items.find(x => x.id === id && x.st === 'inv');
      if (!i || i.checked || i.known || a?.scripted) return null;
      i.checked = 1;
      if (i.fake && i.tell === tell) {
        S.stats.fakesSpotted++;
        if (a) {
          removeById(S.listings, a.id);
          changeRep(0.5, 'spotted');
        } else exposeFake(i);
        return 'right';
      }
      if (a) {
        remember(a, -1.5);
        a.of = 2;
      }
      return 'wrong';
    },
    deal(id) {
      const d = S.dailyDeals.find(x => x.id === id);
      if (!d) return false;
      if (!fits()) {
        notice(tr("It doesn't fit in your inventory."));
        return false;
      }
      if (!pay(d.ask)) return false;
      removeById(S.dailyDeals, id);
      S.stats.purchases++;
      if (S.event) S.stats.eventPurchases++;
      addCard(d.it, d.ask);
      emit('purchase', { a: d });
      return true;
    },
    listForSale(id, r = S.listing.percent / 100) {
      const i = S.items.find(x => x.id === id && x.st === 'inv');
      if (!i) return false;
      i.st = 'listed';
      delete i.byHand;
      delete i.byAssistant;
      i.price = roundPrice(value(i) * clamp(r, 0.3, 2.5));
      i.t = 240;
      emit('listed', { i });
      return true;
    },
    listAll(ids, percent = S.listing.percent) {
      let n = 0;
      for (const i of itemsIn('inv'))
        if (!(i.fake && i.known) && (!ids || ids.includes(i.id)) && A.listForSale(i.id, percent / 100)) n++;
      notice(
        n
          ? tr(
              n === 1 ? '{0} card listed at {1} of value.' : '{0} cards listed at {1} of value.',
              n,
              pct(percent / 100),
            )
          : tr('No cards match that.'),
      );
      return n;
    },
    // Asks to be told when a creature moves away from today's price, or takes it back
    toggleAlert(c, up) {
      const at = S.alerts.findIndex(a => a.c === c && a.up === up);
      if (at >= 0) S.alerts.splice(at, 1);
      else S.alerts.push({ c, up, from: S.priceHistory[c].at(-1) });
      return at < 0;
    },
    // Hands over to the assistant whatever was taken back by hand
    handOver() {
      for (const i of itemsIn('inv')) delete i.byHand;
    },
    // Known fakes leave for good: recycled for their paper, or destroyed for a little reputation
    scrapFakes(ids, how) {
      const l = itemsIn('inv').filter(i => i.fake && i.known && ids.includes(i.id));
      if (!l.length) return 0;
      const total = l.reduce((a, i) => a + value(i), 0);
      for (const i of l) removeById(S.items, i.id);
      if (how === 'destroy') {
        changeRep(l.length * 0.2, 'scrapped');
        notice(
          tr(
            l.length === 1 ? '{0} fake destroyed: +{1} reputation.' : '{0} fakes destroyed: +{1} reputation.',
            l.length,
            num(l.length * 0.2, 1),
          ),
        );
      } else {
        S.money += total;
        notice(tr(l.length === 1 ? '{0} fake recycled for {1}.' : '{0} fakes recycled for {1}.', l.length, eur(total)));
      }
      return l.length;
    },
    // New price for everything already listed. Each listing starts its time again.
    repriceAll(percent) {
      const l = itemsIn('listed');
      for (const i of l) {
        i.price = roundPrice(value(i) * clamp(percent / 100, 0.3, 2.5));
        i.t = 240;
      }
      if (l.length)
        notice(
          tr(
            l.length === 1 ? '{0} listing now at {1} of value.' : '{0} listings now at {1} of value.',
            l.length,
            pct(percent / 100),
          ),
        );
      return l.length;
    },
    cancelListing(id) {
      const i = S.items.find(x => x.id === id && x.st === 'listed');
      if (i) Object.assign(i, { st: 'inv', byHand: 1 });
      return !!i;
    },
    sellBundle(ids) {
      const l = S.items.filter(i => ids.includes(i.id) && i.st === 'inv');
      if (l.length < 3) {
        notice(tr('Pick at least 3 cards.'));
        return false;
      }
      let t = 0;
      for (const i of l) {
        const p = roundPrice(value(i) * 0.72);
        removeById(S.items, i.id);
        recordSale(i, p);
        S.money += p;
        t += p;
      }
      S.stats.bundlesSold++;
      changeRep(0.3, 'bundles');
      emit('bundleSold', { n: l.length, t });
      return true;
    },
    withdrawMoney(auto) {
      if (S.wallet <= 0) return false;
      const f = S.wallet * sellingFee(),
        g = S.wallet - f;
      S.stats.feesPaid += f;
      S.money += g;
      S.wallet = 0;
      if (!auto) emit('withdrawn', { g, f });
      return true;
    },
    showcase(id) {
      const i = S.items.find(x => x.id === id && ['inv', 'showcase'].includes(x.st));
      if (!i) return false;
      if (i.st === 'showcase') {
        if (!fits()) {
          notice(tr("It doesn't fit in your inventory."));
          return false;
        }
        i.st = 'inv';
      } else {
        if (i.fake && i.known) {
          notice(tr('A fake in the showcase, no. There are limits.'));
          return false;
        }
        i.st = 'showcase';
        S.stats.showcased++;
      }
      return true;
    },
    putOnDisplay(id) {
      const i = S.items.find(x => x.id === id && x.st === 'inv');
      if (!i || itemsIn('shop').length >= PREMISES[S.premises].h || S.level < 2) return false;
      i.st = 'shop';
      delete i.byHand;
      return true;
    },
    displayTheBest() {
      const kept = keptIds(),
        free = itemsIn('inv').filter(i => !(i.fake && i.known) && !kept.has(i.id)),
        room = PREMISES[S.premises].h - itemsIn('shop').length;
      if (room <= 0) {
        notice(tr('The shop window is already full.'));
        return 0;
      }
      if (!free.length) {
        notice(
          kept.size
            ? tr('Every free card is one you chose to keep or one you have been asked for.')
            : itemsIn('listed').length
              ? tr('No free cards: they are listed for sale. Take some down first.')
              : tr('No free cards to put in the window.'),
        );
        return 0;
      }
      return free
        .sort((a, b) => value(b) - value(a))
        .slice(0, room)
        .filter(i => A.putOnDisplay(i.id)).length;
    },
    takeOffDisplay(id) {
      if (!fits()) {
        notice(tr("It doesn't fit in your inventory."));
        return false;
      }
      const i = S.items.find(x => x.id === id && x.st === 'shop');
      if (i) Object.assign(i, { st: 'inv', byHand: 1 });
      return !!i;
    },
    upgradePremises() {
      const l = PREMISES[S.premises + 1];
      if (!l || !invest(l.c)) return false;
      S.premises++;
      emit('milestone', { m: tr('New premises: {0}', l.n) });
      return true;
    },
    deliverOrder(id, itemId) {
      const o = S.orders.find(x => x.id === id),
        i = o && orderCards(o).find(x => x.id === itemId);
      if (!i) return null;
      removeById(S.orders, id);
      if (i.fake) {
        // these people look closely
        exposeFake(i);
        i.st = 'inv';
        changeRep(-2, 'fakes');
        return 'fake';
      }
      removeById(S.items, i.id);
      S.money += o.pay;
      S.stats.orders++;
      if (!S.served.includes(o.who)) S.served.push(o.who);
      recordSale(i, o.pay);
      changeRep(o.grade ? 2 : 1, 'orders');
      emit('orderDelivered', { o, i });
      return 'done';
    },
    toggleWish(k) {
      if (S.wishes.includes(k)) S.wishes = S.wishes.filter(x => x !== k);
      else if (S.album.includes(k) || !D.ALBUM_SETS.some(x => x.k.includes(k))) return false;
      else if (S.wishes.length >= MAX_WISHES) {
        notice(tr('Your wish list is full: {0} cards at most.', MAX_WISHES));
        return false;
      } else S.wishes.push(k);
      return true;
    },
    declineOrder: id => !!removeById(S.orders, id),
    submitForGrading(id, house) {
      const i = S.items.find(x => x.id === id && (x.st === 'inv' || x.st === 'team')),
        c = HOUSES.find(x => x.id === house);
      if (!i || !c || !has(c.membership) || i.grade != null || i.known) return false;
      const p = c.fee + c.shipping;
      if (!pay(p)) return false;
      S.stats.gradingSpend += p;
      i.paid = (i.paid || 0) + p;
      const team = i.st === 'team';
      if (team) i.team = 1; // it goes back to the team stock
      delete i.byHand;
      i.st = 'grading';
      S.grading.push({ id: i.id, house, t: 0, t0: c.t * (has('insta') ? 0.5 : 1), team });
      return true;
    },
    cancelSubmission(id) {
      const j = removeById(S.grading, id),
        i = S.items.find(x => x.id === id);
      if (j && i) {
        backFromGrading(i);
        i.byHand = 1;
      }
      return !!j;
    },
    reveal(id, silent) {
      const j = S.grading.find(x => x.id === id && x.t >= x.t0),
        i = j && S.items.find(x => x.id === id);
      if (!i) return null;
      removeById(S.grading, id);
      const c = HOUSES.find(x => x.id === j.house),
        before = marketValue(i);
      backFromGrading(i);
      S.stats.cardsGraded++;
      let n;
      if (i.fake) {
        exposeFake(i);
        n = 0;
      } else {
        n = grade(i, c);
        i.grade = n;
        i.house = c.id;
        i.serial = serial();
        if (c.id === 'dart') misprint(i);
        if (n >= 10) S.stats.tens++;
        if (n === 11) S.stats.blackSeals++;
        recordGrade(i);
        S.hallOfFame.push({
          c: i.c,
          v: i.v,
          ed: i.ed,
          signed: i.signed,
          grade: n,
          house: i.house,
          serial: i.serial,
          misprint: i.misprint,
          wrongName: i.wrongName,
          valueThen: value(i),
          centring: i.centring,
          condition: i.condition,
        });
        S.hallOfFame.sort((a, b) => b.grade - a.grade || b.valueThen - a.valueThen);
        S.hallOfFame.length = Math.min(S.hallOfFame.length, 24);
        changeRep(n >= 10 ? 2 : 0.4, 'grades');
      }
      const d = { i, n, house: c, before, valueThen: value(i), silent, team: j.team };
      emit('graded', d);
      return d;
    },
    revealAll() {
      const ready = submissions().filter(j => j.t >= j.t0),
        cost = ready.length * revealPrice();
      if (!ready.length || !invest(cost)) return null;
      S.stats.gradingSpend += cost;
      return { cost, grades: ready.map(j => A.reveal(j.id, true)) };
    },
    crack(id) {
      const i = S.items.find(x => x.id === id && x.st === 'inv' && x.grade != null);
      if (!i || !has('recert')) return false;
      delete i.grade;
      delete i.house;
      delete i.wrongName;
      delete i.misprint;
      if (rnd() < 0.08) {
        i.condition = Math.max(5, i.condition - 15);
        notice(tr('You scuffed the card opening the capsule.'));
      } else notice(tr('{0} is raw again.', name(i)));
      return true;
    },
    // With the kit it takes one press, but the result is never a perfect one
    restoreWithKit(id, mode) {
      return has('restoreKit') ? A.restore(id, mode, 1) : null;
    },
    restore(id, mode, score) {
      // score comes from the minigame: 0 miss, 1 good, 2 perfect
      const i = S.items.find(x => x.id === id && x.st === 'inv');
      if (!i || i.grade != null || S.level < 3 || (i.restored || 0) >= 30) return null;
      const c = restoreCost(i, mode);
      if (!pay(c)) return null;
      i.paid = (i.paid || 0) + c;
      const g = { clean: [1, 4, 7], press: [-14, 8, 14], polish: [-6, 6, 11] }[mode][score],
        q = Math.min(g, 30 - (i.restored || 0));
      if (mode === 'polish') i.print = clamp(i.print + q * 2, 5, 100);
      else i.condition = clamp(i.condition + q, 3, 100);
      i.restored = Math.min(30, (i.restored || 0) + Math.max(3, q));
      if (score) S.stats.restorations++;
      return q;
    },
    bidOn(id, p) {
      const l = S.lots.find(x => x.id === id);
      if (!l || l.leader === 'you') return false;
      const m = minBid(l);
      p = p ? roundPrice(p) : m;
      if (p < m) {
        notice(tr('The minimum bid is {0}.', eur(m)));
        return false;
      }
      if (!fits()) {
        notice(tr('Make room in your inventory before bidding.'));
        return false;
      }
      if (S.money < p) return false;
      S.money -= p;
      const jump = p >= m * 1.25;
      placeBid(l, 'you', p);
      if (jump) for (const b of l.rivals) if (b.st !== 'out' && rnd() < 0.4) b.st = 'out';
      l.says = pick(
        jump
          ? [tr('Quite a jump. Someone gulped.'), tr("That wasn't a bid, that was a door slam.")]
          : [
              tr("You're winning. For now. I wouldn't sit down."),
              tr('Pretty money. Shiny. Keep going.'),
              tr('The table is watching you. So am I.'),
            ],
      );
      emit('bidPlaced', { l });
      return true;
    },
    buyOutLot(id) {
      const l = S.lots.find(x => x.id === id);
      if (!l) return false;
      if (!fits()) {
        notice(tr("It doesn't fit in your inventory."));
        return false;
      }
      const held = l.leader === 'you' ? l.price : 0;
      if (S.money + held < l.buyout) return false;
      S.money += held;
      l.leader = null;
      pay(l.buyout);
      removeById(S.lots, id);
      winLot(l, l.buyout);
      return true;
    },
    ceiling(id, p) {
      const l = S.lots.find(x => x.id === id);
      if (l && has('proxyBid')) l.ceiling = p > 0 ? p : 0;
    },
    pack(set) {
      const p = packPrice(set);
      if (!fits(6)) {
        notice(tr('You need 6 free slots.'));
        return null;
      }
      if (!pay(p)) return null;
      const l = PACK_MIN.map((_, j) => {
        const i = card(PACK_TILT, PACK_MIN[j], set);
        i.condition = Math.max(i.condition, Math.round(between(66, 99)));
        if (j === 5 && !i.v) i.v = rnd() < 0.6 ? 1 : 2;
        i.fake = 0;
        i.origin = -2;
        return i;
      });
      const newCards = newToAlbum(l),
        t = l.reduce((a, i) => a + marketValue(i), 0);
      l.forEach(i => addCard(i, roundPrice((p * marketValue(i)) / t)));
      S.stats.packsOpened++;
      emit('packOpened', { l, p, set, newCards });
      return l;
    },
    hire(k) {
      const e = ROLES[k];
      if (!e || S.team.length >= level().team || !invest(hireCost(k))) return false;
      const takenNames = S.team.map(x => x.n);
      S.team.push({
        id: S.nextId++,
        k,
        n: pick(D.STAFF_NAMES.filter(n => !takenNames.includes(n))) || 'Alex',
        rank: 0,
        t: 0,
        profit: 0,
        tasks: 0,
        mistakes: 0,
        last: tr('Just clocked in.'),
        h: [],
      });
      S.stats.hires++;
      emit('milestone', { m: tr('You hired {0}', S.team.at(-1).n) });
      return true;
    },
    train(id) {
      const e = S.team.find(x => x.id === id);
      if (!e || !RANKS[e.rank + 1] || !invest(RANKS[e.rank + 1].c)) return false;
      e.rank++;
      emit('milestone', { m: tr('{0} is now a {1}', e.n, RANKS[e.rank].n.toLowerCase()) });
      return true;
    },
    dismiss(id) {
      return !!removeById(S.team, id);
    },
    // A strategy fills in the rules and locks them. Your own rules come back afterwards.
    useStrategy(k) {
      if (!STRATEGIES[k]) return false;
      if (!S.strategy) S.ownRules = { ...S.rules };
      S.strategy = k;
      Object.assign(S.rules, STRATEGIES[k].rules);
      return true;
    },
    useOwnRules() {
      if (!S.strategy) return false;
      S.strategy = '';
      Object.assign(S.rules, S.ownRules);
      S.ownRules = null;
      return true;
    },
    nextDay() {
      if (!S.report) return false;
      S.report = null;
      S.dayOver = false;
      return true;
    },
    rescue(id) {
      const i = S.items.find(x => x.id === id && x.st === 'team');
      if (!i) return false;
      if (!fits()) {
        notice(tr("It doesn't fit in your inventory."));
        return false;
      }
      i.st = 'inv';
      return true;
    },
    buyUpgrade(id) {
      const m = UPGRADES.find(x => x.id === id);
      if (!m || has(id) || S.level < m.lv || S.rep < m.rep || !invest(m.c)) return false;
      S.upgrades.push(id);
      flagBargains();
      if (id === 'paddle') {
        S.auctionTimer = 0;
      }
      emit('milestone', { m: tr('Upgrade ready: {0}', m.n) });
      return true;
    },
    levelUp() {
      const n = LEVELS[S.level];
      if (!n || S.rep < n.r || netWorth() < n.netWorth || !invest(n.c)) return false;
      S.level++;
      if (S.level === 3) refillDeals();
      emit('levelUp', { n });
      return true;
    },
    claimAchievement(k) {
      const l = D.ACHIEVEMENTS[k];
      if (!l || !S.achievements.includes(k) || S.claimed.includes(k)) return 0;
      S.claimed.push(k);
      S.money += l.eur;
      S.stats.prizes += l.eur;
      emit('achievementClaimed', { l });
      return l.eur;
    },
    claimAllAchievements() {
      let t = 0,
        n = 0;
      for (const k of S.achievements) {
        const e = A.claimAchievement(k);
        if (e) {
          t += e;
          n++;
        }
      }
      if (n)
        notice(
          tr(n === 1 ? 'You collect {0} from {1} achievement.' : 'You collect {0} from {1} achievements.', eur(t), n),
        );
    },
  };
  // While paused nothing can be bought, sold or started. Planning how the team works is fine.
  const ALWAYS = [
    'tutorialStep',
    'startTutorial',
    'setUpTutorial',
    'tutorialBuyer',
    'endTutorial',
    'lesson',
    'nextDay',
    'useStrategy',
    'useOwnRules',
    'toggleAlert',
    'toggleWish',
  ];
  for (const [k, f] of Object.entries(A))
    if (!ALWAYS.includes(k))
      A[k] = (...x) => {
        if (!S.pause) return f(...x);
        emit('blocked');
        return false;
      };
  const restoreCost = (i, m) => roundPrice(Math.max(2, marketValue(i) * { clean: 0.03, press: 0.06, polish: 0.05 }[m]));
  // Opening capsules one by one is free. All at once costs money until the upgrades bring it down to nothing.
  const revealPrice = () => (has('bulkReveal') ? 0 : has('openingTable') ? 2 : has('letterOpener') ? 4 : 6);
  const hireCost = k => Math.round((ROLES[k].c * 1.6 ** S.team.length) / 100) * 100;
  // Average value of a pack card: rarity, finish, edition, signature and condition (always 66 to 99)
  function packAverage(set, min, shine) {
    const w = rarityWeights(PACK_TILT, min),
      T = w.reduce((a, b) => a + b),
      k = 1 + luck(PACK_TILT);
    const extra = (1 + 1.2 * (set ? 0.05 : 0.1)) * 1.012 * 1.17;
    return (
      w.reduce((total, x, r) => {
        const cs = CR.filter(c => c.set === set && c.r === r),
          vs = D.variantsOf(cs[0].id),
          pv = vs.map(v => VARIANTS[v].w * (v ? k : 1)),
          pT = pv.reduce((a, b) => a + b);
        const finishFactor = vs.reduce(
          (a, v, i) => a + (pv[i] / pT) * (v || !shine ? VARIANTS[v].m : 0.6 * VARIANTS[1].m + 0.4 * VARIANTS[2].m),
          0,
        );
        return (
          total +
          ((x / T) * finishFactor * cs.reduce((a, c) => a + c.base * S.prices[c.id] * eventFactor(c.id), 0)) / cs.length
        );
      }, 0) * extra
    );
  }
  const packPrice = set =>
    roundPrice(PACK_MIN.reduce((t, min, j) => t + packAverage(set, min, j === 5), 0) * 1.08 * starFactor());
  const packOdds = () =>
    [0, 1, 2].map(min => {
      const w = rarityWeights(PACK_TILT, min),
        T = w.reduce((a, b) => a + b);
      return w.map(x => x / T);
    });

  // ───────── Auctions ─────────
  const minBid = l => (l.bids.length ? roundPrice(l.price * 1.06 + 1) : l.price);
  function placeBid(l, who, p) {
    l.price = p;
    l.leader = who;
    l.bids.unshift({ q: who, p });
    l.bids.length = Math.min(l.bids.length, 14);
    l.n = (l.n || 0) + 1;
    l.t = Math.max(l.t, 6);
    for (const b of l.rivals)
      if (b.st !== 'out')
        b.st = b.max < p * 1.06 + 1 && b.n !== who ? 'out' : b.max < p * 1.35 ? 'sweating' : 'lurking';
  }
  function makeAuction() {
    const i = card(0.3 + S.level * 0.05, 1);
    if (rnd() < 0.35) encapsulate(i);
    if (rnd() < (i.grade ? 0.01 : 0.05)) makeFake(i);
    i.origin = -3;
    noticeWish(i, tr('The Magpie'));
    const v = marketValue(i),
      bazaar = S.event && EVENTS[S.event.k].magpie,
      n = Math.round(between(2, bazaar ? 3 : 5.4));
    const rivalNames = D.RIVALS.slice()
      .sort(() => rnd() - 0.5)
      .slice(0, n);
    return {
      id: S.nextId++,
      it: i,
      valueThen: v,
      price: roundPrice(v * between(0.15, 0.35)),
      leader: null,
      bids: [],
      t: between(24, 48),
      rivals: rivalNames.map(x => ({ n: x, max: v * between(0.35, bazaar ? 0.85 : 1.08), st: 'lurking' })),
      buyout: roundPrice(v * 1.3),
      ceiling: 0,
      watching: Math.round(between(5, 60)),
      says: pick([
        tr('Fresh goods. Step up, paddles ready.'),
        tr('I found this one. More or less.'),
        tr("Look at it shine. I haven't blinked since Tuesday."),
      ]),
      suspicious: i.fake ? rnd() < 0.8 : rnd() < 0.06,
    };
  }
  function winLot(l, p) {
    S.stats.auctionsWon++;
    S.stats.spent += l.leader === 'you' ? p : 0;
    changeRep(1, 'auctions');
    addCard(l.it, p);
    emit('auctionWon', { l, p });
  }
  function auctions(dt) {
    if (!has('paddle')) return;
    const max = S.event && EVENTS[S.event.k].magpie ? 8 : 5;
    if ((S.auctionTimer -= dt) <= 0 && S.lots.length < max) {
      S.lots.push(makeAuction());
      S.auctionTimer = max > 5 ? 4 : 9;
    }
    for (const l of S.lots.slice()) {
      l.t -= dt;
      const active = l.rivals.filter(b => b.st !== 'out' && b.n !== l.leader && b.max >= minBid(l));
      if (active.length && rnd() < dt * (l.t < 8 ? 0.55 : 0.16) * Math.sqrt(active.length)) {
        const wasLeading = l.leader === 'you',
          refund = l.price,
          b = pick(active);
        if (wasLeading) S.money += refund;
        placeBid(l, b.n, minBid(l));
        if (wasLeading) {
          l.says = pick([
            tr('{0} stepped on your tail feathers.', b.n),
            tr('Ouch. I felt that from here.'),
            tr('Outbid. What a pity.'),
          ]);
          if (l.ceiling >= minBid(l) && S.money >= minBid(l)) {
            const m = minBid(l);
            S.money -= m;
            placeBid(l, 'you', m);
          } else emit('outbid', { l, b });
        } else if (l.ceiling >= minBid(l) && l.t < 10 && fits() && S.money >= minBid(l)) {
          const m = minBid(l);
          S.money -= m;
          placeBid(l, 'you', m);
        }
      } else if (
        l.ceiling &&
        l.leader !== 'you' &&
        l.t < 5 &&
        l.ceiling >= minBid(l) &&
        fits() &&
        S.money >= minBid(l)
      ) {
        const m = minBid(l);
        S.money -= m;
        placeBid(l, 'you', m);
      }
      if (l.t <= 0) {
        removeById(S.lots, l.id);
        if (l.leader === 'you') winLot(l, l.price);
      }
    }
  }

  // ───────── Team ─────────
  const logTask = (e, txt, gain = 0, mistake) => {
    e.tasks++;
    e.last = txt;
    e.profit += gain;
    if (mistake) e.mistakes++;
    e.h.unshift(txt);
    e.h.length = Math.min(e.h.length, 6);
  };
  const teamSpeed = () => 1 + S.team.filter(e => e.k === 'manager').reduce((a, e) => a + 0.2 + e.rank * 0.12, 0);
  const promo = () => S.team.filter(e => e.k === 'promoter').reduce((a, e) => a + 0.25 + e.rank * 0.25, 0);
  const trades = (i, m) => {
    S.trades.unshift({ c: i.c, v: i.v, ed: i.ed, grade: i.grade, m });
    S.trades.length = Math.min(S.trades.length, 14);
  };
  function backFromGrading(i) {
    i.st = i.team ? 'team' : 'inv';
    delete i.team;
  }
  // What the player wants to hold on to. Selling in bulk and filling the window leave these alone.
  function keptIds() {
    const { one, graded, minR, minV } = S.keep,
      free = itemsIn('inv').filter(i => !(i.fake && i.known)),
      kept = new Set(
        free
          .filter(i => (graded && i.grade != null) || (minR && CR[i.c].r >= minR) || (minV && value(i) >= minV))
          .map(i => i.id),
      );
    if (one) {
      const have = new Set(itemsIn('showcase').map(cardKey));
      for (const i of free.sort((a, b) => value(b) - value(a)))
        if (!have.has(cardKey(i))) {
          have.add(cardKey(i));
          kept.add(i.id);
        }
    }
    for (const id of orderedCards().keys()) kept.add(id);
    return kept;
  }
  const toList = i => (S.auto.sell && value(i) <= S.auto.sellMax) || (S.auto.sellGraded && i.grade != null);
  // Market sense: prices drift back to normal, so a card that is down is worth keeping for a while.
  // Not when the inventory is filling up, because then it is in the way of better ones.
  const WAIT_BELOW = 0.92;
  const waits = i => has('marketSense') && S.auto.wait && usedSlots() < capacity() * 0.85 && market(i) < WAIT_BELOW;
  const assisting = () => has('autopilot') && S.auto.on;
  const autoOn = k => assisting() && S.auto[k];
  // The inventory assistant. Cards taken back by hand (i.byHand) are left alone until they are used again.
  function runAssistant() {
    if (!assisting()) return;
    const { gradeMin, house, sellMax } = S.auto,
      free = () => itemsIn('inv').filter(i => !i.byHand && !(i.fake && i.known));
    if (S.auto.recycle)
      for (const i of itemsIn('inv').filter(x => x.fake && x.known)) {
        S.money += value(i);
        removeById(S.items, i.id);
      }
    if (S.auto.reveal) for (const j of submissions().filter(x => x.t >= x.t0)) A.reveal(j.id, true);
    const c = HOUSES.find(x => x.id === house);
    const forGrading = i => S.auto.grade && has(c.membership) && i.grade == null && value(i) >= gradeMin;
    for (const i of free()
      .filter(forGrading)
      .sort((a, b) => value(b) - value(a)))
      // one grading never takes more than a quarter of the cash
      if (c.fee + c.shipping <= S.money / 4) A.submitForGrading(i.id, house);
    // the ones still waiting for cash stay put: neither displayed nor sold
    const kept = keptIds(),
      loose = free().filter(i => !kept.has(i.id) && !forGrading(i) && !waits(i));
    // what went up since it was listed would be sold for less than it is worth now
    if (has('marketSense') && S.auto.wait && (S.auto.sell || S.auto.sellGraded))
      for (const i of itemsIn('listed')) {
        const p = roundPrice((value(i) * S.listing.percent) / 100);
        if (i.byAssistant && i.price < p * 0.95) i.price = p;
      }
    if (S.auto.display)
      loose
        .filter(i => !(S.auto.sell && value(i) <= sellMax)) // the cheap ones would only take up room
        .sort((a, b) => value(b) - value(a))
        .slice(0, Math.max(0, PREMISES[S.premises].h - itemsIn('shop').length))
        .forEach(i => A.putOnDisplay(i.id));
    for (const i of loose) if (i.st === 'inv' && toList(i) && A.listForSale(i.id)) i.byAssistant = 1;
  }
  // The errand runner: delivers orders, gets cards graded for them and buys what is wanted.
  // It never spends more than a quarter of the cash at once, nor touches a listing that looks risky.
  const MAX_RISK = 15;
  const wantsCard = (o, i) => i.c === o.c && (!o.v || i.v === o.v) && !(i.fake && i.known);
  const errandHouse = () =>
    [S.auto.house, 'noble', 'bolt', 'dart'].map(id => HOUSES.find(h => h.id === id)).find(h => h && has(h.membership));
  function runErrands() {
    const R = S.errands;
    if (!has('errands') || !R.on) return;
    const house = errandHouse(),
      fee = house ? house.fee + house.shipping : 0;
    for (const j of submissions().filter(x => x.t >= x.t0)) {
      const i = S.items.find(x => x.id === j.id);
      if (!i?.errand) continue;
      delete i.errand;
      A.reveal(j.id, true);
    }
    for (const o of S.orders.slice()) {
      // in the shop or listed it is already busy, and worth more than they pay it is a bad deal
      const ready = orderCards(o).find(i => i.st === 'inv');
      if (ready) {
        if (R.deliver && value(ready) <= o.pay) A.deliverOrder(o.id, ready.id);
        continue;
      }
      if (S.items.some(i => i.st === 'grading' && !i.team && wantsCard(o, i))) continue;
      if (o.grade && R.grade && house && fee <= S.money / 4 && o.t > house.t + 10) {
        const raw = itemsIn('inv')
          .filter(i => wantsCard(o, i) && i.grade == null && !i.byHand && i.condition >= 70 && i.centring >= 60)
          .sort((a, b) => b.condition - a.condition)[0];
        if (raw && value(raw) + fee <= o.pay && A.submitForGrading(raw.id, house.id)) {
          raw.errand = 1;
          continue;
        }
      }
      if (!R.buyOrders || !fits()) continue;
      const found = S.listings
        .filter(
          a =>
            a.it &&
            a.risk <= MAX_RISK &&
            a.ask <= S.money / 4 &&
            (orderFits(o, a.it)
              ? a.ask <= o.pay * 0.95
              : o.grade &&
                R.grade &&
                house &&
                wantsCard(o, a.it) &&
                a.it.grade == null &&
                a.it.condition >= 80 &&
                a.it.centring >= 70 &&
                a.ask + fee <= o.pay * 0.7),
        )
        .sort((a, b) => a.ask - b.ask)[0];
      if (found && A.buy(found.id)) emit('errandBought', { i: found.it, p: found.ask });
    }
    if (!R.buyWishes) return;
    const good = (i, ask) => isWished(i) && ask <= (marketValue(i) * R.max) / 100 && ask <= S.money / 4 && fits();
    for (const a of S.listings.slice())
      if (a.it && a.risk <= MAX_RISK && good(a.it, a.ask) && A.buy(a.id)) emit('errandBought', { i: a.it, p: a.ask });
    for (const d of S.dailyDeals.slice())
      if (good(d.it, d.ask) && A.deal(d.id)) emit('errandBought', { i: d.it, p: d.ask });
  }
  // Why the assistant leaves a free card alone, in words. Nothing while it is off or about to act.
  function assistantReason(i, isKept = keptIds().has(i.id)) {
    const a = S.auto;
    if (!assisting() || i.st !== 'inv' || !['grade', 'display', 'sell', 'sellGraded', 'recycle'].some(k => a[k]))
      return '';
    if (i.fake && i.known) return a.recycle ? '' : tr('It is a fake, and recycling them is turned off.');
    if (i.byHand) return tr('You took it back by hand, so the assistant leaves it to you.');
    const c = HOUSES.find(x => x.id === a.house),
      fee = c.fee + c.shipping,
      v = value(i);
    if (a.grade && i.grade == null && v >= a.gradeMin) {
      if (!has(c.membership)) return tr('It should be graded, but you have no account with {0}.', c.n);
      return fee <= S.money / 4
        ? ''
        : tr('Waiting to be graded: the fee is {0} and you need {1} in cash.', eur(fee), eur(fee * 4));
    }
    if (!a.sell && !a.display && !a.sellGraded)
      return a.grade ? tr('It is not worth grading by your rules, and nothing else is on.') : '';
    const order = isKept && orderedCards().get(i.id);
    if (order) return tr('{0} has asked you for it.', D.COLLECTORS[order.who].n);
    if (isKept) return tr('It is one of those you chose to keep.');
    if (waits(i) && (a.display || toList(i)))
      return eventFactor(i.c) < 1
        ? tr('{0} is pushing its price down. It waits for it to pass.', EVENTS[S.event.k].n)
        : tr('It is at {0} of its usual price. It waits for it to recover.', pct(market(i)));
    if (toList(i)) return '';
    if (!a.display)
      return a.sell
        ? tr('It is worth more than the {0} you list up to.', eur(a.sellMax))
        : tr('You only list graded cards.');
    if (itemsIn('shop').length < PREMISES[S.premises].h) return '';
    return a.sell
      ? tr('The shop window is full, and it is worth more than the {0} you list up to.', eur(a.sellMax))
      : tr('The shop window is full.');
  }
  // The same, for a whole rule
  function assistantRuleReason(k) {
    const a = S.auto;
    if (!a.on || !a[k]) return '';
    if (k === 'grade') {
      const c = HOUSES.find(x => x.id === a.house),
        fee = c.fee + c.shipping;
      if (!has(c.membership)) return tr('You have no account with {0}.', c.n);
      if (fee > S.money / 4) return tr('The fee is {0} and you need {1} in cash.', eur(fee), eur(fee * 4));
    }
    if (k === 'display' && itemsIn('shop').length >= PREMISES[S.premises].h) return tr('The shop window is full.');
    return '';
  }
  // What someone in the team brings, in figures, so training can be compared before paying for it
  function workerStats(k, rank) {
    const R = RANKS[rank],
      hasManager = S.team.some(x => x.k === 'manager');
    if (k === 'manager')
      return [
        [tr('Speed of the whole team'), '+' + pct(0.2 + rank * 0.12)],
        [tr('Mistakes of the whole team'), tr('halved')],
      ];
    const every = [tr('One task every'), tr('{0}s', Math.round((ROLES[k].t * R.v) / teamSpeed()))];
    if (k === 'promoter')
      return [
        [tr('Visitors to your shop'), '+' + pct(0.25 + rank * 0.25)],
        [tr('Reputation per video'), '+' + num(0.6 + rank * 0.6, 1)],
        every,
      ];
    if (k === 'appraiser') return [every];
    return [
      every,
      ...(k === 'scout'
        ? [
            [tr('Cards looked at each time'), 4 + rank * 3],
            [tr('Room it adds to the stock'), 12],
          ]
        : []),
      [tr('Mistakes'), pct(R.e * (hasManager ? 0.5 : 1), 1)],
    ];
  }
  // How several of the same role add up
  const roleStacking = k =>
    ({
      manager: tr('The speed of several managers adds up. Mistakes are halved only once, however many there are.'),
      promoter: tr('The visitors of several promoters add up, and so does the reputation.'),
      scout: tr('Each scout works on their own and adds room to the stock.'),
      seller: tr('Each seller works on their own: two sell twice as much, if there is stock.'),
      appraiser: tr('Each appraiser works on their own.'),
    })[k];
  const teamRoom = () => 12 * Math.max(1, S.team.filter(x => x.k === 'scout').length);
  const teamHouse = () => (has(S.rules.house) ? S.rules.house : HOUSES.find(c => has(c.membership))?.id);
  const worthGrading = i => i.grade == null && !i.known && i.condition >= 66 && marketValue(i) >= S.rules.gradingMin;
  function work(e) {
    const R = RANKS[e.rank],
      hasManager = S.team.some(x => x.k === 'manager'),
      fails = rnd() < R.e * (hasManager ? 0.5 : 1),
      G = S.rules;
    if (e.k === 'scout') {
      if (itemsIn('team').length >= teamRoom()) return logTask(e, tr('The team stock is full.'));
      let best;
      for (let j = 0; j < 4 + e.rank * 3; j++) {
        const i = card(0.15 + e.rank * 0.15),
          p = roundPrice(marketValue(i) * between(0.45, 1.2));
        if (CR[i.c].r < G.minR || p < G.minV || p > (S.money * G.ceiling) / 100 || p > (marketValue(i) * G.max) / 100)
          continue;
        const g = marketValue(i) - p,
          isNew = G.keepNew && !inAlbum(i);
        if (!best || isNew > best.isNew || (isNew === best.isNew && g > best.g)) best = { i, p, g, isNew };
      }
      if (!best) return logTask(e, tr('Nothing that fits your rules.'));
      const { i, p } = best;
      pay(p);
      if (fails) makeFake(i);
      i.origin = -4;
      addCard(i, p, 'team');
      trades(i, 'in');
      logTask(e, tr('Bought {0} for {1}.', name(i), eur(p)));
    } else if (e.k === 'seller') {
      // what the appraiser would grade waits for it, unless the stock is filling up
      const stock = itemsIn('team'),
        waits = S.team.some(x => x.k === 'appraiser') && teamHouse() && stock.length < teamRoom() * 0.75,
        i = stock.filter(x => !(waits && worthGrading(x))).sort((a, b) => value(b) - value(a))[0];
      if (!i) return logTask(e, tr('No stock to sell.'));
      removeById(S.items, i.id);
      if (i.fake && rnd() < 0.5) {
        changeRep(-1, 'fakes');
        S.stats.fakesFound++;
        return logTask(e, tr('{0} was returned: it was fake.', name(i)), -(i.paid || 0), 1);
      }
      const p = roundPrice(marketValue(i) * between(0.95, 1.12) * (fails ? 0.6 : 1) * (1 - sellingFee())),
        g = p - i.paid;
      recordSale(i, p);
      S.money += p;
      S.stats.teamProfit += g;
      trades(i, 'out');
      logTask(e, tr('Sold {0} for {1}.', name(i), eur(p)), g, fails);
    } else if (e.k === 'promoter') {
      const r = +(0.6 + e.rank * 0.6).toFixed(1);
      changeRep(r, 'promoter');
      logTask(e, tr('A decent video: +{0} reputation.', num(r)));
    } else if (e.k === 'manager')
      logTask(
        e,
        pick([
          tr('Hands out coffee and looks.'),
          tr('Reshuffles the shifts.'),
          tr('A meeting of exactly four minutes.'),
        ]),
      );
    else {
      const ready = S.grading.find(j => j.team && j.t >= j.t0);
      if (ready) {
        const d = A.reveal(ready.id, true);
        if (!d.n) {
          // a fake is no use to the team: recycled for its paper
          const p = value(d.i);
          removeById(S.items, d.i.id);
          S.money += p;
          S.stats.teamProfit += p - d.i.paid;
        }
        return logTask(
          e,
          d.n ? tr('Opened {0}: grade {1}.', name(d.i), gradeNumber(d.n)) : tr('{0} was fake.', name(d.i)),
          d.valueThen - d.before,
        );
      }
      const i = itemsIn('team')
        .filter(worthGrading)
        .sort((a, b) => marketValue(b) - marketValue(a))[0];
      if (!i || !A.submitForGrading(i.id, teamHouse())) return logTask(e, tr('Sees nothing worth a capsule.'));
      logTask(e, tr('Sent {0} for grading.', name(i)));
    }
  }

  // ───────── Time ─────────
  function serveBuyers(dt) {
    for (const i of itemsIn('listed')) {
      if ((i.t -= dt) <= 0) {
        i.st = 'inv';
        if (!assisting() || !toList(i)) emit('unsold', { i });
        continue;
      }
      if (rnd() < 1 - Math.exp(-saleRate(i.price / value(i)) * dt)) {
        const x = rnd(),
          noShow = has('verified') ? 0.03 : 0.1,
          who = pick([...SELLERS.normal.u, ...SELLERS.hype.u]);
        i.st = 'paying';
        removeById(S.items, i.id);
        const delay = x < (has('verified') ? 0.85 : 0.6) ? 0 : between(8, has('verified') ? 14 : 28);
        S.payments.push({
          id: i.id,
          it: i,
          p: i.price,
          who,
          t: 0,
          t0: delay || 0.1,
          fails: delay && rnd() < noShow / 0.4,
        });
        if (delay) emit('awaitingPayment', { i, who });
      }
    }
    for (const p of S.payments.slice())
      if ((p.t += dt) >= p.t0) {
        removeById(S.payments, p.id);
        const i = p.it;
        if (p.fails) {
          i.st = 'inv';
          S.items.push(i);
          S.stats.noShows++;
          emit('buyerVanished', { i, who: p.who });
        } else if (i.fake && rnd() < (i.known ? 0.75 : 0.45)) {
          if (!i.known) exposeFake(i);
          i.st = 'inv';
          S.items.push(i);
          changeRep(-2, 'fakes');
          emit('saleReturned', { i, who: p.who });
        } else {
          S.wallet += p.p;
          recordSale(i, p.p * (1 - sellingFee()));
          emit('sold', { i, p: p.p });
        }
      }
    if (S.level >= 2) {
      const l = itemsIn('shop'),
        L = PREMISES[S.premises];
      if (rnd() < (dt / 60) * shopRate(l.length).now) {
        const i = l[weightedPick(l.map(x => 1 / Math.sqrt(value(x))))],
          p = roundPrice(value(i) * (1 + L.m));
        removeById(S.items, i.id);
        S.money += p;
        S.stats.shopSales++;
        recordSale(i, p);
        emit('shopSale', { i, p });
      }
    }
    if (S.wallet > 0 && has('autoWithdraw') && S.withdrawAutomatically) A.withdrawMoney(true);
  }
  // Sales per minute in the shop: the most the premises allow, less when half empty or late at night
  function shopRate(shown = itemsIn('shop').length, k = S.premises) {
    const max = PREMISES[k].tr * (1 + promo()),
      fill = Math.min(1, 0.4 + shown / 10),
      night = phase() === 'Night' ? 0.5 : 1;
    return { max, fill, night, now: shown ? max * fill * night : 0 };
  }
  function moveTrends(dt) {
    if ((S.trendTimer -= dt) <= 0) {
      S.trendTimer = 7;
      CR.forEach((c, k) => {
        const v = c.volatility / 100;
        S.prices[k] = clamp(
          S.prices[k] * Math.exp(between(-1, 1) * 0.055 * (0.4 + v)) + (1 - S.prices[k]) * 0.03,
          0.45,
          2.2,
        );
        S.priceHistory[k].push(+(S.prices[k] * eventFactor(k)).toFixed(3));
        if (S.priceHistory[k].length > 60) S.priceHistory[k].shift();
      });
      // each alert goes off once and is gone
      S.alerts = S.alerts.filter(a => {
        const change = S.priceHistory[a.c].at(-1) / a.from - 1;
        if (a.up ? change < D.ALERT_AT : change > -D.ALERT_AT) return true;
        emit('priceAlert', { c: a.c, change });
        return false;
      });
      if (rnd() < 0.22) {
        const c = pick(CR),
          t = Math.floor(rnd() * D.RUMOURS.length),
          rising = [1, 1, 0, 1, 0, 1][t];
        S.prices[c.id] = clamp(S.prices[c.id] * (rising ? between(1.12, 1.4) : between(0.68, 0.88)), 0.45, 2.2);
        addNews(D.RUMOURS[t].replace('{c}', c.n), rising, c.id);
      }
    }
    if (S.event && (S.event.t -= dt) <= 0) {
      addNews(tr('Over: {0}.', EVENTS[S.event.k].n), null);
      S.event = null;
      S.eventTimer = between(80, 160);
    }
    if (!S.event && (S.eventTimer -= dt) <= 0) {
      const k = weightedPick(EVENTS.map(e => (e.magpie && !has('paddle') ? 0 : 1))),
        set = Math.floor(rnd() * 6),
        t = EVENTS[k].t.replace('{s}', D.SETS[set].n);
      S.event = { k, set, t: 180 };
      addNews(t, EVENTS[k].m >= 1);
      emit('eventStarted', { e: EVENTS[k], t });
    }
  }
  function addNews(t, rising, c) {
    S.news.unshift({ t, rising, c, d: S.day });
    S.news.length = Math.min(S.news.length, 14);
  }
  function step(dt) {
    S.cooldown = Math.max(0, S.cooldown - dt);
    S.rotation = Math.max(0, S.rotation - dt);
    if (S.rotation <= 0 && (!viewing || !S.listings.length)) rotate();
    if ((S.autoTimer -= dt) <= 0) {
      S.autoTimer = 3;
      runErrands(); // first, so what is ordered goes before the assistant looks at it
      runAssistant();
    }
    moveTrends(dt);
    serveBuyers(dt);
    auctions(dt);
    tickOrders(dt);
    for (const j of S.grading)
      if (j.t < j.t0 && (j.t += dt) >= j.t0)
        emit('gradeReady', { i: S.items.find(x => x.id === j.id), team: j.team, auto: autoOn('reveal') });
    const v = teamSpeed();
    for (const e of S.team.slice()) {
      const t0 = taskTime(e);
      if ((e.t += dt * (e.k === 'manager' ? 1 : v)) >= t0) {
        e.t = 0;
        work(e);
      }
    }
    S.time = Math.min(DAY_LENGTH, S.time + dt);
    if (S.time >= DAY_LENGTH && !background) {
      S.time = 0;
      changeRep(level().rep, 'daily');
      closeDay();
      S.day++;
      fadeMemories();
      if (S.level >= 3) refillDeals();
      emit('newDay', {});
    }
    if ((S.sampleTimer -= dt) <= 0) {
      S.sampleTimer = 5;
      const n = netWorth();
      S.stats.peakNetWorth = Math.max(S.stats.peakNetWorth, n);
      S.worthHistory.push(Math.round(n));
      S.profitHistory.push(Math.round(S.stats.profit));
      if (S.worthHistory.length > 360) {
        S.worthHistory.shift();
        S.profitHistory.shift();
      }
      D.ACHIEVEMENTS.forEach((l, k) => {
        if (!S.achievements.includes(k) && l.f(S)) {
          S.achievements.push(k);
          emit('achievementEarned', { l, k });
        }
      });
    }
  }
  // Sums up the finished day. Time stops until the player starts the next one.
  function closeDay() {
    const t = today(),
      now = dayStart(),
      r = { to: S.day, rep: t.rep, best: t.best, startWorth: t.start.netWorth, endWorth: now.netWorth };
    // a day saved by an older version may lack the newer figures
    for (const k of ['sales', 'profit', 'spent', 'teamProfit', 'purchases', 'invested', 'prizes'])
      r[k] = now[k] - (t.start[k] ?? now[k]);
    S.report = r;
    S.today = newDay();
    S.dayOver = true;
  }
  const taskTime = e => ROLES[e.k].t * RANKS[e.rank].v;
  // During the tutorial nothing moves except the scripted buyer
  function runScript(dt) {
    const i = S.items.find(x => x.scripted === 2 && x.st === 'listed');
    if (i && (i.t -= dt) <= 0) {
      removeById(S.items, i.id);
      S.wallet += i.price;
      recordSale(i, i.price * (1 - sellingFee()));
      emit('sold', { i, p: i.price });
    }
  }
  function advance(s) {
    if (inTutorial()) {
      runScript(Math.min(s, 1));
      return null;
    }
    if (S.pause || lesson || !(s > 0)) return null;
    if (s > 120) return awayProgress(s);
    while (s > 0 && !S.dayOver) {
      const d = Math.min(0.25, s);
      step(d);
      s -= d;
    }
    return null;
  }
  function awayProgress(seg) {
    // without you the team runs at 30%, for 8 hours at most, and the calendar does not move
    const s = Math.min(seg, 28800),
      worthBefore = netWorth(),
      pair = Math.min(S.team.filter(e => e.k === 'scout').length, S.team.filter(e => e.k === 'seller').length);
    let g = 0;
    for (const l of S.lots) if (l.leader === 'you') S.money += l.price;
    S.lots = [];
    for (const j of S.grading) j.t = Math.min(j.t0, j.t + s);
    if (pair) {
      const currentSellers = S.team.filter(e => e.k === 'seller'),
        taskCount = currentSellers.reduce((a, e) => a + e.tasks, 0),
        average =
          taskCount > 3
            ? clamp(currentSellers.reduce((a, e) => a + e.profit, 0) / taskCount, 0, S.stats.peakNetWorth * 0.02)
            : 0;
      g = Math.floor(((pair * s) / 15) * teamSpeed() * average * 0.3);
      S.money += g;
      S.stats.earned += g;
    }
    S.cooldown = Math.max(0, S.cooldown - seg);
    if (S.event && (S.event.t -= seg) <= 0) S.event = null;
    S.rotation = 0;
    if (!viewing) rotate();
    // time away has its own window, so it stays out of the day summary
    today().start.netWorth += netWorth() - worthBefore;
    return { seg, g };
  }

  // ───────── Saves ─────────
  function save() {
    S.ts = Date.now();
    const extra = S.lots.reduce((a, l) => a + (l.leader === 'you' ? l.price : 0), 0);
    return JSON.stringify({ ...S, worth: Math.round(netWorth()), money: S.money + extra, lots: [] });
  }
  const isInt = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const itemOk = i =>
    i &&
    isInt(i.id, 1, 1e15) &&
    isInt(i.c, 0, CR.length - 1) &&
    isInt(i.v, 0, 4) &&
    i.condition >= 0 &&
    i.condition <= 100 &&
    i.centring >= 0 &&
    i.centring <= 100 &&
    i.print >= 0 &&
    i.rollLow >= 0 &&
    i.rollHigh >= 0 &&
    (i.grade == null || (D.GRADE_FACTORS[i.grade] != null && HOUSES.some(c => c.id === i.house))) &&
    (i.tell == null || isInt(i.tell, 1, D.TELLS.length - 1)) &&
    (i.wrongName == null || isInt(i.wrongName, 0, CR.length - 1)) &&
    (i.paid == null || Number.isFinite(i.paid));
  // The day in progress and its summary: numbers only, or nothing
  function readDay(x, parts) {
    const numbers = o => o && typeof o === 'object' && Object.values(o).every(Number.isFinite);
    if (!x || typeof x !== 'object' || !parts.every(k => numbers(x[k]))) return null;
    if (x.best && !(isInt(x.best.c, 0, CR.length - 1) && isInt(x.best.v, 0, 4) && Number.isFinite(x.best.g)))
      return null;
    const { best, rep, start, ...rest } = x;
    return numbers(rest) ? x : null;
  }
  function load(d, now = Date.now()) {
    if (d?.v === 2) d = migrateSave(d);
    if (!d || typeof d !== 'object' || d.v !== VERSION) throw new Error('Not a save this version can read.');
    d = JSON.parse(JSON.stringify(d).replace(/[<>&]/g, '')); // a pasted code cannot smuggle in markup
    const n = newState();
    n.language = '';
    const merge = (a, b) => {
      for (const k in a) {
        const x = b?.[k];
        if (x === undefined) continue;
        if (typeof a[k] === 'number') {
          if (Number.isFinite(x)) a[k] = ['worstSale', 'profit', 'teamProfit'].includes(k) ? x : Math.max(0, x);
        } else if (typeof a[k] === 'boolean') a[k] = !!x;
        else if (typeof a[k] === 'string') {
          if (typeof x === 'string') a[k] = x.slice(0, 40);
        } else if (Array.isArray(a[k])) {
          if (Array.isArray(x)) a[k] = x;
        } else if (a[k] && typeof x === 'object' && x) merge(a[k], x);
      }
    };
    merge(n, d);
    const allKeys = new Set(D.ALBUM_SETS.flatMap(c => c.k));
    for (const k of ['bestGrade', 'timesOwned'])
      for (const [c, x] of Object.entries(d[k] || {})) if (allKeys.has(+c) && Number.isFinite(x)) n[k][c] = x;
    for (const [k, s] of Object.entries(d.sellers || {})) {
      const [, type, ui] = k.match(/^([a-z]+)(\d+)$/) || [];
      if (type !== 'scammer' && SELLERS[type]?.u[ui] && Number.isFinite(s?.trust) && Number.isFinite(s.deals))
        n.sellers[k] = { trust: clamp(s.trust, -5, 5), deals: Math.max(0, Math.floor(s.deals)), day: +s.day || 0 };
    }
    n.items = n.items.filter(i => itemOk(i) && ['inv', 'listed', 'grading', 'shop', 'showcase', 'team'].includes(i.st));
    n.grading = n.grading.filter(
      j =>
        j &&
        j.t >= 0 &&
        j.t0 > 0 &&
        HOUSES.some(c => c.id === j.house) &&
        n.items.some(i => i.id === j.id && i.st === 'grading'),
    );
    const gradingIds = new Set(n.grading.map(j => j.id));
    n.items.forEach(i => {
      if ((i.st === 'grading' && !gradingIds.has(i.id)) || (i.st === 'listed' && !(i.price > 0 && i.t >= 0)))
        backFromGrading(i);
    });
    n.payments = n.payments.filter(
      p => p && itemOk(p.it) && p.p > 0 && p.t >= 0 && p.t0 > 0 && typeof p.who === 'string',
    );
    n.album = [...new Set(n.album)].filter(k => allKeys.has(k));
    n.upgrades = [...new Set(n.upgrades)].filter(k => UPGRADES.some(m => m.id === k));
    n.level = clamp(Math.floor(n.level), 1, 6);
    n.premises = clamp(Math.floor(n.premises), 0, 4);
    n.stars = Math.floor(n.stars);
    n.team = n.team
      .filter(e => e && ROLES[e.k] && isInt(e.rank, 0, 2) && typeof e.n === 'string' && Array.isArray(e.h) && e.t >= 0)
      .slice(0, 10);
    for (const k of ['achievements', 'claimed'])
      n[k] = [...new Set(n[k])].filter(x => isInt(x, 0, D.ACHIEVEMENTS.length - 1));
    if (n.prices.length !== CR.length || !n.prices.every(x => x > 0 && x < 3)) n.prices = CR.map(() => 1);
    if (
      n.priceHistory.length !== CR.length ||
      !n.priceHistory.every(h => Array.isArray(h) && h.length && h.every(Number.isFinite))
    )
      n.priceHistory = CR.map(() => [1]);
    n.alerts = n.alerts
      .filter(a => a && isInt(a.c, 0, CR.length - 1) && a.from > 0)
      .map(a => ({ c: a.c, up: !!a.up, from: a.from }))
      .slice(0, CR.length * 2);
    for (const k of ['worthHistory', 'profitHistory']) n[k] = n[k].filter(Number.isFinite);
    if (n.worthHistory.length !== n.profitHistory.length) n.worthHistory = n.profitHistory = [];
    n.dailyDeals = n.dailyDeals.filter(o => o && itemOk(o.it) && o.ask > 0);
    n.orders = n.orders
      .filter(
        o =>
          o &&
          isInt(o.id, 1, 1e15) &&
          isInt(o.who, 0, D.COLLECTORS.length - 1) &&
          isInt(o.c, 0, CR.length - 1) &&
          isInt(o.v, 0, 4) &&
          isInt(o.grade, 0, 10) &&
          o.condition >= 0 &&
          o.pay > 0 &&
          o.t >= 0 &&
          o.t0 > 0,
      )
      .slice(0, 6);
    n.wishes = [...new Set(n.wishes)].filter(k => allKeys.has(k) && !n.album.includes(k)).slice(0, MAX_WISHES);
    n.errands.max = clamp(n.errands.max, 50, 200);
    n.served = [...new Set(n.served)].filter(k => isInt(k, 0, D.COLLECTORS.length - 1));
    n.hallOfFame = n.hallOfFame.filter(
      f =>
        f &&
        isInt(f.c, 0, 71) &&
        (f.wrongName == null || isInt(f.wrongName, 0, 71)) &&
        D.GRADE_FACTORS[f.grade] != null &&
        HOUSES.some(c => c.id === f.house),
    );
    n.recentSales = n.recentSales.filter(f => f && isInt(f.c, 0, 71));
    n.trades = n.trades.filter(f => f && isInt(f.c, 0, 71));
    n.news = n.news.filter(x => x && typeof x.t === 'string');
    n.event =
      d.event && EVENTS[d.event.k] && d.event.t > 0
        ? { k: d.event.k, set: isInt(d.event.set, 0, 5) ? d.event.set : 0, t: Math.min(300, d.event.t) }
        : null;
    n.strategy = STRATEGIES[d.strategy] ? d.strategy : '';
    if (n.strategy) Object.assign(n.rules, STRATEGIES[n.strategy].rules); // they may have changed since
    n.ownRules = n.strategy ? newState().rules : null;
    if (n.ownRules) merge(n.ownRules, d.ownRules);
    n.volume = clamp(n.volume, 0, 200);
    n.textSize = [100, 115, 130].includes(n.textSize) ? n.textSize : 100;
    n.listing.percent = clamp(n.listing.percent, 50, 200);
    if (n.filterSide !== 'left') n.filterSide = 'right';
    n.today = readDay(d.today, ['rep', 'start']);
    n.report = readDay(d.report, ['rep']);
    n.dayOver = !!n.report;
    // up to 1.3.2 this mark outlived the grading it was made for, and the assistant ignored the card forever
    if (!('volume' in d)) n.items.forEach(i => delete i.byHand);
    n.auto.house = HOUSES.some(c => c.id === n.auto.house) ? n.auto.house : 'bolt';
    n.rules.house = HOUSES.some(c => c.id === n.rules.house) ? n.rules.house : 'bolt';
    n.lots = [];
    if (d.language !== tr.lang) {
      n.news = [];
      n.team.forEach(e => {
        e.last = '';
        e.h = [];
      });
    }
    n.language = tr.lang;
    n.goal = n.goal >= 99 ? 99 : 0;
    if (d.tutorialStep === undefined) {
      n.tutorialStep = n.stats.purchases ? TUTORIAL_DONE : 0;
      if (n.level > 1) n.lessons = ['all'];
    }
    n.tutorialStep = Math.floor(n.tutorialStep);
    n.lessons = n.lessons.filter(x => typeof x === 'string').slice(0, 30);
    n.listings = n.listings.filter(
      a =>
        a &&
        isInt(a.k, 0, 6) &&
        isInt(a.id, 1, 1e15) &&
        SELLERS[a.sellerType] &&
        a.ask > 0 &&
        a.of >= 0 &&
        a.minOffer > 0 &&
        a.risk >= 0 &&
        (a.it
          ? itemOk(a.it)
          : D.LOT_TYPES[a.type] &&
            Array.isArray(a.its) &&
            a.its.length > 0 &&
            a.its.every(itemOk) &&
            Array.isArray(a.range) &&
            a.range.length === 2 &&
            a.range.every(Number.isFinite)),
    );
    S = n;
    S.auctionTimer = 0;
    today();
    S.listings.forEach(addText);
    if (!Array.isArray(d.listings) || d.rotation === undefined || (inTutorial() && !S.listings.some(a => a.scripted)))
      rotate();
    const seg = (now - n.ts) / 1000;
    viewing = lesson = false;
    if (inTutorial() || S.pause) return null;
    if (seg > 120) return awayProgress(seg);
    S.rotation = Math.max(0, S.rotation - Math.max(0, seg));
    S.cooldown = Math.max(0, S.cooldown - Math.max(0, seg));
    return null;
  }
  function newGame(extra = 0) {
    viewing = lesson = background = false;
    S = newState();
    S.language = tr.lang;
    S.money += extra;
    restock(feedCapacity());
    if (!S.listings.some(a => a.it && a.ask < 40)) restock(3);
    addScriptedListings();
    addNews(tr('A new seller opens in Chollópolis. Nobody blinks.'), null);
    S.today = newDay();
  }

  const Engine = {
    get S() {
      return S;
    },
    A,
    ROTATION_SECONDS,
    inTutorial,
    lean,
    pause: yes => {
      S.pause = !!yes;
    },
    setLessonOpen: yes => {
      lesson = yes;
    },
    setBackground: yes => {
      background = yes;
    },
    setViewing,
    shopRate,
    today,
    manualRotation,
    DAY_LENGTH,
    num,
    roundPrice,
    listen: f => (listener = f),
    setRandom: f => (rnd = f),
    advance,
    step,
    load,
    save,
    newGame,
    has,
    level,
    cardKey,
    name,
    conditionOf,
    inAlbum,
    market,
    eventFactor,
    value,
    marketValue,
    range,
    estimate,
    capacity,
    usedSlots,
    itemsIn,
    submissions,
    sellingFee,
    afterFee,
    worthParts,
    netWorth,
    completion,
    feedCapacity,
    cooldownLength,
    phase,
    isMarketOpen,
    gradeText,
    chancePerMinute,
    restoreCost,
    hireCost,
    revealPrice,
    packPrice,
    packOdds,
    minBid,
    taskTime,
    teamSpeed,
    teamRoom,
    workerStats,
    relation,
    contacts,
    takesOffers,
    roleStacking,
    keptIds,
    orderFits,
    orderCards,
    orderedCards,
    isWished,
    MAX_WISHES,
    assistantReason,
    assistantRuleReason,
    promo,
    fits,
    setComplete,
    base,
  };
  root.Engine = Engine;
  if (typeof module !== 'undefined') module.exports = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
