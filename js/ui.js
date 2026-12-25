/* Interface: renders the engine state and dispatches clicks. */
(function () {
  'use strict';
  const M = window.Engine,
    D = window.GameData,
    A = M.A,
    $ = i => document.getElementById(i),
    STORAGE_KEY = 'chollopolis2';
  const { tr, eur: E, pct, parseAmount } = window.I18n,
    sg = x => (x >= 0 ? '+' : '−') + E(Math.abs(x)),
    gradeShort = n => (n === 11 ? '10' : tr.dec(n));
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
    dd = (t, v, c = '') => `<div><small>${t}</small><span class="${c}">${v}</span></div>`;
  const tagList = l => l.map(x => D.TAG_NAMES[x]).join(', ');
  const PHASE_NAMES = {
    Morning: tr('morning'),
    Afternoon: tr('afternoon'),
    Evening: tr('evening'),
    SmallHours: tr('small hours'),
  };
  const S = () => M.S;
  let view = 'home';
  const F = {
    mk: -1,
    type: 'all',
    sortBy: 'newest',
    q: '',
    inv: 'all',
    invSort: 'recent',
    bundle: false,
    sel: new Set(),
    chart: 60,
    selectedLot: 0,
    albumSet: 0,
    backRoom: 0,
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
  const button = (a, id, t, o = {}) =>
    `<button class="b ${o.k || ''}" data-action="${a}" data-id="${id}"${o.c != null ? ` data-cost="${o.c}"` : ''}${o.x ? ` data-extra="${o.x}"` : ''}${o.no ? ' disabled' : ''}${o.t ? ` title="${o.t}"` : ''}>${t}</button>`;
  const ICONS = {
    pause: 'M8 5v14M16 5v14',
    play: 'M7 4l13 8-13 8z',
    market: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',
    inventory: 'M4 4h16v5H4zM5 9v11h14V9M10 13h4',
    book: 'M12 6Q8 3 3 4v15q5-1 9 2 4-3 9-2V4q-5-1-9 2zM12 6v15',
    shop: 'M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M10 20v-6h4v6',
    stats: 'M4 20V10M10 20V4M16 20v-8M21 20H3',
    settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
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
  function card(i) {
    if (i.grade == null) return rawCard(i);
    const h = D.HOUSES.find(c => c.id === i.house);
    return `<span class="slab n${Math.floor(i.grade)}" style="--ca:${h.col}">${rawCard(i)}<span class="capsuleLabel"><b>${h.n}</b><small>${i.wrongName != null ? D.CR[i.wrongName].n : i.serial || ''}</small></span><span class="seal">${gradeShort(i.grade)}</span></span>`;
  }
  // Numbered album slot: the outline of the missing card
  const emptySlot = c =>
    `<span class="card emptySlot"><span class="in"><img src="${sprite(c)}" alt="" loading="lazy"><span class="num">${c + 1}</span></span></span>`;
  const missingCards = n => {
    const t = new Set(S().album.map(k => Math.floor((k % 5000) / 10))),
      l = D.CR.filter(c => !t.has(c.id)).map(c => c.id);
    return Array.from({ length: n }, (_, i) => (l.length ? l[i % l.length] : i % D.CR.length));
  };
  const LOT_ART = {
    lot: '<path d="M12 46l38-14 38 14v52l-38 14-38-14z" fill="#c98d4e"/><path d="M50 60l38-14v52l-38 14z" fill="#a86f35"/><path d="M12 46l38 14 38-14-38-14z" fill="#e6b373"/><path d="M12 46L2 60l38 15 10-15zM88 46l10 14-38 15-10-15z" fill="#d9a05f"/><path d="M28 14l20 6-6 26-18-7zM56 12l20 7-9 24-18-6z" fill="#fff"/><path d="M31 19l13 4-4 17-12-4z" fill="#ff5a3c"/><path d="M59 17l13 4-6 17-12-4z" fill="#18a999"/>',
    binder:
      '<path d="M16 16h62q8 0 8 8v78q0 8-8 8H16z" fill="#7a3fb0"/><path d="M16 16h14v94H16z" fill="#56277f"/><path d="M40 34h36v24H40z" fill="#fff"/><path d="M45 42h26M45 50h17" stroke="#7a3fb0" stroke-width="4"/><circle cx="23" cy="34" r="4" fill="#ffd23f"/><circle cx="23" cy="63" r="4" fill="#ffd23f"/><circle cx="23" cy="92" r="4" fill="#ffd23f"/><path d="M78 26h8v18h-8zM78 50h8v18h-8zM78 74h8v18h-8z" fill="#ff5a3c"/>',
    bag: '<path d="M20 26h60l6 76q0 8-8 8H22q-8 0-8-8z" fill="#18a999"/><path d="M62 26h18l6 76q0 8-8 8H60z" fill="#0d7f73"/><path d="M34 36V22q0-14 16-14t16 14v14" fill="none" stroke="#0a5c54" stroke-width="5"/><circle cx="50" cy="70" r="20" fill="#ffd23f"/><path d="M43 64q0-8 8-8t8 7q0 5-8 8v4M51 82v1" stroke="#22143f" stroke-width="5" fill="none" stroke-linecap="round"/>',
    storageUnit:
      '<path d="M8 40L50 14l42 26v70H8z" fill="#ff5a3c"/><path d="M8 40L50 14l42 26-6 4-36-22-36 22z" fill="#b8321a"/><path d="M20 50h60v60H20z" fill="#d6dbe8"/><path d="M20 58h60M20 68h60M20 78h60M20 88h60M20 98h60" stroke="#8d96b0" stroke-width="3"/><path d="M42 100h16v6H42z" fill="#22143f"/><path d="M40 34h20v10H40z" fill="#fff"/>',
  };
  const lotCard = a =>
    `<span class="lot ${a.type}"><svg viewBox="0 0 100 120" aria-hidden="true">${LOT_ART[a.type]}</svg><b>${a.type === 'bag' ? tr('1 capsule') : tr('{0} cards', a.its.length)}</b></span>`;
  const zoomable = i =>
    `<button class="zoomable" data-action="zoom" data-id="${i.id}" aria-label="${tr('Zoom in on {0}', esc(M.name(i)))}">${card(i)}</button>`;
  const rarity = i => D.RARITIES[D.CR[i.c].r].n,
    conditionOf = i => (i.fake && i.known ? tr('Fake##item') : M.conditionOf(i.condition)[1]),
    centring = i => `${i.centring}/100`;

  // ── Navigation ──
  const NAV = [
    [
      'kiosk',
      tr('Kiosk'),
      [
        ['home', tr('My kiosk')],
        ['settings', tr('Settings and credits')],
      ],
    ],
    [
      'buy',
      tr('Buy'),
      [
        ['market', tr('Street market')],
        ['deals', tr('Daily deals'), () => S().level >= 3],
        ['auctions', tr('The Magpie'), () => M.has('paddle')],
        ['packs', tr('Packs'), () => S().level >= 2],
        ['trends', tr('Trends'), () => S().stats.sales >= 1],
      ],
    ],
    [
      'sell',
      tr('My cards'),
      [
        ['inventory', tr('Inventory')],
        ['online', tr('Listings'), () => S().stats.purchases >= 1],
        ['grading', tr('Grading'), () => D.HOUSES.some(c => M.has(c.membership)) || S().level >= 2],
        ['backRoom', tr('Back room'), () => S().level >= 3],
      ],
    ],
    [
      'business',
      tr('Business'),
      [
        ['upgradeShop', tr('Upgrades')],
        ['shop', tr('Shop window'), () => S().level >= 2],
        ['team', tr('Team'), () => S().level >= 2],
      ],
    ],
    [
      'album',
      tr('Album'),
      [
        ['collection', tr('Collection')],
        ['achievements', tr('Achievements')],
        ['stats', tr('Stats'), () => S().stats.sales >= 1],
      ],
    ],
  ];
  const GROUP_ICONS = { kiosk: 'shop', buy: 'market', sell: 'inventory', business: 'stats', album: 'book' };
  const lastView = {};
  const visibleViews = g => g[2].filter(x => !x[2] || x[2]()),
    groupOf = v => NAV.find(g => g[2].some(x => x[0] === v));
  const isViewOpen = v => visibleViews(groupOf(v)).some(x => x[0] === v);
  const unclaimedCount = () => S().achievements.filter(k => !S().claimed.includes(k)).length,
    readyCount = () => S().grading.filter(j => j.t >= j.t0).length;
  const navCounts = v => {
    const s = S();
    return (
      {
        inventory: `${M.usedSlots()}/${M.capacity()}`,
        online: M.itemsIn('listed').length + s.payments.length,
        team: s.team.length,
        grading: s.grading.length,
        auctions: s.lots.length,
        achievements: unclaimedCount(),
        deals: s.dailyDeals.length,
      }[v] || ''
    );
  };
  function renderNav() {
    const s = S(),
      g = groupOf(view),
      badges = {
        sell: readyCount(),
        album: unclaimedCount(),
        business:
          D.LEVELS[s.level] &&
          s.rep >= D.LEVELS[s.level].r &&
          s.money >= D.LEVELS[s.level].c &&
          M.netWorth() >= D.LEVELS[s.level].netWorth
            ? 1
            : 0,
      };
    put(
      $('nav'),
      NAV.map(
        x =>
          `<button data-action="openGroup" data-id="${x[0]}" aria-current="${x === g}">${icon(GROUP_ICONS[x[0]])}<span>${x[1]}</span>${badges[x[0]] ? `<em>${badges[x[0]]}</em>` : ''}</button>`,
      ).join(''),
    );
    const l = visibleViews(g);
    put(
      $('subnav'),
      l.length > 1
        ? l
            .map(
              ([v, n]) =>
                `<button data-action="show" data-id="${v}" aria-current="${v === view}">${n}${navCounts(v) ? `<em>${navCounts(v)}</em>` : ''}</button>`,
            )
            .join('')
        : '',
    );
  }
  const GOALS = [
    [
      tr('Make five sales'),
      tr('Find listings below their estimate and sell them at value.'),
      s => s.stats.sales >= 5,
      'market',
    ],
    [
      tr('Level up your business'),
      tr("Build cash, net worth and reputation. Upgrades shows what's missing."),
      s => s.level >= 2,
      'upgradeShop',
    ],
    [
      tr('Grade a card'),
      tr("Buy a membership and send one that's “Pristine” or better. A grade 10 multiplies its value by six."),
      s => s.stats.cardsGraded >= 1,
      'grading',
    ],
  ];
  function renderGoal() {
    const s = S();
    while (GOALS[s.goal] && GOALS[s.goal][2](s)) s.goal++;
    const g = M.inTutorial() ? null : GOALS[s.goal];
    put(
      $('goal'),
      g
        ? `<div class="step"><small>${tr('{0} of {1}', s.goal + 1, GOALS.length)}</small><p class="grow"><b>${g[0]}</b> <span>${g[1]}</span></p>${g[3] !== view && isViewOpen(g[3]) ? button('show', g[3], tr('Go'), { k: 'ch' }) : ''}<button class="txt" data-action="skipGoals">${tr('Dismiss')}</button></div>`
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
    Evening: ['#33246e', '#8a4c9e'],
    SmallHours: ['#140d33', '#2f2466'],
  };
  function sceneSvg() {
    const f = M.phase(),
      [a, b] = SKY[f],
      n = f === 'Evening' || f === 'SmallHours',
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
    return `<svg class="scene" viewBox="0 0 1200 320" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><linearGradient id="ci" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M0 0h1200v320H0z" fill="url(#ci)"/>${n ? Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 197) % 1200}" cy="${(i * 53) % 130}" r="${1 + (i % 3) * 0.6}" fill="#fff"/>`).join('') + '<path d="M628 34a34 34 0 1020 58 38 38 0 01-20-58z" fill="#fff3c4"/>' : `<circle cx="620" cy="${f === 'Morning' ? 72 : 122}" r="38" fill="#fff6cf"/><path d="M330 74q8-22 32-16 14-22 38-6 26-4 26 22zM820 48q8-18 28-12 12-18 32-4 22-2 22 16z" fill="#fff" opacity=".85"/>`}
${house(380, 120, 150, c3, c4)}${house(500, 150, 206, c1, c2)}${house(650, 110, 132, c3, c4)}${house(1040, 160, 226, c1, c2)}${house(860, 180, 168, c3, c4)}<path d="M0 262h1200v58H0z" fill="${n ? '#241a4d' : '#f7d9a0'}"/><path d="M0 262h1200v7H0z" fill="${n ? '#3b2d70' : '#e3b974'}"/>
<path d="M${x + 14} 130h${w - 28}v156H${x + 14}z" fill="#ffd23f"/><path d="M${x + w - 60} 130h46v156h-46z" fill="#eeb41f"/><path d="M${x + 30} 152h${w - 60}v78H${x + 30}z" fill="${n ? '#fff1b0' : '#22143f'}"/><path d="M${x + 4} 230h${w - 8}v14H${x + 4}z" fill="#fff"/><path d="M${x + 14} 244h${w - 28}v5H${x + 14}z" fill="#c98a00"/>
${Array.from({ length: Math.round(w / 40) }, (_, i, k = w / Math.round(w / 40)) => `<path d="M${x + i * k} 92h${k}v42a${k / 2} 15 0 01-${k} 0z" fill="${i % 2 ? '#fff' : '#ff5a3c'}"/>`).join('')}<path d="M${x} 128h${w}v7H${x}z" fill="#22143f" opacity=".14"/><path d="M${x + w / 2 - 92} 56h184v40H${x + w / 2 - 92}z" fill="#18a999"/><text x="${x + w / 2}" y="84" text-anchor="middle" font-family="Baloo 2,sans-serif" font-weight="800" font-size="25" fill="#fff">${tr('CARDS')}</text></svg>`;
  }
  V.home = {
    t: `<div class="stack"><div class="hero"><div id="pz"></div><div id="px"></div><div id="ph"></div></div><div class="panel figures" id="packArt"></div><div class="panel goalBox split" id="pn"></div><div class="g2"><div class="panel"><h2>${tr('Latest sales')}</h2><div id="pu"></div></div><div class="panel" id="pc"></div></div><div class="g2 mirrored"><div class="panel"><h2>${tr('Records')}</h2><div id="pb"></div></div><div class="panel"><div class="row spread"><div><h2>${tr('How business is going')}</h2><div class="price" id="pg1"></div></div><div class="tabs" id="pt"></div></div><div id="gr1"></div></div></div></div>`,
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
      $('ph').className = f === 'Evening' || f === 'SmallHours' ? 'night' : '';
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
        $('packArt'),
        [
          [tr('Cash'), E(s.money)],
          [tr('In cards'), E(inv)],
          [tr('In the wallet'), E(s.wallet)],
          [tr('Profit'), sg(s.stats.profit)],
        ]
          .map(([a, b]) => `<div class="kpi"><small>${a}</small><b>${b}</b></div>`)
          .join(''),
      );
      put(
        $('pt'),
        [
          [12, '1 min'],
          [60, '5 min'],
          [180, '15 min'],
          [360, '30 min'],
        ]
          .map(([k, t]) => button('chart', k, t, { k: 'ch' + (F.chart === k ? ' on' : '') }))
          .join(''),
      );
      put($('pg1'), E(M.netWorth()));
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
              `<div class="li"><span class="row"><img src="${sprite(v.c)}" alt="" width="34" height="34" class="px"><span>${M.name(v)}${v.grade != null ? ` <b>${gradeShort(v.grade)}</b>` : ''}</span></span><b class="${v.g >= 0 ? 'good' : 'bad'}">${sg(v.g)}</b></div>`,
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
    return `<div class="tray" style="--c:${m.col}">${a.bargain ? `<span class="flag">${tr('Bargain')}</span>` : ''}<button class="zoomable" data-action="viewListing" data-id="${a.id}" aria-label="${tr('View {0}', esc(a.title))}">${i ? card(i) : lotCard(a)}</button></div><div class="listingBody"><small class="origin"><i style="background:${m.col}"></i>${m.n}, @${a.sellerName}</small><h3>${a.title}</h3><small>${i ? `<b>${rarity(i)}</b>, ${i.grade == null ? conditionOf(i).toLowerCase() : tr('graded')}` : D.LOT_TYPES[a.type].n}${missingFromAlbum(a) ? `, <b class="good">${tr('missing')}</b>` : ''}</small><div class="priceLine"><span class="price">${E(a.ask)}</span>${a.before ? `<s>${E(a.before)}</s>` : ''}</div><small>${tr('Estimate')} <b>${rangeText(a)}</b><br>${risk(a)}</small><div class="acc">${button('viewListing', a.id, tr('Look'), { k: 'quiet' })}${button('buy', a.id, tr('Buy'), { c: a.ask })}</div></div>`;
  };
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  V.market = {
    t: `<div class="title"><div><h1 id="mt"></h1><p id="ms"></p></div><div class="rotationInfo"><div id="gt"></div><i class="bar"><b id="gb"></b></i></div><button class="b g" data-action="rotateNow" id="rf"></button></div><div class="stalls" id="fm"></div><div class="filterBar"><div class="tabs" id="ff"></div><div class="tabs" id="fo"></div><div id="fp"></div></div><div class="cardGrid" id="feed"></div><div id="fv"></div>`,
    p() {
      const s = S(),
        l = filteredListings(),
        n = k => s.listings.filter(a => a.k === k).length;
      put(
        $('fm'),
        `<button class="${F.mk < 0 ? 'on' : ''}" data-action="filterMarket" data-id="-1"><b>${tr('All##markets')}</b><small>${s.listings.length}</small></button>` +
          D.MARKETS.map(
            (m, k) =>
              `<button class="${F.mk === k ? 'on' : ''}" style="--c:${m.col}" data-action="filterMarket" data-id="${k}" ${M.isMarketOpen(k) ? '' : 'disabled'}><b>${m.n}</b><small>${M.isMarketOpen(k) ? n(k) : `${m.rep} rep`}</small></button>`,
          ).join(''),
      );
      put(
        $('ff'),
        TYPES.map(([k, t]) => button('filterType', k, t, { k: 'ch' + (F.type === k ? ' on' : '') })).join(''),
      );
      put(
        $('fo'),
        SORTS.map(([k, t]) => button('sortListings', k, t, { k: 'ch' + (F.sortBy === k ? ' on' : '') })).join(''),
      );
      const lacking = [
        ['filters', tr('filters')],
        ['uv', tr('lamp')],
        ['magnifier', tr('magnifying glass')],
      ]
        .filter(x => !M.has(x[0]))
        .map(x => x[1]);
      put($('fp'), lacking.length ? `<small>${tr('You could use: {0}', lacking.join(', '))}</small>` : '');
      put($('mt'), F.q ? tr('Results for “{0}”', esc(F.q)) : F.mk < 0 ? tr('Street market') : D.MARKETS[F.mk].n);
      const g = s.listings.filter(a => a.bargain).length;
      put(
        $('ms'),
        `${tr(l.length === 1 ? '{0} listing' : '{0} listings', l.length)}${g ? `, <b class="mark">${tr(g === 1 ? '{0} bargain in sight' : '{0} bargains in sight', g)}</b>` : ''}${F.q ? ` <button class="txt" data-action="clearSearch">${tr('Clear search')}</button>` : ''}`,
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
        l,
        a => a.id,
        listingHtml,
        a => 'listing' + (a.bargain ? ' bargain' : ''),
      );
      put(
        $('fv'),
        l.length
          ? ''
          : `<div class="empty panel">${tr('Nothing with those filters. Change them or come back after the market rotates.')}</div>`,
      );
    },
  };
  V.deals = {
    t: `<div class="title"><div><h1>${tr('Daily deals')}</h1><p>${tr('Four checked, authentic, discounted cards. New ones every morning.')}</p></div><b id="od"></b></div><div class="cardGrid" id="ol"></div>`,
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
          `<div class="tray" style="--c:#ff5a3c"><span class="flag">−${pct(1 - d.ask / d.before)}</span>${zoomable(d.it)}</div><div class="listingBody"><h3>${M.name(d.it)}</h3><small><b>${rarity(d.it)}</b>, ${d.it.grade != null ? M.gradeText(d.it) : conditionOf(d.it).toLowerCase()}</small><div class="priceLine"><span class="price">${E(d.ask)}</span><s>${E(d.before)}</s></div><small>${tr('Worth')} <b>${E(M.value(d.it))}</b><br><b class="good">${tr('Authenticity guaranteed')}</b></small><div class="acc">${button('deal', d.id, tr('Buy'), { c: d.ask })}</div></div>`,
        'listing',
      );
      if (!s.dailyDeals.length) put($('ol'), '');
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
        `${tr("Win now and you're")} <b class="${g >= 0 ? 'good' : 'bad'}">${tr(g >= 0 ? '{0} under' : '{0} over', E(Math.abs(g)))}</b> ${tr('its value.')}`,
      );
    },
  };
  V.trends = {
    t: `<div class="title"><div><h1>${tr('Trends##title')}</h1><p>${tr("Prices breathe. Buy the dip and don't sell with sweaty hands.")}</p></div></div><div class="g2"><div class="panel"><h2>${tr('Biggest movers')}</h2><div id="tm"></div></div><div class="stack" style="align-content:start"><div class="panel" id="te"></div><div class="panel"><h2>${tr('News')}</h2><div id="tn"></div></div></div></div><div class="panel gap"><h2>${tr('Your cards, up and down')}</h2><div id="ty"></div></div>`,
    p() {
      const s = S(),
        l = D.CR.map(c => [c, priceChange(c.id)])
          .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
          .slice(0, 14),
        f = c =>
          `<div class="li"><span class="row"><img src="${sprite(c.id)}" width="34" height="34" style="image-rendering:pixelated" alt=""><span><b>${c.n}</b><br><small>${D.SETS[c.set].n}, ${tagList(c.tags)}</small></span></span><span class="row"><span class="${priceChange(c.id) >= 0 ? 'good' : 'bad'}">${mini(s.priceHistory[c.id])}</span><b style="min-width:62px;text-align:right">${changeHtml(c.id)}</b></span></div>`;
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
      const owned = [...new Set(s.items.map(i => i.c))].sort((a, b) => priceChange(b) - priceChange(a)),
        z = owned.length > 8 ? [...owned.slice(0, 4), ...owned.slice(-4)] : owned;
      put(
        $('ty'),
        z.map(c => f(D.CR[c])).join('') || `<div class="empty">${tr("You don't have any cards yet.")}</div>`,
      );
    },
  };

  const PLACE_LABELS = {
    listed: tr('Listed'),
    grading: tr('Being graded'),
    shop: tr('In the shop'),
    showcase: tr('In the showcase'),
    team: tr('From the team'),
  };
  function inventoryList() {
    const l = S().items.filter(
        i =>
          i.st !== 'team' &&
          (F.inv === 'all'
            ? i.st !== 'showcase' && i.st !== 'shop'
            : F.inv === 'rawCard'
              ? i.grade == null && i.st === 'inv'
              : F.inv === 'slab'
                ? i.grade != null && i.st === 'inv'
                : i.st === 'showcase'),
      ),
      k = {
        recent: i => i.id,
        value: M.value,
        margin: i => M.value(i) - (i.paid || 0),
        rarity: i => D.CR[i.c].r * 1e9 + M.value(i),
        conditionOf: i => i.condition,
      }[F.invSort],
      q = F.q.toLowerCase();
    return l.filter(i => !q || M.name(i).toLowerCase().includes(q)).sort((a, b) => k(b) - k(a));
  }
  const bestHouse = i => {
    const t = D.HOUSES.filter(c => M.has(c.membership)),
      v = M.value(i);
    return t.find(c => c.id === 'noble' && v > 90) || t.find(c => c.id === 'bolt') || t[0];
  };
  const itemHtml = i => {
    const v = M.value(i),
      g = v - (i.paid || 0),
      isFree = i.st === 'inv',
      L = M.has('magnifier'),
      c = bestHouse(i);
    return `<div class="cardRow">${zoomable(i)}<div class="grow"><h3 style="padding-right:38px">${M.name(i)}</h3><small><b>${rarity(i)}</b>, ${i.grade != null ? M.gradeText(i) : conditionOf(i)}<br>${i.origin >= 0 ? tr('From {0}', D.MARKETS[i.origin].n) : { '-1': tr('Daily deal'), '-2': tr('From a pack'), '-3': tr('From the Magpie'), '-4': tr('From the team') }[i.origin] || ''}</small><br>${!isFree ? `<span class="chipTag">${PLACE_LABELS[i.st]}</span>` : ''}</div></div><div class="dataRow">${dd(tr('Paid'), E(i.paid || 0))}${dd(tr('Value'), E(v))}${dd(tr('Margin'), sg(g), g >= 0 ? 'good' : 'bad')}${dd(tr('Market'), changeHtml(i.c))}${dd(tr('Centring'), L ? centring(i) : '?')}${dd(tr('Lean'), L ? M.lean(i) : '?')}</div><div class="acc">${F.bundle ? (isFree ? button('sel', i.id, F.sel.has(i.id) ? tr('Remove from bundle') : tr('Add to bundle'), { k: 'ch' + (F.sel.has(i.id) ? ' gold' : '') }) : '') : isFree ? button('sell', i.id, tr('Sell'), { k: 'ch primary' }) + button('price', i.id, tr('Set price'), { k: 'ch gold' }) + (i.grade == null && !i.known && c ? button('sendToGrade', i.id, tr('Grade at {0}', c.n), { k: 'ch', c: c.fee + c.shipping, x: c.id }) : '') + (S().level >= 2 && M.itemsIn('shop').length < D.PREMISES[S().premises].h ? button('putOnDisplay', i.id, tr('To the shop'), { k: 'ch' }) : '') + (i.grade != null && M.has('recert') ? button('crack', i.id, tr('Crack capsule'), { k: 'ch' }) : '') : i.st === 'listed' ? button('unlist', i.id, tr('Take down listing'), { k: 'ch' }) : ''}</div>${isFree || i.st === 'showcase' ? `<button class="b corner ${i.st === 'showcase' ? 'gold' : ''}" data-action="showcase" data-id="${i.id}" title="${i.st === 'showcase' ? tr('Take out of the showcase') : tr("Put in the showcase: won't be sold and takes no slot")}" aria-label="${tr('Showcase')}">${icon('crown')}</button>` : ''}`;
  };
  V.inventory = {
    t: `<div class="title"><div><h1>${tr('Inventory')}</h1><p id="iu"></p></div><div class="row"><div class="tabs" id="i1"></div><div class="tabs" id="i2"></div></div></div><div class="panel trendBar"><small>${tr('Your market')}</small><div class="track"><div id="im"></div></div></div><div class="row" id="ia" style="margin-bottom:16px"></div><div class="inv" id="il"></div><div id="iv"></div>`,
    p() {
      const l = inventoryList(),
        s = S();
      put($('iu'), tr("{0} of {1} slots. Showcase and shop don't count.", M.usedSlots(), M.capacity()));
      put(
        $('i1'),
        [
          ['all', tr('All')],
          ['rawCard', tr('Raw')],
          ['slab', tr('Graded')],
          ['showcase', tr('Showcase')],
        ]
          .map(([k, t]) => button('filterInventory', k, t, { k: 'ch' + (F.inv === k ? ' on' : '') }))
          .join(''),
      );
      put(
        $('i2'),
        [
          ['recent', tr('Recent')],
          ['value', tr('Value')],
          ['margin', tr('Margin')],
          ['rarity', tr('Rarity')],
          ['conditionOf', tr('Condition')],
        ]
          .map(([k, t]) => button('sortInventory', k, t, { k: 'ch' + (F.invSort === k ? ' on' : '') }))
          .join(''),
      );
      const mv = [...new Set(s.items.map(i => i.c))]
        .slice(0, 12)
        .map(c => `<span class="mv">${D.CR[c].n} ${changeHtml(c)}</span>`)
        .join('');
      put($('im'), mv ? mv : `<span class="soft">${tr('No cards yet.')}</span>`);
      const sel = s.items.filter(i => F.sel.has(i.id) && i.st === 'inv'),
        total = sel.reduce((a, i) => a + M.value(i), 0) * 0.72,
        bar = M.itemsIn('inv').filter(i => M.value(i) < bulkThreshold());
      put(
        $('ia'),
        F.bundle
          ? `<b>${tr('Bundle of {0}: {1}', sel.length, E(total))}</b>${button('sellSelection', 0, tr('Sell bundle now'), { k: 'gold', no: sel.length < 3 })}${button('selectBulk', 0, tr('Pick the cheap ones ({0})', bar.length))}${button('bundleMode', 0, tr('Cancel'))}<small>${tr('Sells instantly at 72% of value, no fee.')}</small>`
          : button('bundleMode', 0, tr('Sell as bundle'), { k: 'gold' }) +
              button('all', 0, tr('List everything')) +
              `<small>${tr('“List everything” puts all your free cards up for sale at value.')}</small>`,
      );
      syncList(
        $('il'),
        l.slice(0, 120),
        i => i.id,
        itemHtml,
        i => 'it' + (F.sel.has(i.id) && F.bundle ? ' sel' : ''),
      );
      put(
        $('iv'),
        l.length > 120
          ? `<p class="empty">${tr('And {0} more cards. Use the filters.', l.length - 120)}</p>`
          : l.length
            ? ''
            : `<div class="panel empty">${tr("Nothing here. The market is full of people who don't know what they have.")}</div>`,
      );
    },
  };
  const bulkThreshold = () => 4 + S().level ** 2 * 2;
  V.online = {
    t: `<div class="title"><div><h1>${tr('Online listings')}</h1><p>${tr("Near value, cards sell steadily. Above it, it's a lottery.")}</p></div></div><div class="g4" id="o1"></div><div class="inv gap" id="o2"></div><div id="o3"></div><div class="panel gap"><div class="row spread"><h2>${tr('Awaiting payment')}</h2><small>${tr('Some pay at once, some think it over and some vanish.')}</small></div><div class="stack gap" id="o4"></div></div>`,
    p() {
      const s = S(),
        l = M.itemsIn('listed'),
        c = M.sellingFee();
      put(
        $('o1'),
        `<div class="panel kpi"><small>${tr('Total sales')}</small><b class="good">${E(s.stats.earned)}</b><small>${tr(s.stats.sales === 1 ? '{0} card' : '{0} cards', M.num(s.stats.sales))}</small></div><div class="panel kpi"><small>${tr('Listed##amount')}</small><b>${E(l.reduce((a, i) => a + i.price, 0))}</b><small>${tr(l.length === 1 ? '{0} listing' : '{0} listings', l.length)}</small></div><div class="panel kpi"><small>${tr('Pending')}</small><b class="mark">${E(s.payments.reduce((a, p) => a + p.p, 0))}</b><small>${tr('{0} pending', s.payments.length)}</small></div><div class="panel kpi"><small>${tr('Wallet')}</small><b>${E(s.wallet)}</b><small>${tr('{0} fee:', pct(c, 1))} <span class="bad">−${E(s.wallet * c)}</span></small>${button('withdraw', 0, s.wallet ? tr('Withdraw {0}', E(s.wallet * (1 - c))) : tr('Nothing to withdraw'), { k: 'primary gap', no: !s.wallet })}${M.has('autoWithdraw') ? `<label class="row gap"><input type="checkbox" id="autoWithdrawBox" ${s.withdrawAutomatically ? 'checked' : ''}>${tr('Automatic')}</label>` : ''}</div>`,
      );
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
        e.querySelector('.countdown').textContent = tr('Expires in {0}s', Math.ceil(i.t));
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
  V.shop = {
    t: `<div id="t1"></div><div class="title gap"><h2 id="t2"></h2><div class="row">${button('displayBest', 0, tr('Fill with the best'), { k: 'primary' })}</div></div><div class="tiles" id="t3"></div>`,
    p() {
      const s = S(),
        L = D.PREMISES[s.premises],
        n = D.PREMISES[s.premises + 1],
        l = M.itemsIn('shop');
      put(
        $('t1'),
        `<div class="panel"><div class="split"><div class="row"><span class="badge">${icon('shop')}</span><div><h1>${L.n}</h1><p class="soft">${L.d}</p></div></div></div><div class="g4 gap dataGrid">${dd(tr('On display'), tr('{0} of {1}', l.length, L.h))}${dd(tr('Visits'), tr('{0} per minute', M.num(L.tr * (1 + M.promo()), 1)))}${dd(tr('Markup'), '+' + pct(L.m), 'good')}${dd(tr('Shop sales'), M.num(s.stats.shopSales))}</div></div>${n ? `<div class="panel gap split"><div><small>${tr('Next premises')}</small><h2>${n.n}</h2><p class="soft">${n.d}</p><small>${tr('{0} cases', n.h)} <b class="good">(+${n.h - L.h})</b>${tr(', {0} visits per minute, +{1} markup', M.num(n.tr, 1), pct(n.m))}</small></div>${button('premises', 0, tr('Move in for {0}', E(n.c)), { k: 'primary', c: n.c })}</div>` : ''}`,
      );
      const emptyIds = missingCards(L.h);
      put($('t2'), tr('On display ({0} of {1})', l.length, L.h));
      syncList(
        $('t3'),
        [...l, ...Array.from({ length: Math.max(0, L.h - l.length) }, (_, j) => ({ id: 'v' + j, n: j }))],
        i => i.id,
        i =>
          i.c == null
            ? emptySlot(emptyIds[i.n]) + `<span class="soft">${tr('Free slot')}</span>`
            : `${zoomable(i)}<span>${M.name(i)}<br><b class="good">${E(M.value(i) * (1 + L.m))}</b></span>${button('takeOffDisplay', i.id, tr('Remove'), { k: 'ch' })}`,
        i => 'tile' + (i.c == null ? ' free' : ''),
      );
    },
  };
  V.team = {
    t: `<div class="title"><div><h1>${tr('Team')}</h1><p id="e0"></p></div></div><h2>${tr('Hire')}</h2><div class="tierGrid" id="e1"></div><h2>${tr('Staff')}</h2><div class="inv gap" id="e2"></div><div class="panel gap"><h2>${tr('Buying and grading rules')}</h2><div class="g3 gap"><label>${tr('Pay at most')} <b id="r1"></b> ${tr('of value')}<input type="range" id="rule-max" min="40" max="100" step="5"></label><label>${tr('Spend per card up to')} <b id="r2"></b> ${tr('of cash')}<input type="range" id="rule-ceiling" min="5" max="60" step="5"></label><label>${tr('Minimum rarity')}<br><select id="rule-minR">${D.RARITIES.map((r, i) => `<option value="${i}">${r.n}</option>`).join('')}</select></label><label>${tr('The appraiser sends cards worth over')}<br><input id="rule-gradingMin" inputmode="numeric" size="8"></label><label>${tr('Preferred grading house')}<br><select id="rule-house">${D.HOUSES.map(c => `<option value="${c.id}">${c.n}</option>`).join('')}</select></label><label class="row"><input type="checkbox" id="rule-keepNew">${tr('Move cards missing from my album to my inventory')}</label></div></div><div class="panel gap"><h2>${tr('Cards moving through the shop')}</h2><div class="row gap" id="e3" style="flex-wrap:nowrap;overflow-x:auto"></div></div><div class="panel gap"><h2>${tr('Team stock')} <small id="e5"></small></h2><div class="tiles gap" id="e4"></div></div>`,
    m() {
      const r = S().rules;
      for (const k of ['max', 'ceiling', 'minR', 'gradingMin', 'house']) $('rule-' + k).value = r[k];
      $('rule-keepNew').checked = r.keepNew;
    },
    p() {
      const s = S(),
        positions = M.level().team,
        r = s.rules;
      put(
        $('e0'),
        `${tr('{0} of {1} positions filled. Team profit:', s.team.length, positions)} <b class="good">${sg(s.stats.teamProfit)}</b>`,
      );
      put($('r1'), pct(r.max / 100));
      put($('r2'), pct(r.ceiling / 100));
      put(
        $('e1'),
        Object.entries(D.ROLES)
          .map(([k, e]) => {
            const c = M.hireCost(k);
            return `<div class="panel upgradeCard"><h3>${e.n}</h3><small>${e.d}</small>${s.team.length >= positions ? `<button class="b" disabled>${tr('No positions: level up')}</button>` : button('hire', k, tr('Hire for {0}', E(c)), { k: 'primary', c })}</div>`;
          })
          .join(''),
      );
      syncList(
        $('e2'),
        s.team.length ? s.team : [{ id: 'v' }],
        e => e.id,
        e => {
          if (!e.k)
            return `<span class="soft">${tr("You're on your own. A scout and a seller together work while you sleep.")}</span>`;
          const n = D.RANKS[e.rank + 1];
          return `<div class="row spread"><div><h3>${e.n} <span class="mark">${'★'.repeat(e.rank + 1)}</span></h3><small>${D.ROLES[e.k].n}, ${D.RANKS[e.rank].n.toLowerCase()}</small></div>${button('dismiss', e.id, tr('Fire'), { k: 'ch' })}</div><small>${D.ROLES[e.k].doing}</small><i class="bar"><b></b></i><small>${e.last}</small><div class="dataRow">${dd(tr('Profit'), sg(e.profit), e.profit >= 0 ? 'good' : 'bad')}${dd(tr('Tasks'), M.num(e.tasks))}${dd(tr('Mistakes'), e.mistakes)}</div>${n ? button('train', e.id, tr('Train to {0} for {1}', n.n.toLowerCase(), E(n.c)), { c: n.c }) : ''}`;
        },
        'it',
      );
      for (const e of s.team)
        $('e2')._m.get(String(e.id)).querySelector('.bar b').style.width =
          Math.min(100, (e.t / M.taskTime(e)) * 100) + '%';
      put(
        $('e3'),
        s.trades
          .map(
            c =>
              `<div class="tile" style="min-width:96px;min-height:0">${card({ ...c, grade: undefined })}<b class="${c.m === 'out' ? 'good' : 'azt'}">${c.m === 'out' ? tr('Out') : tr('In')}</b></div>`,
          )
          .join('') || `<span class="soft">${tr('Nothing yet.')}</span>`,
      );
      const teamCards = M.itemsIn('team');
      put($('e5'), tr('{0} cards, {1}', teamCards.length, E(teamCards.reduce((a, i) => a + M.value(i), 0))));
      syncList(
        $('e4'),
        teamCards.slice(0, 40),
        i => i.id,
        i =>
          `${zoomable(i)}<span>${M.name(i)}<br><b>${E(M.value(i))}</b></span>${button('rescue', i.id, tr('Keep it'), { k: 'ch' })}`,
        'tile',
      );
    },
  };
  V.grading = {
    t: `<div class="title"><div><h1>${tr('Grading##title')}</h1><p>${tr('Three houses with different price, speed, prestige and chaos. Pick your poison.')}</p></div></div><div class="g3" id="c1"></div><div class="panel gap"><div class="row spread"><h2 id="c2"></h2><div id="c3"></div></div><div class="stack gap" id="c4"></div></div><div class="panel gap"><h2>${tr('Candidates in your inventory')}</h2><div class="stack gap" id="c5"></div></div><div class="panel gap"><h2>${tr('Hall of fame')}</h2><div class="tiles gap" id="c6"></div></div>`,
    p() {
      const s = S(),
        L = M.has('magnifier');
      put(
        $('c1'),
        D.HOUSES.map(c => {
          const yes = M.has(c.membership),
            m = D.UPGRADES.find(m => m.id === c.membership);
          return `<div class="panel"><div class="row spread"><h2>${c.n}</h2><span class="chipTag" ${yes ? 'style="background:var(--good);color:var(--good)"' : ''}>${yes ? tr('Member') : tr('Membership: level {0}', m.lv)}</span></div><p class="soft" style="min-height:40px">${c.d}</p><div class="dataGrid gap">${dd(tr('Fee'), E(c.fee))}${dd(tr('Shipping'), E(c.shipping), 'mark')}${dd(tr('Takes'), tr('{0}s', c.t * (M.has('insta') ? 0.5 : 1)))}${dd(tr('Resale'), `×${M.num(c.m, 2)}`, c.m >= 1 ? 'good' : 'mark')}</div><div class="row spread gap"><small>${tr('Chaos: {0}', pct(c.chaos))}</small><b>Total ${E(c.fee + c.shipping)}</b></div></div>`;
        }).join(''),
      );
      put($('c2'), tr('Submissions in progress ({0})', s.grading.length));
      const n = readyCount();
      put(
        $('c3'),
        n
          ? M.has('bulkReveal')
            ? button('revealAll', 0, tr('Reveal all ({0})', n), { k: 'primary' })
            : `<b class="good">${tr('{0} ready', n)}</b>`
          : '',
      );
      syncList(
        $('c4'),
        s.grading.length ? s.grading.slice().sort((a, b) => (b.t >= b.t0) - (a.t >= a.t0)) : [{ id: 'v' }],
        j => j.id,
        j => {
          if (!j.house)
            return `<span class="soft">${tr('Nothing sent. You can grade any raw card from your inventory.')}</span>`;
          const i = s.items.find(x => x.id === j.id),
            ready = j.t >= j.t0;
          return `${card(i)}<div><b>${M.name(i)}</b><br><small>${tr("At {0}, you've spent {1}", D.HOUSES.find(c => c.id === j.house).n, E(i.paid || 0))}</small><i class="bar gap ${ready ? 'accent' : ''}"><b></b></i></div>${ready ? button('reveal', j.id, tr('Reveal'), { k: 'gold' }) : button('cancelGrading', j.id, tr('Cancel'), { k: 'ch', t: tr('You lose the fee') })}`;
        },
        j => (j.house ? 'entryRow' : ''),
      );
      for (const j of s.grading)
        $('c4')._m.get(String(j.id)).querySelector('.bar b').style.width = Math.min(100, (j.t / j.t0) * 100) + '%';
      const candidates = M.itemsIn('inv')
          .filter(i => i.grade == null && !i.known && i.condition >= 64)
          .sort((a, b) => M.value(b) - M.value(a))
          .slice(0, 6),
        memberHouses = D.HOUSES.filter(c => M.has(c.membership));
      syncList(
        $('c5'),
        candidates.length ? candidates : [{ id: 'v' }],
        i => i.id,
        i =>
          i.c == null
            ? `<span class="soft">${tr('No cards in good shape. Look for “Pristine” and “Gem candidate”.')}</span>`
            : `${zoomable(i)}<div><b>${M.name(i)}</b><br><small>${tr('{0}, centring {1}, worth {2}', conditionOf(i), L ? centring(i) : '?', E(M.value(i)))}</small></div><div class="row">${memberHouses.map(c => button('sendToGrade', i.id, c.n, { k: 'ch', c: c.fee + c.shipping, x: c.id })).join('') || `<small>${tr('You need a membership')}</small>`}</div>`,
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
  let minigame = null;
  V.backRoom = {
    t: `<div class="title"><div><h1>${tr('Back room')}</h1><p>${tr('Restore raw cards before grading them. Each can take 30 points of improvement in its life.')}</p></div></div><div class="g2"><div class="panel" id="x1"></div><div class="panel"><h2>${tr('Choose a card')}</h2><div class="stack gap" id="x2"></div></div></div>`,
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
                return `<div class="li"><span><b>${r[0]}</b><br><small>${r[1]}${k === 'polish' && no ? tr(' Needs a shiny card, “Near mint” or better.') : ''}</small></span>${button('restoreCard', k, E(c), { k: 'gold', c: no ? null : c, no })}</div>`;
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
    minigame = { k, id: i.id, z, a: r[3], v: r[2], t0: performance.now() };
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
    const p = x >= z + a * 0.36 && x <= z + a * 0.64 ? 2 : x >= z && x <= z + a ? 1 : 0,
      q = A.restore(id, k, p);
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
    t: `<div class="title"><div><h1>${tr('Pack machine')}</h1><p>${tr('Six cards: four regular, one uncommon or better, and one shiny rare or better. Authentic and in good shape.')}</p></div></div><div class="packShelf" id="s1"></div><div class="panel gap"><h2>${tr('Odds')}</h2><div id="s2" style="overflow-x:auto"></div></div>`,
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
    t: `<div class="title"><div><h1>${tr('Card album')}</h1><p>${tr('Every card that has passed through your hands. A complete set is worth 10% more.')}</p></div></div><div class="panel" id="k1"></div><div class="panel showcase gap" id="k2"></div><div class="tabs gap" id="k3"></div><div class="panel gap" id="k4"></div>`,
    p() {
      const s = S(),
        n = s.album.length,
        vi = M.itemsIn('showcase');
      put(
        $('k1'),
        `<small>Total</small><div class="price mark">${tr('{0} of {1}', n, D.TOTAL)} <small>(${pct(n / D.TOTAL)})</small></div><i class="bar accent"><b style="width:${(n / D.TOTAL) * 100}%"></b></i>`,
      );
      const cs =
        vi.map(i => zoomable(i)).join('') +
        missingCards(Math.max(0, 9 - vi.length))
          .map(emptySlot)
          .join('');
      put(
        $('k2'),
        `<div class="row spread"><div><h2>${tr('Showcase')}</h2><small>${tr("Your gems. They aren't sold, take no slots, and come with you if you open a franchise.")}</small></div><b class="good">${E(vi.reduce((a, i) => a + M.value(i), 0))}</b></div><div class="strip">${cs}</div>${vi.length ? '' : `<p class="soft">${tr('Press the crown on a card in your inventory to show it off here')}</p>`}`,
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
  V.stats = {
    t: `<div class="title"><div><h1>${tr('Statistics')}</h1><p>${tr("Numbers don't lie. Listings do.")}</p></div></div><div class="g3" id="z1"></div>`,
    p() {
      const s = S(),
        t = s.stats,
        g = (h, l) =>
          `<div class="panel"><h2>${h}</h2>${l.map(([a, b, k]) => `<div class="li"><span>${a}</span><b class="${k || ''}">${b}</b></div>`).join('')}</div>`;
      put(
        $('z1'),
        g(tr('Money'), [
          [tr('Earned'), E(t.earned), 'good'],
          [tr('Spent'), E(t.spent), 'bad'],
          [tr('Sales profit'), sg(t.profit), t.profit >= 0 ? 'good' : 'bad'],
          [tr('Peak net worth'), E(t.peakNetWorth)],
          [tr('Fees paid'), E(t.feesPaid), 'bad'],
          [tr('Spent on grading'), E(t.gradingSpend), 'bad'],
          [tr('Team profit'), sg(t.teamProfit)],
        ]) +
          g(tr('Market'), [
            [tr('Purchases'), M.num(t.purchases)],
            [tr('Sales'), M.num(t.sales)],
            [tr('Offers accepted'), t.offersAccepted],
            [tr('Sellers offended'), t.insults],
            [tr('Buyers who bolted'), t.noShows, 'bad'],
            [tr('Fakes suffered'), t.fakesFound, 'bad'],
            [tr('Auctions won'), t.auctionsWon],
          ]) +
          g(tr('Cards'), [
            [tr('Graded'), M.num(t.cardsGraded)],
            [tr('Grade 10s'), t.tens, 'mark'],
            [tr('Black seals'), t.blackSeals, 'mark'],
            [tr('Mythics'), M.num(t.mythics)],
            [tr('Lots opened'), M.num(t.lotsOpened)],
            [tr('Storage units opened'), t.storageUnits],
            [tr('Packs opened'), t.packsOpened],
            [tr('Restorations'), t.restorations],
          ]),
      );
    },
  };
  V.achievements = {
    t: `<div class="title"><div><h1>${tr('Achievements')}</h1><p id="g0"></p></div><div id="g1"></div></div><div id="g2"></div>`,
    p() {
      const s = S();
      put($('g0'), tr('{0} of {1} earned', s.achievements.length, D.ACHIEVEMENTS.length));
      const c = unclaimedCount();
      put($('g1'), c ? button('claimAll', 0, tr('Claim all ({0})', c), { k: 'gold' }) : '');
      put(
        $('g2'),
        [tr('Bronze'), tr('Silver'), tr('Gold##short')]
          .map((n, g) => {
            const l = D.ACHIEVEMENTS.map((x, k) => [x, k]).filter(x => x[0].g === g);
            return `<h2 class="mark">${n} <small>${tr('{0} of {1}', l.filter(x => s.achievements.includes(x[1])).length, l.length)}</small></h2><div class="tierGrid">${l
              .map(([x, k]) => {
                const yes = s.achievements.includes(k),
                  co = s.claimed.includes(k);
                return `<div class="panel upgradeCard ${co ? 'yes' : yes ? 'highlight' : ''}"><h3>${x.n}</h3><small>${x.secret && !yes ? tr('Hidden: earn it to see it.') : x.d}</small><div class="row spread"><b class="good">${E(x.eur)}</b>${yes && !co ? button('claim', k, tr('Claim'), { k: 'ch gold' }) : `<small>${co ? tr('Earned') : tr('Locked')}</small>`}</div></div>`;
              })
              .join('')}</div>`;
          })
          .join(''),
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
        ok = (a, b, t) =>
          `<span class="chipTag" style="${a >= b ? 'background:var(--good);color:var(--good)' : ''}">${t}</span>`,
        stars = M.starsAvailable();
      put(
        $('m1'),
        `<div class="panel highlight"><div class="split"><div class="row"><span class="badge">${icon('crown')}</span><div><small>${tr('Business level {0}', s.level)}</small><h1>${N.n}</h1><p class="soft">${N.d}</p></div></div>${n ? `<div style="text-align:right"><small>${tr('Next:')} <b>${n.n}</b></small><div class="row gap">${ok(s.money, n.c, tr('Costs {0}', E(n.c)))}${ok(nn, n.netWorth, tr('Net worth {0}', E(n.netWorth)))}${ok(s.rep, n.r, tr('Reputation {0}', M.num(n.r)))}</div><div class="gap">${button('level', 0, tr('Level up'), { k: 'brand', no: s.rep < n.r || nn < n.netWorth || s.money < n.c })}</div></div>` : ''}</div><div class="g4 gap dataGrid">${dd(tr('Extra listings'), '+' + N.feed)}${dd(tr('Inventory'), tr('{0} slots', M.capacity()))}${dd(tr('Daily reputation'), '+' + N.rep)}${dd(tr('Team positions'), N.team)}</div></div>${s.level === 6 ? `<div class="panel goalBox gap split"><div><h2>${tr('Open a franchise')}</h2><p class="soft">${tr('Sell the business and start another with +25% value on every card per star. You keep your album, achievements, showcase and hall of fame.')}</p><small>${tr('First star at a net worth of €5M, then €20M, €45M…')}</small></div>${button('franchise', 0, stars ? tr(stars === 1 ? 'Hand over for {0} star' : 'Hand over for {0} stars', stars) : tr('You need €5M'), { k: 'gold', no: !stars })}</div>` : ''}`,
      );
      put(
        $('m2'),
        D.LEVELS.map(
          (L, k) =>
            `<h2 class="gap">${tr('Level {0}: {1} {2}', k + 1, L.n, s.level > k ? '' : `<small>${tr('Locked##level')}</small>`)}</h2><div class="tierGrid">${D.UPGRADES.filter(
              m => m.lv === k + 1,
            )
              .map(m => {
                const t = M.has(m.id);
                return `<div class="panel upgradeCard ${t ? 'yes' : s.level > k ? '' : 'no'}"><div class="row spread" style="flex-wrap:nowrap"><h3>${m.n}</h3><small>${E(m.c)}</small></div><small>${m.d}</small>${t ? `<button class="b" disabled>${tr('Owned')}</button>` : s.level <= k ? `<button class="b" disabled>${tr('Reach level {0}', k + 1)}</button>` : s.rep < m.rep ? `<button class="b" disabled>${tr('Needs {0} reputation', m.rep)}</button>` : button('buyUpgrade', m.id, tr('Buy for {0}', E(m.c)), { k: 'gold', c: m.c })}</div>`;
              })
              .join('')}</div>`,
        ).join(''),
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
    const txt = f.empty
      ? tr('Empty')
      : f.unreadable
        ? tr("This game can't be read")
        : tr('{0}, day {1}, {2}, {3} of {4} cards', d.levelName, d.day, E(d.netWorth), d.alb, D.TOTAL) +
          (d.stars ? tr(', franchise ×{0}', M.num(1 + 0.25 * d.stars, 2)) : '');
    return `<div class="li"><span><b>${tr('Game {0}', f.n)}</b><br><small>${txt}${f.ts ? '<br>' + tr('Last played {0}', formatDate(f.ts)) : ''}</small></span><span class="row rowActions">${isCurrent ? `<span class="chipTag">${tr('Playing')}</span>` : (f.empty ? '' : button('deleteSlot', f.n, tr('Delete'), { k: 'ch danger' })) + (f.unreadable ? '' : button('slot', f.n, f.empty ? tr('New game') : tr('Play'), { k: 'ch' }))}</span></div>`;
  }
  V.settings = {
    t: `<div class="title"><h1>${tr('Settings')}</h1></div><div class="g2 even"><div class="stack"><div class="panel"><h2>${tr('Language')}</h2><p class="soft">${tr('Automatic follows your system language.')}</p><select class="gap" id="lang" aria-label="${tr('Language')}"><option value="">${tr('Automatic ({0})', I18N.LANGUAGES[I18N.system])}</option>${Object.entries(
      I18N.LANGUAGES,
    )
      .map(([k, n]) => `<option value="${k}" lang="${k}">${n}</option>`)
      .join(
        '',
      )}</select></div><div class="panel"><h2>${tr('Look and sound')}</h2><div class="tabs gap" id="a1"></div><div class="gap" id="a2"></div></div><div class="panel"><h2>${tr('Time')}</h2><p class="soft">${tr('Press the clock in the header or the space bar. The game also stops while the Magpie is explaining something.')}</p><div class="gap" id="a3"></div></div></div><div class="stack"><div class="panel"><h2>Tutorial</h2><p class="soft">${tr('Replays your first purchase with the Magpie, plus the notes for each section. Your progress is safe.')}</p><div class="gap">${button('tutorial', 0, tr('Replay tutorial'))}</div></div><div class="panel"><h2>${tr('Saved games')}</h2><p class="soft">${tr('Three separate games, saved in this browser every few seconds.')}</p><div class="gap" id="a4"></div><p class="soft gap">${tr('These buttons act on the game you are playing. Use the code to move it to another browser.')}</p><div class="row gap">${button('copySave', 0, tr('Copy save'), { k: 'primary' })}${button('openLoadCode', 0, tr('Load code'))}${button('eraseSave', 0, tr('Start over'), { k: 'danger' })}</div></div><div class="panel credits"><h2>${tr('Credits')}</h2><div class="li"><span>${tr('Created by')}</span><a href="https://github.com/Kaysera14" target="_blank" rel="noopener">Kaysera14</a></div><div class="li"><span>${tr('Source code')}</span><a href="https://github.com/Kaysera14/chollopolis" target="_blank" rel="noopener">github.com/Kaysera14/chollopolis</a></div><div class="li"><span>${tr('Typefaces')}</span><span class="soft">${tr('Figtree and Baloo 2, SIL OFL licence')}</span></div><p class="soft gap">${tr('Inspired by FeeBay Simulator by Lake Country Games. This is an independent project, not affiliated with them. All brands, characters and cards are made up.')}</p></div></div></div>`,
    m() {
      $('lang').value = I18N.pref;
      readSlots();
    },
    p() {
      put($('a4'), slotSummaries.map(slotHtml).join(''));
      put(
        $('a1'),
        [
          ['', tr('Automatic')],
          ['light', tr('Day')],
          ['dark', tr('Night')],
        ]
          .map(([k, t]) => button('mode', k, t, { k: S().mode === k ? 'on' : '' }))
          .join(''),
      );
      put($('a2'), button('sound', 0, S().muted ? tr('Turn sound on') : tr('Turn sound off')));
      put($('a3'), button('pause', 0, S().pause ? tr('Resume') : tr('Pause'), { k: S().pause ? 'primary' : '' }));
    },
  };

  function showView(v) {
    if (!V[v] || !isViewOpen(v)) v = 'home';
    if (v !== view) scrollTo(0, 0);
    view = v;
    minigame = null;
    lastView[groupOf(v)[0]] = v;
    M.setViewing(v === 'market');
    const e = $('view');
    e.innerHTML = tidy(V[v].t);
    V[v].m?.();
    render();
    Tutorial.onView(v);
  }
  let lastCash = null;
  function render() {
    const s = S();
    put($('cash'), E(s.money));
    put($('netWorth'), E(M.netWorth()));
    put($('rep'), M.num(Math.floor(s.rep)));
    put($('day'), tr('Day {0}', s.day) + ',');
    const paused = s.pause;
    put($('phase'), paused ? tr('paused') : PHASE_NAMES[M.phase()]);
    $('pause').setAttribute('aria-pressed', paused);
    $('pause').title = paused ? tr('Resume (space)') : tr('Pause (space)');
    put($('pico'), icon(paused ? 'play' : 'pause'));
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
    if ((m.dataset.mode || '') !== s.mode) s.mode ? (m.dataset.mode = s.mode) : delete m.dataset.mode;
    renderNav();
    renderGoal();
    V[view].p();
    for (const b of document.querySelectorAll('[data-cost]')) {
      const no = s.money < +b.dataset.cost;
      if (b.disabled !== no) b.disabled = no;
    }
  }

  // ── Toasts and sound ──
  function toast(t) {
    const c = $('toasts'),
      d = document.createElement('div');
    d.className = 'toast';
    d.textContent = sentence(t);
    c.append(d);
    while (c.children.length > (innerWidth > 800 ? 2 : 1)) c.firstChild.remove();
    setTimeout(() => d.remove(), 4200);
  }
  let ctx,
    last = 0;
  function playSound(f, type = 'triangle', v = 0.045) {
    if (S().muted || !ctx || document.hidden || ctx.currentTime - last < 0.08) return;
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
    d.scrollTop = 0;
    for (const b of d.querySelectorAll('[data-cost]')) b.disabled = S().money < +b.dataset.cost;
  }
  const closeDialog = () => $('dlg').open && $('dlg').close();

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
      `<div class="dl"><div class="cardRow">${i ? card(i) : lotCard(a)}<div class="grow"><small>${D.MARKETS[a.k].n}</small><h2>${a.title}</h2><small>${tr('Sold by @{0}', a.sellerName)}</small><p class="gap">${a.d}</p><div class="price">${E(a.ask)}${a.before ? `<s>${E(a.before)}</s>` : ''}</div></div></div><div class="dataGrid">${dd(tr('Estimated value'), rangeText(a))}${i ? dd(tr('Condition'), conditionOf(i)) + dd(tr('Rarity'), rarity(i)) + dd(tr('Centring'), L ? `${centring(i)}, ${M.lean(i)}` : tr('You need the magnifying glass')) + dd(tr('Hint'), L ? (i.condition >= 92 ? tr('Perfect corners') : i.condition >= 80 ? tr('Very clean') : i.condition >= 64 ? tr('A few light scuffs') : i.condition >= 45 ? tr('Whitened edges') : tr('Visible creases')) : tr('You need the magnifying glass')) : dd(tr('Contents'), tr(a.its.length === 1 ? '{0} card' : '{0} cards', a.its.length))}${dd(tr('Fake risk'), M.has('uv') ? pct(a.risk / 100) : tr('You need the lamp##cap'))}</div>${msg ? `<b class="mark">${msg}</b>` : ''}${a.of < 2 && a.k !== 5 ? `<div class="of"><b class="mark">${tr('Make an offer')}</b><input type="range" id="offer" min="10" max="100" value="78" aria-label="${tr('Percentage offered')}"><div class="row spread"><span>${tr('You offer')} <b id="ofv">${E(p0)}</b> <small>${tr('of {0}', E(a.ask))}</small></span>${button('makeOffer', a.id, tr('Send offer'), { k: 'gold ch' })}</div></div>` : `<small>${tr("This seller isn't taking any more offers.")}</small>`}<div class="twoCols">${button('close', 0, tr('Pass'))}${button('buyFromDialog', a.id, tr('Buy for {0}', E(a.ask)), { k: 'brand g', c: a.ask })}</div></div>`,
      470,
    );
  }
  function showPriceDialog(id) {
    const i = S().items.find(x => x.id === id);
    if (!i) return;
    const v = M.value(i);
    openDialog(
      `<div class="dl"><div class="cardRow">${card(i)}<div class="grow"><small>${tr('List for sale')}</small><h2>${M.name(i)}</h2><p>${tr('Worth')} <b>${E(v)}</b> <small>${tr('and you paid {0}', E(i.paid || 0))}</small></p><div class="price good gap" id="pv1"></div></div></div><input type="range" id="priceSlider" min="50" max="200" value="105" step="5" aria-label="${tr('Price relative to value')}"><div class="tabs">${[50, 75, 100, 130, 160, 200].map(p => button('presetPrice', p, pct(p / 100), { k: 'ch' })).join('')}</div><div class="box"><div class="row spread"><b>${tr('Chance of sale')}</b><b class="mark" id="pv2"></b></div><small>${tr('The listing lasts 4 minutes. If nobody buys it, the card returns to your inventory.')}</small></div><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('postListing', i.id, tr('Post listing'), { k: 'primary g' })}</div></div>`,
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
      `<div class="dl"><div style="position:relative" id="tiltCard">${card(i)}</div><div class="box" style="width:100%"><h2>${M.name(i)}</h2><small>${c.tn}, ${D.SETS[c.set].n}, ${rarity(i)}</small><div class="dataGrid gap">${dd(tr('Value'), E(M.value(i)))}${dd(tr('Market'), changeHtml(i.c))}${dd(tr('Condition'), conditionOf(i))}${dd(tr('Centring'), M.has('magnifier') ? centring(i) : '?')}${dd(tr('Popularity'), c.pop + '/100')}${dd(tr('Scarcity'), 100 - c.supply + '/100')}${dd(tr('Tags'), tagList(c.tags))}${dd(tr("You've had"), '×' + (s.timesOwned[k] || 0))}</div><div class="gap">${mini(s.priceHistory[i.c])}</div></div>${button('close', 0, tr('Close'))}</div>`,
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
  function showPulls(title, sub, l, p, k, newCards, auto) {
    const v = l.reduce((a, i) => a + M.marketValue(i), 0),
      best = l.reduce((a, b) => (M.marketValue(b) > M.marketValue(a) ? b : a)),
      bar = l.filter(i => M.marketValue(i) < bulkThreshold()).map(i => i.id);
    openDialog(
      `<div class="dl"><div class="row spread"><div><small>${sub}</small><h2>${title}</h2></div><div class="row">${[
        [tr('Paid'), E(p), ''],
        [tr('Worth'), E(v), 'good'],
        [tr('Net'), sg(v - p), v >= p ? 'good' : 'bad'],
      ]
        .map(
          x =>
            `<div class="chip afterFlip" style="visibility:hidden"><small style="display:inline">${x[0]}</small> <span class="${x[2]}">${x[1]}</span></div>`,
        )
        .join(
          '',
        )}</div></div><div class="pulls ${k}">${l.map(i => `<button class="vol ${D.CR[i.c].r >= 3 || i.v >= 3 ? 'top' : ''}" data-action="flip"><span class="flip">${card(i)}<span class="cardBack"><b>Ch</b></span></span><span class="caption">${D.CR[i.c].n}<br><b class="good">${E(M.marketValue(i))}</b>${newCards.includes(i.id) ? `<br><b class="mark">${tr('New')}</b>` : ''}</span></button>`).join('')}</div><div class="row spread"><span id="bestPull" style="visibility:hidden">${tr('Best pull:')} <b class="mark">${M.name(best)}</b></span><div class="row">${auto ? '' : button('flipAll', 0, tr('Flip all'))}${bar.length > 2 ? button('sellBulk', bar.join(','), tr('Sell off {0} cheap ones', bar.length)) : ''}${button('close', 0, tr('To inventory'), { k: 'primary' })}</div></div></div>`,
      l.length > 9 ? 860 : 700,
    );
    if (auto) [...$('dlg').querySelectorAll('.vol')].forEach((b, i) => setTimeout(() => flip(b), 350 + i * 170));
  }
  function flip(b) {
    if (!b.isConnected || b.classList.contains('flipped')) return;
    b.classList.add('flipped');
    playSound(b.classList.contains('top') ? [660, 830, 1050] : [380]);
    const d = $('dlg');
    if (!d.querySelector('.vol:not(.flipped)')) {
      d.querySelector('[data-action=flipAll]')?.remove();
      d.querySelectorAll('.afterFlip,#bestPull').forEach(x => (x.style.visibility = ''));
    }
  }
  function showGrade(d) {
    const { i, n, house } = d,
      g = d.valueThen - (i.paid || 0);
    openDialog(
      `<div class="dl revealView"><small>${tr('Result from {0}', house.n)}</small><h2>${M.name(i)}</h2><div id="rc">${rawCard(i)}</div><div class="bigGrade" id="rn">?</div><div id="rx" style="width:100%;visibility:hidden"><p class="soft" style="margin-bottom:9px">${n ? D.GRADE_TEXT[n] + (i.wrongName != null ? tr('. They wrote a different name on the label.') : '') : tr("They couldn't authenticate it. It's a fake.")}</p><div class="dataGrid">${dd(tr('Spent so far'), E(i.paid || 0))}${dd(tr('Worth now'), E(d.valueThen))}</div><div class="restored gap ${g >= 0 ? 'good' : 'bad'}">${tr('Potential {0}: {1}', g >= 0 ? tr('profit##poss') : tr('loss##poss'), sg(g))}</div></div>${button('close', 0, tr('Continue'), { k: 'primary g' })}</div>`,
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
        e.textContent = n ? gradeShort(n) : tr('Fake');
        if (n >= 9.5) e.classList.add('top');
        if (!n) e.classList.add('bad');
        $('rc').innerHTML = n ? card(i) : rawCard(i);
        $('rx').style.visibility = '';
        playSound(
          n === 11 ? [523, 659, 784, 1046, 1318] : n >= 9.5 ? [523, 659, 784, 1046] : n >= 7 ? [440, 550] : [220, 170],
        );
      }, 85);
  }

  M.listen((t, d) => {
    const n = d.i && M.name(d.i);
    if (t === 'notice') toast(d.m);
    else if (t === 'purchase') playSound([330, 440]);
    else if (t === 'newInAlbum') {
      if (S().album.length > 8 && D.CR[d.i.c].r >= 3) toast(tr('New in your album: {0}.', n));
    } else if (t === 'lotOpened') {
      const a = d.a,
        L = D.LOT_TYPES[a.type];
      setTimeout(() =>
        showPulls(
          L.n,
          tr('Opening, {0}', D.MARKETS[a.k].n),
          a.its,
          d.p,
          a.type === 'binder' ? 'pages' : '',
          d.newCards,
          true,
        ),
      );
    } else if (t === 'packOpened')
      setTimeout(() =>
        showPulls(tr('Pack: {0}', D.SETS[d.set].n), tr('Tap the cards to flip them'), d.l, d.p, '', d.newCards, false),
      );
    else if (t === 'awaitingPayment') toast(tr('@{0} clicked buy on {1}. Waiting for payment.', d.who, n));
    else if (t === 'sold') {
      toast(tr('Sold {0} for {1}.##toast', n, E(d.p)));
      playSound([660, 880]);
    } else if (t === 'shopSale') {
      toast(tr('In the shop: {0} for {1}.', n, E(d.p)));
      playSound([700, 930]);
    } else if (t === 'buyerVanished') {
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
      else if (d.n >= 9.5)
        toast(tr('{0} gets a {1}{2}.', n, gradeShort(d.n), d.n === 11 ? tr(' with a black seal') : ''));
    } else if (t === 'gradeReady') {
      if (!d.auto) toast(tr('{0} has its grade. Go and reveal it.', n));
    } else if (t === 'outbid') {
      toast(tr('{0} outbid you on {1}.', d.b.n, M.name(d.l.it)));
      playSound([300, 230]);
    } else if (t === 'bidPlaced') playSound([500]);
    else if (t === 'marketRotated') {
      if (view === 'market') playSound([420, 560]);
    } else if (t === 'auctionWon') {
      toast(tr('You win the auction: {0} for {1}.', M.name(d.l.it), E(d.p)));
      playSound([523, 659, 784]);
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
        `<div class="dl revealView"><span class="badge">${icon('crown')}</span><small>${tr('Business level {0}', S().level)}</small><h1>${d.n.n}</h1><p>${d.n.d}</p><p class="soft">${[, , tr('You unlock the shop, the team, packs and the first memberships.'), tr("You unlock daily deals, the back room and the Magpie's auctions."), tr('More staff, more listings and better cards.'), tr('You can delegate bids and grade at full speed.'), tr("You've made it to the top. Time to plan a franchise.")][S().level]}</p>${button('close', 0, tr('Get to work'), { k: 'primary g' })}</div>`,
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
  const save = () => {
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
      return M.load(JSON.parse(t));
    } catch {
      try {
        localStorage.setItem(slotKey(slot) + '-rota', t);
      } catch {}
      M.newGame();
      toast(tr("Your saved game couldn't be read."));
      return null;
    }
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
    const { mode, muted } = S();
    useSlot(n);
    const isNew = !readSlot(n),
      r = loadText(readSlot(n));
    if (isNew) Object.assign(S(), { mode, muted });
    lastCash = null;
    F.sel.clear();
    Object.assign(F, { bundle: false, q: '', selectedLot: 0, backRoom: 0 });
    $('q').value = '';
    for (const k in lastView) delete lastView[k];
    save();
    showView(S().stats.purchases ? 'home' : 'market');
    toast(tr('Now playing game {0}.', n));
    showAwayReport(r);
  }
  const showAwayReport = r => {
    if (r && r.g > 0) {
      const m = Math.round(r.seg / 60);
      openDialog(
        `<div class="dl revealView"><small>${tr('You were away for {0}{1} min', m >= 60 ? Math.floor(m / 60) + ' h ' : '', m % 60)}</small><h2>${tr('Your team kept at it')}</h2><div class="bigGrade good">+${E(r.g)}</div><p class="soft">${tr('Without you they run at 30%, for 8 hours at most.')}</p>${button('close', 0, tr('Carry on'), { k: 'primary g' })}</div>`,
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
    show: showView,
    close: closeDialog,
    openGroup: k => {
      const g = NAV.find(x => x[0] === k),
        u = lastView[k];
      showView(u && isViewOpen(u) && g !== groupOf(view) ? u : g[2][0][0]);
    },
    logo: () => {
      S().stats.logoClicks++;
      showView('home');
    },
    sound: () => (S().muted = !S().muted),
    pause: () => {
      M.pause(!S().pause);
      playSound(S().pause ? [440, 330] : [330, 440]);
    },
    skipGoals: () => (S().goal = 99),
    tutorial: () => (M.fits() ? Tutorial.replay() : toast(tr('Leave a free inventory slot to replay the tutorial.'))),
    mode: k => (S().mode = k),
    chart: k => (F.chart = +k),
    filterMarket: k => (F.mk = +k),
    filterType: k => (F.type = k),
    sortListings: k => (F.sortBy = k),
    clearSearch: () => {
      F.q = $('q').value = '';
    },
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
      if (p > S().money) return toast(tr("You don't have that much money."));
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
        .forEach((b, i) => setTimeout(() => flip(b), i * 110)),
    sellBulk: k => {
      closeDialog();
      A.sellBundle(k.split(',').map(Number));
    },
    filterInventory: k => (F.inv = k),
    sortInventory: k => (F.invSort = k),
    sell: k => A.listForSale(+k, 1),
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
    all: () => A.listAll(),
    unlist: k => A.cancelListing(+k),
    withdraw: () => A.withdrawMoney(),
    bundleMode: () => {
      F.bundle = !F.bundle;
      F.sel.clear();
    },
    sel: k => (F.sel.has(+k) ? F.sel.delete(+k) : F.sel.add(+k)),
    selectBulk: () =>
      M.itemsIn('inv')
        .filter(i => M.value(i) < bulkThreshold())
        .forEach(i => F.sel.add(i.id)),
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
      if (A.submitForGrading(+k, b.dataset.extra))
        toast(tr('Card sent to {0}.', D.HOUSES.find(c => c.id === b.dataset.extra).n));
    },
    cancelGrading: k => A.cancelSubmission(+k),
    reveal: k => A.reveal(+k),
    crack: k => A.crack(+k),
    revealAll: () => {
      const l = S()
          .grading.filter(j => j.t >= j.t0)
          .map(j => A.reveal(j.id, true)),
        g = l.reduce((a, d) => a + d.valueThen - (d.i.paid || 0), 0);
      openDialog(
        `<div class="dl"><h2>${tr('{0} capsules opened', l.length)}</h2><div class="tiles">${l
          .sort((a, b) => b.n - a.n)
          .map(
            d =>
              `<div class="tile">${d.n ? card(d.i) : rawCard(d.i)}<b class="${d.n >= 9 ? 'mark' : d.n ? '' : 'bad'}">${d.n ? gradeShort(d.n) : tr('Fake')}</b></div>`,
          )
          .join(
            '',
          )}</div><div class="restored ${g >= 0 ? 'good' : 'bad'}">${tr('Potential balance: {0}', sg(g))}</div>${button('close', 0, tr('Continue'), { k: 'primary g' })}</div>`,
        720,
      );
      playSound([523, 659, 784, 1046]);
    },
    backRoom: k => {
      if (!minigame) F.backRoom = +k;
    },
    restoreCard: k => startRestore(k),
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
    train: k => A.train(+k),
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
    openLoadCode: () =>
      openDialog(
        `<div class="dl"><h2>${tr('Load save')}</h2><p class="soft">${tr('Paste the code. It replaces your current game.')}</p><textarea id="saveCode" aria-label="${tr('Save code')}"></textarea><b class="bad" id="err"></b><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('loadCode', 0, tr('Load'), { k: 'primary' })}</div></div>`,
      ),
    loadCode: () => {
      try {
        const r = M.load(JSON.parse($('saveCode').value));
        closeDialog();
        showView('home');
        toast(tr('Save loaded.'));
        showAwayReport(r);
        save();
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
      M.newGame();
      lastCash = null;
      showView('home');
      save();
    },
  };
  document.addEventListener('click', e => {
    if (!ctx)
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {}
    if (e.target === $('dlg')) return closeDialog();
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    if (e.detail) b.blur();
    X[b.dataset.action]?.(b.dataset.id, b);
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
  $('search').addEventListener('submit', e => {
    e.preventDefault();
    F.q = $('q').value.trim();
    if (F.q) S().stats.searches++;
    if (view !== 'inventory') showView('market');
    render();
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'offer') {
      const a = S().listings.find(x => x.id === +$('dlg').querySelector('[data-action=makeOffer]').dataset.id);
      if (a) $('ofv').textContent = E(M.roundPrice((a.ask * t.value) / 100));
    } else if (t.id === 'priceSlider') price();
    else if (t.id === 'q' && !t.value) F.q = '';
    else if (t.id === 'rule-max' || t.id === 'rule-ceiling') S().rules[t.id.slice(5)] = +t.value;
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
    } else if (t.id === 'autoWithdrawBox') S().withdrawAutomatically = t.checked;
    else if (t.id === 'rule-keepNew') r.keepNew = t.checked;
    else if (t.id === 'rule-minR') r.minR = +t.value;
    else if (t.id === 'rule-house') r.house = t.value;
    else if (t.id === 'rule-gradingMin') {
      const v = parseAmount(t.value);
      r.gradingMin = v >= 0 ? v : 40;
      t.value = r.gradingMin;
    }
  });

  // ── Boot ──
  function boot(snapshot) {
    // snapshots taken by version 1.0 used Spanish names
    const restored = snapshot?.partida ? { savedGame: snapshot.partida, slot: snapshot.ranura } : snapshot;
    let n = 1;
    try {
      n = +localStorage.getItem(STORAGE_KEY + '-ranura') || 1;
    } catch {}
    if (restored?.savedGame && isSlot(restored.slot)) n = restored.slot;
    useSlot(isSlot(n) ? n : 1);
    let r = null;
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
    $('q').placeholder = tr('Search');
    $('q').setAttribute('aria-label', tr('Search listings'));
    $('nav').setAttribute('aria-label', tr('Sections'));
    $('gear').title = tr('Settings');
    $('gear').setAttribute('aria-label', tr('Settings'));
    $('gear').innerHTML = icon('settings');
    document.querySelectorAll('[data-label]').forEach(e => {
      e.textContent = { rep: tr('Reputation'), netWorth: tr('Net worth'), cash: tr('Cash') }[e.dataset.label];
    });
    let returnView = '';
    try {
      returnView = sessionStorage.getItem(STORAGE_KEY + '-view') || '';
      sessionStorage.removeItem(STORAGE_KEY + '-view');
    } catch {}
    showView(returnView || restored?.view || (S().stats.purchases ? 'home' : 'market'));
    showAwayReport(r);
    Tutorial.init({
      show: showView,
      view: () => view,
      forgetView: g => {
        delete lastView[g];
      },
      portrait: MAGPIE_ART,
      resetFilters: () => {
        Object.assign(F, {
          mk: -1,
          type: 'all',
          sortBy: 'newest',
          q: '',
          inv: 'all',
          invSort: 'recent',
          bundle: false,
        });
        $('q').value = '';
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
      const now = Date.now(),
        dt = (now - previous) / 1000;
      previous = now;
      showAwayReport(M.advance(dt));
      if (!document.hidden) render();
      if (++k % 40 === 0) save();
    }, 250);
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => document.hidden && save());
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ savedGame: M.save(), view, slot }));
  if (hot?.ready) hot.ready(boot);
  else boot(hot?.data);
})();
