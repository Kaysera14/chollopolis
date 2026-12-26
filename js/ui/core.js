/* Shared pieces: rendering, cards, navigation and charts.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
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
  'deliver deliverThis declineOrder buy buyFromDialog deal makeOffer viewListing sell price postListing listSelection gradeSelection selectAll scrap scrapAll scrapAllNow repriceAll repriceNow all listAllNow unlist withdraw bundleMode sel selectBulk sellSelection sellBulk showcase putOnDisplay displayBest takeOffDisplay premises sendToGrade sendToGradeNow cancelGrading accuse reveal revealAll crack restoreCard restoreAuto stopNeedle bidOn buyOut jump ceiling hire trainNow rescue dismiss dismissNow pack claim claimAll buyUpgrade level rotateNow'.split(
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
// A fake with something wrong shows it here, always the same way for the same card
function misspelt(name, seed) {
  const l = [...name],
    k = 1 + (seed % Math.max(1, l.length - 2));
  if (l[k] !== l[k + 1] && l[k + 1] !== ' ' && l[k] !== ' ') [l[k], l[k + 1]] = [l[k + 1], l[k]];
  else l.splice(k, 0, l[k]);
  return l.join('');
}
function printed(i) {
  const c = D.CR[i.c],
    t = i.fake ? i.tell : 0,
    other = c.set * 12 + (((c.id % 12) + 5) % 12); // another creature of the same set
  return {
    number: t === 1 ? ((c.id + 1 + 7 + (i.id % 50)) % 72) + 1 : c.id + 1,
    name: t === 2 ? misspelt(c.n, i.id) : c.n,
    stars: t === 3 ? (c.r === 5 || (c.r > 0 && i.id % 2) ? c.r : c.r + 2) : c.r + 1,
    oddColours: t === 4,
    picture: t === 5 ? other : c.id,
  };
}
function rawCard(i) {
  const c = D.CR[i.c],
    p = printed(i),
    V = D.VARIANTS[i.v];
  return `<span class="card v${i.v} ra${c.r}" style="--h:${HUES[c.type] ?? 210}"><span class="in"><span class="rays"></span><img src="${sprite(p.picture)}"${p.oddColours ? ' class="oddColours"' : ''} alt="" loading="lazy">${i.signed ? '<svg class="signature" viewBox="0 0 80 22"><path d="M3 15q9-16 13-2t11-3 9 2q5-13 10-2t12-3 18 4"/></svg>' : ''}<span class="num">${p.number}</span>${V.s ? `<span class="variantTag">${V.s}</span>` : ''}${i.ed ? '<span class="ed">' + tr('1st') + '</span>' : ''}<span class="banner"><b>${p.name}</b><span>${'★'.repeat(p.stars)}</span></span></span></span>`;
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
      ['orders', tr('Orders'), () => S().orders.length > 0 || S().stats.sales >= 3],
    ],
  ],
  [
    tr('Album'),
    [
      ['collection', tr('Collection')],
      ['achievements', tr('Achievements')],
      ['progress', tr('Progress')],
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
      orders: s.orders.length,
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
  orders: () => S().orders.filter(o => M.orderCards(o).length).length,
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
