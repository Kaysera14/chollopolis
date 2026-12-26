/* Home, and everything that is about buying: market, deals, auctions and trends.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
'use strict';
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
        : `<div><h2>${tr("You're the king of cardboard")}</h2><span>${tr("What's left: the whole album and every achievement.")}</span></div>${button('show', 'progress', tr('See my progress'))}`,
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
// How the seller feels about you, in a word
const MOODS = {
  friend: [tr('Your friend'), 'good'],
  known: [tr('Knows you'), 'good'],
  cold: [tr('Wary of you'), 'mark'],
  enemy: [tr('Cannot stand you'), 'bad'],
};
const moodMark = r => (r?.mood ? `<small><b class="${MOODS[r.mood][1]}">${MOODS[r.mood][0]}</b></small>` : '');
const moodEffect = r =>
  r.trust > 0
    ? tr('Asks {0} less and takes offers {1} lower.', pct(1 - r.ask, 1), pct(r.offers))
    : r.trust < 0
      ? tr(r.haggles ? 'Asks {0} more.' : 'Asks {0} more and will not haggle with you.', pct(r.ask - 1, 1))
      : tr('Treats you like anybody else.');
// A card on sale that somebody has ordered, or would once graded
const isOrdered = i => !!i && S().orders.some(o => M.orderFits(i.grade == null ? { ...o, grade: 0 } : o, i));
const listingHtml = a => {
  const m = D.MARKETS[a.k],
    i = a.it;
  return `<div class="tray" style="--c:${m.col}">${a.reserved ? `<span class="flag">${tr('Kept for you')}</span>` : isOrdered(i) ? `<span class="flag">${tr('Ordered##card')}</span>` : i && M.isWished(i) ? `<span class="flag">${tr('Wished##card')}</span>` : a.bargain ? `<span class="flag">${tr('Bargain')}</span>` : ''}<button class="zoomable" data-live data-action="viewListing" data-id="${a.id}" aria-label="${tr('View {0}', esc(a.title))}">${i ? card(i) : lotCard(a)}</button></div><div class="listingBody"><small class="origin"><i style="background:${m.col}"></i>${m.n}, @${a.sellerName}</small><h3>${a.title}</h3><small>${i ? `<b>${rarity(i)}</b>, ${i.grade == null ? conditionOf(i).toLowerCase() : tr('graded')}` : D.LOT_TYPES[a.type].n}${missingFromAlbum(a) ? `, <b class="good">${tr('missing')}</b>` : ''}</small>${moodMark(M.relation(a))}<div class="priceLine"><span class="price">${E(a.ask)}</span>${a.before ? `<s>${E(a.before)}</s>` : ''}</div><small>${tr('Estimate')} <b>${rangeText(a)}</b><br>${risk(a)}</small><div class="acc">${button('viewListing', a.id, tr('Look'), { k: 'quiet ch' })}${button('buy', a.id, tr('Buy'), { k: 'ch', c: a.ask })}</div></div>`;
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
  t: `<div class="title"><div><h1 id="mt"></h1><p id="ms"></p></div><div class="rotationInfo"><div id="gt"></div><i class="bar"><b id="gb"></b></i></div><button class="b" data-live data-action="rotateNow" id="rf"></button></div><div class="withFilters"><aside class="filters">${searchBox(tr('Search listings'))}<h3>${tr('Market')}</h3><div id="fm"></div><h3>${tr('Listing type')}</h3><div id="ff"></div><h3>${tr('Card')}</h3><label>${tr('Up to')} <input id="maxPrice" inputmode="numeric" placeholder="${tr('any price')}"></label><label>${tr('Minimum rarity')} <select id="minRarity">${D.RARITIES.map((x, k) => `<option value="${k}">${k ? x.n : tr('Any')}</option>`).join('')}</select></label><label class="check" id="missingBox"><input type="checkbox" id="onlyMissing">${tr('Missing from my album')}</label><div id="fp"></div><h3>${tr('Sellers')}</h3><div id="fs"></div></aside><div class="results"><div class="listTop">${filterButton()}<span id="clearBox"></span>${sortBox('sortBy')}</div><div class="cardGrid" id="feed"></div><div id="fv"></div></div></div>`,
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
    put($('fs'), button('contacts', 0, tr('Who remembers you ({0})', M.contacts().length), { k: 'ch' }));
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
      keepPlaces('feed', l, [F.mk, F.type, F.sortBy, F.q, F.maxPrice, F.minRarity, F.onlyMissing].join(), () => false),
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
// What is asked for, in words
const orderText = o =>
  [
    o.v ? D.VARIANTS[o.v].n : '',
    o.grade
      ? tr('grade {0} or better', o.grade)
      : o.condition
        ? tr('{0} or better', M.conditionOf(o.condition)[1].toLowerCase())
        : tr('in any condition'),
  ]
    .filter(Boolean)
    .join(', ');
function orderHtml(o) {
  const w = D.COLLECTORS[o.who],
    c = D.CR[o.c],
    l = M.orderCards(o),
    toGrade = !l.length && o.grade && M.itemsIn('inv').some(i => i.grade == null && isSameCard(o, i)),
    atGrading = !l.length && M.itemsIn('grading').some(i => !i.team && isSameCard(o, i));
  return `<div class="orderTop">${l[0] ? zoomable(l[0]) : emptySlot(o.c)}<div class="grow"><small><b>${w.n}</b>, ${w.d.toLowerCase()}</small><h3>${c.n}</h3><small>${sentence(orderText(o))}</small><div class="price">${E(o.pay)}</div></div></div><q>${sentence(w.says[o.says] || w.says[0])}</q><p class="soft">${
    l.length
      ? tr(
          l.length === 1 ? 'You have {0} that fits, worth {1}' : 'You have {0} that fit. The cheapest is worth {1}',
          l.length,
          E(M.value(l[0])),
        )
      : atGrading
        ? tr('You have one being graded')
        : toGrade
          ? tr('You have one, but it has to be graded first')
          : tr('You have none that fits yet')
  }</p><div class="orderTime"><i class="bar"><b style="width:${Math.round((o.t / o.t0) * 100)}%"></b></i><small>${tr('{0} left', clock(o.t))}</small></div><div class="acc">${l.length ? button('deliver', o.id, l.length > 1 ? tr('Choose which') : tr('Deliver'), { k: 'ch primary' }) : button(toGrade ? 'show' : 'findOrder', toGrade ? 'grading' : o.id, toGrade ? tr('Go to grading') : tr('Look in the market'), { k: 'ch' })}${button('declineOrder', o.id, tr('Turn down'), { k: 'ch' })}</div>`;
}
const isSameCard = (o, i) => i.c === o.c && (!o.v || i.v === o.v) && !(i.fake && i.known);
// The errand runner's switches, or how to get one
function errandsHtml() {
  const R = S().errands,
    m = D.UPGRADES.find(x => x.id === 'errands');
  if (!M.has('errands'))
    return `<div class="split"><div><h2>${m.n}</h2><p class="soft">${m.d}</p></div>${button('show', 'upgradeShop', tr('Level {0} upgrade, {1}', m.lv, E(m.c)))}</div>`;
  const box = (k, t) =>
    `<label class="check"><input type="checkbox" id="errand-${k}" ${R[k] ? 'checked' : ''} ${R.on ? '' : 'disabled'}>${t}</label>`;
  return `<div class="row spread"><div><h2>${m.n}</h2><p class="soft">${tr('Never spends more than a quarter of your cash on one card, and avoids listings that look risky.')}</p></div><input type="checkbox" class="switch" id="errand-on" aria-label="${m.n}" ${R.on ? 'checked' : ''}></div><div class="errands">${box('deliver', tr('Deliver orders, unless the card is worth more than they pay'))}${box('grade', tr('Get cards graded when an order asks for a grade'))}${box('buyOrders', tr('Buy what an order asks for, if it leaves a profit'))}${box('buyWishes', tr('Buy what is on your wish list'))}${
    R.on && R.buyWishes
      ? `<div class="errandMax" role="group" aria-label="${tr('For a wish, pay up to this much of its value')}"><span>${tr('For a wish, pay up to this much of its value')}</span><div class="segmented">${segmented(
          'errandMax',
          [80, 100, 120, 150].map(x => [x, pct(x / 100)]),
          R.max,
        )}</div></div>`
      : ''
  }</div>`;
}
V.orders = {
  t: `<div class="title"><div><h1>${tr('Orders')}</h1><p>${tr('Collectors who want one card and pay more for it, with no fee. If you do not make it in time, nothing happens.')}</p></div></div><div class="orderGrid" id="or"></div><div class="empty panel" id="on" hidden>${tr('Nobody is asking for anything right now. Someone will call soon.')}</div><div class="panel gap" id="oe2"></div><div class="panel gap" id="ob"></div>`,
  p() {
    const s = S();
    syncList($('or'), s.orders, o => o.id, orderHtml, 'panel order');
    $('on').hidden = !!s.orders.length;
    put($('oe2'), errandsHtml());
    put(
      $('ob'),
      `<div class="row spread"><h2>${tr('Your collectors')}</h2><small>${tr('{0} of {1} served', s.served.length, D.COLLECTORS.length)}</small></div><div class="collectors">${D.COLLECTORS.map((w, k) => `<div class="${s.served.includes(k) ? '' : 'unmet'}"><b>${w.n}</b><small>${w.d}. ${tr('Collects: {0}', D.TAG_NAMES[w.tag])}</small><small class="${s.served.includes(k) ? 'good' : ''}">${s.served.includes(k) ? tr('Served') : tr('Not served yet')}</small></div>`).join('')}</div>`,
    );
  },
};
V.deals = {
  t: `<div class="title"><div><h1>${tr('Daily deals')}</h1><p>${tr('Four checked, authentic, discounted cards. New ones every morning.')}</p></div><b id="od"></b></div><div class="cardGrid" id="ol"></div><div class="empty panel" id="oe" hidden>${tr('You have bought them all. Tomorrow morning there will be four more.')}</div>`,
  p() {
    const s = S();
    put(
      $('od'),
      tr('Refreshes in {0}m {1}s', Math.floor((M.DAY_LENGTH - s.time) / 60), Math.floor((M.DAY_LENGTH - s.time) % 60)),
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
    put($('ty'), z.map(c => f(D.CR[c])).join('') || `<div class="empty">${tr("You don't have any cards yet.")}</div>`);
  },
};
