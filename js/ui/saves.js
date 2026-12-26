/* Saved games and what each button does.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
'use strict';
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
const canStore = () => {
  try {
    localStorage.setItem(STORAGE_KEY + '-prueba', 1);
    localStorage.removeItem(STORAGE_KEY + '-prueba');
    return true;
  } catch {
    return false;
  }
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
  deliver: k => {
    const o = S().orders.find(x => x.id === +k),
      l = o ? M.orderCards(o) : [];
    if (l.length > 1) showOrderCards(o, l);
    else if (l[0]) deliverCard(o.id, l[0].id);
  },
  deliverThis: (k, b) => {
    closeDialog();
    deliverCard(+k, +b.dataset.extra);
  },
  wish: k => A.toggleWish(+k),
  errandMax: k => (S().errands.max = +k),
  declineOrder: k => A.declineOrder(+k),
  findOrder: k => {
    const o = S().orders.find(x => x.id === +k);
    if (!o) return;
    Object.assign(F, NO_FILTERS, { q: D.CR[o.c].n });
    showView('market');
  },
  zoom: k => showZoom(+k),
  compare: k => showCompare(+k),
  accuse: (k, b) => showVerdict(+k, +b.dataset.extra),
  contacts: showContacts,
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
  openSet: k => {
    F.albumSet = +k;
    showView('collection');
  },
  claim: k => A.claimAchievement(+k),
  claimAll: () => A.claimAllAchievements(),
  buyUpgrade: k => A.buyUpgrade(k),
  level: () => A.levelUp(),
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
      `<div class="dl"><h2>${tr('Delete game {0}?', k)}</h2><p>${tr("Everything goes: cards, album and achievements. This can't be undone.")}</p><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('deleteSlotNow', k, tr('Delete everything'), { k: 'danger' })}</div></div>`,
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
      `<div class="dl"><h2>${tr('Start game {0} over?', slot)}</h2><p>${tr("Everything goes: cards, album and achievements. This can't be undone.")}</p><div class="twoCols">${button('close', 0, tr('Cancel'))}${button('eraseNow', 0, tr('Delete everything'), { k: 'danger' })}</div></div>`,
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
