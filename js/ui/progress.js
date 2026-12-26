/* Album, statistics, achievements, upgrades and settings.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
'use strict';
// The card an album key stands for
const cardOfKey = k => ({ ed: k >= 5000 ? 1 : 0, c: Math.floor((k % 5000) / 10), v: k % 10 });
V.collection = {
  t: `<div class="title"><div><h1>${tr('Collection')}</h1><p>${tr('Every card that has passed through your hands. A complete set is worth 10% more.')}</p></div></div><div class="panel" id="k1"></div><div class="panel showcase gap" id="k2"></div><div class="panel gap" id="k5"></div><div class="tabs gap" id="k3"></div><div class="panel gap" id="k4"></div>`,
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
      `<div class="row spread"><div><h2>${tr('Showcase')}</h2><small>${tr("Your gems. They aren't sold and they take no slots.")}</small></div>${vi.length ? `<b class="good">${E(vi.reduce((a, i) => a + M.value(i), 0))}</b></div><div class="strip">${cs}</div>` : `</div><p class="soft gap">${tr('Press the crown on a card in your inventory to show it off here')}</p>`}`,
    );
    put(
      $('k5'),
      `<div class="row spread"><h2>${tr('Wish list')}</h2><small>${tr('{0} of {1}', s.wishes.length, M.MAX_WISHES)}</small></div><p class="soft">${tr('They turn up a bit more often, and you are told when one is on sale. To add one, press it in the album below.')}</p>${
        s.wishes.length
          ? `<div class="wishes">${s.wishes
              .map(k => {
                const x = cardOfKey(k);
                return `<div>${emptySlot(x.c)}<span>${M.name(x)}</span><small>${tr('About {0}', E(M.marketValue({ ...x, condition: 70, centring: 85 })))}</small>${button('wish', k, tr('Take off'), { k: 'ch' })}</div>`;
              })
              .join('')}</div>`
          : ''
      }`,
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
          const x = cardOfKey(k),
            yes = s.album.includes(k),
            wished = s.wishes.includes(k);
          if (!yes)
            return `<button class="missing" data-action="wish" data-id="${k}" aria-pressed="${wished}" title="${wished ? tr('Take off the wish list') : tr('Add to the wish list')}">${emptySlot(x.c)}<span>${M.name({ ...x, ed: 0 })}</span><small class="${wished ? 'mark' : ''}">${wished ? tr('Wished##card') : tr('Missing')}</small></button>`;
          return `<div>${rawCard(x)}<span>${M.name({ ...x, ed: 0 })}</span><small>×${s.timesOwned[k] || 1}${s.bestGrade[k] ? tr(', grade {0}', gradeShort(s.bestGrade[k])) : ''}</small></div>`;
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
// Rounded down, so it only says 100% when nothing is missing
const donePct = x => pct(Math.floor(x * 1000 + 1e-9) / 1000, 1);
// Everything there is to complete, and what is closest in each part
const PARTS = {
  album: [
    tr('Album'),
    s => {
      const owned = new Set(s.album),
        [near] = D.ALBUM_SETS.map((x, k) => ({ x, k, missing: x.k.filter(c => !owned.has(c)) }))
          .filter(o => o.missing.length)
          .sort((a, b) => a.missing.length - b.missing.length);
      if (!near) return '';
      const n = near.missing.length;
      return `<p>${tr(n === 1 ? '{0} card to go in {1}' : '{0} cards to go in {1}', n, near.x.n + (near.x.ed ? tr(', first edition') : ''))}</p><div class="slotRow">${near.missing
        .slice(0, 4)
        .map(k => ({ c: Math.floor((k % 5000) / 10), v: k % 10, ed: 0 }))
        .map(x => `<div>${emptySlot(x.c)}<small>${M.name(x)}</small></div>`)
        .join('')}</div>${button('openSet', near.k, tr('Open the album'))}`;
    },
  ],
  achievements: [
    tr('Achievements'),
    s => {
      const left = D.ACHIEVEMENTS.map((x, k) => ({ ...x, k, p: x.progress(s) })).filter(
          x => !s.achievements.includes(x.k),
        ),
        near = left
          .filter(x => !x.secret)
          .sort((a, b) => b.p[0] / b.p[1] - a.p[0] / a.p[1] || a.g - b.g)
          .slice(0, 3);
      if (!left.length) return '';
      return `${near.length ? `<div>${near.map(x => `<div class="li"><span><b>${x.n}</b><br><small>${x.d}</small></span>${x.p[1] > 1 ? `<small>${tr('{0} of {1}', M.num(Math.floor(Math.min(...x.p))), M.num(x.p[1]))}</small>` : ''}</div>`).join('')}</div>` : `<p>${tr('Only secret ones are left.')}</p>`}${button('show', 'achievements', tr('See achievements'))}`;
    },
  ],
  upgrades: [
    tr('Upgrades'),
    s => {
      const left = D.UPGRADES.filter(m => !M.has(m.id)).sort((a, b) => a.lv - b.lv || a.c - b.c);
      if (!left.length) return '';
      return `<div>${left
        .slice(0, 3)
        .map(
          m =>
            `<div class="li"><span><b>${m.n}</b><br><small>${m.lv > s.level ? tr('Reach level {0}', m.lv) : m.d}</small></span><small>${E(m.c)}</small></div>`,
        )
        .join('')}</div>${button('show', 'upgradeShop', tr('See upgrades'))}`;
    },
  ],
  business: [
    tr('Levels and premises'),
    s => {
      const n = D.LEVELS[s.level],
        l = D.PREMISES[s.premises + 1],
        line = (t, x) => `<div class="li"><span>${t}</span><small>${E(x.c)}</small></div>`;
      if (!n && !l) return '';
      return `<div>${n ? line(tr('Next level: {0}', n.n), n) : ''}${l ? line(tr('Next premises: {0}', l.n), l) : ''}</div>${n ? button('show', 'upgradeShop', tr('See levels')) : button('show', 'shop', tr('See premises'))}`;
    },
  ],
};
V.progress = {
  t: `<div class="title"><div><h1>${tr('Progress')}</h1><p>${tr('When the game grows, there will be more to complete. What you have done always counts.')}</p></div></div><div class="panel completion" id="w0"></div><div class="completionParts gap" id="w1"></div>`,
  p() {
    const s = S(),
      { parts, total } = M.completion(),
      l = Object.entries(PARTS).map(([k, [name, next]]) => ({ name, next: next(s), n: parts[k][0], of: parts[k][1] }));
    put(
      $('w0'),
      `<div><div class="bigPercent">${donePct(total)}</div><p>${total >= 1 ? tr('You have it all. There is nothing left to complete.') : tr('of the game completed. The four parts count the same.')}</p></div><div class="quarters" aria-hidden="true">${l.map(x => `<div><i class="bar accent thick"><b style="width:${(x.n / x.of) * 100}%"></b></i><small>${x.name}</small></div>`).join('')}</div>`,
    );
    put(
      $('w1'),
      l
        .map(
          x =>
            `<div class="panel"><div class="row spread"><h2>${x.name}</h2><b class="${x.n >= x.of ? 'good' : ''}">${donePct(x.n / x.of)}</b></div><small>${tr('{0} of {1}', M.num(x.n), M.num(x.of))}</small>${x.next || `<p class="good">${tr('Complete')}</p>`}</div>`,
        )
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
      need = (t, a, b, f) => dd(t, tr('{0} of {1}', f(a), f(b)), a >= b ? 'good' : '');
    put(
      $('m1'),
      `<div class="panel highlight"><div class="split"><div class="row"><span class="badge">${icon('crown')}</span><div><small>${tr('Business level {0}', s.level)}</small><h1>${N.n}</h1><p class="soft">${N.d}</p></div></div></div><div class="g4 gap dataGrid">${dd(tr('Extra listings'), '+' + N.feed)}${dd(tr('Inventory'), tr('{0} slots', M.capacity()))}${dd(tr('Daily reputation'), '+' + N.rep)}${dd(tr('Team positions'), N.team)}</div>${n ? `<div class="nextLevel"><div class="split"><h2>${tr('Next level: {0}', n.n)}</h2>${button('level', 0, tr('Level up'), { k: 'brand', no: s.rep < n.r || nn < n.netWorth || s.money < n.c })}</div><div class="g3 dataGrid needs">${need(tr('Cash'), s.money, n.c, E)}${need(tr('Net worth'), nn, n.netWorth, E)}${need(tr('Reputation'), s.rep, n.r, repText)}</div>${nn < n.netWorth ? `<p class="soft">${tr('Net worth is your cash plus your cards. Upgrades, staff and premises use up cash, so they bring it down.')}</p>` : ''}</div>` : ''}</div>`,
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
      ['orders', tr('Collector orders')],
      ['wishes', tr('Wishes on sale')],
      ['errands', tr('What the errand runner buys')],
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
    put($('a8'), button('allNotices', some ? 0 : 1, some ? tr('Turn all off') : tr('Turn all on'), { k: 'ch quiet' }));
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
