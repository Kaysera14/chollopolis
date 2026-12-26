/* Clicks, keys and start-up. It goes last.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
'use strict';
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
  } else if (t.id === 'auto-on') {
    S().auto.on = t.checked;
    if (t.checked && !assistantOn()) showAssistant(); // it has nothing to do yet
  } else if (t.id.startsWith('auto-')) S().auto[t.id.slice(5)] = t.checked;
  else if (t.id.startsWith('errand-')) S().errands[t.id.slice(7)] = t.checked;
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
  // some browsers block storage for a game embedded in another site, and nobody should find out by losing one
  if (!canStore())
    $('main').insertAdjacentHTML(
      'afterbegin',
      `<div class="panel split noSaves"><p><b>${tr('This browser is not letting the game save.')}</b> ${tr('Download your game before you leave, or it will be lost.')}</p>${button('downloadSave', 0, tr('Download'), { k: 'ch' })}</div>`,
    );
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
// Playing offline, only where the game can be installed. Not while developing, where files change without a new ?v=
if (location.protocol === 'https:' && document.querySelector('link[rel=manifest]'))
  navigator.serviceWorker?.register('sw.js').catch(() => {});
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ savedGame: M.save(), view, slot }));
if (hot?.ready) hot.ready(boot);
else boot(hot?.data);
