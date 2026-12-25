/* Interface: renders the engine state and dispatches clicks. */
(function () {
  'use strict';
  const M = window.Engine,
    D = window.GameData,
    A = M.A,
    $ = i => document.getElementById(i),
    STORAGE_KEY = 'chollopolis2';
  const { tr, eur: E, pct, parseAmount } = window.I18n,
    sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + E(Math.abs(x)),
    tone = x => (x > 0 ? 'good' : x < 0 ? 'bad' : ''),
    gradeShort = n => (n === 11 ? '10' : tr.dec(n));
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
    dd = (t, v, c = '') => `<div><small>${t}</small><span class="${c}">${v}</span></div>`;
  const tagList = l => l.map(x => D.TAG_NAMES[x]).join(', ');
  const PHASE_NAMES = {
    Morning: tr('morning'),
    Afternoon: tr('afternoon'),
    Night: tr('night'),
  };
  const S = () => M.S;
  let view = 'home';
  const F = {
    mk: -1,
    type: 'all',
    sortBy: 'newest',
    q: '',
    // these two are saved with the game, so they survive a reload
    get inv() {
      const k = S().inventoryShow;
      return INV_TYPES.some(x => x[0] === k) ? k : 'all';
    },
    set inv(k) {
      S().inventoryShow = k;
    },
    get invSort() {
      const k = S().inventorySort;
      return INV_SORTS.some(x => x[0] === k) ? k : 'recent';
    },
    set invSort(k) {
      S().inventorySort = k;
    },
    maxPrice: 0,
    minRarity: 0,
    onlyMissing: false,
    bundle: false,
    sel: new Set(),
    chart: 60,
    selectedLot: 0,
    albumSet: 0,
    backRoom: 0,
    settings: 'look',
  };

  // ── Incremental rendering: only what changed is touched ──
  const tidy = h => String(h).replace(/>((?:(?!\. |[!?…])[^<>])*[^<>.\s])\.(?=<\/(?:p|small|b|span|div)>)/g, '>$1'),
    sentence = t => (/[.!?…] /.test(t) ? t : t.replace(/\.$/, ''));
  const put = (el, h) => {
    if (el && el._h !== h) {
      el._h = h;
      el.innerHTML = tidy(h);
    }
  };
  function syncList(container, list, id, html, rowClass) {
    if (!container) return;
    const v = container._m || (container._m = new Map()),
      q = new Set();
    let previous = null;
    for (const x of list) {
      const k = String(id(x));
      q.add(k);
      let el = v.get(k);
      if (!el) {
        el = document.createElement('div');
        v.set(k, el);
      }
      const c = typeof rowClass === 'function' ? rowClass(x) : rowClass || '';
      if (el.className !== c) el.className = c;
      put(el, html(x));
      const s = previous ? previous.nextSibling : container.firstChild;
      if (s !== el) container.insertBefore(el, s);
      previous = el;
    }
    for (const [k, el] of v)
      if (!q.has(k)) {
        el.remove();
        v.delete(k);
      }
  }
  // While the pointer is over a list, its cards keep their place: what leaves holds its gap and what arrives goes last.
  // Otherwise a sale would slide another card under the click.
  const steady = { list: '', until: 0, key: '', order: [] };
  function holdList(e) {
    const id = e.target.closest?.('#il, #feed')?.id || '';
    if (id !== steady.list) Object.assign(steady, { list: id, key: '', order: [] });
    // a finger does not hover, and a mouse left there should not freeze the list forever
    steady.until = id ? Date.now() + (e.pointerType === 'mouse' ? 8000 : 2500) : 0;
  }
  for (const t of ['pointermove', 'pointerdown']) document.addEventListener(t, holdList, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => (steady.until = 0));
  function keepPlaces(id, list, key, stillHere) {
    if (steady.list !== id) return list;
    if (steady.until > Date.now() && steady.key === key) {
      const now = new Set(list),
        known = new Set(steady.order.map(x => x.id)),
        places = $(id)._m,
        order = steady.order.map(x =>
          x.gone || now.has(x) || stillHere(x)
            ? x
            : {
                id: x.id,
                gone: M.name(x.it || x.its?.[0] || x),
                height: places?.get(String(x.id))?.getBoundingClientRect().height || 0,
              },
        );
      if (order.some(x => !x.gone)) return (steady.order = [...order, ...list.filter(x => !known.has(x.id))]);
    }
    steady.key = key;
    return (steady.order = list);
  }
  const goneHtml = (x, t) => `<div class="goneCard" style="min-height:${x.height}px"><span>${t}</span></div>`;

  // Actions that change the game. The pause blocks all of them.
  const BLOCKED = new Set(
    'buy buyFromDialog deal makeOffer viewListing sell price postListing listSelection gradeSelection selectAll scrap scrapAll scrapAllNow repriceAll repriceNow all listAllNow unlist withdraw bundleMode sel selectBulk sellSelection sellBulk showcase putOnDisplay displayBest takeOffDisplay premises sendToGrade sendToGradeNow cancelGrading reveal revealAll crack restoreCard restoreAuto stopNeedle bidOn buyOut jump ceiling hire trainNow rescue dismiss dismissNow pack claim claimAll buyUpgrade level franchise franchiseNow rotateNow'.split(
      ' ',
    ),
  );
  const button = (a, id, t, o = {}) =>
    `<button class="b ${o.k || ''}"${BLOCKED.has(a) ? ' data-live' : ''} data-action="${a}" data-id="${id}"${o.c != null ? ` data-cost="${o.c}"` : ''}${o.x ? ` data-extra="${o.x}"` : ''}${o.no ? ' disabled' : ''}${o.t ? ` title="${o.t}"` : ''}>${t}</button>`;
  const ICONS = {
    pause: 'M8 5v14M16 5v14',
    play: 'M7 4l13 8-13 8z',
    market: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',
    inventory: 'M4 4h16v5H4zM5 9v11h14V9M10 13h4',
    book: 'M12 6Q8 3 3 4v15q5-1 9 2 4-3 9-2V4q-5-1-9 2zM12 6v15',
    shop: 'M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M10 20v-6h4v6',
    stats: 'M4 20V10M10 20V4M16 20v-8M21 20H3',
    gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-4-2.3 .2-1.4-1.4.2-2.3-4-1-1 2h-1l-1-2-4 1 .2 2.3-1.4 1.4-2.3-.2-1 4 2 1v1l-2 1 1 4 2.3-.2 1.4 1.4-.2 2.3 4 1 1-2h1l1 2 4-1-.2-2.3 1.4-1.4 2.3.2 1-4-2-1z',
    listings: 'M3 4v7l10 10 7-7L10 4zM7.5 8h.01',
    upgrades: 'M12 20V5M5 12l7-7 7 7',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    go: 'M9 5l7 7-7 7',
    check: 'M5 12l5 5 9-10',
    close: 'M6 6l12 12M18 6L6 18',
    info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01',
    sound: 'M4 9v6h4l5 4V5L8 9zM16 9q2 3 0 6M18.5 6.5q4 5.5 0 11',
    muted: 'M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5',
    scout: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
    seller: 'M4 6h16v12H4zM12 15a3 3 0 100-6 3 3 0 000 6zM7 9h.01M17 15h.01',
    promoter: 'M3 10v4h4l9 5V5L7 10zM19 9q2 3 0 6',
    appraiser: 'M12 3l8 3v6q0 6-8 9-8-3-8-9V6zM9 12l2 2 4-4',
    manager: 'M6 4h12v17H6zM9 2h6v4H9zM9 11h6M9 15h6',
    crown: 'M4 18V8l5 4 3-7 3 7 5-4v10z',
  };
  const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

  // ── Cards ──
  const HUES = {
    Golem: 32,
    Beast: 18,
    Slime: 128,
    Bird: 200,
    Fungus: 350,
    Fish: 192,
    Insect: 78,
    Dragon: 6,
    Spirit: 250,
    Serpent: 52,
    Demon: 322,
    Crustacean: 178,
    Mollusc: 285,
    Plant: 105,
  };
  function rawCard(i) {
    const c = D.CR[i.c],
      V = D.VARIANTS[i.v];
    return `<span class="card v${i.v} ra${c.r}" style="--h:${HUES[c.type] ?? 210}"><span class="in"><span class="rays"></span><img src="${sprite(i.c)}" alt="" loading="lazy">${i.signed ? '<svg class="signature" viewBox="0 0 80 22"><path d="M3 15q9-16 13-2t11-3 9 2q5-13 10-2t12-3 18 4"/></svg>' : ''}<span class="num">${c.id + 1}</span>${V.s ? `<span class="variantTag">${V.s}</span>` : ''}${i.ed ? '<span class="ed">' + tr('1st') + '</span>' : ''}<span class="banner"><b>${c.n}</b><span>${'★'.repeat(c.r + 1)}</span></span></span></span>`;
  }
  const LOGOS = {
    bolt: '<rect x="1" y="1" width="22" height="22" rx="6" fill="#1c72c4"/><path d="M13.5 3.500L6 13.500h5l-1.5 7L17.5 10h-5z" fill="#fff"/>',
    noble:
      '<path d="M12 1l10 3.500V12q0 7.5-10 11Q2 19.5 2 12V4.500z" fill="#a51d25"/><path d="M6.5 15.500v-7l3.3 2.500L12 6.500l2.2 4.5 3.3-2.500v7z" fill="#fff"/>',
    dart: '<circle cx="12" cy="12" r="11" fill="#c96a12"/><circle cx="12" cy="12" r="7" fill="#fff"/><circle cx="12" cy="12" r="3.2" fill="#c96a12"/><path d="M12 12l8.5-8.5" stroke="#1b1b1a" stroke-width="1.8" stroke-linecap="round"/>',
  };
  const logo = k => `<svg class="logoMark" viewBox="0 0 24 24" aria-hidden="true">${LOGOS[k]}</svg>`;
  const houseOf = k => D.HOUSES.find(c => c.id === k);
  // A printing error can put a grade that does not exist on the label
  const sealText = i => (i.misprint === 'impossible' ? '13' : gradeShort(i.grade));
  function card(i) {
    if (i.grade == null) return rawCard(i);
    const h = houseOf(i.house),
      swap = i.misprint === 'swap',
      c = D.CR[i.wrongName != null && !swap ? i.wrongName : i.c];
    return `<span class="slab n${Math.floor(i.grade)}${i.misprint ? ' misprint ' + i.misprint : ''}" style="--ca:${h.col}"><span class="capsuleLabel">${logo(h.id)}<span class="labelText"><b>${c.n}</b><small>${D.SETS[c.set].n}</small><small>${h.n} ${i.serial || ''}</small></span><span class="labelGrade"><small>${i.grade >= 10 ? (i.grade === 11 ? tr('BLACK') : tr('GEM')) : ''}</small><b>${sealText(i)}</b></span></span>${rawCard(swap ? { ...i, c: i.wrongName } : i)}</span>`;
  }
  const freeSlot = '<span class="card emptySlot"><span class="in"></span></span>';
  // Numbered album slot: the outline of the missing card
  const emptySlot = c =>
    `<span class="card emptySlot"><span class="in"><img src="${sprite(c)}" alt="" loading="lazy"><span class="num">${c + 1}</span></span></span>`;
  const LOT_ART = {
    lot: '<path d="M12 46l38-14 38 14v52l-38 14-38-14z" fill="#c98d4e"/><path d="M50 60l38-14v52l-38 14z" fill="#a86f35"/><path d="M12 46l38 14 38-14-38-14z" fill="#e6b373"/><path d="M12 46L2 60l38 15 10-15zM88 46l10 14-38 15-10-15z" fill="#d9a05f"/><path d="M28 14l20 6-6 26-18-7zM56 12l20 7-9 24-18-6z" fill="#fff"/><path d="M31 19l13 4-4 17-12-4z" fill="#ff5a3c"/><path d="M59 17l13 4-6 17-12-4z" fill="#18a999"/>',
    binder:
      '<path d="M16 16h62q8 0 8 8v78q0 8-8 8H16z" fill="#7a3fb0"/><path d="M16 16h14v94H16z" fill="#56277f"/><path d="M40 34h36v24H40z" fill="#fff"/><path d="M45 42h26M45 50h17" stroke="#7a3fb0" stroke-width="4"/><circle cx="23" cy="34" r="4" fill="#ffd23f"/><circle cx="23" cy="63" r="4" fill="#ffd23f"/><circle cx="23" cy="92" r="4" fill="#ffd23f"/><path d="M78 26h8v18h-8zM78 50h8v18h-8zM78 74h8v18h-8z" fill="#ff5a3c"/>',
    bag: '<path d="M27 6h46v64H27z" fill="#e9eef2"/><path d="M30 9h40v14H30z" fill="#fff"/><path d="M30 9h11v14H30z" fill="#1c72c4"/><path d="M45 13h12M45 18h8" stroke="#8d96b0" stroke-width="2.5"/><path d="M62 12.500q4-1 4 2 0 2-2.5 3v1.500M63.5 21v.5" stroke="#c9341a" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M32 27h36v43H32z" fill="#7a5cff"/><path d="M36 31h28v39H36z" fill="#cfc4ff"/><path d="M27 6h46v64H27z" fill="none" stroke="#aeb8c4" stroke-width="2"/><path d="M12 46l6-6 6 6 7-6 6 6 7-6 6 6 6-6 7 6 6-6 7 6 6-6 6 6v64q0 4-4 4H16q-4 0-4-4z" fill="#18a999"/><path d="M12 58h76v6H12z" fill="#0d7f73"/><circle cx="50" cy="88" r="15" fill="#ffd23f"/><path d="M45 84q0-6 6-6t6 5q0 4-6 6v3M51 97v.5" stroke="#22143f" stroke-width="4" fill="none" stroke-linecap="round"/>',
    storageUnit:
      '<path d="M8 40L50 14l42 26v70H8z" fill="#ff5a3c"/><path d="M8 40L50 14l42 26-6 4-36-22-36 22z" fill="#b8321a"/><path d="M20 50h60v60H20z" fill="#d6dbe8"/><path d="M20 58h60M20 68h60M20 78h60M20 88h60M20 98h60" stroke="#8d96b0" stroke-width="3"/><path d="M42 100h16v6H42z" fill="#22143f"/><path d="M40 34h20v10H40z" fill="#fff"/>',
  };
  const lotCard = a =>
    `<span class="lot ${a.type}"><svg viewBox="0 0 100 120" aria-hidden="true">${LOT_ART[a.type]}</svg><b>${a.type === 'bag' ? tr('1 graded card') : tr('{0} cards', a.its.length)}</b></span>`;
  const zoomable = i =>
    `<button class="zoomable" data-action="zoom" data-id="${i.id}" aria-label="${tr('Zoom in on {0}', esc(M.name(i)))}">${card(i)}</button>`;
  const rarity = i => D.RARITIES[D.CR[i.c].r].n,
    conditionOf = i => (i.fake && i.known ? tr('Fake##item') : M.conditionOf(i.condition)[1]),
    centring = i => `${i.centring}/100`;

  // ── Navigation ──
  const NAV = [
    [
      null,
      [
        ['home', tr('My kiosk')],
        ['stats', tr('Statistics'), () => S().stats.sales >= 1],
      ],
    ],
    [
      tr('Buy'),
      [
        ['market', tr('Street market')],
        ['deals', tr('Daily deals'), () => S().level >= 3],
        ['packs', tr('Packs'), () => S().level >= 2],
        ['auctions', tr('The Magpie'), () => M.has('paddle')],
        ['trends', tr('Trends'), () => S().stats.sales >= 1],
      ],
    ],
    [
      tr('My cards'),
      [
        ['inventory', tr('Inventory')],
        ['online', tr('Listings'), () => S().stats.purchases >= 1],
        ['grading', tr('Grading'), () => S().level >= 2],
        ['backRoom', tr('Back room'), () => S().level >= 3],
      ],
    ],
    [
      tr('Business'),
      [
        ['upgradeShop', tr('Upgrades')],
        ['shop', tr('Shop window'), () => S().level >= 2],
        ['team', tr('Team'), () => S().level >= 2],
      ],
    ],
    [
      tr('Album'),
      [
        ['collection', tr('Collection')],
        ['achievements', tr('Achievements')],
      ],
    ],
  ];
  const TABS = { market: 'market', inventory: 'inventory', online: 'listings', upgradeShop: 'upgrades' };
  const VIEWS = NAV.flatMap(g => g[1]);
  const isViewOpen = v => v === 'settings' || VIEWS.some(x => x[0] === v && (!x[2] || x[2]()));
  const unclaimedCount = () => S().achievements.filter(k => !S().claimed.includes(k)).length,
    readyCount = () => M.submissions().filter(j => j.t >= j.t0).length;
  const navCounts = v => {
    const s = S();
    return (
      {
        inventory: `${M.usedSlots()}/${M.capacity()}`,
        online: M.itemsIn('listed').length + s.payments.length,
        team: s.team.length,
        grading: M.submissions().length,
        auctions: s.lots.length,
        deals: s.dailyDeals.length,
      }[v] || ''
    );
  };

  // What needs the player. Some marks go away once the section has been visited.
  const noted = { upgrades: new Set(), outbid: new Set() };
  const levelReady = () => {
    const s = S(),
      n = D.LEVELS[s.level];
    return !!n && s.rep >= n.r && s.money >= n.c && M.netWorth() >= n.netWorth;
  };
  const affordable = () =>
    D.UPGRADES.filter(m => !M.has(m.id) && m.lv <= S().level && S().rep >= m.rep && S().money >= m.c);
  const pending = {
    deals: () => (S().dailyDeals.length && noted.deals !== S().dailyDeals[0].id ? S().dailyDeals.length : 0),
    auctions: () => S().lots.filter(l => noted.outbid.has(l.id) && l.leader !== 'you').length,
    online: () => (S().wallet > 0 && !(M.has('autoWithdraw') && S().withdrawAutomatically) ? 1 : 0),
    grading: readyCount,
    upgradeShop: () => (levelReady() ? 1 : 0) + affordable().filter(m => !noted.upgrades.has(m.id)).length,
    shop: () => (!noted.shop && !M.itemsIn('shop').length && M.itemsIn('inv').length ? 1 : 0),
    team: () =>
      S().team.length < M.level().team &&
      noted.team !== M.level().team &&
      S().money >= Math.min(...Object.keys(D.ROLES).map(M.hireCost))
        ? 1
        : 0,
    achievements: unclaimedCount,
  };
  const todo = v => (isViewOpen(v) && pending[v]?.()) || 0;
  function markSeen(v) {
    if (v === 'deals') noted.deals = S().dailyDeals[0]?.id;
    if (v === 'auctions') noted.outbid.clear();
    if (v === 'upgradeShop') affordable().forEach(m => noted.upgrades.add(m.id));
    if (v === 'shop') noted.shop = true;
    if (v === 'team') noted.team = M.level().team;
  }
  // What a number in the menu stands for, in words
  const todoText = (v, n) =>
    v === 'auctions'
      ? tr(n === 1 ? 'You were outbid on {0} lot' : 'You were outbid on {0} lots', n)
      : v === 'upgradeShop' && !levelReady()
        ? tr(n === 1 ? '{0} upgrade within reach' : '{0} upgrades within reach', n)
        : WAITING[v](n);
  const mark = (n, t) => (n ? `<em title="${t}" aria-label="${t}">${n}</em>` : '');
  const navHtml = inWords =>
    NAV.map(([title, l]) => {
      const open = l.filter(x => isViewOpen(x[0]));
      return `<div class="navGroup">${title ? `<p>${title}</p>` : ''}${open
        .map(([v, n]) => {
          const k = todo(v),
            t = k ? todoText(v, k) : '';
          return `<button data-action="show" data-id="${v}" data-nav="${v}" aria-current="${v === view}"${t ? ` title="${t}"` : ''}><span>${n}${inWords && t ? `<small>${t}</small>` : ''}</span>${mark(k, t) || (navCounts(v) ? `<small${v === 'grading' ? ` title="${tr('{0} at the grading houses', navCounts(v))}"` : ''}>${navCounts(v)}</small>` : '')}</button>`;
        })
        .join('')}</div>`;
    }).join('');
  function renderNav() {
    markSeen(view);
    put($('nav'), navHtml());
    const tabs = Object.keys(TABS).filter(isViewOpen),
      hiddenWork = VIEWS.filter(x => !TABS[x[0]]).reduce((a, x) => a + todo(x[0]), 0);
    put(
      $('tabbar'),
      tabs
        .map(
          v =>
            `<button data-action="show" data-id="${v}" data-nav="${v}" aria-current="${v === view}">${icon(TABS[v])}<span>${VIEWS.find(x => x[0] === v)[1]}</span>${todo(v) ? mark(todo(v), todoText(v, todo(v))) : ''}</button>`,
        )
        .join('') +
        `<button data-action="more" aria-current="${!TABS[view] && view !== 'settings'}">${icon('more')}<span>${tr('More')}</span>${mark(hiddenWork, tr('{0} to do', hiddenWork))}</button>`,
    );
    const g = $('gear');
    g.setAttribute('aria-current', view === 'settings');
    put(g, icon('gear') + (newVersion ? '<em></em>' : ''));
  }
  const repText = x => M.num(Math.floor(x * 10) / 10, x < 100 ? 1 : 0);
  const gradable = () => M.itemsIn('inv').filter(i => i.grade == null && !i.known && i.condition >= 64);
  const GOALS = [
    [
      tr('Make five sales'),
      tr('Find listings below their estimate and sell them at value.'),
      s => s.stats.sales >= 5,
      'market',
      s => tr('{0} of {1} sales', s.stats.sales, 5),
    ],
    [
      tr('Level up your business'),
      tr("Build cash, net worth and reputation. Upgrades shows what's missing."),
      s => s.level >= 2,
      'upgradeShop',
      s => {
        const n = D.LEVELS[1];
        return [
          tr('Cash {0} of {1}', E(Math.min(s.money, n.c)), E(n.c)),
          tr('Net worth {0} of {1}', E(Math.min(M.netWorth(), n.netWorth)), E(n.netWorth)),
          tr('Reputation {0} of {1}', repText(Math.min(s.rep, n.r)), n.r),
        ].join(', ');
      },
    ],
    [
      tr('Grade a card'),
      tr(
        "Open an account with a grading house and send one that's “Pristine” or better. A grade 10 multiplies its value by six.",
      ),
      s => s.stats.cardsGraded >= 1,
      'grading',
      s => {
        const accounts = D.HOUSES.map(h => D.UPGRADES.find(m => m.id === h.membership));
        if (!accounts.some(m => M.has(m.id)))
          return tr('You need an account first, from {0}', E(Math.min(...accounts.map(m => m.c))));
        if (M.submissions().length)
          return readyCount() ? tr('Your grade is ready to reveal') : tr('Card on its way to a grade');
        const n = gradable().filter(i => i.condition >= 80).length; // “Pristine” or better, as the goal says
        return n
          ? tr(n === 1 ? 'You have {0} card good enough' : 'You have {0} cards good enough', n)
          : tr('No free card good enough yet');
      },
    ],
  ];
  function renderGoal() {
    const s = S();
    while (GOALS[s.goal] && GOALS[s.goal][2](s)) s.goal++;
    const g = M.inTutorial() ? null : GOALS[s.goal];
    put(
      $('goal'),
      g
        ? `<div class="step"><small>${tr('{0} of {1}', s.goal + 1, GOALS.length)}</small><p class="grow"><b>${g[0]}</b> <span>${g[1]}</span><small class="goalProgress">${g[4](s)}</small></p>${g[3] !== view && isViewOpen(g[3]) ? button('show', g[3], tr('Go'), { k: 'ch' }) : ''}<button class="txt" data-action="skipGoals">${tr('Dismiss')}</button></div>`
        : '',
    );
  }

  // ── Charts ──
  function lineChart(d) {
    // one series, one accent, quiet grid
    if (d.length < 2) return `<div class="empty">${tr('Collecting data…')}</div>`;
    const a = Math.min(...d),
      b = Math.max(...d),
      r = b - a || Math.abs(b) || 1,
      p = d
        .map((v, i) => `${((i / (d.length - 1)) * 600).toFixed(1)} ${(232 - ((v - a) / r) * 200).toFixed(1)}`)
        .join('L'),
      t = Math.round((d.length * 5) / 60);
    return `<div class="chart"><svg viewBox="0 0 600 240" preserveAspectRatio="none" aria-hidden="true"><path d="M0 32H600M0 132H600M0 232H600" class="gridLines"/><path d="M0 240L${p}L600 240z" class="area"/><path d="M${p}" class="hairline"/></svg><small class="y1">${E(b)}</small><small class="y2">${E(a)}</small><div class="row spread"><small>${tr('{0} min ago', t || 1)}</small><small>${tr('Now')}</small></div></div>`;
  }
  // The market price of a creature, as a percentage of its usual one
  function priceChart(c) {
    const h = S().priceHistory[c];
    if (h.length < 2) return `<div class="empty">${tr('Collecting data…')}</div>`;
    const a = Math.min(...h),
      b = Math.max(...h),
      y = v => (108 - ((v - a) / (b - a || 1)) * 88).toFixed(1),
      line = h.map((v, i) => `${((i / (h.length - 1)) * 600).toFixed(1)} ${y(v)}`).join('L');
    return `<div class="chart small"><svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20H600M0 108H600" class="gridLines"/><path d="M0 120L${line}L600 120z" class="area"/><path d="M${line}" class="hairline"/></svg><small class="y1">${pct(b)}</small><small class="y2">${pct(a)}</small><div class="row spread"><small>${tr('{0} min ago', Math.max(1, Math.round((h.length * 7) / 60)))}</small><small>${tr('Now')}</small></div></div>`;
  }
  let openCreature = -1; // the one whose price window is open
  const alertButtons = c =>
    [true, false]
      .map(up => {
        const on = S().alerts.some(a => a.c === c && a.up === up);
        return `<button class="b" data-action="alert" data-id="${c}" data-extra="${up ? 'up' : 'down'}" aria-pressed="${on}">${on ? icon('check') : ''}${tr(up ? 'Up {0}' : 'Down {0}', pct(D.ALERT_AT))}</button>`;
      })
      .join('');
  function showCreature(c) {
    const x = D.CR[c],
      k = S().items.filter(i => i.c === c && !i.team).length;
    openDialog(
      `<div class="dl"><div class="row"><img src="${sprite(c)}" width="56" height="56" class="px" alt=""><div><h2>${x.n}</h2><small>${D.SETS[x.set].n}, ${tagList(x.tags)}</small></div></div><div><div class="row spread"><b>${tr('Market price')}</b><span id="crChange"></span></div><div id="crChart"></div></div><div class="stack"><b>${tr('Tell me when it goes')}</b><div class="twoCols even" id="crAlerts"></div></div><p class="soft">${tr(k === 1 ? 'You have {0} card of this creature.' : 'You have {0} cards of this creature.', k)}</p>${button('close', 0, tr('Close'))}</div>`,
      420,
    );
    openCreature = c;
    updateCreature();
  }
  function updateCreature() {
    if (openCreature < 0 || !$('crChart')) return;
    put($('crChart'), priceChart(openCreature));
    put($('crChange'), changeHtml(openCreature));
    put($('crAlerts'), alertButtons(openCreature));
  }
  const mini = h => {
    const a = Math.min(...h, 0.9),
      b = Math.max(...h, 1.1);
    return `<svg viewBox="0 0 90 26" width="90" height="26" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${h.map((v, i) => `${((i * 90) / Math.max(1, h.length - 1)).toFixed(1)},${(24 - (22 * (v - a)) / (b - a)).toFixed(1)}`).join(' ')}"/></svg>`;
  };
  const priceChange = c => {
    const h = S().priceHistory[c],
      n = h.length;
    return n < 2 ? 0 : h[n - 1] / h[Math.max(0, n - 9)] - 1;
  };
  const changeHtml = c => {
    const x = priceChange(c);
    return `<span class="${x > 0.004 ? 'good' : x < -0.004 ? 'bad' : ''}">${Math.abs(x) < 0.004 ? tr('steady') : (x > 0 ? '+' : '−') + pct(Math.abs(x), 1)}</span>`;
  };

  // ── Views: a fixed template plus a render function ──
  const V = {};
  const SKY = {
    Morning: ['#8fe0ea', '#fff0b8'],
    Afternoon: ['#ffb26b', '#ffe2a0'],
    Night: ['#33246e', '#8a4c9e'],
  };
  function sceneSvg() {
    const f = M.phase(),
      [a, b] = SKY[f],
      n = f === 'Night',
      L = S().premises,
      house = (x, w, h, c, o) =>
        `<path d="M${x} 262V${262 - h}h${w}v${h}z" fill="${c}"/><path d="M${x + w * 0.7} 262V${262 - h}h${w * 0.3}v${h}z" fill="${o}"/>` +
        Array.from({ length: Math.floor(h / 38) }, (_, j) =>
          Array.from(
            { length: Math.floor(w / 34) },
            (_, i) =>
              `<path d="M${x + 12 + i * 34} ${274 - h + j * 38}h14v19h-14z" fill="${n ? ((i * 7 + j * 5 + x) % 3 ? '#ffd76a' : '#2a1d55') : '#ffffffb0'}"/>`,
          ).join(''),
        ).join('');
    const c1 = n ? '#4a3790' : '#f2a18c',
      c2 = n ? '#3d2c7d' : '#dc8270',
      c3 = n ? '#2f4a8c' : '#6fc3c0',
      c4 = n ? '#263d78' : '#4fa8a8',
      w = 360 + L * 45,
      x = 1130 - w;
    return `<svg class="scene" viewBox="0 0 1200 320" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><linearGradient id="ci" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M0 0h1200v320H0z" fill="url(#ci)"/>${n ? Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 197) % 1200}" cy="${(i * 53) % 130}" r="${1 + (i % 3) * 0.6}" fill="#fff"/>`).join('') + '<path d="M628 34a34 34 0 1020 58 38 38 0 01-20-58z" fill="#fff3c4"/>' : `<circle cx="620" cy="${f === 'Morning' ? 72 : 122}" r="38" fill="#fff6cf"/><path d="M820 48q8-18 28-12 12-18 32-4 22-2 22 16z" fill="#fff" opacity=".85"/>`}
<g class="town">${house(570, 130, 206, c1, c2)}${house(700, 110, 132, c3, c4)}</g>${house(1040, 160, 226, c1, c2)}${house(860, 180, 168, c3, c4)}<path d="M0 262h1200v58H0z" fill="${n ? '#241a4d' : '#f7d9a0'}"/><path d="M0 262h1200v7H0z" fill="${n ? '#3b2d70' : '#e3b974'}"/>
<path d="M${x + 14} 130h${w - 28}v156H${x + 14}z" fill="#ffd23f"/><path d="M${x + w - 60} 130h46v156h-46z" fill="#eeb41f"/><path d="M${x + 30} 152h${w - 60}v78H${x + 30}z" fill="${n ? '#fff1b0' : '#22143f'}"/><path d="M${x + 4} 230h${w - 8}v14H${x + 4}z" fill="#fff"/><path d="M${x + 14} 244h${w - 28}v5H${x + 14}z" fill="#c98a00"/>
${Array.from({ length: Math.round(w / 40) }, (_, i, k = w / Math.round(w / 40)) => `<path d="M${x + i * k} 92h${k}v42a${k / 2} 15 0 01-${k} 0z" fill="${i % 2 ? '#fff' : '#ff5a3c'}"/>`).join('')}<path d="M${x} 128h${w}v7H${x}z" fill="#22143f" opacity=".14"/><path d="M${x + w / 2 - 92} 56h184v40H${x + w / 2 - 92}z" fill="#18a999"/><text x="${x + w / 2}" y="84" text-anchor="middle" font-family="Baloo 2,sans-serif" font-weight="800" font-size="25" fill="#fff">${tr('CARDS')}</text></svg>`;
  }
  V.home = {
    t: `<div class="stack"><div class="hero"><div id="pz"></div><div id="px"></div><div id="ph"></div></div><div class="panel figures" id="figures"></div><div class="panel goalBox split" id="pn"></div><div class="g2"><div class="panel"><h2>${tr('Latest sales')}</h2><div id="pu"></div></div><div class="panel" id="pc"></div></div><div class="g2 mirrored"><div class="panel"><h2>${tr('Records')}</h2><div id="pb"></div></div><div class="panel"><div class="row spread"><div><h2>${tr('How business is going')}</h2><div class="price" id="pg1"></div></div><div class="tabs" id="pt"></div></div><div id="gr1"></div></div></div></div>`,
    p() {
      const s = S(),
        N = D.LEVELS[s.level - 1],
        n = D.LEVELS[s.level],
        c = unclaimedCount(),
        inv = s.items.reduce((a, i) => a + M.value(i), 0),
        f = M.phase(),
        top = [...M.itemsIn('shop'), ...M.itemsIn('showcase'), ...M.itemsIn('inv')]
          .slice(0, 40)
          .sort((a, b) => M.value(b) - M.value(a))
          .slice(0, 4 + Math.min(2, s.premises));
      $('ph').className = f === 'Night' ? 'night' : '';
      put($('pz'), sceneSvg());
      put($('px'), top.map(i => zoomable(i)).join(''));
      put(
        $('ph'),
        `<h1>${tr('Day {0}, {1}', s.day, PHASE_NAMES[f])}</h1><p><b>${N.n}</b>${s.stars ? tr(', franchise ×{0}', M.num(1 + 0.25 * s.stars, 2)) : ''}. ${N.d}</p><div class="row">${button('show', 'market', tr('Go shopping'), { k: 'brand g' })}${c ? button('claimAll', 0, tr(c === 1 ? 'Claim {0} achievement' : 'Claim {0} achievements', c), { k: 'g' }) : ''}</div>`,
      );
      put(
        $('pn'),
        n
          ? `<div><h2>${tr('Next stop: {0}', n.n)}</h2><span>${tr('You need {0}, a net worth of {1} and {2} reputation.', E(n.c), E(n.netWorth), M.num(n.r))}</span></div>${button('show', 'upgradeShop', tr('See upgrades'))}`
          : `<div><h2>${tr("You're the king of cardboard")}</h2><span>${tr("What's left: the album, the rare achievements and a franchise.")}</span></div>${button('show', 'collection', tr('Open the album'))}`,
      );
      put(
        $('figures'),
        [
          [tr('In cards'), E(inv)],
          [tr('Wallet, after the fee'), E(M.afterFee(s.wallet))],
          [tr('Profit'), sg(s.stats.profit)],
        ]
          .map(([a, b]) => `<div class="kpi"><small>${a}</small><b>${b}</b></div>`)
          .join('') +
          `<button class="kpi narrowOnly" data-action="repInfo"><small>${tr('Reputation')}</small><b>${repText(s.rep)}</b><small class="link">${tr('How it works')}</small></button>`,
      );
      put($('pt'), rangeTabs());
      const parts = M.worthParts();
      put(
        $('pg1'),
        `${E(M.netWorth())}<small class="worthParts">${[
          [tr('Cash'), parts.cash],
          [tr('In cards'), parts.cards],
          [tr('Wallet'), parts.wallet],
          [tr('Bids and payments due'), parts.pending],
        ]
          .filter(x => x[1] > 0)
          .map(([t, x]) => `<span>${t} ${E(x)}</span>`)
          .join(' + ')}</small>`,
      );
      put($('gr1'), lineChart(s.worthHistory.slice(-F.chart)));
      put(
        $('pc'),
        `<h2>${tr('Your album')}</h2><div class="price">${s.album.length}<small> ${tr('of {0} cards', D.TOTAL)}</small></div><i class="bar accent"><b style="width:${(s.album.length / D.TOTAL) * 100}%"></b></i><div class="minis gap">${s.album
          .slice(-8)
          .reverse()
          .map(k => rawCard({ ed: k >= 5000 ? 1 : 0, c: Math.floor((k % 5000) / 10), v: k % 10 }))
          .join('')}</div><div class="gap">${button('show', 'collection', tr('Open the album'))}</div>`,
      );
      put(
        $('pu'),
        s.recentSales
          .slice(0, 7)
          .map(
            v =>
              `<div class="li"><span class="row"><img src="${sprite(v.c)}" alt="" width="34" height="34" class="px"><span>${M.name(v)}${v.grade != null ? ` <b>${gradeShort(v.grade)}</b>` : ''}</span></span><b class="${tone(v.g)}">${sg(v.g)}</b></div>`,
          )
          .join('') || `<div class="empty">${tr("You haven't sold anything yet. Everyone starts like this.")}</div>`,
      );
      put(
        $('pb'),
        [
          [tr('Best sale'), sg(s.stats.bestSale), 'good'],
          [tr('Worst sale'), sg(s.stats.worstSale), 'bad'],
          [tr('Purchases'), M.num(s.stats.purchases)],
          [tr('Sales'), M.num(s.stats.sales)],
          [tr('Fees'), E(s.stats.feesPaid), 'bad'],
        ]
          .map(([a, b, k]) => `<div class="li"><span>${a}</span><b class="${k || ''}">${b}</b></div>`)
          .join(''),
      );
    },
  };

  const TYPES = [
      ['all', tr('All')],
      ['rawCard', tr('Raw')],
      ['slab', tr('Graded')],
      ['lots', tr('Lots')],
    ],
    SORTS = [
      ['newest', tr('New##plural')],
      ['cheapest', tr('Cheapest')],
      ['priciest', tr('Priciest')],
    ];
  const risk = a =>
    M.has('uv')
      ? `${tr('Fake risk:')} <b class="${a.risk > 30 ? 'bad' : a.risk > 9 ? 'mark' : 'good'}">${pct(a.risk / 100)}</b>`
      : tr('Fake risk: ?');
  const rangeText = a => {
    if (!M.has('filters')) return '?';
    const r = a.it ? M.range(a.it) : a.range;
    return `${E(r[0])} – ${E(r[1])}`;
  };
  const missingFromAlbum = a => M.has('album') && (a.it ? !M.inAlbum(a.it) : false);
  function filteredListings() {
    const q = F.q.toLowerCase(),
      l = S().listings.filter(
        a =>
          (F.mk < 0 || a.k === F.mk) &&
          (F.type === 'all' ||
            (F.type === 'rawCard' && a.type === 'raw') ||
            (F.type === 'slab' && (a.type === 'slab' || a.type === 'bag')) ||
            (F.type === 'lots' && a.its && a.type !== 'bag')) &&
          (!F.maxPrice || a.ask <= F.maxPrice) &&
          (!F.minRarity || (a.it && D.CR[a.it.c].r >= F.minRarity)) &&
          (!F.onlyMissing || missingFromAlbum(a)) &&
          (!q ||
            (
              a.title +
              ' ' +
              a.sellerName +
              ' ' +
              (a.it
                ? M.name(a.it) + ' ' + rarity(a.it) + ' ' + D.CR[a.it.c].tn + ' ' + D.SETS[D.CR[a.it.c].set].n
                : D.LOT_TYPES[a.type].n)
            )
              .toLowerCase()
              .includes(q)),
      );
    return F.sortBy === 'cheapest'
      ? l.sort((a, b) => a.ask - b.ask)
      : F.sortBy === 'priciest'
        ? l.sort((a, b) => b.ask - a.ask)
        : l;
  }
  const listingHtml = a => {
    const m = D.MARKETS[a.k],
      i = a.it;
    return `<div class="tray" style="--c:${m.col}">${a.bargain ? `<span class="flag">${tr('Bargain')}</span>` : ''}<button class="zoomable" data-live data-action="viewListing" data-id="${a.id}" aria-label="${tr('View {0}', esc(a.title))}">${i ? card(i) : lotCard(a)}</button></div><div class="listingBody"><small class="origin"><i style="background:${m.col}"></i>${m.n}, @${a.sellerName}</small><h3>${a.title}</h3><small>${i ? `<b>${rarity(i)}</b>, ${i.grade == null ? conditionOf(i).toLowerCase() : tr('graded')}` : D.LOT_TYPES[a.type].n}${missingFromAlbum(a) ? `, <b class="good">${tr('missing')}</b>` : ''}</small><div class="priceLine"><span class="price">${E(a.ask)}</span>${a.before ? `<s>${E(a.before)}</s>` : ''}</div><small>${tr('Estimate')} <b>${rangeText(a)}</b><br>${risk(a)}</small><div class="acc">${button('viewListing', a.id, tr('Look'), { k: 'quiet ch' })}${button('buy', a.id, tr('Buy'), { k: 'ch', c: a.ask })}</div></div>`;
  };
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const searchBox = label =>
    `<input id="q" type="search" placeholder="${tr('Search')}" autocomplete="off" aria-label="${label}">`;
  const option = (a, id, t, n, on, extra = '') =>
    `<button class="option${on ? ' on' : ''}" aria-pressed="${on}" data-action="${a}" data-id="${id}" ${extra}><span>${t}</span>${n === '' ? '' : `<small>${n}</small>`}</button>`;
  const filterButton = () => `<button class="b ch filterToggle" data-action="filters">${tr('Filters')}</button>`;
  // Buttons in one block, apart from the filters, so the two are not mistaken for each other
  const sortBox = id =>
    `<div class="sortBox" role="group" aria-label="${tr('Sort by')}"><span>${tr('Sort by')}</span><div class="segmented" id="${id}"></div></div>`;
  const NO_FILTERS = { mk: -1, type: 'all', q: '', maxPrice: 0, minRarity: 0, onlyMissing: false };
  const isFiltered = () => Object.keys(NO_FILTERS).some(k => F[k] !== NO_FILTERS[k]);
  function syncFilters() {
    for (const k of ['q', 'minRarity']) if ($(k)) $(k).value = F[k];
    if ($('maxPrice')) $('maxPrice').value = F.maxPrice || '';
    if ($('onlyMissing')) $('onlyMissing').checked = F.onlyMissing;
    if ($('onlyFree')) $('onlyFree').checked = S().onlyFree;
    if ($('keep-one')) {
      const k = S().keep;
      $('keep-one').checked = k.one;
      $('keep-graded').checked = k.graded;
      $('keep-minR').value = k.minR;
      $('keep-minV').value = k.minV || '';
    }
  }
  V.market = {
    t: `<div class="title"><div><h1 id="mt"></h1><p id="ms"></p></div><div class="rotationInfo"><div id="gt"></div><i class="bar"><b id="gb"></b></i></div><button class="b" data-live data-action="rotateNow" id="rf"></button></div><div class="withFilters"><aside class="filters">${searchBox(tr('Search listings'))}<h3>${tr('Market')}</h3><div id="fm"></div><h3>${tr('Listing type')}</h3><div id="ff"></div><h3>${tr('Card')}</h3><label>${tr('Up to')} <input id="maxPrice" inputmode="numeric" placeholder="${tr('any price')}"></label><label>${tr('Minimum rarity')} <select id="minRarity">${D.RARITIES.map((x, k) => `<option value="${k}">${k ? x.n : tr('Any')}</option>`).join('')}</select></label><label class="check" id="missingBox"><input type="checkbox" id="onlyMissing">${tr('Missing from my album')}</label><div id="fp"></div></aside><div class="results"><div class="listTop">${filterButton()}<span id="clearBox"></span>${sortBox('sortBy')}</div><div class="cardGrid" id="feed"></div><div id="fv"></div></div></div>`,
    m: syncFilters,
    p() {
      const s = S(),
        l = filteredListings(),
        n = k => s.listings.filter(a => a.k === k).length,
        ofType = k =>
          s.listings.filter(
            a =>
              k === 'all' ||
              (k === 'rawCard' && a.type === 'raw') ||
              (k === 'slab' && (a.type === 'slab' || a.type === 'bag')) ||
              (k === 'lots' && a.its && a.type !== 'bag'),
          ).length;
      put(
        $('fm'),
        option('filterMarket', -1, tr('All##markets'), s.listings.length, F.mk < 0) +
          D.MARKETS.map((m, k) =>
            option(
              'filterMarket',
              k,
              m.n,
              M.isMarketOpen(k) ? n(k) : tr('{0} rep', m.rep),
              F.mk === k,
              M.isMarketOpen(k) ? '' : 'disabled',
            ),
          ).join(''),
      );
      put($('ff'), TYPES.map(([k, t]) => option('filterType', k, t, ofType(k), F.type === k)).join(''));
      put($('sortBy'), segmented('sortListings', SORTS, F.sortBy));
      $('missingBox').hidden = !M.has('album');
      const lacking = [
        ['filters', tr('filters')],
        ['uv', tr('lamp')],
        ['magnifier', tr('magnifying glass')],
      ]
        .filter(x => !M.has(x[0]))
        .map(x => x[1]);
      put($('fp'), lacking.length ? `<small>${tr('You could use: {0}', lacking.join(', '))}</small>` : '');
      put($('clearBox'), isFiltered() ? button('clearFilters', 0, tr('Clear filters'), { k: 'ch quiet' }) : '');
      put($('mt'), F.q ? tr('Results for “{0}”', esc(F.q)) : F.mk < 0 ? tr('Street market') : D.MARKETS[F.mk].n);
      const g = s.listings.filter(a => a.bargain).length;
      put(
        $('ms'),
        `${tr(l.length === 1 ? '{0} listing' : '{0} listings', l.length)}${g ? `, <b class="mark">${tr(g === 1 ? '{0} bargain in sight' : '{0} bargains in sight', g)}</b>` : ''}`,
      );
      const manual = M.manualRotation(),
        t = Math.ceil(s.rotation);
      put(
        $('gt'),
        t > 0
          ? `<b>${tr('New stock in {0}', clock(t))}</b><small>${tr("While you're here, it waits until you leave")}</small>`
          : `<b>${tr('New stock is waiting')}</b><small>${tr('It will rotate as soon as you leave.')}</small>`,
      );
      $('gb').style.width = (1 - s.rotation / M.ROTATION_SECONDS) * 100 + '%';
      put(
        $('rf'),
        !manual
          ? tr('Manual rotation: get the Whistle')
          : s.cooldown > 0
            ? tr('Rotate again in {0}s', Math.ceil(s.cooldown))
            : tr('Rotate now'),
      );
      $('rf').disabled = !manual || s.cooldown > 0;
      syncList(
        $('feed'),
        keepPlaces(
          'feed',
          l,
          [F.mk, F.type, F.sortBy, F.q, F.maxPrice, F.minRarity, F.onlyMissing].join(),
          () => false,
        ),
        a => a.id,
        a => (a.gone ? goneHtml(a, tr('No longer on sale')) : listingHtml(a)),
        a => 'listing' + (a.gone ? ' gone' : a.bargain ? ' bargain' : ''),
      );
      put(
        $('fv'),
        l.length
          ? ''
          : `<div class="empty panel">${
              F.mk >= 0 && !n(F.mk)
                ? t > 0
                  ? tr(
                      '{0} has nothing right now. New stock in {1}, once you leave the market.',
                      D.MARKETS[F.mk].n,
                      clock(t),
                    )
                  : tr('{0} has nothing right now. New stock arrives when you leave the market.', D.MARKETS[F.mk].n)
                : tr('Nothing with those filters. Change them or come back after the market rotates.')
            }</div>`,
      );
    },
  };
  V.deals = {
    t: `<div class="title"><div><h1>${tr('Daily deals')}</h1><p>${tr('Four checked, authentic, discounted cards. New ones every morning.')}</p></div><b id="od"></b></div><div class="cardGrid" id="ol"></div><div class="empty panel" id="oe" hidden>${tr('You have bought them all. Tomorrow morning there will be four more.')}</div>`,
    p() {
      const s = S();
      put(
        $('od'),
        tr(
          'Refreshes in {0}m {1}s',
          Math.floor((M.DAY_LENGTH - s.time) / 60),
          Math.floor((M.DAY_LENGTH - s.time) % 60),
        ),
      );
      syncList(
        $('ol'),
        s.dailyDeals,
        d => d.id,
        d =>
          `<div class="tray" style="--c:#ff5a3c"><span class="flag">−${pct(1 - d.ask / d.before)}</span>${zoomable(d.it)}</div><div class="listingBody"><h3>${M.name(d.it)}</h3><small><b>${rarity(d.it)}</b>, ${d.it.grade != null ? M.gradeText(d.it) : conditionOf(d.it).toLowerCase()}</small><div class="priceLine"><span class="price">${E(d.ask)}</span><s>${E(d.before)}</s></div><small>${tr('Worth')} <b>${E(M.value(d.it))}</b><br><b class="good">${tr('Authenticity guaranteed')}</b></small><div class="acc">${button('deal', d.id, tr('Buy'), { k: 'ch', c: d.ask })}</div></div>`,
        'listing',
      );
      $('oe').hidden = !!s.dailyDeals.length;
    },
  };
  const MAGPIE_ART = `<svg viewBox="0 0 96 84" aria-hidden="true"><path d="M58 60L95 74l-3 7-40-8z" fill="#17336b"/><path d="M58 58l34 10-2 5-36-6z" fill="#2f63c4"/><path d="M20 84q-4-34 24-40 28 4 28 40z" fill="#12141c"/><path d="M27 84q0-24 17-26 17 2 17 26z" fill="#f4f6fb"/><path d="M58 50q18 10 12 34h-9q6-18-3-34z" fill="#24509f"/><path d="M61 56q7 8 6 18l-5 1q1-10-1-19z" fill="#fff"/><path d="M22 30Q22 6 45 6t23 24q0 20-23 20T22 30z" fill="#1b1e2a"/><path d="M50 7q18 3 18 23 0 14-12 18 8-20-6-41z" fill="#2a3350"/><circle cx="37" cy="25" r="6" fill="#fff"/><circle cx="56" cy="25" r="6" fill="#fff"/><circle cx="38" cy="26" r="3"/><circle cx="55" cy="26" r="3"/><path d="M29 17l14 5M64 17l-14 5" stroke="#07080c" stroke-width="3.4" stroke-linecap="round"/><path d="M39 31q8-4 15 0L36 58q-1-16 3-27z" fill="#3a3f4f"/><path d="M39 31q8-4 15 0L42 48q-3-9-3-17z" fill="#5c6376"/><circle cx="56" cy="25" r="8.6" fill="none" stroke="#f5ab00" stroke-width="2.2"/><path d="M64 29q7 14-1 27" stroke="#f5ab00" stroke-width="1.6" fill="none"/><circle cx="35" cy="59" r="5" fill="#ffc83d"/><path d="M33 57h4" stroke="#fff3c4" stroke-width="1.6"/></svg>`;
  V.auctions = {
    t: `<div class="title"><div><h1>${tr('The Magpie')}</h1><p>${tr("Fast auctions. Watch who sweats, wait for your moment and don't feed the magpie.")}</p></div></div><div class="pitGrid"><div class="panel lotList"><h3>${tr('Live lots')} <span id="ln"></span></h3><div class="lotWrap" id="ll"></div></div><div class="panel pit" id="pit"><div class="top"><div id="lc"></div><div class="grow" id="li"></div><div class="magpie"><p id="lu"></p>${MAGPIE_ART}</div></div><div class="bidSummary"><div id="lp"></div><div><small>${tr('Closes in')}</small><div class="bigNumber" id="lotRow"></div></div></div><h4 class="subhead">${tr('In the pit')}</h4><div id="lr"></div><h4 class="subhead">${tr('Bids')}</h4><div class="bids" id="lf"></div><div class="twoCols" style="grid-template-columns:2fr 1fr" id="lb"></div><div class="row gap"><label class="row soft">${tr('Jump bid')} <input id="jump" inputmode="numeric" size="8" placeholder="${tr('amount')}"></label>${button('jump', 0, tr('Jump'), { k: 'ch' })}<small>${tr('A big jump scares off the sweating ones.')}</small></div><div class="row gap" id="ltope"><label class="row soft">${tr('Proxy ceiling')} <input id="ceiling" inputmode="numeric" size="8" placeholder="${tr('maximum')}"></label>${button('ceiling', 0, tr('Set'), { k: 'ch' })}<small id="lto"></small></div><p class="soft gap" id="lx"></p></div><div class="panel empty" id="pv">${tr('The Magpie is looking for stock. Back in a few seconds.')}</div></div>`,
    p() {
      const s = S();
      let l = s.lots.find(x => x.id === F.selectedLot);
      if (!l && s.lots[0]) {
        l = s.lots[0];
        F.selectedLot = l.id;
      }
      put($('ln'), s.lots.length);
      $('pit').hidden = !l;
      $('pv').hidden = !!l;
      syncList(
        $('ll'),
        s.lots,
        x => x.id,
        x =>
          `<button class="lotRow ${x.id === F.selectedLot ? 'on' : ''}" data-action="selectedLot" data-id="${x.id}">${card(x.it)}<span><b>${M.name(x.it)}</b><small>${rarity(x.it)}</small><br><b>${E(x.price)}</b></span><span>${tr('{0}s', Math.max(0, Math.ceil(x.t)))}<br><small class="${x.leader === 'you' ? 'good' : ''}">${x.leader === 'you' ? tr('Winning') : tr('Open')}</small></span></button>`,
      );
      if (!l) return;
      const you = l.leader === 'you',
        m = M.minBid(l);
      put($('lc'), zoomable(l.it));
      put(
        $('li'),
        `<h2>${M.name(l.it)}</h2><span class="soft">${rarity(l.it)}, ${l.it.grade != null ? M.gradeText(l.it) : conditionOf(l.it)}</span><p class="gap">${tr('Est. value')} <b class="good">${E(l.valueThen)}</b><br><small>${tr('{0} watching, {1} with a paddle up', l.watching, l.rivals.filter(r => r.st !== 'out').length)}<br>${tr('Authenticity: {0}', M.has('uv') ? (l.suspicious ? `<b class="bad">${tr('suspicious')}</b>` : `<b class="good">${tr('looks clean')}</b>`) : tr('you need the lamp'))}</small></p>`,
      );
      put($('lu'), l.says);
      put(
        $('lp'),
        `<small>${tr(l.n === 1 ? 'Highest bid, {0} bid' : 'Highest bid, {0} bids', l.n || 0)}</small><div class="bigNumber ${you ? 'good' : ''}">${E(l.price)}</div><b class="${you ? 'good' : 'bad'}">${you ? tr("It's yours") : l.leader ? tr('{0} has it', l.leader) : tr('Starting price')}</b>`,
      );
      put($('lotRow'), `0:${String(Math.max(0, Math.ceil(l.t))).padStart(2, '0')}`);
      put(
        $('lr'),
        l.rivals
          .map(
            r =>
              `<span class="rivals ${r.n === l.leader ? 'leader' : r.st}">${r.n}, ${r.n === l.leader ? tr('winning') : { lurking: tr('lurking'), sweating: tr('sweating'), out: tr('out') }[r.st]}</span>`,
          )
          .join(''),
      );
      put(
        $('lf'),
        l.bids
          .map(
            p =>
              `<div class="li ${p.q === 'you' ? 'you' : ''}"><span>${p.q === 'you' ? tr('You') : p.q}</span><b>${E(p.p)}</b></div>`,
          )
          .join('') || `<div class="empty">${tr('Nobody dares yet.')}</div>`,
      );
      put(
        $('lb'),
        (you
          ? `<button class="b g" disabled>${tr("You're winning. Hold on.")}</button>`
          : button('bidOn', l.id, tr('Bid {0}', E(m)), { k: 'brand g', c: m })) +
          button('buyOut', l.id, tr('Buy out {0}', E(l.buyout)), { k: 'gold g', c: l.buyout - (you ? l.price : 0) }),
      );
      $('ltope').hidden = !M.has('proxyBid');
      put($('lto'), l.ceiling ? tr('Active ceiling: {0}', E(l.ceiling)) : tr('Defends your bid while you look away.'));
      const g = l.valueThen - (you ? l.price : m);
      put(
        $('lx'),
        `${tr("Win now and you're")} <b class="${tone(g)}">${tr(g >= 0 ? '{0} under' : '{0} over', E(Math.abs(g)))}</b> ${tr('its value.')}`,
      );
    },
  };
  V.trends = {
    t: `<div class="title"><div><h1>${tr('Trends')}</h1><p>${tr("Prices breathe. Buy the dip and don't sell with sweaty hands.")}</p></div></div><div class="g2 loose"><div class="panel"><h2>${tr('Biggest movers')}</h2><div id="tm"></div></div><div class="stack" style="align-content:start"><div class="panel" id="te"></div><div class="panel"><h2>${tr('News')}</h2><div id="tn"></div></div></div></div><div class="panel gap" id="ta"></div><div class="panel gap"><h2>${tr('Your cards, up and down')}</h2><div id="ty"></div></div>`,
    p() {
      const s = S(),
        l = D.CR.map(c => [c, priceChange(c.id)])
          .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
          .slice(0, 14),
        f = c =>
          `<div class="li"><span class="row"><img src="${sprite(c.id)}" width="34" height="34" style="image-rendering:pixelated" alt=""><span><button class="nameLink" data-action="creature" data-id="${c.id}">${c.n}</button><br><small>${D.SETS[c.set].n}, ${tagList(c.tags)}</small></span></span><span class="row"><span class="${tone(priceChange(c.id))}">${mini(s.priceHistory[c.id])}</span><b style="min-width:62px;text-align:right">${changeHtml(c.id)}</b></span></div>`;
      put($('tm'), l.map(x => f(x[0])).join(''));
      const e = s.event && D.EVENTS[s.event.k];
      put(
        $('te'),
        `<h2>${tr('Event')}</h2>` +
          (e
            ? `<p class="gap"><b class="mark">${e.n}</b><br>${e.t.replace('{s}', D.SETS[s.event.set].n)}</p><p class="soft">${tr('{0} for {1}s.', e.magpie ? tr("More lots at the Magpie's") : tr('Prices ×{0}{1}', M.num(e.m, 2), e.tags.length ? tr(' on {0}', tagList(e.tags)) : ''), Math.ceil(s.event.t))}</p>`
            : `<p class="soft gap">${tr("Quiet market. It won't last.")}</p>`),
      );
      put(
        $('tn'),
        s.news
          .map(
            n =>
              `<div class="li"><span>${n.t}</span><b class="${n.rising == null ? '' : n.rising ? 'good' : 'bad'}">${n.rising == null ? '' : n.rising ? tr('Up') : tr('Down')}</b></div>`,
          )
          .join(''),
      );
      $('ta').hidden = !s.alerts.length;
      put(
        $('ta'),
        `<h2>${tr('Your price alerts')}</h2><div>${s.alerts
          .map(a => {
            const x = s.priceHistory[a.c].at(-1) / a.from - 1;
            return `<div class="li"><span><button class="nameLink" data-action="creature" data-id="${a.c}">${D.CR[a.c].n}</button><br><small>${tr(a.up ? 'When it goes up {0}. So far: {1}' : 'When it goes down {0}. So far: {1}', pct(D.ALERT_AT), (x > 0 ? '+' : x < 0 ? '−' : '') + pct(Math.abs(x)))}</small></span><button class="b ch" data-action="alert" data-id="${a.c}" data-extra="${a.up ? 'up' : 'down'}">${tr('Remove')}</button></div>`;
          })
          .join('')}</div>`,
      );
      const owned = [...new Set(s.items.map(i => i.c))].sort((a, b) => priceChange(b) - priceChange(a)),
        z = owned.length > 8 ? [...owned.slice(0, 4), ...owned.slice(-4)] : owned;
      put(
        $('ty'),
        z.map(c => f(D.CR[c])).join('') || `<div class="empty">${tr("You don't have any cards yet.")}</div>`,
      );
    },
  };

  const INV_TYPES = [
    ['all', tr('All')],
    ['rawCard', tr('Raw')],
    ['slab', tr('Graded')],
    ['toSell', tr('To sell')],
    ['kept', tr('To keep')],
    ['showcase', tr('Showcase')],
  ];
  const INV_SORTS = [
    ['recent', tr('Recent')],
    ['value', tr('Value')],
    ['margin', tr('Margin')],
    ['rarity', tr('Rarity')],
    ['conditionOf', tr('Condition')],
  ];
  const ofInventory = k => {
    const kept = (k === 'toSell' || k === 'kept') && M.keptIds();
    if (kept)
      return M.itemsIn('inv').filter(i => (k === 'kept' ? kept.has(i.id) : !kept.has(i.id) && !(i.fake && i.known)));
    return S().items.filter(
      i =>
        i.st !== 'team' &&
        !i.team &&
        (k === 'showcase'
          ? i.st === 'showcase'
          : i.st !== 'showcase' && (i.st === 'inv' || !S().onlyFree) && ofKind(i, k)),
    );
  };
  const ofKind = (i, k) => k === 'all' || (i.grade == null) === (k === 'rawCard');
  // “3/12” when “Only available” is hiding some
  const countText = k => {
    const n = ofInventory(k).length,
      total = ['all', 'rawCard', 'slab'].includes(k)
        ? S().items.filter(i => !i.team && !['team', 'showcase'].includes(i.st) && ofKind(i, k)).length
        : n;
    return n === total ? n : `<span title="${tr('{0} free of {1}', n, total)}">${n}/${total}</span>`;
  };
  // What “Only available” is keeping out of sight, so an empty list never looks like lost cards
  function hiddenHtml() {
    if (!S().onlyFree || !['all', 'rawCard', 'slab'].includes(F.inv)) return '';
    const l = S().items.filter(i => ['listed', 'grading', 'shop'].includes(i.st) && !i.team && ofKind(i, F.inv)),
      n = st => l.filter(i => i.st === st).length,
      where = [
        [n('listed'), tr('for sale')],
        [n('grading'), tr('being graded')],
        [n('shop'), tr('in the shop window')],
      ]
        .filter(x => x[0])
        .map(x => x.join(' '))
        .join(', ');
    return l.length
      ? `<div class="panel split hiddenCards"><span>${tr(l.length === 1 ? '{0} card is hidden: {1}.' : '{0} cards are hidden: {1}.', l.length, where)}</span>${button('showBusy', 0, tr(l.length === 1 ? 'Show it' : 'Show them'), { k: 'ch' })}</div>`
      : '';
  }
  // What you would make by selling at value, once the fee is paid
  const margin = i => M.afterFee(M.value(i)) - (i.paid || 0);
  function inventoryList() {
    const k = {
        recent: i => i.id,
        value: M.value,
        margin,
        rarity: i => D.CR[i.c].r * 1e9 + M.value(i),
        conditionOf: i => i.condition,
      }[F.invSort],
      q = F.q.toLowerCase();
    return ofInventory(F.inv)
      .filter(i => !q || M.name(i).toLowerCase().includes(q))
      .sort((a, b) => k(b) - k(a));
  }
  // The free cards on screen: what “List everything” and the bundle work with
  const listable = () => {
    const kept = M.keptIds();
    return inventoryList().filter(i => i.st === 'inv' && !(i.fake && i.known) && !kept.has(i.id));
  };
  const cheapOnes = () => {
    const kept = M.keptIds();
    return M.itemsIn('inv').filter(i => M.value(i) < bulkThreshold() && !kept.has(i.id));
  };
  const originText = i =>
    i.origin >= 0
      ? tr('From {0}', D.MARKETS[i.origin].n)
      : {
          '-1': tr('Daily deal'),
          '-2': tr('From a pack'),
          '-3': tr('From the Magpie'),
          '-4': tr('From the team'),
        }[i.origin] || '';
  const knownFakes = () => M.itemsIn('inv').filter(i => i.fake && i.known);
  // The three houses, always in the same order. Without an account the button leads to opening one.
  const houseButtons = i =>
    `<div class="houses" role="group" aria-label="${tr('Grade##verb')}">${D.HOUSES.map(h => {
      const p = h.fee + h.shipping,
        open = M.has(h.membership);
      return open
        ? `<button class="houseButton" data-live data-action="sendToGrade" data-id="${i.id}" data-extra="${h.id}" data-cost="${p}" title="${tr('Grade at {0} for {1}', h.n, E(p))}">${logo(h.id)}<span>${h.n}</span><small>${E(p)}</small></button>`
        : `<button class="houseButton closed" data-action="show" data-id="grading" title="${tr('You have no account with {0}. Open one in Grading.', h.n)}">${logo(h.id)}<span>${h.n}</span><small>${tr('No account')}</small></button>`;
    }).join('')}</div>`;
  // Graded cards and known fakes fill the same row as the three houses, so every card lines up
  const gradingRow = i =>
    i.fake && i.known
      ? `<div class="houseNote"><span>${tr('Fake')}<small>${tr('No house will grade it')}</small></span></div>`
      : i.grade == null
        ? houseButtons(i)
        : `<div class="houseNote">${logo(i.house)}<span>${M.gradeText(i)}<small>${tr('Graded##card')}</small></span>${M.has('recert') ? button('crack', i.id, tr('Crack capsule'), { k: 'ch' }) : ''}</div>`;
  const timeLeft = t => (t >= 60 ? clock(t) : tr('{0}s', Math.max(0, Math.ceil(t))));
  function busyHtml(i) {
    if (i.st === 'grading') {
      const j = S().grading.find(x => x.id === i.id),
        ready = j && j.t >= j.t0;
      return j
        ? `<div class="busy"><span class="row">${logo(j.house)}<span><b>${ready ? tr('Ready to reveal') : tr('At {0} Grading', houseOf(j.house).n)}</b><small>${ready ? '' : tr('{0} left', timeLeft(j.t0 - j.t))}</small></span></span>${ready ? button('reveal', i.id, tr('Reveal'), { k: 'ch primary' }) : ''}</div>`
        : '';
    }
    if (i.st === 'listed')
      return `<div class="busy"><span><b>${tr('For sale at {0}', E(i.price))}</b><small>${tr('{0} left', timeLeft(i.t))}</small></span>${button('unlist', i.id, tr('Take down'), { k: 'ch' })}</div>`;
    if (i.st === 'shop')
      return `<div class="busy"><span><b>${tr('In the shop window')}</b><small>${E(M.value(i) * (1 + D.PREMISES[S().premises].m))}</small></span>${button('takeOffDisplay', i.id, tr('Remove'), { k: 'ch' })}</div>`;
    return `<div class="busy"><span><b>${tr('In the showcase')}</b><small>${tr('Not for sale, takes no slot')}</small></span>${button('showcase', i.id, tr('Take out'), { k: 'ch' })}</div>`;
  }
  const hint = (t, d) => `<span title="${d}">${t}</span>`,
    CENTRING_HINT = tr(
      'How centred the picture is. Below 70 the grade stops at 9, and below 60 at 8. The magnifying glass shows it.',
    ),
    LEAN_HINT = tr('Which way the picture leans. It only describes it: what counts is the centring.');
  // A small mark that explains itself when you point at it, tap it or reach it with the keyboard
  const tip = (t, k = '') =>
    t
      ? `<button type="button" class="tip ${k}" aria-label="${esc(sentence(t))}">${icon('info')}<span role="tooltip">${sentence(t)}</span></button>`
      : '';
  const itemHtml = (i, isKept) => {
    const v = M.value(i),
      g = margin(i),
      isFree = i.st === 'inv',
      L = M.has('magnifier'),
      percent = S().listing.percent;
    return `<div class="cardRow">${zoomable(i)}<div class="grow"><h3>${M.name(i)}</h3><small><b>${rarity(i)}</b>, ${i.grade != null ? M.gradeText(i) : conditionOf(i)}<br>${originText(i)}</small>${i.misprint ? `<span class="chipTag" title="${D.MISPRINTS[i.misprint].d}">${D.MISPRINTS[i.misprint].n}</span>` : ''}${isKept ? `<span class="chipTag quiet">${tr('To keep##card')}</span>` : ''}</div></div>${isFree && !F.bundle && S().level >= 2 ? gradingRow(i) : ''}<div class="dataRow">${dd(tr('Paid'), E(i.paid || 0))}${dd(tr('Value'), E(v))}${dd(hint(tr('Margin'), tr('Selling at value, after the {0} fee', pct(M.sellingFee()))), sg(g), tone(g))}${dd(tr('Market'), changeHtml(i.c))}${dd(hint(tr('Centring'), CENTRING_HINT), L ? centring(i) : '?')}${dd(hint(tr('Lean'), LEAN_HINT), L ? M.lean(i) : '?')}</div>${
      F.bundle
        ? isFree
          ? `<button class="pickCard" data-live data-action="sel" data-id="${i.id}" aria-pressed="${F.sel.has(i.id)}"><span class="tick">${icon('check')}</span>${F.sel.has(i.id) ? tr('Picked') : tr('Pick##card')}</button>`
          : ''
        : isFree && i.fake && i.known
          ? `<div class="acc">${button('scrap', i.id, tr('Recycle for {0}', E(v)), { k: 'ch primary', x: 'recycle' })}${button('scrap', i.id, tr('Destroy'), { k: 'ch', x: 'destroy', t: tr('It gives nothing back, but +0.2 reputation') })}${button('sell', i.id, tr('Sell'), { k: 'ch quiet', t: tr('Buyers return most fakes, and each return costs 2 reputation') })}</div>`
          : isFree
            ? `<div class="acc">${button('sell', i.id, percent === 100 ? tr('Sell') : tr('Sell at {0}', pct(percent / 100)), { k: 'ch primary' })}${button('price', i.id, tr('Set price'), { k: 'ch' })}${S().level >= 2 && M.itemsIn('shop').length < D.PREMISES[S().premises].h ? button('putOnDisplay', i.id, tr('To the window'), { k: 'ch' }) : ''}</div><button class="b corner" data-live data-action="showcase" data-id="${i.id}" title="${tr("Put in the showcase: won't be sold and takes no slot")}" aria-label="${tr('Showcase')}">${icon('crown')}</button>${tip(M.assistantReason(i, !!isKept), 'onCard')}`
            : busyHtml(i)
    }`;
  };
  V.inventory = {
    t: `<div class="title"><div><h1>${tr('Inventory')}</h1><p id="iu"></p></div></div><div class="withFilters"><aside class="filters">${searchBox(tr('Search your cards'))}<h3>${tr('Show')}</h3><div id="i1"></div><label class="check"><input type="checkbox" id="onlyFree">${tr('Only available')}</label><small class="soft">${tr('Hides cards listed for sale, being graded or in the shop window.')}</small><h3>${tr('What to keep')}</h3><label class="check"><input type="checkbox" id="keep-one">${tr('One of each card')}</label><label class="check"><input type="checkbox" id="keep-graded">${tr('Graded cards')}</label><label>${tr('From this rarity up')}<select id="keep-minR"><option value="0">${tr('Any, keep none')}</option>${D.RARITIES.slice(
      1,
    )
      .map((r, i) => `<option value="${i + 1}">${r.n}</option>`)
      .join(
        '',
      )}</select></label><label>${tr('Worth this much or more')}<input id="keep-minV" inputmode="numeric" placeholder="${tr('No limit')}"></label><small class="soft">${tr('The rest is for sale. Listing everything, bundles and filling the window skip what you keep. You can always sell a card on its own.')}</small><h3>${tr('Your market')}</h3><div id="im"></div></aside><div class="results"><div class="listTop">${filterButton()}<div class="row" id="ia"></div>${sortBox('invSort')}</div><div class="inv sameHeight" id="il"></div><div id="iv"></div></div></div>`,
    m: syncFilters,
    p() {
      const l = inventoryList(),
        s = S(),
        percent = s.listing.percent;
      put($('iu'), tr("{0} of {1} slots. Showcase and shop don't count.", M.usedSlots(), M.capacity()));
      put($('invSort'), segmented('sortInventory', INV_SORTS, F.invSort));
      put($('i1'), INV_TYPES.map(([k, t]) => option('filterInventory', k, t, countText(k), F.inv === k)).join(''));
      const mv = [...new Set(s.items.map(i => i.c))]
        .sort((a, b) => Math.abs(priceChange(b)) - Math.abs(priceChange(a)))
        .slice(0, 8)
        .map(c => `<div class="mv"><span>${D.CR[c].n}</span>${changeHtml(c)}</div>`)
        .join('');
      put($('im'), mv || `<span class="soft">${tr('No cards yet.')}</span>`);
      const sel = s.items.filter(i => F.sel.has(i.id) && i.st === 'inv'),
        total = sel.reduce((a, i) => a + M.value(i), 0) * 0.72,
        kept = M.keptIds(),
        bulk = cheapOnes(),
        left = 3 - sel.length,
        house = usualHouse(),
        toGrade = pickedGradable().length,
        free = listable().length;
      put(
        $('ia'),
        F.bundle
          ? `${button('selectAll', 0, tr('All'), { k: 'ch' })}${button('selectBulk', 0, tr('Pick the cheap ones ({0})', bulk.length), { k: 'ch' })}${button('listSelection', 0, tr('List {0}##several', sel.length), { k: 'ch', no: !sel.length })}${house ? button('gradeSelection', 0, tr('Grade {0} at {1} for {2}', toGrade, house.n, E(toGrade * (house.fee + house.shipping))), { k: 'ch', no: !toGrade }) : ''}${button('sellSelection', 0, left > 0 ? tr('Sell as bundle') : tr('Sell as bundle for {0}', E(total)), { k: 'ch', no: left > 0 })}${button('bundleMode', 0, tr('Cancel'), { k: 'ch quiet' })}<small>${tr('A bundle needs at least 3 cards. It sells instantly at 72% of value, no fee.')}</small>`
          : `${button('all', 0, s.listing.ask ? tr('List everything') : tr('List everything at {0}', pct(percent / 100)), { k: 'ch', no: !free })}${s.listing.ask ? '' : button('all', 'ask', tr('Change'), { k: 'ch quiet' })}${M.has('autopilot') ? button('assistant', 0, assistantOn() ? tr('Assistant: on') : tr('Assistant: off'), { k: 'ch' }) : ''}${button('bundleMode', 0, tr('Pick several'), { k: 'ch', no: !M.itemsIn('inv').length })}${knownFakes().length > 1 ? button('scrapAll', 0, tr('Get rid of {0} fakes', knownFakes().length), { k: 'ch' }) : ''}`,
      );
      syncList(
        $('il'),
        keepPlaces(
          'il',
          l.slice(0, 120),
          [F.inv, F.invSort, F.q, s.onlyFree, F.bundle, ...Object.values(s.keep)].join(),
          i => s.items.includes(i),
        ),
        i => i.id,
        i => (i.gone ? goneHtml(i, tr('{0} is gone', i.gone)) : itemHtml(i, kept.has(i.id))),
        i => 'it' + (i.gone ? ' gone' : F.sel.has(i.id) && F.bundle ? ' sel' : ''),
      );
      put(
        $('iv'),
        hiddenHtml() +
          (l.length > 120
            ? `<p class="empty">${tr('And {0} more cards. Use the filters.', l.length - 120)}</p>`
            : l.length
              ? ''
              : `<div class="panel empty">${hiddenHtml() ? tr('No free cards right now.') : tr("Nothing here. The market is full of people who don't know what they have.")}</div>`),
      );
    },
  };
  // The house used to grade several at once: the assistant's, or the first with an account
  const usualHouse = () =>
    [S().auto.house, ...D.HOUSES.map(h => h.id)].map(id => houseOf(id)).find(h => M.has(h.membership));
  const picked = () => M.itemsIn('inv').filter(i => F.sel.has(i.id));
  const pickedGradable = () => picked().filter(i => i.grade == null && !i.known);
  const assistantOn = () => ['grade', 'reveal', 'display', 'sell', 'sellGraded', 'recycle'].some(k => S().auto[k]);
  function showAssistant() {
    const a = S().auto,
      check = (k, t) =>
        `<span class="row"><label class="check"><input type="checkbox" id="auto-${k}" ${a[k] ? 'checked' : ''}>${t}</label><span id="why-${k}">${tip(M.assistantRuleReason(k))}</span></span>`,
      amount = (k, t) => `<input id="auto-${k}" inputmode="numeric" value="${a[k]}" aria-label="${t}">`,
      open = D.HOUSES.filter(h => M.has(h.membership)),
      byHand = M.itemsIn('inv').filter(i => i.byHand).length;
    openDialog(
      `<div class="dl"><div><h2>${tr('Inventory assistant')}</h2><p class="soft">${tr('It goes through your free cards every few seconds. It never sells what you chose to keep, nor touches a card you took back by hand.')}</p></div><div class="autoRules"><div>${check('grade', tr('Send for grading cards worth at least'))}${amount('gradeMin', tr('Grade from this value'))}</div><div><span>${tr('Grading house')}</span><select id="auto-house">${(open.length ? open : D.HOUSES).map(h => `<option value="${h.id}" ${h.id === a.house ? 'selected' : ''}>${h.n}</option>`).join('')}</select></div><div>${check('reveal', tr('Open the capsules when they come back'))}</div><div>${check('display', tr('Fill the shop window with the best ones'))}</div><div>${check('sell', tr('List cards worth at most'))}${amount('sellMax', tr('Sell up to this value'))}</div><div>${check('sellGraded', tr('List graded cards, whatever they are worth'))}</div>${M.has('marketSense') ? `<div>${check('wait', tr('Wait for a good moment to sell'))}</div>` : ''}<div>${check('recycle', tr('Recycle the fakes it finds'))}</div>${byHand ? `<div><span>${tr(byHand === 1 ? '{0} card you took back by hand' : '{0} cards you took back by hand', byHand)}</span>${button('handOver', 0, tr('Hand over'), { k: 'ch' })}</div>` : ''}</div><p class="soft">${open.length ? tr('It lists at your usual price, {0} of value. It grades when the fee is under a quarter of your cash; until then those cards wait in your inventory.', pct(S().listing.percent / 100)) : tr('To grade cards you need an account with a grading house first.')}</p>${button('close', 0, tr('Done'), { k: 'primary g' })}</div>`,
      460,
    );
    if (open.length && !open.some(h => h.id === a.house)) a.house = open[0].id;
  }
  const bulkThreshold = () => 4 + S().level ** 2 * 2;
  V.online = {
    t: `<div class="title"><div><h1>${tr('Online listings')}</h1><p>${tr("Near value, cards sell steadily. Above it, it's a lottery.")}</p></div></div><div class="g4" id="o1"></div><div class="split gap"><p class="soft" id="o5"></p><div class="row" id="o6"></div></div><div class="inv gap" id="o2"></div><div id="o3"></div><div class="panel gap"><div class="row spread"><h2>${tr('Awaiting payment')}</h2><small>${tr('Some pay at once, some think it over and some vanish.')}</small></div><div class="stack gap" id="o4"></div></div>`,
    p() {
      const s = S(),
        l = M.itemsIn('listed'),
        c = M.sellingFee();
      put(
        $('o1'),
        `<div class="panel kpi"><small>${tr('Total sales')}</small><b class="good">${E(s.stats.earned)}</b><small>${tr(s.stats.sales === 1 ? '{0} card' : '{0} cards', M.num(s.stats.sales))}</small></div><div class="panel kpi"><small>${tr('Listed##amount')}</small><b>${E(l.reduce((a, i) => a + i.price, 0))}</b><small>${tr(l.length === 1 ? '{0} listing' : '{0} listings', l.length)}</small></div><div class="panel kpi"><small>${tr('Pending')}</small><b class="mark">${E(s.payments.reduce((a, p) => a + p.p, 0))}</b><small>${tr('{0} pending', s.payments.length)}</small></div><div class="panel kpi"><small>${tr('Wallet')}</small><b>${E(s.wallet)}</b><small>${tr('{0} fee:', pct(c, 1))} <span class="bad">−${E(s.wallet * c)}</span></small>${button('withdraw', 0, s.wallet ? tr('Withdraw {0}', E(s.wallet * (1 - c))) : tr('Nothing to withdraw'), { k: 'primary gap', no: !s.wallet })}${M.has('autoWithdraw') ? `<label class="row gap"><input type="checkbox" id="autoWithdrawBox" ${s.withdrawAutomatically ? 'checked' : ''}>${tr('Automatic')}</label>` : ''}</div>`,
      );
      put(
        $('o5'),
        `${tr('You pay {0} when you withdraw.', pct(c, 1))} ${
          M.has('bot')
            ? tr('Every business level takes some off, and your listing bot already cuts it by a quarter.')
            : tr('Every business level takes a point off, and the Listing bot upgrade cuts it by a quarter.')
        }`,
      );
      put($('o6'), l.length > 1 ? button('repriceAll', 0, tr('Change every price'), { k: 'ch' }) : '');
      syncList(
        $('o2'),
        l,
        i => i.id,
        i => {
          const r = i.price / M.value(i);
          return `<div class="cardRow">${zoomable(i)}<div class="grow"><h3>${M.name(i)}</h3><small>${rarity(i)}, ${i.grade != null ? M.gradeText(i) : conditionOf(i)}</small><p>${tr('You ask')} <b class="good">${E(i.price)}</b> <small>${tr("and it's worth {0}", E(M.value(i)))}</small></p><small>${tr('Sells with a')} <b>${pct(M.chancePerMinute(r))}</b> ${tr('chance per minute')}</small></div></div><i class="bar"><b></b></i><div class="row spread"><small class="countdown"></small>${button('unlist', i.id, tr('Take down'), { k: 'ch' })}</div>`;
        },
        'it',
      );
      for (const i of l) {
        const e = $('o2')._m.get(String(i.id));
        e.querySelector('.bar b').style.width = i.t / 2.4 + '%';
        e.querySelector('.countdown').textContent = tr('Back in your inventory in {0}s', Math.ceil(i.t));
      }
      put(
        $('o3'),
        l.length
          ? ''
          : `<div class="panel empty gap">${tr('You have no active listings. {0}', button('show', 'inventory', tr('Go to inventory'), { k: 'primary' }))}</div>`,
      );
      syncList(
        $('o4'),
        s.payments.length ? s.payments : [{ id: 'v' }],
        p => p.id,
        p =>
          p.it
            ? `${card(p.it)}<div><b>${M.name(p.it)}</b><br><small>${tr("@{0} says it's on the way", p.who)}</small><i class="bar gap"><b></b></i></div><b>${E(p.p)}</b>`
            : `<span class="soft">${tr('Nobody owes you anything.')}</span>`,
        p => (p.it ? 'entryRow' : ''),
      );
      for (const p of s.payments)
        $('o4')._m.get(String(p.id)).querySelector('.bar b').style.width = (p.t / p.t0) * 100 + '%';
    },
  };
  const rate = x => M.num(x, x < 10 ? 1 : 0);
  V.shop = {
    t: `<div class="title"><div><h1>${tr('Shop window')}</h1><p>${tr('Your physical shop. It sells on its own, above value and with no fee.')}</p></div></div><div id="t1"></div><div class="title gap"><h2 id="t2"></h2><div class="row">${button('displayBest', 0, tr('Fill with the best'), { k: 'primary' })}</div></div><div class="tiles" id="t3"></div>`,
    p() {
      const s = S(),
        L = D.PREMISES[s.premises],
        n = D.PREMISES[s.premises + 1],
        l = M.itemsIn('shop'),
        now = M.shopRate(),
        full = M.shopRate(L.h),
        // cheap cards leave first, so the average is weighted the same way the buyers pick
        weights = l.map(i => 1 / Math.sqrt(M.value(i))),
        average = l.length
          ? l.reduce((a, i, k) => a + M.value(i) * weights[k], 0) / weights.reduce((a, b) => a + b, 0)
          : 0,
        income = now.now * average * (1 + L.m),
        toFill = Math.min(6, L.h) - l.length,
        why = [
          l.length && toFill > 0
            ? tr(
                toFill === 1 ? 'Display {0} more card to sell faster.' : 'Display {0} more cards to sell faster.',
                toFill,
              )
            : '',
          now.night < 1 ? tr('It is night: half the usual sales.') : '',
          M.promo()
            ? tr('Your promoter adds {0}.', '+' + pct(M.promo()))
            : tr('A promoter would bring in more people.'),
        ].filter(Boolean);
      put(
        $('t1'),
        `<div class="panel"><div class="split"><div class="row"><span class="badge">${icon('shop')}</span><div><h2>${L.n}</h2><p class="soft">${L.d}</p></div></div></div><div class="g3 gap"><div class="fact"><small>${tr('You sell about')}</small><b>${l.length ? tr('{0} cards per minute', rate(now.now)) : tr('Nothing on display')}</b><small>${tr('With the window full, {0}', rate(full.max * full.fill * now.night))}</small></div><div class="fact"><small>${tr('You take in about')}</small><b>${l.length ? tr('{0} per minute', E(income)) : E(0)}</b><small>${tr('While you keep it stocked')}</small></div><div class="fact"><small>${tr('You charge')}</small><b>${tr('Value +{0}', pct(L.m))}</b><small>${tr(s.stats.shopSales === 1 ? '{0} card sold so far' : '{0} cards sold so far', M.num(s.stats.shopSales))}</small></div></div><p class="soft gap">${why.join(' ')}</p></div>${n ? `<div class="panel gap split"><div><small>${tr('Next premises')}</small><h2>${n.n}</h2><p class="soft">${n.d}</p><p class="gap">${tr('{0} cards on display (now {1}), up to {2} sales per minute (now {3}) and value +{4} (now +{5})', n.h, L.h, rate(M.shopRate(n.h, s.premises + 1).max), rate(full.max * full.fill), pct(n.m), pct(L.m))}</p></div>${button('premises', 0, tr('Move in for {0}', E(n.c)), { k: 'primary', c: n.c })}</div>` : ''}`,
      );
      put($('t2'), tr('On display ({0} of {1})', l.length, L.h));
      syncList(
        $('t3'),
        [...l, ...Array.from({ length: Math.max(0, L.h - l.length) }, (_, j) => ({ id: 'v' + j, n: j }))],
        i => i.id,
        i =>
          i.c == null
            ? freeSlot + `<span class="soft">${tr('Free slot')}</span>`
            : `${zoomable(i)}<span>${M.name(i)}<br><b class="good">${E(M.value(i) * (1 + L.m))}</b></span>${button('takeOffDisplay', i.id, tr('Remove'), { k: 'ch' })}`,
        i => 'tile' + (i.c == null ? ' free' : ''),
      );
    },
  };
  const ruleText = x =>
    [
      tr('Pays up to {0} of value', pct(x.max / 100)),
      tr('Up to {0} of cash per card', pct(x.ceiling / 100)),
      x.minR ? tr('{0} or rarer', D.RARITIES[x.minR].n) : tr('Any rarity'),
      x.keepNew ? tr('Goes first for the ones missing from your album') : tr('Goes for the best margin'),
      tr('Grades cards over {0} at {1}', E(x.gradingMin), houseOf(x.house).n),
    ]
      .map(t => `<li>${t}</li>`)
      .join('');
  V.team = {
    t: `<div class="title"><div><h1>${tr('Team')}</h1><p id="e0"></p><p class="soft" id="boosts"></p></div></div><div class="teamPage"><div class="stack"><div class="panel roster" id="e2"></div><div class="stack" id="e8"><div class="panel"><div class="split"><h2>${tr('Team stock')}</h2><small id="e5"></small></div><div class="strip" id="e4"></div></div><div class="panel" id="e9"><h2>${tr('Latest movements')}</h2><div class="strip" id="e3"></div></div></div></div><div class="stack"><div class="panel" id="hiring"><h2>${tr('Hire')}</h2><div id="e1"></div></div><div class="panel" id="rules"><h2>${tr('How they work')}</h2><div class="strategies" id="e6"></div><div id="e7"></div><details id="ruleBox"><summary>${tr('Your own rules')}</summary><fieldset class="stack gap" id="ruleFields"><label>${tr('Pay at most')} <b id="r1"></b> ${tr('of value')}<input type="range" id="rule-max" min="40" max="100" step="5"></label><label>${tr('Spend per card up to')} <b id="r2"></b> ${tr('of cash')}<input type="range" id="rule-ceiling" min="5" max="60" step="5"></label><label>${tr('Minimum rarity')}<br><select id="rule-minR">${D.RARITIES.map((r, i) => `<option value="${i}">${r.n}</option>`).join('')}</select></label><label>${tr('The appraiser sends cards worth over')}<br><input id="rule-gradingMin" inputmode="numeric" size="8"></label><label>${tr('Preferred grading house')}<br><select id="rule-house">${D.HOUSES.map(c => `<option value="${c.id}">${c.n} Grading</option>`).join('')}</select></label><label class="check"><input type="checkbox" id="rule-keepNew">${tr('Go first for the cards missing from my album')}</label></fieldset></details></div></div></div>`,
    m: syncRules,
    p() {
      const s = S(),
        positions = M.level().team,
        r = s.rules,
        k0 = s.strategy;
      put(
        $('e0'),
        s.team.length
          ? `${tr('{0} of {1} positions filled. Team profit:', s.team.length, positions)} <b class="${tone(s.stats.teamProfit)}">${sg(s.stats.teamProfit)}</b>`
          : tr('A scout buys and a seller sells what comes in. Together they earn, even with the game closed.'),
      );
      const count = k => s.team.filter(e => e.k === k).length,
        managers = count('manager'),
        promoters = count('promoter');
      put(
        $('boosts'),
        [
          managers &&
            tr(
              managers === 1
                ? 'Your manager: the whole team {0} faster, with half the mistakes.'
                : 'Your {1} managers together: the whole team {0} faster, with half the mistakes.',
              pct(M.teamSpeed() - 1),
              managers,
            ),
          promoters &&
            tr(
              promoters === 1
                ? 'Your promoter: {0} more visitors to the shop.'
                : 'Your {1} promoters together: {0} more visitors to the shop.',
              pct(M.promo()),
              promoters,
            ),
        ]
          .filter(Boolean)
          .join(' '),
      );
      const ORDER = Object.keys(D.ROLES),
        free = positions - s.team.length;
      syncList(
        $('e2'),
        s.team.length
          ? [...s.team].sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || b.rank - a.rank)
          : [{ id: 'none' }],
        e => e.id,
        e => {
          if (!e.k)
            return `<span class="soft">${tr('Nobody yet. Hire a scout and a seller first: they work as a pair.')}</span>`;
          const n = D.RANKS[e.rank + 1];
          return `${icon(e.k)}<span class="who"><b>${e.n}</b><small>${D.ROLES[e.k].n}, ${D.RANKS[e.rank].n.toLowerCase()}</small><small class="brings">${M.workerStats(
            e.k,
            e.rank,
          )
            .slice(0, 1)
            .map(
              ([t, v]) => `${t}: <b>${v}</b>`,
            )}</small></span><span class="doing"><small>${sentence(e.last || D.ROLES[e.k].doing)}</small><i class="bar"><b></b></i></span><span class="gain"><b class="${tone(e.profit)}">${sg(e.profit)}</b><small>${tr(e.tasks === 1 ? '{0} task' : '{0} tasks', M.num(e.tasks))}, ${tr(e.mistakes === 1 ? '{0} mistake' : '{0} mistakes', M.num(e.mistakes))}</small></span><span class="acts">${n ? button('train', e.id, tr('Train##verb'), { k: 'ch', t: tr('See what training changes') }) : `<small>${tr('Fully trained')}</small>`}</span><button class="b quiet fire" data-live data-action="dismiss" data-id="${e.id}" aria-label="${tr('Fire {0}', e.n)}" title="${tr('Fire {0}', e.n)}">${icon('close')}</button>`;
        },
        'worker',
      );
      for (const e of s.team)
        $('e2')._m.get(String(e.id)).querySelector('.bar b').style.width =
          Math.min(100, (e.t / M.taskTime(e)) * 100) + '%';
      const lacks = ['scout', 'seller'].filter(k => !s.team.some(e => e.k === k));
      put(
        $('e1'),
        free <= 0
          ? `<p class="soft">${tr('Every position is filled. Level up the business to get more.')}</p>`
          : `<p class="soft">${tr(free === 1 ? '{0} free position' : '{0} free positions', free)}</p>` +
              Object.entries(D.ROLES)
                .map(([k, e]) => {
                  const c = M.hireCost(k);
                  return `<div class="hireRow">${icon(k)}<span><span class="row"><b>${e.n}</b>${tip(
                    `${M.workerStats(k, 0)
                      .map(([t, v]) => `${t}: ${v}`)
                      .join('. ')}. ${M.roleStacking(k)}`,
                  )}</span><small>${e.d}</small></span>${button('hire', k, E(c), { k: lacks.includes(k) ? 'ch primary' : 'ch', c, t: tr('Hire for {0}', E(c)) })}</div>`;
                })
                .join(''),
      );
      $('rules').hidden = !s.team.length;
      put(
        $('e6'),
        Object.entries(D.STRATEGIES)
          .map(
            ([k, x]) =>
              `<button class="option strategy${k === k0 ? ' on' : ''}" data-action="useStrategy" data-id="${k}" aria-pressed="${k === k0}" title="${esc(x.d)}">${x.n}</button>`,
          )
          .join(''),
      );
      put(
        $('e7'),
        k0
          ? `<p class="soft">${D.STRATEGIES[k0].d}</p>${button('useOwnRules', 0, tr('Go back to my rules'), { k: 'ch' })}`
          : `<p class="soft">${tr('They follow your own rules. A ready-made strategy sets them for you.')}</p>`,
      );
      $('ruleFields').disabled = !!k0;
      put($('ruleBox').firstElementChild, k0 ? tr('See its rules') : tr('Your own rules'));
      put($('r1'), pct(r.max / 100));
      put($('r2'), pct(r.ceiling / 100));
      const teamCards = [...M.itemsIn('team'), ...M.itemsIn('grading').filter(i => i.team)];
      $('e8').hidden = !s.team.length;
      $('e9').hidden = !s.trades.length;
      put(
        $('e3'),
        s.trades
          .map(
            c =>
              `<div class="tile">${rawCard(c)}<b class="${c.m === 'out' ? 'good' : ''}">${c.m === 'out' ? tr('Sold##movement') : tr('Bought')}</b></div>`,
          )
          .join(''),
      );
      const stored = M.itemsIn('team').length,
        away = teamCards.length - stored;
      put(
        $('e5'),
        [
          tr('{0} of {1} slots', stored, M.teamRoom()),
          away && tr('{0} being graded', away),
          E(teamCards.reduce((a, i) => a + M.value(i), 0)),
        ]
          .filter(Boolean)
          .join(', '),
      );
      syncList(
        $('e4'),
        teamCards.length ? teamCards.slice(0, 40) : [{ id: 'none' }],
        i => i.id,
        i =>
          i.c == null
            ? `<span class="soft">${tr('Empty for now. What the scout buys stays here until it is graded or sold, never in your inventory.')}</span>`
            : `${zoomable(i)}<b>${E(M.value(i))}</b>${i.st === 'team' ? button('rescue', i.id, tr('Keep it'), { k: 'ch' }) : `<small class="soft">${tr('Being graded')}</small>`}`,
        i => (i.c == null ? '' : 'tile'),
      );
    },
  };
  function syncRules() {
    const r = S().rules;
    if (!$('rule-max')) return;
    for (const k of ['max', 'ceiling', 'minR', 'gradingMin', 'house']) $('rule-' + k).value = r[k];
    $('rule-keepNew').checked = r.keepNew;
  }
  V.grading = {
    t: `<div class="title"><div><h1>${tr('Grading##title')}</h1><p>${tr('Three houses that put a grade on your cards. Open an account with one to start sending.')}</p></div>${button('gradeInfo', 0, tr('How grades work'), { k: 'ch' })}</div><div class="g3" id="c1"></div><div class="panel gap"><div class="row spread"><h2 id="c2"></h2><div class="row" id="c3"></div></div><div class="submissions gap" id="c4"></div></div><div class="panel gap"><h2>${tr('Candidates in your inventory')}</h2><p class="soft">${tr('Only free cards, neither listed nor on display, “Near mint” or better.')}</p><div class="stack gap" id="c5"></div></div><div class="panel gap"><h2>${tr('Hall of fame')}</h2><div class="tiles gap" id="c6"></div></div>`,
    p() {
      const s = S(),
        L = M.has('magnifier');
      put(
        $('c1'),
        D.HOUSES.map(c => {
          const yes = M.has(c.membership),
            m = D.UPGRADES.find(m => m.id === c.membership);
          return `<div class="panel house"><div class="row">${logo(c.id)}<h2>${c.n} Grading</h2></div><p class="soft">${c.d}</p><div class="dataGrid">${dd(tr('Price per card'), E(c.fee + c.shipping))}${dd(tr('Takes'), tr('{0}s', c.t * (M.has('insta') ? 0.5 : 1)))}${dd(tr('Resale'), `×${M.num(c.m, 2)}`, c.m >= 1 ? 'good' : '')}${dd(tr('Surprises'), pct(c.chaos))}</div>${c.id === 'dart' ? `<small class="soft">${tr('Now and then it prints a capsule wrong, and some collectors pay dearly for that.')}</small>` : ''}${yes ? `<b class="good accountOpen">${icon('check')} ${tr('Account open')}</b>` : s.level < m.lv ? `<button class="b" disabled>${tr('Opens at level {0}', m.lv)}</button>` : button('buyUpgrade', m.id, tr('Open account for {0}', E(m.c)), { k: 'primary', c: m.c })}</div>`;
        }).join(''),
      );
      const sent = M.submissions();
      put($('c2'), tr('Submissions in progress ({0})', sent.length));
      const n = readyCount(),
        all = n * M.revealPrice();
      put(
        $('c3'),
        n > 1
          ? all
            ? `<small>${tr('One by one is free. Upgrades bring this down to €0.')}</small> ${button('revealAll', 0, tr('Reveal all {0} for {1}', n, E(all)), { k: 'brand', c: all })}`
            : button('revealAll', 0, tr('Reveal all ({0})', n), { k: 'brand' })
          : '',
      );
      syncList(
        $('c4'),
        sent.length ? sent.sort((a, b) => (b.t >= b.t0) - (a.t >= a.t0)) : [{ id: 'v' }],
        j => j.id,
        j => {
          if (!j.house)
            return `<span class="soft">${tr('Nothing sent. You can grade any raw card from your inventory.')}</span>`;
          const i = s.items.find(x => x.id === j.id),
            ready = j.t >= j.t0;
          return `${rawCard(i)}<b>${M.name(i)}</b><small class="row">${logo(j.house)}${ready ? tr('Ready') : timeLeft(j.t0 - j.t)}</small>${ready ? button('reveal', j.id, tr('Reveal'), { k: 'ch primary' }) : `<i class="bar"><b></b></i>${button('cancelGrading', j.id, tr('Cancel'), { k: 'ch quiet', t: tr('You lose the fee') })}`}`;
        },
        j => (j.house ? 'tile' + (j.t >= j.t0 ? ' ready' : '') : ''),
      );
      for (const j of sent) {
        const bar = $('c4')._m.get(String(j.id)).querySelector('.bar b');
        if (bar) bar.style.width = (j.t / j.t0) * 100 + '%';
      }
      const candidates = gradable()
        .sort((a, b) => M.value(b) - M.value(a))
        .slice(0, 6);
      syncList(
        $('c5'),
        candidates.length ? candidates : [{ id: 'v' }],
        i => i.id,
        i =>
          i.c == null
            ? `<span class="soft">${tr('No cards in good shape. Look for “Pristine” and “Gem candidate”.')}</span>`
            : `${zoomable(i)}<div><b>${M.name(i)}</b><br><small>${tr('{0}, centring {1}, worth {2}', conditionOf(i), L ? centring(i) : '?', E(M.value(i)))}</small></div>${houseButtons(i)}`,
        i => (i.c == null ? '' : 'entryRow'),
      );
      put(
        $('c6'),
        s.hallOfFame
          .map(
            f =>
              `<div class="tile">${card(f)}<span>${D.CR[f.c].n}<br><b class="good">${E(f.valueThen)}</b></span></div>`,
          )
          .join('') || `<span class="soft">${tr('Your 24 best grades will go here.')}</span>`,
      );
    },
  };
  const RESTORE = {
    clean: [tr('Clean'), tr('Removes dust and prints. Small gain, but safe.'), 0.75, 0.3],
    press: [tr('Press'), tr('Flattens creases. Big gain; miss and you damage it.'), 1.25, 0.2],
    polish: [tr('Polish'), tr('Raises the print quality of shiny cards.'), 1.05, 0.24],
  };
  // How fast the marker goes, compared with bare hands
  const markerSpeed = () => (M.has('restoreKit') ? 0.5 : M.has('steadyHands') ? 0.67 : 1);
  let minigame = null;
  V.backRoom = {
    t: `<div class="title"><div><h1>${tr('Back room')}</h1><p>${tr('Restore raw cards before grading them. Each can take 30 points of improvement in its life.')}</p></div></div><div class="g2 loose"><div class="panel" id="x1"></div><div class="panel"><h2>${tr('Choose a card')}</h2><div class="stack gap" id="x2"></div></div></div>`,
    p() {
      const l = M.itemsIn('inv')
        .filter(i => i.grade == null && !i.known && (i.restored || 0) < 30)
        .sort((a, b) => M.value(b) - M.value(a))
        .slice(0, 14);
      let i = S().items.find(x => x.id === F.backRoom && x.st === 'inv' && x.grade == null);
      if (!i && !minigame) {
        i = l[0];
        F.backRoom = i ? i.id : 0;
      }
      syncList(
        $('x2'),
        l,
        x => x.id,
        x =>
          `${card(x)}<div><b>${M.name(x)}</b><br><small>${conditionOf(x)}, ${E(M.value(x))}</small></div>${button('backRoom', x.id, x.id === F.backRoom ? tr('Chosen') : tr('Choose'), { k: 'ch' + (x.id === F.backRoom ? ' on' : '') })}`,
        'entryRow',
      );
      if (minigame) return;
      put(
        $('x1'),
        !i
          ? `<div class="empty">${tr('You have no raw cards to restore.')}</div>`
          : `<div class="dl" style="padding:0"><div class="cardRow">${zoomable(i)}<div class="grow"><h2>${M.name(i)}</h2><div class="dataGrid gap">${dd(tr('Condition'), `${conditionOf(i)} (${i.condition}/100)`)}${dd(tr('Print'), `${i.print}/100`)}${dd(tr('Value'), E(M.value(i)))}${dd(tr('Restored'), tr('{0} of 30', i.restored || 0))}</div></div></div>${Object.entries(
              RESTORE,
            )
              .map(([k, r]) => {
                const c = M.restoreCost(i, k),
                  no = (k === 'polish' && (!i.v || i.condition < 64)) || (i.restored || 0) >= 30;
                return `<div class="li"><span><b>${r[0]}${M.has('restoreKit') ? `, ${E(c)}` : ''}</b><br><small>${r[1]}${k === 'polish' && no ? tr(' Needs a shiny card, “Near mint” or better.') : ''}</small></span><span class="row restoreButtons">${M.has('restoreKit') ? button('restoreAuto', k, tr('Automatic'), { k: 'ch', c: no ? null : c, no }) : ''}${button('restoreCard', k, M.has('restoreKit') ? tr('By hand') : E(c), { k: M.has('restoreKit') ? 'ch quiet' : 'gold', c: no ? null : c, no })}</span></div>`;
              })
              .join('')}</div>`,
      );
    },
  };
  function startRestore(k) {
    const i = S().items.find(x => x.id === F.backRoom);
    if (!i || minigame) return;
    const r = RESTORE[k],
      z = 0.12 + Math.random() * (0.76 - r[3]);
    minigame = { k, id: i.id, z, a: r[3], v: r[2] * markerSpeed(), t0: performance.now() };
    const el = $('x1');
    el._h = '';
    el.innerHTML = `<div class="dl" style="padding:0"><div class="cardRow">${card(i)}<div class="grow"><h2>${r[0]} ${M.name(i)}</h2><p class="soft">${tr('Stop the marker inside the green zone. The bright centre is a perfect result.')}</p></div></div><div class="mini"><i style="left:${z * 100}%;width:${r[3] * 100}%"></i><i style="left:${(z + r[3] * 0.36) * 100}%;width:${r[3] * 28}%"></i><b id="needle"></b></div>${button('stopNeedle', 0, tr('Stop'), { k: 'primary g' })}</div>`;
    const moveNeedle = () => {
      if (!minigame) return;
      if (!$('needle')) {
        minigame = null;
        return;
      }
      const x = (((performance.now() - minigame.t0) / 1000) * minigame.v) % 2;
      minigame.x = x > 1 ? 2 - x : x;
      $('needle').style.left = minigame.x * 98.5 + '%';
      requestAnimationFrame(moveNeedle);
    };
    moveNeedle();
  }
  function stopRestore() {
    if (!minigame) return;
    const { x, z, a, k, id } = minigame;
    minigame = null;
    const p = x >= z + a * 0.36 && x <= z + a * 0.64 ? 2 : x >= z && x <= z + a ? 1 : 0;
    restored(p, A.restore(id, k, p));
  }
  // Says how it went
  function restored(p, q) {
    if (q != null) {
      toast(
        p === 2
          ? tr('Perfect: +{0} points.', q)
          : p
            ? tr('Well done: +{0} points.', q)
            : q < 0
              ? tr('Your hand slipped: {0} points.', q)
              : tr('Barely noticeable.'),
      );
      playSound(p === 2 ? [660, 880, 1100] : p ? [520, 660] : [200, 150]);
    }
    $('x1')._h = null;
  }
  V.packs = {
    t: `<div class="title"><div><h1>${tr('Packs')}</h1><p>${tr('Six cards: four regular, one uncommon or better, and one shiny rare or better. Authentic and in good shape.')}</p></div></div><div class="packShelf" id="s1"></div><div class="panel gap"><h2>${tr('Odds')}</h2><div id="s2" style="overflow-x:auto"></div></div>`,
    p() {
      put(
        $('s1'),
        D.SETS.map((c, k) => {
          const top = D.CR.find(x => x.set === k && x.r === 5),
            p = M.packPrice(k),
            t = S().album.filter(x => D.ALBUM_SETS[k].k.includes(x)).length;
          return `<div class="panel packTile"><span class="packArt" style="--h:${[40, 10, 200, 110, 250, 290][k]}"><span>${c.n}</span><img src="${sprite(top.id)}" alt=""><small>${tr('6 cards')}</small></span><small>${tr('{0} of {1} in your album', t, D.ALBUM_SETS[k].k.length)}</small>${button('pack', k, tr('Open for {0}', E(p)), { k: 'gold', c: p })}</div>`;
        }).join(''),
      );
      const o = M.packOdds();
      put(
        $('s2'),
        `<table style="border-spacing:18px 5px;margin-left:-18px;text-align:left"><tr><th>${tr('Rarity')}</th><th>${tr('Cards 1 to 4')}</th><th>${tr('Fifth')}</th><th>${tr('Sixth')}</th></tr>${D.RARITIES.map((r, i) => `<tr><td><b>${r.n}</b></td>${o.map(x => `<td>${pct(x[i], 1)}</td>`).join('')}</tr>`).join('')}</table>`,
      );
    },
  };
  V.collection = {
    t: `<div class="title"><div><h1>${tr('Collection')}</h1><p>${tr('Every card that has passed through your hands. A complete set is worth 10% more.')}</p></div></div><div class="panel" id="k1"></div><div class="panel showcase gap" id="k2"></div><div class="tabs gap" id="k3"></div><div class="panel gap" id="k4"></div>`,
    p() {
      const s = S(),
        n = s.album.length,
        vi = M.itemsIn('showcase');
      put(
        $('k1'),
        `<small>Total</small><div class="price mark">${tr('{0} of {1}', n, D.TOTAL)} <small>(${pct(n / D.TOTAL)})</small></div><i class="bar accent"><b style="width:${(n / D.TOTAL) * 100}%"></b></i>`,
      );
      const cs = vi.map(i => zoomable(i)).join('') + freeSlot.repeat(Math.max(1, 5 - vi.length));
      put(
        $('k2'),
        `<div class="row spread"><div><h2>${tr('Showcase')}</h2><small>${tr("Your gems. They aren't sold, take no slots, and come with you if you open a franchise.")}</small></div>${vi.length ? `<b class="good">${E(vi.reduce((a, i) => a + M.value(i), 0))}</b></div><div class="strip">${cs}</div>` : `</div><p class="soft gap">${tr('Press the crown on a card in your inventory to show it off here')}</p>`}`,
      );
      const C = D.ALBUM_SETS,
        t = k => C[k].k.filter(x => s.album.includes(x)).length;
      put(
        $('k3'),
        C.map((c, k) =>
          button('albumSet', k, `${c.n}${c.ed ? tr(' 1st ed.') : ''} ${t(k)}/${c.k.length}`, {
            k: 'ch' + (F.albumSet === k ? ' on' : ''),
          }),
        ).join(''),
      );
      const c = C[F.albumSet],
        h = t(F.albumSet);
      put(
        $('k4'),
        `<div class="row spread"><h2>${c.n}${c.ed ? tr(', first edition') : ''}</h2><b class="${h === c.k.length ? 'good' : 'soft'}">${h === c.k.length ? tr('Complete: +10% value') : tr('{0} of {1}, {2}', h, c.k.length, pct(h / c.k.length))}</b></div><div class="albumSet">${c.k
          .map(k => {
            const x = { ed: k >= 5000 ? 1 : 0, c: Math.floor((k % 5000) / 10), v: k % 10 },
              yes = s.album.includes(k);
            return `<div class="${yes ? '' : 'missing'}">${yes ? rawCard(x) : emptySlot(x.c)}<span>${M.name({ ...x, ed: 0 })}</span><small>${yes ? `×${s.timesOwned[k] || 1}${s.bestGrade[k] ? tr(', grade {0}', gradeShort(s.bestGrade[k])) : ''}` : tr('Missing')}</small></div>`;
          })
          .join('')}</div>`,
      );
    },
  };
  const rangeTabs = () =>
    [
      [12, '1 min'],
      [60, '5 min'],
      [180, '15 min'],
      [360, '30 min'],
    ]
      .map(([k, t]) => button('chart', k, t, { k: 'ch' + (F.chart === k ? ' on' : '') }))
      .join('');
  V.stats = {
    t: `<div class="title"><div><h1>${tr('Statistics')}</h1><p>${tr("Numbers don't lie. Listings do.")}</p></div></div><div class="panel figures four" id="z1"></div><div class="g2 gap wideLeft loose"><div class="panel"><div class="row spread"><div><h2>${tr('Profit from sales')}</h2><div class="price" id="z2"></div></div><div class="tabs" id="z3"></div></div><div id="z4"></div></div><div class="panel"><h2>${tr('Where the money goes')}</h2><div class="gap" id="z5"></div></div></div><div class="g3 gap" id="z6"></div>`,
    p() {
      const s = S(),
        t = s.stats,
        other = Math.max(0, t.spent - t.gradingSpend),
        spending = [
          [tr('Cards, upgrades and team'), other],
          [tr('Grading'), t.gradingSpend],
          [tr('Selling fees'), t.feesPaid],
        ].sort((a, b) => b[1] - a[1]),
        most = Math.max(1, spending[0][1]),
        list = (h, l) =>
          `<div class="panel"><h2>${h}</h2><div class="gap">${l.map(([a, b]) => `<div class="li"><span>${a}</span><b>${b}</b></div>`).join('')}</div></div>`;
      put(
        $('z1'),
        [
          [tr('Net worth'), E(M.netWorth()), tr('Highest: {0}', E(Math.max(t.peakNetWorth, M.netWorth())))],
          [tr('Earned'), E(t.earned), tr('Best sale: {0}', sg(t.bestSale))],
          [tr('Sales'), M.num(t.sales), tr(t.purchases === 1 ? '{0} purchase' : '{0} purchases', M.num(t.purchases))],
          [tr('Grade 10s'), M.num(t.tens), tr('of {0} graded cards', M.num(t.cardsGraded))],
        ]
          .map(([a, b, c]) => `<div class="kpi"><small>${a}</small><b>${b}</b><small>${c}</small></div>`)
          .join(''),
      );
      put($('z2'), sg(t.profit));
      put($('z3'), rangeTabs());
      put($('z4'), lineChart(s.profitHistory.slice(-F.chart)));
      put(
        $('z5'),
        spending
          .map(
            ([n, x]) =>
              `<div class="share"><span>${n}</span><b>${E(x)}</b><i class="bar"><b style="width:${(x / most) * 100}%"></b></i></div>`,
          )
          .join(''),
      );
      put(
        $('z6'),
        list(tr('Dealing'), [
          [tr('Offers accepted'), t.offersAccepted],
          [tr('Sellers offended'), t.insults],
          [tr('Auctions won'), t.auctionsWon],
          [tr('Shop sales'), M.num(t.shopSales)],
          [tr('Team profit'), sg(t.teamProfit)],
        ]) +
          list(tr('Collection'), [
            [tr('Mythics'), M.num(t.mythics)],
            [tr('Black seals'), t.blackSeals],
            [tr('Printing errors'), t.misprints],
            [tr('Packs opened'), t.packsOpened],
            [tr('Lots opened'), M.num(t.lotsOpened)],
          ]) +
          list(tr('Setbacks'), [
            [tr('Worst sale'), sg(t.worstSale)],
            [tr('Buyers who bolted'), t.noShows],
            [tr('Fakes suffered'), t.fakesFound],
            [tr('Storage units opened'), t.storageUnits],
            [tr('Restorations'), t.restorations],
          ]),
      );
    },
  };
  const MEDALS = ['#b0713c', '#9aa3ad', '#d9a31a'];
  const medal = g =>
    `<svg class="medal" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2l5 8 5-8" fill="none" stroke="${MEDALS[g]}" stroke-width="2.5"/><circle cx="12" cy="15" r="7" fill="${MEDALS[g]}"/><path d="M12 11l1.2 2.5 2.8.4-2 1.9.5 2.7-2.5-1.3-2.5 1.3.5-2.7-2-1.9 2.8-.4z" fill="#fff"/></svg>`;
  V.achievements = {
    t: `<div class="title"><div><h1>${tr('Achievements')}</h1><p id="g0"></p></div><div id="g1"></div></div><i class="bar accent thick"><b id="g3"></b></i><div id="g2"></div>`,
    p() {
      const s = S(),
        all = D.ACHIEVEMENTS.map((x, k) => ({ ...x, k, p: x.progress(s) })),
        got = x => s.achievements.includes(x.k),
        toClaim = all.filter(x => got(x) && !s.claimed.includes(x.k)),
        next = all
          .filter(x => !got(x))
          .sort((a, b) => (a.secret || 0) - (b.secret || 0) || b.p[0] / b.p[1] - a.p[0] / a.p[1] || a.g - b.g),
        done = all.filter(x => s.claimed.includes(x.k)),
        section = (t, l, html, k = 'awards') =>
          l.length
            ? `<h2 class="gap">${t} <small>${l.length}</small></h2><div class="${k}">${l.map(html).join('')}</div>`
            : '';
      put($('g0'), tr('{0} of {1} earned', s.achievements.length, D.ACHIEVEMENTS.length));
      $('g3').style.width = (s.achievements.length / D.ACHIEVEMENTS.length) * 100 + '%';
      put(
        $('g1'),
        toClaim.length > 1
          ? button('claimAll', 0, tr('Claim all: {0}', E(toClaim.reduce((a, x) => a + x.eur, 0))), { k: 'brand' })
          : '',
      );
      put(
        $('g2'),
        section(
          tr('Ready to claim'),
          toClaim,
          x =>
            `<div class="panel award ready">${medal(x.g)}<div class="grow"><h3>${x.n}</h3><small>${x.d}</small></div>${button('claim', x.k, tr('Claim {0}', E(x.eur)), { k: 'ch' })}</div>`,
        ) +
          section(tr('In progress'), next, x =>
            x.secret
              ? `<div class="panel award">${medal(x.g)}<div class="grow"><h3>${tr('Secret achievement')}</h3><small>${tr('Hidden: earn it to see it.')}</small></div></div>`
              : `<div class="panel award">${medal(x.g)}<div class="grow"><div class="row spread"><h3>${x.n}</h3><small>${E(x.eur)}</small></div><small>${x.d}</small>${x.p[1] > 1 ? `<div class="progress"><i class="bar"><b style="width:${Math.min(100, (x.p[0] / x.p[1]) * 100)}%"></b></i><small>${tr('{0} of {1}', M.num(Math.floor(Math.min(...x.p))), M.num(x.p[1]))}</small></div>` : ''}</div></div>`,
          ) +
          section(
            tr('Earned'),
            done,
            x => `<span class="earned" title="${esc(x.d)}">${medal(x.g)}${x.n}</span>`,
            'earnedList',
          ),
      );
    },
  };
  V.upgradeShop = {
    t: `<div id="m1"></div><div id="m2" class="gap"></div>`,
    p() {
      const s = S(),
        N = M.level(),
        n = D.LEVELS[s.level],
        nn = M.netWorth(),
        need = (t, a, b, f) => dd(t, tr('{0} of {1}', f(a), f(b)), a >= b ? 'good' : ''),
        stars = M.starsAvailable();
      put(
        $('m1'),
        `<div class="panel highlight"><div class="split"><div class="row"><span class="badge">${icon('crown')}</span><div><small>${tr('Business level {0}', s.level)}</small><h1>${N.n}</h1><p class="soft">${N.d}</p></div></div></div><div class="g4 gap dataGrid">${dd(tr('Extra listings'), '+' + N.feed)}${dd(tr('Inventory'), tr('{0} slots', M.capacity()))}${dd(tr('Daily reputation'), '+' + N.rep)}${dd(tr('Team positions'), N.team)}</div>${n ? `<div class="nextLevel"><div class="split"><h2>${tr('Next level: {0}', n.n)}</h2>${button('level', 0, tr('Level up'), { k: 'brand', no: s.rep < n.r || nn < n.netWorth || s.money < n.c })}</div><div class="g3 dataGrid needs">${need(tr('Cash'), s.money, n.c, E)}${need(tr('Net worth'), nn, n.netWorth, E)}${need(tr('Reputation'), s.rep, n.r, repText)}</div>${nn < n.netWorth ? `<p class="soft">${tr('Net worth is your cash plus your cards. Upgrades, staff and premises use up cash, so they bring it down.')}</p>` : ''}</div>` : ''}</div>${s.level === 6 ? `<div class="panel goalBox gap split"><div><h2>${tr('Open a franchise')}</h2><p class="soft">${tr('Sell the business and start another with +25% value on every card per star. You keep your album, achievements, showcase and hall of fame.')}</p><small>${tr('First star at a net worth of €5M, then €20M, €45M…')}</small></div>${button('franchise', 0, stars ? tr(stars === 1 ? 'Hand over for {0} star' : 'Hand over for {0} stars', stars) : tr('You need €5M'), { k: 'gold', no: !stars })}</div>` : ''}`,
      );
      put(
        $('m2'),
        D.LEVELS.map((L, k) => {
          const l = D.UPGRADES.filter(m => m.lv === k + 1),
            owned = l.filter(m => M.has(m.id)),
            left = l.filter(m => !M.has(m.id));
          return `<h2 class="gap">${tr('Level {0}: {1} {2}', k + 1, L.n, s.level > k ? '' : `<small>${tr('Locked##level')}</small>`)}</h2>${
            left.length
              ? `<div class="tierGrid">${left
                  .map(
                    m =>
                      `<div class="panel upgradeCard ${s.level > k ? '' : 'no'}"><div class="row spread" style="flex-wrap:nowrap"><h3>${m.n}</h3><small>${E(m.c)}</small></div><small>${m.d}</small>${s.level <= k ? `<button class="b" disabled>${tr('Reach level {0}', k + 1)}</button>` : s.rep < m.rep ? `<button class="b" disabled>${tr('Needs {0} reputation', m.rep)}</button>` : button('buyUpgrade', m.id, tr('Buy for {0}', E(m.c)), { k: 'gold', c: m.c })}</div>`,
                  )
                  .join('')}</div>`
              : ''
          }${
            owned.length
              ? `<details class="ownedUpgrades"><summary>${tr(owned.length === 1 ? '{0} owned##one' : '{0} owned', owned.length)}<span>${owned.map(m => m.n).join(', ')}</span></summary>${owned.map(m => `<div class="li"><b>${m.n}</b><small>${m.d}</small></div>`).join('')}</details>`
              : ''
          }`;
        }).join(''),
      );
    },
  };
  const I18N = window.I18n;
  const formatDate = ts =>
    new Date(ts).toLocaleString(I18N.lang === 'es' ? 'es-ES' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
  function slotHtml(f) {
    const s = S(),
      isCurrent = f.n === slot,
      d = isCurrent
        ? { levelName: M.level().n, day: s.day, netWorth: M.netWorth(), alb: s.album.length, stars: s.stars }
        : f;
    const head = `<div class="row spread"><h3>${tr('Game {0}', f.n)}</h3>${isCurrent ? `<span class="chipTag">${tr('Playing')}</span>` : ''}</div>`;
    if (f.empty)
      return `${head}<p class="soft grow">${tr('Empty. Start another business from scratch.')}</p><div class="acc">${button('slot', f.n, tr('New game'), { k: 'ch' })}</div>`;
    if (f.unreadable)
      return `${head}<p class="soft grow">${tr("This game can't be read")}</p><div class="acc">${button('deleteSlot', f.n, tr('Delete'), { k: 'ch danger' })}</div>`;
    return `${head}<div class="grow"><small>${d.levelName}, ${tr('day {0}', d.day)}${d.stars ? tr(', franchise ×{0}', M.num(1 + 0.25 * d.stars, 2)) : ''}</small><div class="price">${E(d.netWorth)}</div><i class="bar accent gap"><b style="width:${(d.alb / D.TOTAL) * 100}%"></b></i><small>${tr('{0} of {1} cards in the album', d.alb, D.TOTAL)}</small>${f.ts ? `<small>${tr('Last played {0}', formatDate(f.ts))}</small>` : ''}</div><div class="acc">${isCurrent ? button('downloadSave', 0, tr('Download'), { k: 'ch' }) + button('openLoadCode', 0, tr('Load'), { k: 'ch' }) + (backup ? button('restoreBackup', 0, tr('Previous session'), { k: 'ch' }) : '') + button('eraseSave', 0, tr('Start over'), { k: 'ch danger' }) : button('slot', f.n, tr('Play'), { k: 'ch primary' }) + button('deleteSlot', f.n, tr('Delete'), { k: 'ch danger' })}</div>`;
  }
  let backup = null; // the previous session of the game being played
  let newVersion = false; // there is an update this player has not read about
  function markVersionSeen() {
    newVersion = false;
    try {
      localStorage.setItem(STORAGE_KEY + '-version', window.CHANGELOG[0].v);
    } catch {}
  }
  // Every release since the last one this player saw. Before 1.2 the game did not keep track of it.
  function unreadReleases() {
    let last = null;
    try {
      last = localStorage.getItem(STORAGE_KEY + '-version');
    } catch {}
    const at = v => window.CHANGELOG.findIndex(x => x.v === v);
    return window.CHANGELOG.slice(0, at(last) < 0 ? at('1.1') : at(last));
  }
  // Shown once after an update, with time stopped. Whatever else was waiting comes afterwards.
  function showUpdate(releases, next) {
    markVersionSeen();
    M.setLessonOpen(true);
    openDialog(
      `<div class="dl"><div class="row"><span class="badge">${icon('upgrades')}</span><div><h2>${tr('The game has been updated')}</h2><p class="soft">${tr(releases.length === 1 ? 'This has changed since you last played.' : '{0} versions since you last played.', releases.length)}</p></div></div>${releases.map(releaseHtml).join('')}<p class="soft">${tr('You can read it again in Settings.')}</p>${button('close', 0, tr('Carry on playing'), { k: 'brand g' })}</div>`,
      560,
    );
    afterDialog = () => {
      M.setLessonOpen(false);
      next();
    };
  }
  const releaseHtml = x =>
    `<div class="release"><h3>${x.v} <span class="soft">${x.title}</span></h3><small>${releaseDate(x)}</small>${x.groups.map(([t, l]) => `<h4>${t}</h4><ul>${l.map(y => `<li>${y}</li>`).join('')}</ul>`).join('')}</div>`;
  const releaseDate = x =>
    new Date(x.date + 'T12:00').toLocaleDateString(I18N.lang === 'es' ? 'es-ES' : 'en-US', { dateStyle: 'long' });
  // One line per setting: what it is on the left, its control on the right
  const setting = (t, d, control, id = '') =>
    `<div class="setting"><div class="grow"><b>${t}</b>${d || id ? `<small${id ? ` id="${id}"` : ''}>${d}</small>` : ''}</div>${control}</div>`;
  const toggle = (id, t) => `<input type="checkbox" class="switch" id="${id}" aria-label="${t}">`;
  const segmented = (a, l, now) =>
    l.map(([k, t]) => `<button data-action="${a}" data-id="${k}" aria-pressed="${k === now}">${t}</button>`).join('');
  const THEMES = [
    ['', tr('Automatic')],
    ['light', tr('Day')],
    ['dark', tr('Night')],
    ['trainer', tr('Trainer')],
    ['sunset', tr('Sunset')],
    ['forest', tr('Forest')],
    ['ocean', tr('Ocean')],
    ['handheld', tr('Retro console')],
    ['bubblegum', tr('Bubblegum')],
  ];
  // The notices that pop up on their own. Each one can be turned off, sound included.
  const NOTICE_GROUPS = [
    [
      tr('Sales'),
      [
        ['sold', tr('Online sales')],
        ['paying', tr('Buyers about to pay')],
        ['shop', tr('Shop window sales')],
        ['unsold', tr('Cards that come back unsold')],
        ['returned', tr('Fakes that get returned')],
        ['withdrawn', tr('Money withdrawn')],
      ],
    ],
    [
      tr('Grading and auctions'),
      [
        ['grades', tr('Grades ready')],
        ['outbid', tr('When you are outbid')],
        ['won', tr('Auctions you win')],
      ],
    ],
    [
      tr('Market and album'),
      [
        ['events', tr('Market events')],
        ['prices', tr('Price alerts')],
        ['album', tr('New cards in the album')],
        ['achievements', tr('Achievements earned')],
      ],
    ],
  ];
  const NOTICES = NOTICE_GROUPS.flatMap(g => g[1]);
  // One section at a time, with its menu at the side, or along the top on a phone
  const SETTINGS = [
    ['look', tr('Look##settings')],
    ['notices', tr('Notices and sound')],
    ['selling', tr('Selling')],
    ['games', tr('Saved games')],
    ['help', tr('Help and about')],
  ];
  const settingsPart = (id, html) => `<section class="settingsPart" data-part="${id}">${html}</section>`;
  V.settings = {
    t: `<div class="title"><h1>${tr('Settings')}</h1></div><div class="settings"><nav class="settingsNav" id="a9" aria-label="${tr('Settings')}"></nav><div>${settingsPart(
      'look',
      `<div class="panel"><h2>${tr('Theme')}</h2><div class="themes" id="a1" role="group" aria-label="${tr('Theme')}"></div>${setting(
        tr('Language'),
        '',
        `<select id="lang" aria-label="${tr('Language')}"><option value="">${tr('Automatic ({0})', I18N.LANGUAGES[I18N.system])}</option>${Object.entries(
          I18N.LANGUAGES,
        )
          .map(([k, n]) => `<option value="${k}" lang="${k}">${n}</option>`)
          .join('')}</select>`,
      )}${setting(tr('Filter position'), tr('In the market and the inventory'), '<div class="segmented" id="a5"></div>')}${setting(tr('Text size'), tr('Everything grows with it'), '<div class="segmented" id="textSizes"></div>')}${setting(tr('High contrast'), tr('Stronger text and borders, in any theme'), toggle('contrastOn', tr('High contrast')))}</div>`,
    )}${settingsPart(
      'notices',
      `<div class="panel">${setting(tr('Sound'), '', toggle('soundOn', tr('Sound')))}<div class="setting tall"><div class="row spread"><b>${tr('Volume')}</b><b id="volumeText"></b></div><input type="range" id="volume" min="0" max="200" step="10" aria-label="${tr('Volume')}"></div></div><div class="split noticeTop"><p class="soft">${tr('Turned off, they neither show nor sound. Answers to what you do always show.')}</p><span id="a8"></span></div>${NOTICE_GROUPS.map(
        ([title, l]) =>
          `<div class="panel noticeList"><h2>${title}</h2>${l.map(([k, t]) => setting(t, '', toggle('notice-' + k, t))).join('')}</div>`,
      ).join('')}`,
    )}${settingsPart('selling', `<div class="panel"><div class="setting tall"><div class="row spread"><b>${tr('Your usual price')}</b><b id="a6"></b></div><input type="range" id="listPercent" min="50" max="200" step="5" aria-label="${tr('Your usual price')}"><small><span id="a7"></span> ${tr('“Sell” and “List everything” use it.')}</small></div>${setting(tr('Ask before listing everything'), tr('Choose the price each time'), toggle('listAsk', tr('Ask before listing everything')))}${setting(tr('Warn when grading costs more than the card'), '', toggle('warnCost', tr('Warn when grading costs more than the card')))}</div>`)}${settingsPart(
      'games',
      `<p class="soft">${tr('Three separate businesses. They save themselves in this browser every few seconds.')}</p><div class="saves" id="a4"></div>`,
    )}${settingsPart(
      'help',
      `<div class="panel">${setting(tr('Pause'), tr('Also with the clock at the top or the space bar'), '<span id="a3"></span>')}${setting(tr('Keyboard shortcuts'), tr('Also with the ? key'), button('shortcuts', 0, tr('See them'), { k: 'ch' }))}${setting('Tutorial', tr('Your first purchase again, plus the notes for each section. Your progress is safe.'), button('tutorial', 0, tr('Replay'), { k: 'ch' }))}</div><div class="panel credits"><h2>${tr('About')}</h2>${setting(tr('Version {0}', window.CHANGELOG[0].v), `${window.CHANGELOG[0].title}, ${releaseDate(window.CHANGELOG[0])}`, button('changelog', 0, tr("What's new"), { k: 'ch' }))}${setting(tr('Created by'), '', '<a href="https://github.com/Kaysera14" target="_blank" rel="noopener">Kaysera14</a>')}${setting(tr('Source code'), tr('MIT licence'), '<a href="https://github.com/Kaysera14/chollopolis" target="_blank" rel="noopener">GitHub</a>')}${setting(tr('Typefaces'), '', '<span class="soft">Figtree, Baloo 2 (SIL OFL)</span>')}<p class="soft gap">${tr('Inspired by FeeBay Simulator by Lake Country Games. This is an independent project, not affiliated with them. All brands, characters and cards are made up.')}</p></div>`,
    )}</div></div>`,
    m() {
      $('lang').value = I18N.pref;
      $('listPercent').value = S().listing.percent;
      $('volume').value = S().volume;
      $('contrastOn').checked = S().contrast;
      $('listAsk').checked = S().listing.ask;
      $('warnCost').checked = S().warnGradingCost;
      markVersionSeen();
      readSlots();
    },
    p() {
      const s = S(),
        x = s.listing.percent / 100;
      put($('a9'), SETTINGS.map(([k, t]) => option('settingsPart', k, t, '', F.settings === k)).join(''));
      for (const e of document.querySelectorAll('.settingsPart')) e.hidden = e.dataset.part !== F.settings;
      syncList(
        $('a4'),
        slotSummaries,
        f => f.n,
        slotHtml,
        f => 'panel save' + (f.n === slot ? ' current' : ''),
      );
      put(
        $('a1'),
        THEMES.map(
          ([k, t]) =>
            `<button class="theme" data-action="mode" data-id="${k}" aria-pressed="${k === s.mode}"><span class="sample${k ? '' : ' auto'}"${k ? ` data-mode="${k}"` : ''}><i></i><span><b></b><b></b></span></span>${t}</button>`,
        ).join(''),
      );
      put(
        $('a5'),
        segmented(
          'filterSide',
          [
            ['left', tr('Left')],
            ['right', tr('Right')],
          ],
          s.filterSide,
        ),
      );
      put($('volumeText'), pct(s.volume / 100));
      put(
        $('textSizes'),
        segmented(
          'textSize',
          [100, 115, 130].map(n => [n, pct(n / 100)]),
          s.textSize,
        ),
      );
      put($('a6'), tr('{0} of value', pct(x)));
      put($('a7'), tr('Chance of sale: {0} per minute.', pct(M.chancePerMinute(x))));
      for (const [k] of NOTICES) $('notice-' + k).checked = s.notices[k];
      const some = NOTICES.some(([k]) => s.notices[k]);
      put(
        $('a8'),
        button('allNotices', some ? 0 : 1, some ? tr('Turn all off') : tr('Turn all on'), { k: 'ch quiet' }),
      );
      put($('a3'), button('pause', 0, s.pause ? tr('Resume') : tr('Pause'), { k: 'ch' + (s.pause ? ' primary' : '') }));
    },
  };

  function showView(v) {
    if (!V[v] || !isViewOpen(v)) v = 'home';
    if (v !== view) scrollTo(0, 0);
    view = v;
    minigame = null;
    if (F.q) F.q = '';
    M.setViewing(v === 'market');
    const e = $('view');
    e.innerHTML = tidy(V[v].t);
    V[v].m?.();
    $('view').dataset.view = v;
    $('announce').textContent = VIEWS.find(x => x[0] === v)?.[1] || tr('Settings');
    render();
    Tutorial.onView(v);
  }
  const moreContrast = matchMedia('(prefers-contrast: more)');
  let lastCash = null;
  function render() {
    const s = S();
    put($('cash'), E(s.money));
    put($('netWorth'), E(M.netWorth()));
    put($('rep'), repText(s.rep));
    put($('day'), tr('Day {0}', s.day) + ',');
    const paused = s.pause;
    put($('phase'), paused ? tr('paused') : PHASE_NAMES[M.phase()]);
    $('pause').setAttribute('aria-pressed', paused);
    $('pause').title = paused ? tr('Resume (space)') : tr('Pause (space)');
    put($('pico'), icon(paused ? 'play' : 'pause'));
    const muteLabel = s.muted ? tr('Unmute') : tr('Mute');
    $('mute').title = muteLabel;
    $('mute').setAttribute('aria-label', muteLabel);
    put($('mute'), icon(s.muted ? 'muted' : 'sound'));
    if ($('soundOn')) $('soundOn').checked = !s.muted;
    $('dayBar').style.width = (s.time / M.DAY_LENGTH) * 100 + '%';
    if (lastCash != null && Math.abs(s.money - lastCash) >= Math.max(1, lastCash * 0.004)) {
      const d = document.createElement('span');
      d.className = 'rising' + (s.money < lastCash ? ' bad' : '');
      d.textContent = sg(s.money - lastCash);
      const p = $('cash').parentNode;
      p.querySelectorAll('.rising').forEach(x => x.remove());
      p.append(d);
      setTimeout(() => d.remove(), 1100);
    }
    lastCash = s.money;
    const ev = s.event && D.EVENTS[s.event.k];
    put(
      $('event'),
      ev
        ? `<button data-action="show" data-id="trends"><b>${ev.n}</b><span>${ev.t.replace('{s}', D.SETS[s.event.set].n)}</span><b>${Math.floor(s.event.t / 60)}:${String(Math.floor(s.event.t % 60)).padStart(2, '0')}</b></button>`
        : '',
    );
    const m = document.documentElement;
    m.toggleAttribute('data-paused', paused);
    m.dataset.filters = s.filterSide;
    const covered = paused && (view === 'market' || view === 'auctions');
    $('view').hidden = covered;
    put(
      $('pausedBar'),
      paused
        ? `<div class="panel pausedNote${covered ? ' big' : ''}"><div><b>${tr('The game is paused')}</b><p class="soft">${covered ? tr('The stalls are covered until you resume.') : tr('You can look around and plan how your team works, but not buy or sell.')}</p></div>${button('pause', 0, tr('Resume'), { k: 'primary' })}</div>`
        : '',
    );
    m.toggleAttribute('data-contrast', s.contrast || moreContrast.matches);
    m.style.zoom = s.textSize === 100 ? '' : s.textSize / 100;
    if ((m.dataset.mode || '') !== s.mode) s.mode ? (m.dataset.mode = s.mode) : delete m.dataset.mode;
    renderNav();
    renderGoal();
    V[view].p();
    showDayReport();
    updateCreature();
    for (const k of ['grade', 'display']) put($('why-' + k), tip(M.assistantRuleReason(k)));
    for (const b of document.querySelectorAll('[data-cost]')) {
      const no = s.money < +b.dataset.cost;
      if (b.disabled !== no) b.disabled = no;
    }
  }

  // ── Toasts and sound ──
  // The notices live in the top layer, like dialogs. Showing them again puts them above an open one.
  function raiseToasts() {
    const c = $('toasts');
    if (!c.showPopover) return;
    if (c.matches(':popover-open')) c.hidePopover();
    if (c.children.length) c.showPopover();
  }
  function toast(t) {
    const c = $('toasts'),
      d = document.createElement('div');
    d.className = 'toast';
    d.innerHTML = `<span></span><button data-action="closeToast" aria-label="${tr('Close')}">${icon('close')}</button>`;
    d.firstChild.textContent = sentence(t);
    c.append(d);
    while (c.children.length > (innerWidth > 800 ? 3 : 2)) c.firstChild.remove();
    raiseToasts();
    setTimeout(() => {
      d.remove();
      if (!c.children.length) raiseToasts();
    }, 4200);
  }
  function blockedByPause() {
    toast(tr('The game is paused. Resume to carry on.'));
    const b = $('pausedBar').firstElementChild;
    if (!b) return;
    b.classList.remove('nudge');
    void b.offsetWidth;
    b.classList.add('nudge');
  }
  let ctx,
    last = 0;
  function playSound(f, type = 'triangle', v = 0.045) {
    v *= S().volume / 100;
    if (S().muted || !(v > 0) || !ctx || document.hidden || ctx.currentTime - last < 0.08) return;
    last = ctx.currentTime;
    f.forEach((x, i) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime + i * 0.075;
      o.type = type;
      o.frequency.value = x;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0004, t + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.19);
    });
  }
  function openDialog(h, width = 440, k = '') {
    const d = $('dlg');
    d.className = k;
    d.style.setProperty('--width', width + 'px');
    d.innerHTML = tidy(h);
    if (!d.open) d.showModal();
    if ($('toasts').children.length) raiseToasts();
    d.scrollTop = 0;
    for (const b of d.querySelectorAll('[data-cost]')) b.disabled = S().money < +b.dataset.cost;
  }
  // The browser announces the closing later, so the next day starts here, before anything is rendered again
  const closeDialog = () => {
    if (!$('dlg').open) return;
    $('dlg').close();
    dialogClosed();
  };
  let afterDialog = null; // what waits for the open dialog to be closed
  function dialogClosed() {
    endPulls();
    startNextDay();
    const next = afterDialog;
    afterDialog = null;
    next?.();
  }
  function startNextDay() {
    if (!reportOpen) return;
    reportOpen = false;
    A.nextDay();
  }

  function showListing(id, msg = '') {
    const a = S().listings.find(x => x.id === id);
    if (!a)
      return openDialog(
        `<div class="dl"><h2>${tr('This listing is gone')}</h2><p class="soft">${msg || tr('It expired, or someone was faster.')}</p>${button('close', 0, tr('Back'), { k: 'primary' })}</div>`,
      );
    const i = a.it,
      L = M.has('magnifier'),
      p0 = Math.round(a.ask * 0.78);
    openDialog(
      `<div class="dl"><div class="cardRow">${i ? card(i) : lotCard(a)}<div class="grow"><small>${D.MARKETS[a.k].n}</small><h2>${a.title}</h2><small>${tr('Sold by @{0}', a.sellerName)}</small><p class="gap">${a.d}</p><div class="price">${E(a.ask)}${a.before ? `<s>${E(a.before)}</s>` : ''}</div></div></div><div class="dataGrid">${dd(tr('Estimated value'), rangeText(a))}${i ? dd(tr('Condition'), conditionOf(i)) + dd(tr('Rarity'), rarity(i)) + dd(tr('Centring'), L ? `${centring(i)}, ${M.lean(i)}` : tr('You need the magnifying glass')) + dd(tr('Hint'), L ? (i.condition >= 92 ? tr('Perfect corners') : i.condition >= 80 ? tr('Very clean') : i.condition >= 64 ? tr('A few light scuffs') : i.condition >= 45 ? tr('Whitened edges') : tr('Visible creases')) : tr('You need the magnifying glass')) : dd(tr('Contents'), tr(a.its.length === 1 ? '{0} card' : '{0} cards', a.its.length))}${dd(tr('Fake risk'), M.has('uv') ? pct(a.risk / 100) : tr('You need the lamp##cap'))}</div>${msg ? `<b class="mark">${msg}</b>` : ''}${a.of < 2 && a.k !== 5 ? `<div class="of"><b class="mark">${tr('Make an offer')}</b><input type="range" id="offer" min="10" max="100" value="78" aria-label="${tr('Percentage offered')}"><div class="row spread"><span>${tr('You offer')} <b id="ofv">${E(p0)}</b> <small>${tr('of {0}', E(a.ask))}</small></span>${button('makeOffer', a.id, tr('Send offer'), { k: 'ch' })}</div><small class="bad" id="offerError"></small></div>` : `<small>${tr("This seller isn't taking any more offers.")}</small>`}<div class="twoCols">${button('close', 0, tr('Pass'))}${button('buyFromDialog', a.id, tr('Buy for {0}', E(a.ask)), { k: 'brand g', c: a.ask })}</div></div>`,
      470,
    );
  }
  function showPriceDialog(id) {
    const i = S().items.find(x => x.id === id);
    if (!i) return;
    const v = M.value(i);
    openDialog(
      `<div class="dl"><div class="cardRow">${card(i)}<div class="grow"><small>${tr('List for sale')}</small><h2>${M.name(i)}</h2><p>${tr('Worth')} <b>${E(v)}</b> <small>${tr('and you paid {0}', E(i.paid || 0))}</small></p><div class="price good gap" id="pv1"></div></div></div><input type="range" id="priceSlider" min="50" max="200" value="${S().listing.percent}" step="5" aria-label="${tr('Price relative to value')}"><div class="tabs">${[50, 75, 100, 130, 160, 200].map(p => button('presetPrice', p, pct(p / 100), { k: 'ch' })).join('')}</div><div class="box"><div class="row spread"><b>${tr('Chance of sale')}</b><b class="mark" id="pv2"></b></div><small>${tr('The listing lasts 4 minutes. If nobody buys it, the card returns to your inventory.')}</small></div><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('postListing', i.id, tr('Post listing'), { k: 'primary g' })}</div></div>`,
      440,
    );
    price();
  }
  function price() {
    const i = S().items.find(x => x.id === +$('dlg').querySelector('[data-action=postListing]').dataset.id),
      r = $('priceSlider').value / 100;
    put($('pv1'), `${E(M.roundPrice(M.value(i) * r))} <small>${tr('{0} of value', pct(r))}</small>`);
    put($('pv2'), tr('{0} per minute', pct(M.chancePerMinute(r))));
  }
  // “List everything”: same choice as a single price, with the total in sight
  let priced = listable; // the cards the slider is about
  function showRepriceAll() {
    priced = () => M.itemsIn('listed');
    const l = priced();
    if (!l.length) return;
    const now = Math.round((l.reduce((a, i) => a + i.price, 0) / l.reduce((a, i) => a + M.value(i), 0)) * 20) * 5;
    openDialog(
      `<div class="dl"><div><h2>${tr('Change every price')}</h2><p class="soft">${tr(l.length === 1 ? '{0} listing' : '{0} listings', l.length)}</p></div><div class="price good" id="la1"></div>${allSlider(clampPercent(now))}<small>${tr('Each listing starts its 4 minutes again.')}</small><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('repriceNow', 0, tr('Change prices'), { k: 'primary g' })}</div></div>`,
      440,
    );
    allPrice();
  }
  const clampPercent = x => Math.max(50, Math.min(200, x));
  const allSlider = x =>
    `<input type="range" id="allSlider" min="50" max="200" value="${x}" step="5" aria-label="${tr('Price relative to value')}"><div class="tabs">${[75, 100, 115, 130, 160].map(p => button('presetAll', p, pct(p / 100), { k: 'ch' })).join('')}</div><div class="row spread"><b>${tr('Chance of sale')}</b><b class="mark" id="la2"></b></div>`;
  function showListAll() {
    priced = listable;
    const l = priced();
    if (!l.length) return toast(tr('No free cards to list.'));
    openDialog(
      `<div class="dl"><div><h2>${tr('List everything')}</h2><p class="soft">${tr(l.length === 1 ? '{0} free card, the ones on screen now' : '{0} free cards, the ones on screen now', l.length)}</p></div><div class="price good" id="la1"></div>${allSlider(S().listing.percent)}<div class="box"><small>${tr('Each listing lasts 4 minutes. Whatever does not sell comes back.')}</small></div><label class="check"><input type="checkbox" id="allKeep" ${S().listing.ask ? '' : 'checked'}>${tr("Remember this and don't ask again")}</label><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('listAllNow', 0, tr(l.length === 1 ? 'List {0} card' : 'List {0} cards', l.length), { k: 'primary g' })}</div></div>`,
      440,
    );
    allPrice();
  }
  function allPrice() {
    const x = $('allSlider').value / 100,
      total = priced().reduce((a, i) => a + M.roundPrice(M.value(i) * x), 0);
    put($('la1'), `${E(total)} <small>${tr('{0} of value', pct(x))}</small>`);
    put($('la2'), tr('{0} per minute', pct(M.chancePerMinute(x))));
  }

  // ── What a grade depends on and what it pays ──
  function showGradeInfo() {
    const row = (a, b) => `<div class="li"><span>${a}</span><b>${b}</b></div>`,
      weights = [
        [tr('Condition'), 0.55],
        [tr('Centring'), 0.2],
        [tr('Print'), 0.15],
        [tr('The card itself, some come out better'), 0.1],
      ];
    openDialog(
      `<div class="dl"><div><h2>${tr('How grades work')}</h2><p class="soft">${tr('Each house adds a bit of luck, and Dart much more than the others.')}</p></div><div><h3>${tr('What counts')}</h3>${weights.map(([t, x]) => row(t, pct(x))).join('')}<p class="soft gap">${CENTRING_HINT} ${LEAN_HINT}</p><p class="soft gap">${tr('In the back room you can improve the condition or the print before sending, up to 30 points per card.')}</p></div><div><h3>${tr('What each grade is worth')}</h3><p class="soft">${tr('Compared with the same card, raw and “Near mint”. The resale of the house multiplies it: {0}.', D.HOUSES.map(h => `${h.n} ×${M.num(h.m, 2)}`).join(', '))}</p><div class="gradeTable">${[11, 10, 9.5, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(n => row(`${n === 11 ? tr('black 10') : tr.dec(n)} <small>${D.GRADE_TEXT[n]}</small>`, `×${tr.dec(D.GRADE_FACTORS[n])}`)).join('')}</div></div>${button('close', 0, tr('Close'))}</div>`,
      480,
    );
  }

  // ── Reputation ──
  const REP_NAMES = {
    sales: tr('Sales'),
    grades: tr('Grades revealed'),
    auctions: tr('Auctions won'),
    bundles: tr('Bundles sold'),
    promoter: tr('Your promoter'),
    daily: tr('Daily, for your level'),
    fakes: tr('Fakes returned'),
    scrapped: tr('Fakes destroyed'),
  };
  const signed = x => (x >= 0 ? '+' : '−') + M.num(Math.abs(Math.round(x * 10) / 10), Math.abs(x) % 1 ? 1 : 0);
  const repList = rep =>
    Object.entries(rep)
      .filter(([, x]) => Math.abs(x) >= 0.05)
      .sort((a, b) => b[1] - a[1])
      .map(
        ([k, x]) =>
          `<div class="li"><span>${REP_NAMES[k]}</span><b class="${x < 0 ? 'bad' : ''}">${signed(x)}</b></div>`,
      )
      .join('');
  function showReputation() {
    const s = S(),
      n = D.LEVELS[s.level],
      today = repList(M.today().rep),
      goals = [
        ...D.MARKETS.map(m => [m.rep, tr('Opens {0}', m.n)]),
        ...(n ? [[n.r, tr('Lets you reach level {0}', s.level + 1)]] : []),
        ...D.UPGRADES.filter(m => m.rep && !M.has(m.id)).map(m => [m.rep, tr('Upgrade: {0}', m.n)]),
      ]
        .filter(x => x[0] > s.rep)
        .sort((a, b) => a[0] - b[0])
        .slice(0, 3);
    openDialog(
      `<div class="dl"><div><small>${tr('Reputation')}</small><h1>${repText(s.rep)}</h1></div>${goals.length ? `<div><h3>${tr('What comes next')}</h3>${goals.map(([x, t]) => `<div class="li"><span>${t}</span><b>${M.num(x)}</b></div>`).join('')}</div>` : ''}<div><h3>${tr('Earned today')}</h3>${today || `<p class="soft gap">${tr('Nothing yet.')}</p>`}</div><div><h3>${tr('How it works')}</h3>${[
        [tr('Selling a card, more the dearer it is'), '+0.15 – 1.6'],
        [tr('Revealing a grade'), '+0.4'],
        [tr('Revealing a grade 10'), '+2'],
        [tr('Winning an auction'), '+1'],
        [tr('Selling a bundle'), '+0.3'],
        [tr("Each of your promoter's videos"), '+0.6 – 1.8'],
        [tr('Each day, at your level'), '+' + M.level().rep],
        [tr('Destroying a fake you have found out'), '+0.2'],
        [tr('A buyer returns a fake'), '−2'],
      ]
        .map(
          ([a, b]) => `<div class="li"><span>${a}</span><b class="${b[0] === '−' ? 'bad' : ''}">${tr.dec(b)}</b></div>`,
        )
        .join('')}</div>${button('close', 0, tr('Close'))}</div>`,
      420,
    );
  }

  // ── End of the day ──
  let reportOpen = false;
  // What is waiting, said as something to do. Money first, then news. Three at most.
  const WAITING = {
    online: () => tr('Withdraw {0}', E(M.afterFee(S().wallet))),
    grading: n => tr(n === 1 ? 'Reveal {0} grade' : 'Reveal {0} grades', n),
    achievements: n => tr(n === 1 ? 'Claim {0} achievement' : 'Claim {0} achievements', n),
    upgradeShop: () => (levelReady() ? tr('Level up') : tr('Buy an upgrade')),
    team: () => tr('Hire someone'),
    shop: () => tr('Fill the shop window'),
    deals: n => tr('See the {0} new deals', n),
  };
  function showDayReport() {
    const s = S(),
      r = s.report;
    if (!s.dayOver || !r || $('dlg').open || Tutorial.isActive()) return;
    reportOpen = true;
    $('toasts').replaceChildren(); // the summary already says it
    const grew = r.endWorth - r.startWorth,
      invested = r.invested || 0,
      prizes = r.prizes || 0,
      // the rest is stock: bargains bought below value and prices that moved
      stock = grew - r.profit + invested - prizes,
      rep = Object.values(r.rep).reduce((a, x) => a + x, 0),
      waiting = Object.keys(WAITING)
        .map(v => [v, todo(v)])
        .filter(x => x[1])
        .slice(0, 3),
      fact = (t, v, k = '') => `<div><small>${t}</small><b class="${k}">${v}</b></div>`,
      line = (t, v, k = '') => `<div class="li"><span>${t}</span><b class="${k}">${v}</b></div>`,
      verdict = !r.sales
        ? tr('A quiet day')
        : r.profit < 0
          ? tr('A rough day')
          : r.startWorth && r.profit / r.startWorth > 0.25
            ? tr('A great day')
            : tr('A good day');
    openDialog(
      `<div class="dl dayReport"><header><small>${tr('End of day {0}', r.to)}</small><h2>${verdict}</h2><div class="dayResult ${r.profit < 0 ? 'bad' : 'good'}">${sg(r.profit)}</div><small>${tr('Profit from your sales')}</small></header>${
        r.best && r.best.g > 0
          ? `<div class="bestSale">${card(r.best)}<div><small>${tr('Sale of the day')}</small><h3>${M.name(r.best)}</h3><p class="soft">${tr('Sold for {0}, {1} more than you paid', E(r.best.p), E(r.best.g))}</p></div></div>`
          : ''
      }<div class="dayFacts">${fact(tr('Sold'), tr(r.sales === 1 ? '{0} card' : '{0} cards', M.num(r.sales)))}${fact(tr('Net worth'), E(r.endWorth))}${fact(tr('Reputation'), signed(rep), rep < 0 ? 'bad' : '')}</div>${
        waiting.length
          ? `<div class="dayNext"><h3>${tr('Before you carry on')}</h3>${waiting.map(([v, n]) => `<button data-action="dayGo" data-id="${v}"><span>${WAITING[v](n)}</span>${icon('go')}</button>`).join('')}</div>`
          : ''
      }<details><summary>${tr('The day in detail')}</summary><h4>${tr('Why your net worth changed')}</h4>${line(tr('Profit from your sales'), sg(r.profit), r.profit < 0 ? 'bad' : '')}${prizes ? line(tr('Achievement prizes'), sg(prizes)) : ''}${invested ? line(tr('Invested in the business'), sg(-invested)) : ''}${line(tr('Change in value of your cards'), sg(stock), stock < 0 ? 'bad' : '')}${line(`<b>${tr('Total')}</b>`, sg(grew), grew < 0 ? 'bad' : '')}<h4>${tr('Movement')}</h4>${line(tr('Spent'), E(r.spent))}${s.team.length ? line(tr('Earned by the team'), sg(r.teamProfit), r.teamProfit < 0 ? 'bad' : '') : ''}<h4>${tr('Where your reputation comes from')}</h4>${repList(r.rep) || `<p class="soft">${tr('No changes today')}</p>`}</details>${button('close', 0, tr('Start day {0}', s.day), { k: 'brand g' })}</div>`,
      440,
    );
    playSound(r.profit < 0 ? [392, 330] : [392, 523, 659]);
  }

  function showChangelog() {
    openDialog(
      `<div class="dl"><h2>${tr('Version history')}</h2>${window.CHANGELOG.map(x => releaseHtml(x)).join('')}${button('close', 0, tr('Close'))}</div>`,
      560,
    );
  }
  function showZoom(id) {
    const s = S(),
      i =
        s.items.find(x => x.id === id) ||
        s.lots.find(l => l.it.id === id)?.it ||
        s.dailyDeals.find(d => d.it.id === id)?.it;
    if (!i) return;
    const c = D.CR[i.c],
      k = M.cardKey(i);
    openDialog(
      `<div class="dl"><div style="position:relative" id="tiltCard">${card(i)}</div><div class="box" style="width:100%"><h2>${M.name(i)}</h2><small>${c.tn}, ${D.SETS[c.set].n}, ${rarity(i)}</small><div class="dataGrid gap">${dd(tr('Value'), E(M.value(i)))}${dd(tr('Market'), changeHtml(i.c))}${dd(tr('Condition'), conditionOf(i))}${dd(tr('Centring'), M.has('magnifier') ? centring(i) : '?')}${dd(tr('Popularity'), c.pop + '/100')}${dd(tr('Scarcity'), 100 - c.supply + '/100')}${dd(tr('Tags'), tagList(c.tags))}${dd(tr("You've had"), '×' + (s.timesOwned[k] || 0))}</div>${i.misprint ? `<p class="gap"><b>${D.MISPRINTS[i.misprint].n}</b><br><small>${D.MISPRINTS[i.misprint].d}</small></p>` : ''}<div class="row spread gap">${mini(s.priceHistory[i.c])}${button('creature', i.c, tr('Price history'), { k: 'ch' })}</div></div>${button('close', 0, tr('Close'))}</div>`,
      330,
      'zoom',
    );
    $('tiltCard').querySelector('.in').insertAdjacentHTML('beforeend', '<i class="shine"></i>');
  }
  document.addEventListener('pointermove', e => {
    const z = $('tiltCard');
    if (!z || !$('dlg').open) return;
    const r = z.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height,
      l = v => Math.max(-0.3, Math.min(1.3, v));
    z.style.setProperty('--ry', (l(x) - 0.5) * 26 + 'deg');
    z.style.setProperty('--rx', (0.5 - l(y)) * 22 + 'deg');
    z.style.setProperty('--mx', x * 100 + '%');
    z.style.setProperty('--my', y * 100 + '%');
  });
  // Until every card is face up, nothing on screen or in the notices says what is inside
  let hiddenPulls = false,
    pullNames = [], // read aloud once each card is face up
    albumNews = [];
  function showPulls(title, sub, l, p, k, newCards, auto) {
    pullNames = l.map(i => `${M.name(i)}, ${rarity(i)}, ${E(M.marketValue(i))}`);
    const v = l.reduce((a, i) => a + M.marketValue(i), 0),
      net = M.afterFee(v) - p,
      best = l.reduce((a, b) => (M.marketValue(b) > M.marketValue(a) ? b : a)),
      bulk = l.filter(i => M.marketValue(i) < bulkThreshold()).map(i => i.id);
    openDialog(
      `<div class="dl"><div class="row spread"><div><small>${sub}</small><h2>${title}</h2></div><div class="row">${[
        [tr('Paid'), E(p), ''],
        [tr('Worth'), E(v), 'good'],
        [tr('Net, after the fee'), sg(net), tone(net)],
      ]
        .map(
          x =>
            `<div class="chip afterFlip"><small style="display:inline">${x[0]}</small> <span class="${x[2]}">${x[1]}</span></div>`,
        )
        .join('')}</div></div><div class="pulls ${k}">${l
        .map(
          i =>
            `<button class="vol ${D.CR[i.c].r >= 3 || i.v >= 3 ? 'top' : ''}" data-action="flip" aria-label="${tr('Flip card')}"><span class="flip" aria-hidden="true">${card(i)}<span class="cardBack"><b>Ch</b></span></span><span class="caption" aria-hidden="true">${D.CR[i.c].n}<br><b class="good">${E(M.marketValue(i))}</b>${newCards.includes(i.id) ? `<br><b class="mark">${tr('New')}</b>` : ''}</span></button>`,
        )
        .join(
          '',
        )}</div><div class="row spread"><span class="afterFlip">${tr('Best pull:')} <b class="mark">${M.name(best)}</b></span><div class="row beforeFlip">${auto ? '' : button('flipAll', 0, tr('Flip all'), { k: 'primary' })}</div><div class="row afterFlip">${bulk.length > 2 ? button('sellBulk', bulk.join(','), tr('Sell off {0} cheap ones', bulk.length)) : ''}${button('show', 'inventory', tr('To inventory'), { k: 'primary' })}</div></div></div>`,
      l.length > 9 ? 860 : l.length === 6 ? 480 : 700,
      'hiding',
    );
    if (auto) [...$('dlg').querySelectorAll('.vol')].forEach((b, i) => setTimeout(() => flip(b), 350 + i * 170));
  }
  // Several grades at once, face down and turning over one by one. The best ones come last.
  let revealing = false;
  function showGrades(l, cost) {
    pullNames = l.map(d => `${M.name(d.i)}, ${d.n ? tr('Grade {0}', sealText(d.i)) : tr('Fake')}, ${E(d.valueThen)}`);
    const g = l.reduce((a, d) => a + M.afterFee(d.valueThen) - (d.i.paid || 0), -cost),
      best = l.at(-1),
      step = Math.min(220, 4000 / l.length);
    hiddenPulls = true;
    openDialog(
      `<div class="dl"><div class="row spread"><h2>${tr('{0} grades', l.length)}</h2><b class="afterFlip ${tone(g)}">${tr('Potential balance, after the fee: {0}', sg(g))}</b></div><div class="pulls">${l
        .map(
          d =>
            `<button class="vol ${d.n >= 9.5 ? 'top' : ''}" data-action="flip" aria-label="${tr('Flip card')}"><span class="flip" aria-hidden="true">${d.n ? card(d.i) : rawCard(d.i)}<span class="cardBack">${logo(d.house.id)}</span></span><span class="caption" aria-hidden="true"><b class="${d.n >= 9 ? 'mark' : d.n ? '' : 'bad'}">${d.n ? tr('Grade {0}', sealText(d.i)) : tr('Fake')}</b><br>${E(d.valueThen)}${d.i.misprint ? `<br><b class="mark">${D.MISPRINTS[d.i.misprint].n}</b>` : ''}</span></button>`,
        )
        .join(
          '',
        )}</div><div class="row spread"><span class="afterFlip">${best.n ? `${tr('Best grade:')} <b class="mark">${M.name(best.i)}, ${sealText(best.i)}</b>` : ''}</span><div class="beforeFlip">${button('flipAll', 0, tr('Show them all'))}</div><div class="afterFlip">${button('close', 0, tr('Continue'), { k: 'primary' })}</div></div></div>`,
      l.length > 6 ? 860 : 700,
      'hiding',
    );
    [...$('dlg').querySelectorAll('.vol')].forEach((b, k) => setTimeout(() => flip(b), 500 + k * step));
  }
  function endPulls() {
    if (!hiddenPulls) return;
    hiddenPulls = false;
    $('dlg').classList.remove('hiding');
    albumNews.splice(0).slice(-3).forEach(toast);
  }
  function flip(b) {
    if (!b.isConnected || b.classList.contains('flipped')) return;
    b.classList.add('flipped');
    b.setAttribute('aria-label', pullNames[[...b.parentNode.children].indexOf(b)]);
    playSound(b.classList.contains('top') ? [660, 830, 1050] : [380]);
    if (!$('dlg').querySelector('.vol:not(.flipped)')) endPulls();
  }
  // The first new card explains what the album does with it
  function albumNotice(i) {
    const s = S();
    if (M.inTutorial() || i.st === 'team') return;
    let t = '';
    if (!s.lessons.includes('newCard') && !s.lessons.includes('all')) {
      A.lesson('newCard');
      t = tr('{0} is now in your album. The card is still yours: you can sell it.', M.name(i));
    } else if (s.album.length > 8 && D.CR[i.c].r >= 3) t = tr('New in your album: {0}.', M.name(i));
    // the event that opens a pack arrives right after this one
    if (t) (albumNews.push(t), setTimeout(() => hiddenPulls || albumNews.splice(0).slice(-3).forEach(toast)));
  }
  function showGrade(d) {
    const { i, n, house } = d,
      g = M.afterFee(d.valueThen) - (i.paid || 0);
    openDialog(
      `<div class="dl revealView"><small class="row">${logo(house.id)}${tr('Result from {0} Grading', house.n)}</small><h2>${M.name(i)}</h2><div id="rc">${rawCard(i)}</div><div class="bigGrade" id="rn">?</div><div id="rx" style="width:100%;visibility:hidden"><p class="soft" style="margin-bottom:9px">${n ? D.GRADE_TEXT[n] + (i.misprint ? `</p><p class="box misprintNote"><b>${tr('Printing error: {0}', D.MISPRINTS[i.misprint].n)}</b><br>${D.MISPRINTS[i.misprint].d} ${tr('Collectors pay for this.')}` : '') : tr("They couldn't authenticate it. It's a fake.")}</p><div class="dataGrid">${dd(tr('Spent so far'), E(i.paid || 0))}${dd(tr('Worth now'), E(d.valueThen))}</div><div class="potential gap ${tone(g)}">${tr('Potential {0}, after the fee: {1}', g >= 0 ? tr('profit##poss') : tr('loss##poss'), sg(g))}</div></div>${button('close', 0, tr('Continue'), { k: 'primary g' })}</div>`,
      370,
    );
    let k = 0;
    const e = $('rn'),
      t = setInterval(() => {
        if (!e.isConnected || !$('dlg').open) return clearInterval(t);
        if (++k < 13) {
          e.textContent = gradeShort([5, 8, 6, 9, 7, 10, 4][k % 7]);
          playSound([260 + k * 28]);
          return;
        }
        clearInterval(t);
        e.textContent = n ? sealText(i) : tr('Fake');
        if (n >= 9.5) e.classList.add('top');
        if (!n) e.classList.add('bad');
        $('rc').innerHTML = n ? card(i) : rawCard(i);
        $('rx').style.visibility = '';
        playSound(
          n === 11 ? [523, 659, 784, 1046, 1318] : n >= 9.5 ? [523, 659, 784, 1046] : n >= 7 ? [440, 550] : [220, 170],
        );
      }, 85);
  }

  // Which switch each event answers to
  const NOTICE_OF = {
    sold: 'sold',
    awaitingPayment: 'paying',
    shopSale: 'shop',
    unsold: 'unsold',
    buyerVanished: 'unsold',
    saleReturned: 'returned',
    withdrawn: 'withdrawn',
    gradeReady: 'grades',
    outbid: 'outbid',
    auctionWon: 'won',
    eventStarted: 'events',
    priceAlert: 'prices',
    newInAlbum: 'album',
    achievementEarned: 'achievements',
  };
  const wanted = k => S().notices[k];
  M.listen((t, d) => {
    if (t === 'outbid') noted.outbid.add(d.l.id); // the menu marks it with or without the notice
    if (NOTICE_OF[t] && !wanted(NOTICE_OF[t])) return;
    const n = d.i && M.name(d.i);
    if (t === 'notice') toast(d.m);
    else if (t === 'purchase') playSound([330, 440]);
    else if (t === 'marketOpened') toast(tr('{0} opens its doors to you.', d.m.n));
    else if (t === 'newInAlbum') {
      albumNotice(d.i);
    } else if (t === 'blocked') blockedByPause();
    else if (t === 'lotOpened') {
      hiddenPulls = true;
      const a = d.a;
      setTimeout(() =>
        showPulls(
          a.title,
          tr('Opening, {0}', D.MARKETS[a.k].n),
          a.its,
          d.p,
          a.type === 'binder' ? 'pages' : '',
          d.newCards,
          true,
        ),
      );
    } else if (t === 'packOpened') {
      hiddenPulls = true;
      setTimeout(() =>
        showPulls(tr('Pack: {0}', D.SETS[d.set].n), tr('Tap the cards to flip them'), d.l, d.p, '', d.newCards, false),
      );
    } else if (t === 'awaitingPayment') toast(tr('@{0} clicked Buy on {1}. Waiting for payment.', d.who, n));
    else if (t === 'sold') {
      toast(tr('Sold {0} for {1}.##toast', n, E(d.p)));
      playSound([660, 880]);
    } else if (t === 'shopSale') {
      toast(tr('Sold from your shop window: {0} for {1}.', n, E(d.p)));
      playSound([700, 930]);
    } else if (t === 'unsold') toast(tr("{0} didn't sell and is back in your inventory.", n));
    else if (t === 'buyerVanished') {
      toast(tr('@{0} backed out. {1} is back with you.', d.who, n));
      playSound([260, 200]);
    } else if (t === 'saleReturned') {
      toast(tr('{0} was returned: it was fake. You lose reputation.', n));
      playSound([220, 150], 'sawtooth', 0.025);
    } else if (t === 'withdrawn') {
      toast(tr('You withdraw {0}. Chollópolis keeps {1}.', E(d.g), E(d.f)));
      playSound([520, 660, 780]);
    } else if (t === 'bundleSold') {
      toast(tr('Bundle of {0} cards sold for {1}.', d.n, E(d.t)));
      playSound([440, 520, 620]);
    } else if (t === 'graded') {
      if (!d.silent) showGrade(d);
      else if (wanted('grades') && !d.team && d.n >= 9.5 && !revealing)
        toast(tr('{0} gets a {1}{2}.', n, gradeShort(d.n), d.n === 11 ? tr(' with a black seal') : ''));
    } else if (t === 'gradeReady') {
      if (!d.team && !d.auto) toast(tr('{0} has its grade. Go and reveal it.', n));
    } else if (t === 'outbid') {
      toast(tr('{0} outbid you on {1}.', d.b.n, M.name(d.l.it)));
      playSound([300, 230]);
    } else if (t === 'bidPlaced') playSound([500]);
    else if (t === 'marketRotated') {
      if (view === 'market') playSound([420, 560]);
    } else if (t === 'auctionWon') {
      toast(tr('You win the auction: {0} for {1}.', M.name(d.l.it), E(d.p)));
      playSound([523, 659, 784]);
    } else if (t === 'priceAlert') {
      toast(
        tr(
          d.change > 0 ? '{0} is up {1} since you asked.' : '{0} is down {1} since you asked.',
          D.CR[d.c].n,
          pct(Math.abs(d.change)),
        ),
      );
      playSound(d.change > 0 ? [523, 659] : [392, 330]);
    } else if (t === 'eventStarted') {
      toast(d.t);
      playSound([392, 494, 587]);
    } else if (t === 'achievementEarned') {
      toast(tr('Achievement: {0}. You have {1} to claim.', d.l.n, E(d.l.eur)));
      playSound([660, 830, 990]);
    } else if (t === 'achievementClaimed') playSound([700, 900]);
    else if (t === 'milestone') {
      toast(d.m);
      playSound([440, 550, 660]);
    } else if (t === 'levelUp') {
      playSound([392, 523, 659, 784, 1046]);
      openDialog(
        `<div class="dl revealView"><span class="badge">${icon('crown')}</span><small>${tr('Business level {0}', S().level)}</small><h1>${d.n.n}</h1><p>${d.n.d}</p><p class="soft">${[, , tr('You unlock the shop, the team, packs and grading.'), tr("You unlock daily deals, the back room and the Magpie's auctions."), tr('More staff, more listings and better cards.'), tr('You can delegate bids and grade at full speed.'), tr("You've made it to the top. Time to plan a franchise.")][S().level]}</p>${button('close', 0, tr('Get to work'), { k: 'primary g' })}</div>`,
        420,
      );
    } else if (t === 'franchiseOpened') {
      toast(tr('Franchise opened: +{0} stars.', d.k));
      showView('home');
    }
  });

  // ── Saves ──
  // Three slots. Slot 1 uses the original key, so saves from before slots existed are still there.
  const SLOT_COUNT = 3,
    slotKey = n => STORAGE_KEY + (n > 1 ? '-' + n : ''),
    isSlot = n => Number.isInteger(n) && n >= 1 && n <= SLOT_COUNT;
  let slot = 1,
    slotSummaries = [];
  // Only the tab opened last plays and saves. Otherwise an older one, forgotten in the background,
  // would keep writing its old game over the new one.
  const TAB_KEY = STORAGE_KEY + '-tab',
    tabId = Math.random().toString(36).slice(2);
  let takenOver = false;
  const claimTab = () => {
    try {
      localStorage.setItem(TAB_KEY, tabId);
    } catch {}
  };
  function checkTab() {
    if (takenOver) return false;
    try {
      const owner = localStorage.getItem(TAB_KEY);
      if (owner && owner !== tabId) {
        takenOver = true;
        showTakenOver();
        // ahead of every other listener, the tutorial's included
        for (const t of ['click', 'keydown', 'change'])
          addEventListener(
            t,
            e => {
              e.stopImmediatePropagation();
              if (t === 'keydown' && e.key !== 'Escape') return;
              if (t === 'click' && e.target.closest?.('[data-action=playHere]')) return location.reload();
              e.preventDefault();
              if (!$('dlg').open) showTakenOver();
            },
            true,
          );
      }
    } catch {}
    return !takenOver;
  }
  const showTakenOver = () =>
    openDialog(
      `<div class="dl"><h2>${tr('The game is open in another tab')}</h2><p class="soft">${tr('This one has stopped, so it cannot save over your progress.')}</p>${button('playHere', 0, tr('Play here'), { k: 'primary' })}</div>`,
      420,
    );
  const save = () => {
    if (!checkTab()) return;
    try {
      localStorage.setItem(slotKey(slot), M.save());
    } catch {}
  };
  const readSlot = n => {
    try {
      return localStorage.getItem(slotKey(n));
    } catch {
      return null;
    }
  };
  const useSlot = n => {
    slot = n;
    try {
      localStorage.setItem(STORAGE_KEY + '-ranura', n);
    } catch {}
  };
  function loadText(t) {
    // loads saved text; an unreadable save is kept aside and a new game starts
    if (!t) {
      M.newGame();
      return null;
    }
    try {
      const d = JSON.parse(t);
      // the original stays in the browser the first time an old save is converted
      if (d.v === 2) localStorage.setItem(slotKey(slot) + '-v2', t);
      return M.load(d);
    } catch {
      try {
        localStorage.setItem(slotKey(slot) + '-rota', t);
      } catch {}
      M.newGame();
      toast(tr("Your saved game couldn't be read."));
      return null;
    }
  }
  // One copy of how each game was before this session. It is only replaced when the saved game is at
  // least half an hour newer, so reloading twice after something goes wrong does not lose the good one.
  const backupKey = n => slotKey(n) + '-antes';
  function keepBackup(text, force) {
    try {
      const now = JSON.parse(text),
        old = JSON.parse(localStorage.getItem(backupKey(slot)) || 'null');
      if (now && (force || !old || !(old.ts > now.ts - 18e5))) localStorage.setItem(backupKey(slot), text);
    } catch {} // no room for it, or nothing readable to keep
    readBackup();
  }
  function readBackup() {
    backup = null;
    try {
      const d = JSON.parse(localStorage.getItem(backupKey(slot)) || 'null');
      if (d) backup = { day: +(d.day ?? d.dia) || 1, ts: +d.ts || 0, worth: +(d.worth ?? d.pat) || 0 };
    } catch {}
  }
  // Replaces the game being played. What there was becomes the previous session, in case it was a mistake.
  function replaceGame(text) {
    const before = M.save(),
      r = M.load(JSON.parse(text));
    keepBackup(before, true);
    closeDialog();
    lastCash = null;
    F.sel.clear();
    showView('home');
    toast(tr('Save loaded.'));
    showAwayReport(r);
    save();
  }
  function readSlots() {
    slotSummaries = Array.from({ length: SLOT_COUNT }, (_, i) => {
      const n = i + 1;
      if (n === slot) return { n };
      const t = readSlot(n);
      if (!t) return { n, empty: true };
      try {
        let d = JSON.parse(t);
        if (d.v === 2) d = window.migrateSave(d);
        const N = D.LEVELS[d.level - 1];
        if (!N) throw 0;
        return {
          n,
          levelName: N.n,
          day: +d.day || 1,
          netWorth: +(d.worth ?? d.money) || 0,
          alb: d.album?.length || 0,
          ts: +d.ts || 0,
          stars: +d.stars || 0,
        };
      } catch {
        return { n, unreadable: true };
      }
    });
  }
  function switchSlot(n) {
    if (!isSlot(n) || n === slot) return;
    save();
    const { mode, muted, volume, textSize, contrast, filterSide, notices } = S();
    useSlot(n);
    keepBackup(readSlot(n));
    const isNew = !readSlot(n),
      r = loadText(readSlot(n));
    if (isNew) Object.assign(S(), { mode, muted, volume, textSize, contrast, filterSide, notices: { ...notices } });
    lastCash = null;
    F.sel.clear();
    Object.assign(F, NO_FILTERS, { bundle: false, selectedLot: 0, backRoom: 0 });
    noted.outbid.clear();
    noted.upgrades.clear();
    noted.deals = noted.shop = noted.team = undefined;
    save();
    showView(S().stats.purchases ? 'home' : 'market');
    toast(tr('Now playing game {0}.', n));
    showAwayReport(r);
  }
  const showAwayReport = r => {
    if (r && r.g > 0) {
      const m = Math.round(r.seg / 60);
      openDialog(
        `<div class="dl revealView"><small>${tr('You were away for {0}{1} min', m >= 60 ? Math.floor(m / 60) + ' h ' : '', m % 60)}</small><h2>${tr('Your team kept at it')}</h2><div class="bigGrade good">+${E(r.g)}</div><p class="soft">${tr('Without you they run at 30%, for 8 hours at most.')} ${tr('No days have gone by: it is still day {0}.', S().day)}</p>${button('close', 0, tr('Carry on'), { k: 'primary g' })}</div>`,
        420,
      );
    }
  };
  function copyText(t) {
    const showManually = () => {
      openDialog(
        `<div class="dl"><h2>${tr('Your save')}</h2><p class="soft">${tr('Copy all of this text and keep it safe.')}</p><textarea id="saveCode" readonly></textarea>${button('close', 0, tr('Close'))}</div>`,
      );
      $('saveCode').value = t;
      $('saveCode').select();
    };
    try {
      navigator.clipboard.writeText(t).then(() => toast(tr('Save copied.')), showManually);
    } catch {
      showManually();
    }
  }
  const readAmount = i => {
    const v = parseAmount($(i).value);
    $(i).value = '';
    return v > 0 ? v : 0;
  };

  const X = {
    show: k => {
      closeDialog();
      showView(k);
    },
    close: closeDialog,
    more: () =>
      openDialog(
        `<div class="dl moreMenu"><nav aria-label="${tr('Sections')}">${navHtml(true)}</nav>${button('close', 0, tr('Close'))}</div>`,
        420,
        'sheet',
      ),
    repInfo: showReputation,
    changelog: showChangelog,
    dayGo: (k, b) => {
      // money is collected right here, everything else has its own page
      if (k === 'online') {
        if (A.withdrawMoney()) (b.parentNode.querySelectorAll('button').length > 1 ? b : b.parentNode).remove();
        return;
      }
      closeDialog();
      showView(k);
    },
    filters: () => $('view').classList.toggle('filtersOpen'),
    clearFilters: () => {
      Object.assign(F, NO_FILTERS);
      syncFilters();
    },
    filterSide: k => (S().filterSide = k),
    textSize: k => (S().textSize = +k),
    useStrategy: k => {
      if (k === S().strategy) return;
      const x = D.STRATEGIES[k];
      openDialog(
        `<div class="dl"><div><small>${tr('Strategy')}</small><h2>${x.n}</h2><p class="soft">${x.d}</p></div><div class="box"><b>${tr('It will set these rules')}</b><ul>${ruleText({ ...S().rules, ...x.rules })}</ul></div><p class="soft">${tr('Your own rules are saved, and you can go back to them whenever you like.')}</p><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('useStrategyNow', k, tr('Use this strategy'), { k: 'primary g' })}</div></div>`,
        440,
      );
    },
    useStrategyNow: k => {
      closeDialog();
      if (A.useStrategy(k)) syncRules();
    },
    useOwnRules: () => A.useOwnRules() && syncRules(),
    logo: () => {
      S().stats.logoClicks++;
      showView('home');
    },
    pause: () => {
      M.pause(!S().pause);
      playSound(S().pause ? [440, 330] : [330, 440]);
    },
    mute: () => {
      S().muted = !S().muted;
      playSound([523, 659]);
    },
    assistant: showAssistant,
    handOver: () => {
      A.handOver();
      showAssistant();
    },
    settingsPart: k => (F.settings = k),
    allNotices: on => {
      for (const [k] of NOTICES) S().notices[k] = !!+on;
    },
    creature: c => showCreature(+c),
    alert: (c, b) => A.toggleAlert(+c, b.dataset.extra === 'up'),
    shortcuts: () => showShortcuts(),
    skipGoals: () => (S().goal = 99),
    tutorial: () => (M.fits() ? Tutorial.replay() : toast(tr('Leave a free inventory slot to replay the tutorial.'))),
    mode: k => (S().mode = k),
    chart: k => (F.chart = +k),
    filterMarket: k => (F.mk = +k),
    filterType: k => (F.type = k),
    sortListings: k => (F.sortBy = k),
    rotateNow: () => A.rotateNow(),
    viewListing: k => showListing(+k),
    buy: k => A.buy(+k),
    buyFromDialog: k => {
      closeDialog();
      A.buy(+k);
    },
    deal: k => {
      if (A.deal(+k)) toast(tr('Daily deal bought.'));
    },
    makeOffer(k) {
      const a = S().listings.find(x => x.id === +k);
      if (!a) return showListing(+k);
      const p = M.roundPrice((a.ask * $('offer').value) / 100);
      if (p > S().money) return ($('offerError').textContent = tr('You have {0}. Offer less.', E(S().money)));
      const r = A.makeOffer(+k, p);
      if (r === 'yes') {
        closeDialog();
        toast(tr('@{0} accepts {1}.', a.sellerName, E(p)));
      } else if (r === 'insulted') {
        showListing(+k, tr('@{0} called you every name in the book and pulled the listing.', a.sellerName));
        playSound([200, 150]);
      } else if (r)
        showListing(
          +k,
          r === 'counter'
            ? tr("@{0} won't go that low, but will let it go for {1}.", a.sellerName, E(a.ask))
            : tr('@{0} says no, and to stop asking.', a.sellerName),
        );
    },
    zoom: k => showZoom(+k),
    flip: (_, b) => flip(b),
    flipAll: () =>
      $('dlg')
        .querySelectorAll('.vol:not(.flipped)')
        .forEach((b, i, l) => setTimeout(() => flip(b), i * Math.min(110, 600 / l.length))),
    sellBulk: k => {
      closeDialog();
      A.sellBundle(k.split(',').map(Number));
    },
    filterInventory: k => (F.inv = k),
    sortInventory: k => (F.invSort = k),
    sell: k => A.listForSale(+k),
    price: k => showPriceDialog(+k),
    presetPrice: k => {
      $('priceSlider').value = k;
      price();
    },
    postListing: k => {
      const r = $('priceSlider').value / 100;
      closeDialog();
      if (A.listForSale(+k, r)) toast(tr('Listing posted.'));
    },
    all: k => (S().listing.ask || k === 'ask' ? showListAll() : A.listAll(listable().map(i => i.id))),
    presetAll: k => {
      $('allSlider').value = k;
      allPrice();
    },
    listAllNow: () => {
      S().listing.percent = +$('allSlider').value;
      S().listing.ask = !$('allKeep').checked;
      closeDialog();
      A.listAll(listable().map(i => i.id));
    },
    unlist: k => A.cancelListing(+k),
    withdraw: () => A.withdrawMoney(),
    scrap: (k, b) => A.scrapFakes([+k], b.dataset.extra),
    scrapAll: () => {
      const l = knownFakes();
      openDialog(
        `<div class="dl"><div><h2>${tr('Get rid of {0} fakes', l.length)}</h2><p class="soft">${tr('They leave your inventory for good.')}</p></div><div class="stack">${button('scrapAllNow', 'recycle', tr('Recycle for {0}', E(l.reduce((a, i) => a + M.value(i), 0))), { k: 'primary g' })}${button('scrapAllNow', 'destroy', tr('Destroy for +{0} reputation', M.num(l.length * 0.2, 1)), { k: 'g' })}${button('close', 0, tr('Cancel'), { k: 'g quiet' })}</div></div>`,
        400,
      );
    },
    scrapAllNow: k => {
      const l = knownFakes().map(i => i.id);
      closeDialog();
      A.scrapFakes(l, k);
    },
    repriceAll: showRepriceAll,
    repriceNow: () => {
      const x = +$('allSlider').value;
      closeDialog();
      A.repriceAll(x);
    },
    closeToast: (k, b) => {
      b.parentNode.remove();
      raiseToasts();
    },
    gradeInfo: showGradeInfo,
    bundleMode: () => {
      F.bundle = !F.bundle;
      F.sel.clear();
    },
    selectAll: () => {
      const l = inventoryList().filter(i => i.st === 'inv'),
        all = l.every(i => F.sel.has(i.id));
      F.sel.clear();
      if (!all) l.forEach(i => F.sel.add(i.id));
    },
    listSelection: () => {
      const l = picked()
        .filter(i => !(i.fake && i.known))
        .map(i => i.id);
      if (!l.length) return toast(tr('No free cards to list.'));
      A.listAll(l);
      F.sel.clear();
      F.bundle = false;
    },
    gradeSelection: () => {
      const h = usualHouse();
      let n = 0;
      for (const i of pickedGradable().sort((a, b) => M.value(b) - M.value(a)))
        if (A.submitForGrading(i.id, h.id)) {
          F.sel.delete(i.id);
          n++;
        }
      toast(
        n
          ? tr(n === 1 ? '{0} card sent to {1}.' : '{0} cards sent to {1}.', n, h.n)
          : tr("You don't have that much money."),
      );
      if (!picked().length) F.bundle = false;
    },
    sel: k => (F.sel.has(+k) ? F.sel.delete(+k) : F.sel.add(+k)),
    selectBulk: () => cheapOnes().forEach(i => F.sel.add(i.id)),
    sellSelection: () => {
      if (A.sellBundle([...F.sel])) {
        F.sel.clear();
        F.bundle = false;
      }
    },
    showcase: k => A.showcase(+k),
    putOnDisplay: k => A.putOnDisplay(+k),
    displayBest: () => A.displayTheBest(),
    takeOffDisplay: k => A.takeOffDisplay(+k),
    premises: () => A.upgradePremises(),
    sendToGrade: (k, b) => {
      const i = S().items.find(x => x.id === +k),
        h = D.HOUSES.find(c => c.id === b.dataset.extra),
        cost = h.fee + h.shipping;
      if (!i) return;
      if (cost < M.value(i) || !S().warnGradingCost) return X.sendToGradeNow(k, b);
      openDialog(
        `<div class="dl"><div class="cardRow">${card(i)}<div class="grow"><small>${tr('Grade at {0} for {1}', h.n, E(cost))}</small><h2>${M.name(i)}</h2><p class="soft">${tr('Grading it costs {0} and the card is worth {1}. Unless the grade is excellent, you lose money.', E(cost), E(M.value(i)))}</p></div></div><label class="check"><input type="checkbox" id="stopWarning">${tr("Don't warn me again")}</label><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('sendToGradeNow', i.id, tr('Send it anyway'), { k: 'primary g', c: cost, x: h.id })}</div></div>`,
        440,
      );
    },
    sendToGradeNow: (k, b) => {
      if ($('stopWarning')?.checked) S().warnGradingCost = false;
      closeDialog();
      if (A.submitForGrading(+k, b.dataset.extra))
        toast(tr('Card sent to {0}.', D.HOUSES.find(c => c.id === b.dataset.extra).n));
    },
    showBusy: () => {
      S().onlyFree = false;
      syncFilters();
    },
    cancelGrading: k => A.cancelSubmission(+k),
    reveal: k => A.reveal(+k),
    crack: k => A.crack(+k),
    revealAll: () => {
      revealing = true; // the notices would give the grades away
      const x = A.revealAll();
      revealing = false;
      if (x)
        showGrades(
          x.grades.sort((a, b) => a.n - b.n || a.valueThen - b.valueThen),
          x.cost,
        );
    },
    backRoom: k => {
      if (!minigame) F.backRoom = +k;
    },
    restoreCard: k => startRestore(k),
    restoreAuto: k => !minigame && restored(1, A.restoreWithKit(F.backRoom, k)),
    stopNeedle: stopRestore,
    selectedLot: k => (F.selectedLot = +k),
    bidOn: k => A.bidOn(+k),
    buyOut: k => A.buyOutLot(+k),
    jump: () => {
      const v = readAmount('jump');
      if (v) {
        if (v > S().money) toast(tr("You don't have that much money."));
        else A.bidOn(F.selectedLot, v);
      }
    },
    ceiling: () => A.ceiling(F.selectedLot, readAmount('ceiling')),
    hire: k => A.hire(k),
    train: k => {
      const e = S().team.find(x => x.id === +k),
        n = e && D.RANKS[e.rank + 1];
      if (!n) return;
      const now = M.workerStats(e.k, e.rank),
        next = M.workerStats(e.k, e.rank + 1);
      openDialog(
        `<div class="dl"><div><small>${D.ROLES[e.k].n}</small><h2>${tr('Train {0}', e.n)}</h2><p class="soft">${D.ROLES[e.k].d}</p></div><table class="compare"><thead><tr><td></td><th>${D.RANKS[e.rank].n}</th><th>${n.n}</th></tr></thead><tbody>${now.map(([t, v], i) => `<tr><th>${t}</th><td>${v}</td><td class="${next[i][1] === v ? '' : 'good'}">${next[i][1]}</td></tr>`).join('')}</tbody></table><p class="soft">${M.roleStacking(e.k)}</p><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('trainNow', e.id, tr('Train for {0}', E(n.c)), { k: 'primary g', c: n.c })}</div></div>`,
        420,
      );
    },
    trainNow: k => {
      closeDialog();
      A.train(+k);
    },
    rescue: k => A.rescue(+k),
    dismiss: k => {
      const e = S().team.find(x => x.id === +k);
      openDialog(
        `<div class="dl"><h2>${tr('Fire {0}?', e.n)}</h2><p class="soft">${tr("You lose their training. There's no severance, but there will be looks.")}</p><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('dismissNow', k, tr('Fire'), { k: 'danger' })}</div></div>`,
        380,
      );
    },
    dismissNow: k => {
      closeDialog();
      A.dismiss(+k);
    },
    pack: k => A.pack(+k),
    albumSet: k => (F.albumSet = +k),
    claim: k => A.claimAchievement(+k),
    claimAll: () => A.claimAllAchievements(),
    buyUpgrade: k => A.buyUpgrade(k),
    level: () => A.levelUp(),
    franchise: () =>
      openDialog(
        `<div class="dl"><h2>${tr('Hand over the business?')}</h2><p>${tr('You get {0} stars. You lose money, upgrades, premises, team and any cards not in the showcase.', M.starsAvailable())}</p><div class="twoCols">${button('close', 0, tr('Not yet'))}${button('franchiseNow', 0, tr('Hand over'), { k: 'gold' })}</div></div>`,
        420,
      ),
    franchiseNow: () => {
      closeDialog();
      A.openFranchise();
      save();
    },
    copySave: () => copyText(M.save()),
    downloadSave: () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([M.save()], { type: 'application/json' }));
      a.download = `chollopolis-${slot}-${tr('day {0}', S().day).replace(/\W+/g, '-')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    openLoadCode: () =>
      openDialog(
        `<div class="dl"><div><h2>${tr('Load save')}</h2><p class="soft">${tr('It replaces your current game, which stays as the previous session.')}</p></div><label class="b g filePick">${tr('Choose a file')}<input type="file" id="saveFile" accept=".json,application/json,text/plain"></label><label class="stack">${tr('Or paste a code')}<textarea id="saveCode"></textarea></label><b class="bad" id="err"></b><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('loadCode', 0, tr('Load'), { k: 'primary' })}</div><p class="soft">${tr('To move a game without files, copy its code on the other device.')} ${button('copySave', 0, tr('Copy code'), { k: 'ch quiet' })}</p></div>`,
      ),
    restoreBackup: () =>
      openDialog(
        `<div class="dl"><div><h2>${tr('Go back to the previous session?')}</h2><p class="soft">${tr('Day {0}, saved {1}.', backup.day, formatDate(backup.ts))} ${tr('Your current game takes its place, so you can undo this.')}</p></div><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('restoreBackupNow', 0, tr('Go back'), { k: 'primary' })}</div></div>`,
        420,
      ),
    restoreBackupNow: () => {
      try {
        replaceGame(localStorage.getItem(backupKey(slot)));
      } catch {
        closeDialog();
        toast(tr("Your saved game couldn't be read."));
      }
    },
    loadCode: () => {
      try {
        replaceGame($('saveCode').value);
      } catch {
        $('err').textContent = tr("That code isn't valid. Copy all of it and paste it again.");
      }
    },
    slot: k => switchSlot(+k),
    deleteSlot: k =>
      openDialog(
        `<div class="dl"><h2>${tr('Delete game {0}?', k)}</h2><p>${tr("Everything goes: cards, album, achievements and franchises. This can't be undone.")}</p><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('deleteSlotNow', k, tr('Delete everything'), { k: 'danger' })}</div></div>`,
        400,
      ),
    deleteSlotNow: k => {
      closeDialog();
      if (!isSlot(+k) || +k === slot) return;
      try {
        localStorage.removeItem(slotKey(+k));
        localStorage.removeItem(backupKey(+k));
      } catch {}
      readSlots();
      toast(tr('Game {0} deleted.', k));
    },
    eraseSave: () =>
      openDialog(
        `<div class="dl"><h2>${tr('Start game {0} over?', slot)}</h2><p>${tr("Everything goes: cards, album, achievements and franchises. This can't be undone.")}</p><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('eraseNow', 0, tr('Delete everything'), { k: 'danger' })}</div></div>`,
        400,
      ),
    eraseNow: () => {
      closeDialog();
      try {
        localStorage.removeItem(backupKey(slot));
      } catch {}
      readBackup();
      M.newGame();
      lastCash = null;
      showView('home');
      save();
    },
  };
  // A refresh between pressing and releasing would replace the button and lose the click, so it waits
  let pressedAt = 0;
  const release = () => setTimeout(() => (pressedAt = 0), 60);
  document.addEventListener('pointerdown', () => (pressedAt = Date.now()), true);
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);
  document.addEventListener('click', e => {
    if (!ctx)
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {}
    if (e.target === $('dlg') && !Tutorial.isActive()) return closeDialog();
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    if (e.detail) b.blur();
    if (S().pause && BLOCKED.has(b.dataset.action)) return blockedByPause();
    X[b.dataset.action]?.(b.dataset.id, b);
    // the list keeps still for changes that come from elsewhere, not for what you do yourself
    if (view === 'inventory') steady.key = null;
    render();
  });
  document.addEventListener('keydown', e => {
    if (
      e.code === 'Space' &&
      !e.repeat &&
      !$('dlg').open &&
      !Tutorial.isActive() &&
      !e.target.closest('input,textarea,select,button,a')
    ) {
      e.preventDefault();
      X.pause();
      render();
    }
  });
  // ── Playing with the keyboard ──
  // Arrows move over the cards of the street market, the inventory and the auctions; letters act on that card.
  const SHORTCUTS = [
    [tr('Arrows'), tr('Move from card to card')],
    [tr('Enter'), tr('Look at it closely')],
    ['B', tr('Buy it')],
    ['P', tr('Place a bid')],
    ['S', tr('Sell it at your usual price')],
    ['G', tr('Send it for grading')],
    ['1 – 9', tr('Go to a section, in menu order')],
    ['/', tr('Search')],
    [tr('Space'), tr('Pause')],
    ['M', tr('Mute')],
    ['?', tr('See these shortcuts')],
  ];
  const showShortcuts = () =>
    openDialog(
      `<div class="dl"><h2>${tr('Keyboard shortcuts')}</h2><div>${SHORTCUTS.map(([k, t]) => `<div class="li"><span>${t}</span><kbd>${k}</kbd></div>`).join('')}</div>${button('close', 0, tr('Close'), { k: 'primary' })}</div>`,
      420,
    );
  const LISTS = { market: 'feed', inventory: 'il', auctions: 'll' };
  let cursor = null, // the card the arrows are on
    cursorAt = 0;
  const reachable = () =>
    [...($(LISTS[view])?.children || [])].filter(e => !e.classList.contains('gone') && e.offsetWidth);
  function moveCursor(to) {
    const l = reachable();
    if (!l.length) return;
    cursorAt = Math.max(0, Math.min(l.length - 1, to));
    cursor?.removeAttribute('data-cursor');
    cursor = l[cursorAt];
    cursor.setAttribute('data-cursor', '');
    cursor.scrollIntoView({ block: 'nearest' });
    const first = cursor.matches('button') ? cursor : cursor.querySelector('button');
    first?.focus({ preventScroll: true });
    if (view === 'auctions') first?.click();
  }
  function arrow(key) {
    const l = reachable();
    if (!l.includes(cursor)) return moveCursor(cursor ? cursorAt : 0); // the last one is gone: the next takes its place
    const at = l.indexOf(cursor),
      columns = Math.max(
        1,
        l.findIndex(e => e.offsetTop > l[0].offsetTop + 4),
      ),
      perRow = l.at(-1).offsetTop > l[0].offsetTop + 4 ? columns : l.length;
    moveCursor(at + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -perRow, ArrowDown: perRow }[key]);
  }
  // Presses the button of the card under the cursor, if it has it and it can be pressed
  function onCursor(...actions) {
    if (!reachable().includes(cursor)) return;
    const b = actions.map(a => cursor.querySelector(`[data-action=${a}]:not(:disabled)`)).find(Boolean);
    b?.click();
    if (b && !$('dlg').open && !reachable().includes(cursor)) moveCursor(cursorAt);
  }
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || $('dlg').open || Tutorial.isActive()) return;
    if (e.target.closest('input,textarea,select')) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k.startsWith('Arrow') && LISTS[view] && !e.target.closest('.segmented')) arrow(k);
    else if (k === 'b') onCursor('buy');
    else if (k === 's') onCursor('sell');
    else if (k === 'g') onCursor('sendToGrade');
    else if (k === 'p' && view === 'auctions')
      document.querySelector('#view [data-action=bidOn]:not(:disabled)')?.click();
    else if (k === 'm') X.mute();
    else if (k === '?') showShortcuts();
    else if (k === '/' && $('q')) $('q').focus();
    else if (k >= '1' && k <= '9') {
      const v = VIEWS.map(x => x[0]).filter(isViewOpen)[k - 1];
      if (v) showView(v);
    } else return;
    e.preventDefault();
    render();
  });
  $('dlg').addEventListener('close', () => {
    if ($('dlg').open) return; // another dialog has already taken its place
    dialogClosed();
    render();
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'offer') {
      const a = S().listings.find(x => x.id === +$('dlg').querySelector('[data-action=makeOffer]').dataset.id);
      if (a) $('ofv').textContent = E(M.roundPrice((a.ask * t.value) / 100));
      $('offerError').textContent = '';
    } else if (t.id === 'priceSlider') price();
    else if (t.id === 'allSlider') allPrice();
    else if (t.id === 'q') {
      const q = t.value.trim();
      if (q && !F.q) S().stats.searches++; // counted as soon as you type, results are live
      F.q = q;
      render();
    } else if (t.id === 'maxPrice') {
      F.maxPrice = Math.max(0, parseAmount(t.value) || 0);
      render();
    } else if (t.id === 'volume') {
      S().volume = +t.value;
      render();
    } else if (t.id === 'listPercent') {
      S().listing.percent = +t.value;
      render();
    } else if (t.id === 'rule-max' || t.id === 'rule-ceiling') S().rules[t.id.slice(5)] = +t.value;
  });
  document.addEventListener('change', e => {
    const t = e.target,
      r = S().rules;
    if (t.id === 'lang') {
      I18N.setLanguage(t.value);
      save();
      try {
        sessionStorage.setItem(STORAGE_KEY + '-view', 'settings');
      } catch {}
      location.reload();
    } else if (t.id === 'minRarity') F.minRarity = +t.value;
    else if (t.id === 'onlyMissing') F.onlyMissing = t.checked;
    else if (t.id === 'onlyFree') S().onlyFree = t.checked;
    else if (t.id === 'saveFile') {
      const file = t.files[0];
      if (file)
        file.text().then(text => {
          try {
            replaceGame(text);
          } catch {
            $('err').textContent = tr("That file isn't a saved game.");
          }
        });
    } else if (t.id === 'auto-house') S().auto.house = t.value;
    else if (/^auto-(gradeMin|sellMax)$/.test(t.id)) {
      const k = t.id.slice(5),
        v = parseAmount(t.value);
      if (v >= 0) S().auto[k] = v;
      t.value = S().auto[k];
    } else if (t.id.startsWith('auto-')) S().auto[t.id.slice(5)] = t.checked;
    else if (t.id.startsWith('notice-')) S().notices[t.id.slice(7)] = t.checked;
    else if (t.id === 'keep-one') S().keep.one = t.checked;
    else if (t.id === 'keep-graded') S().keep.graded = t.checked;
    else if (t.id === 'keep-minR') S().keep.minR = +t.value;
    else if (t.id === 'keep-minV') {
      const v = parseAmount(t.value);
      S().keep.minV = v > 0 ? v : 0;
      t.value = S().keep.minV || '';
    } else if (t.id === 'warnCost') S().warnGradingCost = t.checked;
    else if (t.id === 'listAsk') S().listing.ask = t.checked;
    else if (t.id === 'volume')
      playSound([523, 659]); // hear how loud it is
    else if (t.id === 'contrastOn') S().contrast = t.checked;
    else if (t.id === 'soundOn') S().muted = !t.checked;
    else if (t.id === 'autoWithdrawBox') S().withdrawAutomatically = t.checked;
    else if (t.id === 'rule-keepNew') r.keepNew = t.checked;
    else if (t.id === 'rule-minR') r.minR = +t.value;
    else if (t.id === 'rule-house') r.house = t.value;
    else if (t.id === 'rule-gradingMin') {
      const v = parseAmount(t.value);
      r.gradingMin = v >= 0 ? v : 40;
      t.value = r.gradingMin;
    }
    render();
  });

  // ── Boot ──
  function boot(snapshot) {
    claimTab();
    // snapshots taken by version 1.0 used Spanish names
    const restored = snapshot?.partida ? { savedGame: snapshot.partida, slot: snapshot.ranura } : snapshot;
    let n = 1;
    try {
      n = +localStorage.getItem(STORAGE_KEY + '-ranura') || 1;
    } catch {}
    if (restored?.savedGame && isSlot(restored.slot)) n = restored.slot;
    useSlot(isSlot(n) ? n : 1);
    let r = null;
    if (!restored?.savedGame) keepBackup(readSlot(slot));
    const t = restored?.savedGame || readSlot(slot),
      hasFirstVersionSave = () => {
        try {
          return localStorage.getItem('chollopolis');
        } catch {
          return null;
        }
      };
    if (!t && slot === 1 && hasFirstVersionSave()) {
      M.newGame(500);
      setTimeout(() => toast(tr('Thanks for playing the first version: you start with an extra €500.')), 600);
    } else r = loadText(t);
    document.documentElement.lang = I18N.lang;
    for (const k of ['nav', 'tabbar']) $(k).setAttribute('aria-label', tr('Sections'));
    const unread = t ? unreadReleases() : [];
    if (unread.length) newVersion = true;
    else markVersionSeen(); // a first game has nothing to catch up on
    $('gear').title = tr('Settings');
    $('gear').setAttribute('aria-label', tr('Settings'));
    document.querySelectorAll('[data-label]').forEach(e => {
      e.textContent = { rep: tr('Reputation'), netWorth: tr('Net worth'), cash: tr('Cash') }[e.dataset.label];
    });
    let returnView = '';
    try {
      returnView = sessionStorage.getItem(STORAGE_KEY + '-view') || '';
      sessionStorage.removeItem(STORAGE_KEY + '-view');
    } catch {}
    showView(returnView || restored?.view || (S().stats.purchases ? 'home' : 'market'));
    if (unread.length && !M.inTutorial()) showUpdate(unread, () => showAwayReport(r));
    else showAwayReport(r);
    Tutorial.init({
      show: showView,
      view: () => view,
      portrait: MAGPIE_ART,
      resetFilters: () => {
        Object.assign(F, NO_FILTERS, { sortBy: 'newest', inv: 'all', invSort: 'recent', bundle: false });
        syncFilters();
        render();
      },
      onFinish: (ok, p) => {
        showView('market');
        if (ok) toast(p ? tr('Tutorial complete: +{0}.', E(p)) : tr('Tutorial complete.'));
        save();
      },
    });
    let previous = Date.now(),
      k = 0;
    setInterval(() => {
      if (takenOver) return;
      const now = Date.now(),
        dt = (now - previous) / 1000;
      previous = now;
      showAwayReport(M.advance(dt));
      if (!document.hidden && now - pressedAt > 3000) render();
      if (++k % 40 === 0) save();
    }, 250);
    addEventListener('pagehide', save);
    addEventListener('storage', e => {
      if (e.key === TAB_KEY) checkTab();
      // a tab still running a version without this check has just written over the game
      else if (e.key === slotKey(slot) && !takenOver) save();
    });
    const visibility = () => {
      M.setBackground(document.hidden);
      if (document.hidden) save();
      else checkTab();
    };
    document.addEventListener('visibilitychange', visibility);
    visibility();
  }
  // Playing offline. Not while developing, where files change without a new ?v=
  if (location.protocol === 'https:') navigator.serviceWorker?.register('sw.js').catch(() => {});
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ savedGame: M.save(), view, slot }));
  if (hot?.ready) hot.ready(boot);
  else boot(hot?.data);
})();
