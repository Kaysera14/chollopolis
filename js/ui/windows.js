/* Notices, sound and every window that opens over the page.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
'use strict';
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
  endPulls();
  if (k === 'hiding') hiddenPulls = true;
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
    p0 = Math.round(a.ask * 0.78),
    known = M.relation(a);
  openDialog(
    `<div class="dl"><div class="cardRow">${i ? card(i) : lotCard(a)}<div class="grow"><small>${D.MARKETS[a.k].n}</small><h2>${a.title}</h2><small>${tr('Sold by @{0}', a.sellerName)}</small>${known ? `<p class="knows">${moodMark(known)}${known.says ? `<q>${sentence(known.says)}</q>` : ''}<small>${tr(known.deals === 1 ? '{0} deal with you.' : '{0} deals with you.', known.deals)} ${moodEffect(known)}</small></p>` : ''}<p class="gap">${a.d}</p><div class="price">${E(a.ask)}${a.before ? `<s>${E(a.before)}</s>` : ''}</div></div></div><div class="dataGrid">${dd(tr('Estimated value'), rangeText(a))}${i ? dd(tr('Condition'), conditionOf(i)) + dd(tr('Rarity'), rarity(i)) + dd(tr('Centring'), L ? `${centring(i)}, ${M.lean(i)}` : tr('You need the magnifying glass')) + dd(tr('Hint'), L ? (i.condition >= 92 ? tr('Perfect corners') : i.condition >= 80 ? tr('Very clean') : i.condition >= 64 ? tr('A few light scuffs') : i.condition >= 45 ? tr('Whitened edges') : tr('Visible creases')) : tr('You need the magnifying glass')) : dd(tr('Contents'), tr(a.its.length === 1 ? '{0} card' : '{0} cards', a.its.length))}${dd(tr('Fake risk'), M.has('uv') ? pct(a.risk / 100) : tr('You need the lamp##cap'))}</div>${i ? compareButton(i, a) : ''}${msg ? `<b class="mark">${msg}</b>` : ''}${M.takesOffers(a) && a.k !== 5 ? `<div class="of"><b class="mark">${tr('Make an offer')}</b><input type="range" id="offer" min="10" max="100" value="78" aria-label="${tr('Percentage offered')}"><div class="row spread"><span>${tr('You offer')} <b id="ofv">${E(p0)}</b> <small>${tr('of {0}', E(a.ask))}</small></span>${button('makeOffer', a.id, tr('Send offer'), { k: 'ch' })}</div><small class="bad" id="offerError"></small></div>` : `<small>${tr("This seller isn't taking any more offers.")}</small>`}<div class="twoCols">${button('close', 0, tr('Pass'))}${button('buyFromDialog', a.id, tr('Buy for {0}', E(a.ask)), { k: 'brand g', c: a.ask })}</div></div>`,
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
  orders: tr('Orders delivered'),
  promoter: tr('Your promoter'),
  daily: tr('Daily, for your level'),
  fakes: tr('Fakes returned'),
  scrapped: tr('Fakes destroyed'),
  spotted: tr('Fakes spotted in the market'),
};
const signed = x => (x >= 0 ? '+' : '−') + M.num(Math.abs(Math.round(x * 10) / 10), Math.abs(x) % 1 ? 1 : 0);
const repList = rep =>
  Object.entries(rep)
    .filter(([, x]) => Math.abs(x) >= 0.05)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([k, x]) => `<div class="li"><span>${REP_NAMES[k]}</span><b class="${x < 0 ? 'bad' : ''}">${signed(x)}</b></div>`,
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
      [tr('Reporting a fake you spot in the market'), '+0.5'],
      [tr('Selling a bundle'), '+0.3'],
      [tr('Delivering an order, more if it had to be graded'), '+1 – 2'],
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
  orders: n => tr(n === 1 ? 'Deliver {0} order' : 'Deliver {0} orders', n),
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
// Side by side with a genuine one. It takes a magnifying glass, or having that creature in the album.
const canCompare = i => !i.known && (M.has('magnifier') || S().album.some(k => Math.floor((k % 5000) / 10) === i.c));
const compareButton = (i, a) =>
  a?.scripted || i.known
    ? ''
    : i.checked
      ? `<small>${tr('You have already said what you think of this one.')}</small>`
      : canCompare(i)
        ? button('compare', i.id, tr('Compare with a genuine one'), { k: 'ch' })
        : `<small>${tr('With a magnifying glass, or this creature in your album, you can compare it with a genuine one.')}</small>`;
const inWords = i => {
  const p = printed(i);
  return `<span class="unseen">${tr('Number {0}, name {1}, {2} stars, {3}, {4}', p.number, [...p.name].join(' '), p.stars, p.oddColours ? tr('odd colours') : tr('usual colours'), tr('drawing of {0}', D.CR[p.picture].n))}</span>`;
};
function showCompare(id) {
  const a = S().listings.find(x => x.it?.id === id),
    i = a?.it || S().items.find(x => x.id === id);
  if (!i || i.checked) return;
  const side = (t, x) => `<figure>${rawCard(x)}${inWords(x)}<figcaption>${t}</figcaption></figure>`;
  openDialog(
    `<div class="dl"><div><h2>${tr('Anything odd?')}</h2><p class="soft">${tr('Not every fake shows. If something is wrong, say what gives it away. You only get one try.')}</p></div><div class="compareCards">${side(a ? tr('The one on sale') : tr('Yours'), i)}${side(tr('A genuine one'), { ...i, fake: 0, tell: 0 })}</div><div class="tells" role="group" aria-label="${tr('What gives it away')}">${D.TELLS.map((t, k) => (k ? button('accuse', id, t, { k: 'ch', x: k }) : '')).join('')}</div>${button(a ? 'viewListing' : 'close', a ? a.id : 0, tr('I see nothing odd'), { k: 'primary g' })}</div>`,
    460,
  );
}
function showVerdict(id, tell) {
  const a = S().listings.find(x => x.it?.id === id),
    r = A.accuse(id, tell);
  if (!r) return closeDialog();
  playSound(r === 'right' ? [523, 659, 784] : [200, 150]);
  if (r === 'right')
    openDialog(
      `<div class="dl"><h2>${tr('Good eye: it is a fake')}</h2><p class="soft">${a ? tr('You report @{0} and the listing comes down. +0.5 reputation.', a.sellerName) : tr('Now you know. You can recycle it or destroy it from your inventory.')}</p>${button('close', 0, tr('Continue'), { k: 'primary g' })}</div>`,
      380,
    );
  else if (a) showListing(a.id, tr('@{0} did not like that. There is nothing wrong with it there.', a.sellerName));
  else
    openDialog(
      `<div class="dl"><h2>${tr('There is nothing wrong there')}</h2><p class="soft">${tr('It may be genuine, or a fake of the good ones. A grading house will tell you.')}</p>${button('close', 0, tr('Continue'), { k: 'primary g' })}</div>`,
      380,
    );
}
// Several cards would do: which one goes
const showOrderCards = (o, l) =>
  openDialog(
    `<div class="dl"><div><h2>${tr('Which one do you deliver?')}</h2><p class="soft">${tr('{0} pays {1} for any of them.', D.COLLECTORS[o.who].n, E(o.pay))}</p></div><div>${l
      .slice(0, 8)
      .map(
        i =>
          `<div class="li"><span><b>${M.name(i)}</b><br><small>${i.grade != null ? M.gradeText(i) : conditionOf(i)}, ${tr('worth {0}', E(M.value(i)))}</small></span>${button('deliverThis', o.id, tr('Deliver'), { k: 'ch', x: i.id })}</div>`,
      )
      .join('')}</div>${button('close', 0, tr('Cancel'))}</div>`,
    420,
  );
function deliverCard(id, itemId) {
  const o = S().orders.find(x => x.id === id);
  if (A.deliverOrder(id, itemId) !== 'fake') return;
  playSound([200, 150]);
  openDialog(
    `<div class="dl"><h2>${tr('It was a fake')}</h2><p class="soft">${tr('{0} noticed at once, gives it back and cancels the order. You lose 2 reputation.', D.COLLECTORS[o.who].n)}</p>${button('close', 0, tr('Continue'), { k: 'primary g' })}</div>`,
    380,
  );
}
const showContacts = () => {
  const l = M.contacts();
  openDialog(
    `<div class="dl"><div><h2>${tr('Sellers who remember you')}</h2><p class="soft">${tr('Buying and fair offers win them over, once a day each. Insulting offers and false accusations are not forgotten so fast.')}</p></div>${l.length ? `<div>${l.map(r => `<div class="li"><span><b>@${r.name}</b><br><small>${tr(r.deals === 1 ? '{0} deal with you.' : '{0} deals with you.', r.deals)} ${moodEffect(r)}</small></span>${moodMark(r)}</div>`).join('')}</div>` : `<p class="empty">${tr('Nobody yet. Buy something and they will start to know you.')}</p>`}${button('close', 0, tr('Close'), { k: 'primary' })}</div>`,
    460,
  );
};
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
    `<div class="dl"><div style="position:relative" id="tiltCard">${card(i)}</div><div class="box" style="width:100%"><h2>${M.name(i)}</h2><small>${c.tn}, ${D.SETS[c.set].n}, ${rarity(i)}</small><div class="dataGrid gap">${dd(tr('Value'), E(M.value(i)))}${dd(tr('Market'), changeHtml(i.c))}${dd(tr('Condition'), conditionOf(i))}${dd(tr('Centring'), M.has('magnifier') ? centring(i) : '?')}${dd(tr('Popularity'), c.pop + '/100')}${dd(tr('Scarcity'), 100 - c.supply + '/100')}${dd(tr('Tags'), tagList(c.tags))}${dd(tr("You've had"), '×' + (s.timesOwned[k] || 0))}</div>${i.misprint ? `<p class="gap"><b>${D.MISPRINTS[i.misprint].n}</b><br><small>${D.MISPRINTS[i.misprint].d}</small></p>` : ''}<div class="row spread gap">${mini(s.priceHistory[i.c])}${button('creature', i.c, tr('Price history'), { k: 'ch' })}</div>${i.st === 'inv' && S().items.includes(i) ? `<div class="gap">${compareButton(i)}</div>` : ''}</div>${button('close', 0, tr('Close'))}</div>`,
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
  // the closing of the listing a lot was bought from can arrive first, and it is not the end of anything
  if (!$('dlg').classList.contains('hiding')) return;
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
  orderPlaced: 'orders',
  orderExpired: 'orders',
  wishFound: 'wishes',
  errandBought: 'errands',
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
  } else if (t === 'orderPlaced') {
    toast(tr('{0} is looking for {1} and pays {2}.', D.COLLECTORS[d.o.who].n, D.CR[d.o.c].n, E(d.o.pay)));
    playSound([440, 587]);
  } else if (t === 'orderExpired')
    toast(tr('{0} has stopped waiting for {1}.', D.COLLECTORS[d.o.who].n, D.CR[d.o.c].n));
  else if (t === 'orderDelivered') {
    toast(tr('{0} pays you {1} for {2}.', D.COLLECTORS[d.o.who].n, E(d.o.pay), n));
    playSound([523, 659, 880]);
  } else if (t === 'wishFound') {
    toast(tr('From your wish list: {0}, in {1}.', n, d.place));
    playSound([587, 740]);
  } else if (t === 'errandBought') toast(tr('Your errand runner buys {0} for {1}.', n, E(d.p)));
  else if (t === 'eventStarted') {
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
      `<div class="dl revealView"><span class="badge">${icon('crown')}</span><small>${tr('Business level {0}', S().level)}</small><h1>${d.n.n}</h1><p>${d.n.d}</p><p class="soft">${[, , tr('You unlock the shop, the team, packs and grading.'), tr("You unlock daily deals, the back room and the Magpie's auctions."), tr('More staff, more listings and better cards.'), tr('You can delegate bids and grade at full speed.'), tr("You've made it to the top. Now for the whole album and every achievement.")][S().level]}</p>${button('close', 0, tr('Get to work'), { k: 'primary g' })}</div>`,
      420,
    );
  }
});
