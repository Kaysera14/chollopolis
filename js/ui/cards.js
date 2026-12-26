/* The player's cards: inventory, its assistant and online listings.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
'use strict';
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
  return `<div class="cardRow">${zoomable(i)}<div class="grow"><h3>${M.name(i)}</h3><small><b>${rarity(i)}</b>, ${i.grade != null ? M.gradeText(i) : conditionOf(i)}<br>${originText(i)}</small>${i.misprint ? `<span class="chipTag" title="${D.MISPRINTS[i.misprint].d}">${D.MISPRINTS[i.misprint].n}</span>` : ''}${isKept ? `<span class="chipTag quiet">${M.orderedCards().has(i.id) ? tr('Ordered##card') : tr('To keep##card')}</span>` : ''}</div></div>${isFree && !F.bundle && S().level >= 2 ? gradingRow(i) : ''}<div class="dataRow">${dd(tr('Paid'), E(i.paid || 0))}${dd(tr('Value'), E(v))}${dd(hint(tr('Margin'), tr('Selling at value, after the {0} fee', pct(M.sellingFee()))), sg(g), tone(g))}${dd(tr('Market'), changeHtml(i.c))}${dd(hint(tr('Centring'), CENTRING_HINT), L ? centring(i) : '?')}${dd(hint(tr('Lean'), LEAN_HINT), L ? M.lean(i) : '?')}</div>${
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
        : `${button('all', 0, s.listing.ask ? tr('List everything') : tr('List everything at {0}', pct(percent / 100)), { k: 'ch', no: !free })}${s.listing.ask ? '' : button('all', 'ask', tr('Change'), { k: 'ch quiet' })}${M.has('autopilot') ? `<span class="withSwitch">${button('assistant', 0, tr('Assistant'), { k: 'ch quiet', t: tr('Choose what it does') })}<input type="checkbox" class="switch" id="auto-on" ${assistantOn() ? 'checked' : ''} aria-label="${tr('Assistant at work')}" title="${tr('Stops it and keeps its rules')}"></span>` : ''}${button('bundleMode', 0, tr('Pick several'), { k: 'ch', no: !M.itemsIn('inv').length })}${knownFakes().length > 1 ? button('scrapAll', 0, tr('Get rid of {0} fakes', knownFakes().length), { k: 'ch' }) : ''}`,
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
const assistantOn = () =>
  S().auto.on && ['grade', 'reveal', 'display', 'sell', 'sellGraded', 'recycle'].some(k => S().auto[k]);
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
