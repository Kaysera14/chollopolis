/* Scripted tutorial. Each step points at a real element on screen.
   Steps with "done" move on when you do the action, the rest with the Next button. */
(function () {
  'use strict';
  const { tr } = window.I18n;
  const M = window.Engine,
    A = M.A,
    $ = i => document.getElementById(i),
    q = s => document.querySelector(s);
  const scriptedListing = g => M.S.listings.find(a => a.scripted === g),
    item = () => M.S.items.find(i => i.scripted);
  const inDialog = g => {
    const a = scriptedListing(g);
    return a && $('dlg').open && !!q(`#dlg [data-action=makeOffer][data-id="${a.id}"]`);
  };
  const listingCard = g => () => {
    const a = scriptedListing(g);
    return a && q(`#feed [data-action=buy][data-id="${a.id}"]`)?.closest('.listing');
  };
  const lookButton = g => () => {
    const a = scriptedListing(g);
    return a ? `[data-action=viewListing][data-id="${a.id}"]` : null;
  };
  // The same section appears in the side menu and, on small screens, in the bottom bar
  const navItem = v => () => [...document.querySelectorAll(`[data-nav="${v}"]`)].find(e => e.getClientRects().length);
  let U = null; // what ui.js lends us: views, filters and callbacks

  const STEPS = [
    {
      v: 'market',
      t: tr("Hello, I'm the Magpie"),
      d: tr(
        "I've been selling shiny things for years. I'll show you how to buy low, sell well and dodge your first scam. It takes two minutes.",
      ),
      b: tr('Start'),
      setup: () => U.resetFilters(),
    },
    {
      v: 'market',
      spotlight: listingCard('bargain'),
      allow: lookButton('bargain'),
      t: tr('This is a listing'),
      d: tr(
        "Granny Connie is selling “a green critter”. People who don't know what they have tend to ask for little. Press “Look”.",
      ),
      done: () => inDialog('bargain'),
    },
    {
      v: 'market',
      dlg: 'bargain',
      backTo: 1,
      spotlight: () => q('#dlg .cardRow'),
      t: tr('Always read the description'),
      d: tr(
        "It was her nephew's and it's a bit shiny. It's a Trunkmander, a rare foil card. She doesn't know that. You do.",
      ),
    },
    {
      v: 'market',
      dlg: 'bargain',
      backTo: 1,
      spotlight: () => q('#dlg .of'),
      allow: () => '#dlg .of',
      t: tr('Offer less'),
      d: tr(
        'Move the slider and send your offer. Connie is a sweetheart and will say yes. Others take offence if you push it, so be careful.',
      ),
      done: () => !!item(),
    },
    {
      v: 'market',
      spotlight: navItem('inventory'),
      t: tr("It's all yours"),
      d: tr('What you buy goes to your inventory. Open it.'),
      done: () => U.view() === 'inventory',
    },
    {
      v: 'inventory',
      spotlight: () => item() && q(`#il [data-action=sell][data-id="${item().id}"]`)?.closest('.it'),
      allow: () => item() && `[data-action=sell][data-id="${item().id}"]`,
      t: tr('Paid, value and margin'),
      d: tr("Margin is what you'd make right now. Press “Sell” to list it at value."),
      setup: () => U.resetFilters(),
      done: () => !item() || item().st === 'listed',
    },
    {
      v: 'inventory',
      spotlight: navItem('online'),
      t: tr('Your listing is live'),
      d: tr('Everything you have for sale is under “Listings”.'),
      done: () => U.view() === 'online',
    },
    {
      v: 'online',
      spotlight: () => q('#o2 .it'),
      t: tr('Now we wait'),
      d: tr('Near its value it sells soon. Pricier, maybe never. Give it a few seconds, someone is looking.'),
      setup: () => A.tutorialBuyer(),
      done: () => !item() && !M.S.payments.some(p => p.it.scripted),
    },
    {
      v: 'online',
      spotlight: () => q('#o1 > :last-child'),
      allow: () => '[data-action=withdraw]',
      t: tr('Sold'),
      d: tr('The money lands in your wallet and Chollópolis takes its fee. Withdraw your share.'),
      done: () => M.S.wallet <= 0,
    },
    {
      v: 'online',
      spotlight: navItem('market'),
      t: tr('First profit made'),
      d: tr(
        "Buy below value, sell at value. That's the whole business. Go back to the street market, there's an ugly side to see.",
      ),
      done: () => U.view() === 'market',
    },
    {
      v: 'market',
      spotlight: listingCard('scam'),
      allow: lookButton('scam'),
      t: tr('Too good to be true'),
      d: tr("A gold card for €35. My eyes light up, and that's why I'm wary. Press “Look”."),
      setup: () => U.resetFilters(),
      done: () => inDialog('scam'),
    },
    {
      v: 'market',
      dlg: 'scam',
      backTo: 10,
      spotlight: () => q('#dlg .cardRow'),
      t: tr('This is what a scam smells like'),
      d: tr(
        'Capital letters, “100% authentic” and no returns. Sell a fake and get caught, and the card comes back while your reputation drops.',
      ),
    },
    {
      v: 'market',
      dlg: 'scam',
      spotlight: () => q('#dlg .twoCols'),
      allow: () => '#dlg .twoCols [data-action=close]',
      t: tr('Let it go'),
      d: tr('Knowing when to say no makes money too. Press “Pass”.'),
      done: () => !$('dlg').open,
    },
    {
      v: 'market',
      spotlight: () => q('.rotationInfo'),
      t: tr('The market rotates'),
      d: tr(
        'Every 2 minutes it changes completely. While you have it open it waits for you to leave, so take your time.',
      ),
    },
    {
      v: 'market',
      spotlight: navItem('upgradeShop'),
      t: tr('Time to invest'),
      d: tr('Open “Upgrades”. That is where your money becomes more money.'),
      done: () => U.view() === 'upgradeShop',
    },
    {
      v: 'upgradeShop',
      spotlight: () => q('#m2 .upgradeCard'),
      allow: () => '[data-action=buyUpgrade][data-id=filters]',
      t: tr('Your first upgrade'),
      d: tr("Filters tell you what each listing is worth. Without them you're guessing. Buy them."),
      done: () => M.has('filters'),
    },
    {
      v: 'upgradeShop',
      spotlight: () => q('#m1 .panel'),
      t: tr('Your goal'),
      d: tr('Cash, net worth and reputation level you up. At level 2 you open a shop, hire people and grade cards.'),
    },
    {
      v: 'upgradeShop',
      t: tr('You know what you need to know'),
      d: tr(
        "Buy low, distrust perfect bargains and withdraw your money. When you open a new section, I'll drop by to explain it.",
      ),
      b: tr('Get to work'),
      last: true,
    },
  ];

  // A short lesson the first time you open each section
  const LESSONS = {
    shop: [
      [
        () => q('#t1 .panel'),
        tr('Your shop window'),
        tr('It sells on its own, above value and with no fee. The fuller it is, the faster it sells.'),
      ],
      [
        () => q('[data-action=displayBest]'),
        tr('Fill it up'),
        tr('This button puts up your most valuable cards. Anything on display takes no inventory slot.'),
      ],
    ],
    team: [
      [
        () => q('#e1'),
        tr('Hire in pairs'),
        tr('The scout buys and the seller moves what comes in. Together they make money even when you close the game.'),
      ],
      [
        () => (q('#rules:not([hidden])') ? q('#e6') : q('#e2')),
        tr('Tell them how to work'),
        tr(
          'Once you hire someone, pick a ready-made strategy or set your own rules: how much to pay and what to look for.',
        ),
      ],
    ],
    grading: [
      [
        () => q('#c1'),
        tr('Three houses, three risks'),
        tr(
          'Bolt is fast, Noble adds prestige and Dart is a lottery. Open an account with the one you like and start sending.',
        ),
      ],
      [
        () => q('#c5')?.closest('.panel'),
        tr("What's worth it"),
        tr(
          'Send cards that are “Pristine” or better and well centred. A 10 is worth six times more; a 5, less than raw.',
        ),
      ],
    ],
    packs: [
      [
        () => q('#s1'),
        tr('Packs'),
        tr('Six authentic cards in good shape. On average they return a bit less than they cost.'),
      ],
      [
        () => q('#s2')?.closest('.panel'),
        tr('Clear numbers'),
        tr('Here are the odds for each rarity. Good for filling your album.'),
      ],
    ],
    auctions: [
      [
        () => q('#ll')?.closest('.panel'),
        tr('Welcome to my place'),
        tr("Every lot has its own clock. Pick one and see who's bidding."),
      ],
      [
        () => q('#pit:not([hidden]) #lr') || q('#pit:not([hidden])'),
        tr('Read the table'),
        tr("Whoever is sweating is near their limit. If you're outbid, your money comes back at once."),
      ],
    ],
    deals: [
      [
        () => q('#ol'),
        tr('Daily deals'),
        tr('Four checked, authentic cards at a discount. They change every morning, so stop by daily.'),
      ],
    ],
    collection: [
      [
        () => q('#k1'),
        tr('Your album'),
        tr(
          'It writes down every card you have owned. The card stays in your inventory, and selling it does not erase it from here. Fakes do not count.',
        ),
      ],
      [
        () => q('#k2'),
        tr('The showcase'),
        tr('This one does keep the card: it is not sold and takes no slot. Take it out whenever you like.'),
      ],
    ],
    backRoom: [
      [
        () => q('#x1'),
        tr('The back room'),
        tr(
          'Restore a card before grading it. Stop the marker in the green zone: cleaning is safe, pressing can ruin it.',
        ),
      ],
    ],
  };

  let layer = null,
    current = -1,
    missedTicks = 0,
    activeLesson = null,
    lastFocused = -1,
    lastScrolled = 0;
  const isActive = () => M.inTutorial() || !!activeLesson;
  const step = () =>
    activeLesson
      ? {
          spotlight: activeLesson.l[activeLesson.i][0],
          t: activeLesson.l[activeLesson.i][1],
          d: activeLesson.l[activeLesson.i][2],
          b: activeLesson.i + 1 < activeLesson.l.length ? tr('Next') : tr('Got it'),
        }
      : STEPS[M.S.tutorialStep];
  function build() {
    layer = document.createElement('div');
    layer.id = 'tour';
    layer.innerHTML = `<div class="spotlight"></div><section class="speech" role="dialog" aria-live="polite" aria-labelledby="tour-title"><div class="face">${U.portrait}</div><div class="grow"><small id="tour-step"></small><h2 id="tour-title"></h2><p id="tour-text"></p><div class="row spread"><button class="txt" data-tour="skip" id="tour-skip"></button><button class="b primary" data-tour="next" id="tour-next"></button></div></div></section>`;
  }
  function render() {
    // only when the step changes
    const p = step();
    $('tour-step') || document.body.append(layer);
    layer.querySelector('#tour-step').textContent =
      activeLesson || !M.S.tutorialStep || p.last ? '' : tr('Step {0} of {1}', M.S.tutorialStep, STEPS.length - 2);
    layer.querySelector('#tour-title').textContent = p.t;
    layer.querySelector('#tour-text').textContent =
      p.d + (p.last && !M.S.tutorialDone ? tr(" Here's €50 to get you started.") : '');
    const b = layer.querySelector('#tour-next');
    b.hidden = !!p.done;
    b.textContent = p.b || tr('Next');
    const s = layer.querySelector('#tour-skip');
    s.textContent = !M.S.tutorialStep && !activeLesson ? tr('I know how to play') : tr('Skip tutorial');
    s.hidden = !!activeLesson || !!p.last;
    const v = layer.querySelector('.speech');
    v.style.animation = 'none';
    void v.offsetWidth;
    v.style.animation = '';
  }
  function goTo(n) {
    lastFocused = -1;
    A.tutorialStep(n);
    current = -1;
  }
  function placeCard() {
    const p = step(),
      parent = $('dlg').open ? $('dlg') : document.body;
    if (layer.parentNode !== parent) parent.append(layer);
    const el = p.spotlight?.(),
      f = layer.querySelector('.spotlight'),
      v = layer.querySelector('.speech'),
      W = innerWidth,
      H = innerHeight;
    // whoever plays with the keyboard or a screen reader lands on what the step asks for,
    // once the card is in its place: moving it into a dialog would lose the focus
    if (lastFocused !== current) {
      const sel = p.done && p.allow?.(),
        target = sel ? [...document.querySelectorAll(sel)].find(e => e.getClientRects().length) : p.done && el,
        b = !p.done
          ? layer.querySelector('#tour-next')
          : target?.matches?.('button')
            ? target
            : target?.querySelector?.('button');
      if (b && !b.disabled) {
        lastFocused = current;
        if (p.done) b.setAttribute('aria-describedby', 'tour-title tour-text');
        b.focus({ preventScroll: true });
      }
    }
    if (!el) {
      f.className = 'spotlight none';
      f.style.cssText = '';
      v.style.left = Math.max(12, (W - v.offsetWidth) / 2) + 'px';
      v.style.top = Math.max(12, (H - v.offsetHeight) / 2) + 'px';
      return;
    }
    if (lastScrolled !== current) {
      lastScrolled = current;
      const r = el.getBoundingClientRect();
      if (r.top < 110 || r.bottom > H - 24) el.scrollIntoView({ block: r.height > H * 0.5 ? 'start' : 'center' });
      if (r.height > H * 0.5 && parent === document.body) scrollBy(0, -130);
    }
    const r = el.getBoundingClientRect(),
      m = 6,
      x = Math.max(2, r.left - m),
      y = Math.max(2, r.top - m),
      w = Math.min(W - 2, r.right + m) - x,
      h = Math.min(H - 2, r.bottom + m) - y;
    f.className = 'spotlight';
    f.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const vw = v.offsetWidth,
      vh = v.offsetHeight,
      g = 14;
    let X = Math.min(Math.max(12, r.left + r.width / 2 - vw / 2), W - vw - 12),
      Y;
    if (y + h + g + vh < H - 8) Y = y + h + g;
    else if (y - g - vh > 8) Y = y - g - vh;
    else if (x + w + g + vw < W - 8) {
      X = x + w + g;
      Y = Math.min(Math.max(12, y), H - vh - 12);
    } else if (x - g - vw > 8) {
      X = x - g - vw;
      Y = Math.min(Math.max(12, y), H - vh - 12);
    } else {
      // no room beside it: cover part of the element, but never the button to press
      const press = p.allow?.() && q(p.allow()),
        b = press ? press.getBoundingClientRect() : r;
      Y = b.top + b.height / 2 > H / 2 ? 12 : H - vh - 12;
    }
    v.style.left = X + 'px';
    v.style.top = Y + 'px';
  }
  function tick() {
    if (!isActive()) {
      layer?.remove();
      current = -1;
      return;
    }
    if (!layer) build();
    if (activeLesson) {
      if (U.view() !== activeLesson.v || $('dlg').open) {
        closeLesson();
        return;
      }
    } else {
      const p = STEPS[M.S.tutorialStep];
      if (!p) return finish(false);
      if (p.done?.() && current === M.S.tutorialStep) {
        goTo(M.S.tutorialStep + 1);
        return tick();
      }
      if (p.dlg && p.backTo && !inDialog(p.dlg)) {
        if (++missedTicks > 4) {
          missedTicks = 0;
          goTo(p.backTo);
        }
        return;
      }
      missedTicks = 0;
      if (current !== M.S.tutorialStep) {
        // entering a step: set the screen up the way the script needs it
        if (!p.dlg && $('dlg').open) $('dlg').close();
        if (p.v !== U.view() && !p.dlg) U.show(p.v);
        p.setup?.();
        if (p.done?.()) {
          goTo(M.S.tutorialStep + 1);
          return tick();
        }
        if (
          (M.S.tutorialStep === 1 && !scriptedListing('bargain')) ||
          (M.S.tutorialStep === 10 && !scriptedListing('scam'))
        ) {
          A.setUpTutorial();
          U.resetFilters();
        }
      }
    }
    const k = activeLesson ? 1000 + activeLesson.i : M.S.tutorialStep;
    if (current !== k) {
      current = k;
      render();
    }
    placeCard();
  }
  function finish(completed) {
    const p = A.endTutorial(completed);
    current = -1;
    layer?.remove();
    if ($('dlg').open) $('dlg').close();
    U.onFinish(completed, p);
  }
  function closeLesson() {
    A.lesson(activeLesson.v);
    activeLesson = null;
    M.setLessonOpen(false);
    current = -1;
    layer?.remove();
  }
  function next() {
    if (activeLesson) {
      if (++activeLesson.i >= activeLesson.l.length) closeLesson();
    } else if (STEPS[M.S.tutorialStep].last) return finish(true);
    else goTo(M.S.tutorialStep + 1);
    tick();
  }

  // While something is highlighted, only what the step allows responds
  function allows(e) {
    const t = e.target;
    if (layer?.contains(t)) return true;
    if (activeLesson) return false;
    const p = step(),
      d = p.allow?.();
    if (!p.done) return false;
    if (d) return !!t.closest?.(d);
    const el = p.spotlight?.();
    return !!el && el.contains(t);
  }
  const blockInput = e => {
    if (!isActive() || !layer || allows(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'click') {
      const v = layer.querySelector('.spotlight:not(.none)') || layer.querySelector('.speech');
      v.classList.remove('nudge');
      void v.offsetWidth;
      v.classList.add('nudge');
    }
  };
  for (const t of ['click', 'submit', 'change']) document.addEventListener(t, blockInput, true);
  document.addEventListener(
    'pointerdown',
    e => {
      if (isActive() && layer && !allows(e) && e.target.matches?.('input,select,textarea')) e.preventDefault();
    },
    true,
  );
  document.addEventListener(
    'cancel',
    e => {
      if (isActive()) e.preventDefault();
    },
    true,
  );
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-tour]');
    if (!b) return;
    if (b.dataset.tour === 'next') next();
    else finish(false);
  });
  addEventListener('scroll', () => isActive() && layer?.isConnected && placeCard(), { passive: true });
  addEventListener('resize', () => isActive() && layer?.isConnected && placeCard());

  window.Tutorial = {
    init(u) {
      U = u;
      setInterval(tick, 100);
      tick();
    },
    isActive,
    STEPS,
    LESSONS,
    onView(v) {
      if (M.inTutorial() || activeLesson || !LESSONS[v] || M.S.lessons.includes(v) || M.S.lessons.includes('all'))
        return;
      setTimeout(() => {
        if (U.view() === v && !$('dlg').open && !M.inTutorial()) {
          activeLesson = { v, i: 0, l: LESSONS[v] };
          M.setLessonOpen(true);
          current = -1;
          tick();
        }
      }, 250);
    },
    replay() {
      activeLesson = null;
      M.setLessonOpen(false);
      M.pause(false);
      A.startTutorial();
      current = -1;
      tick();
    },
  };
})();
