/* Shop window, team, grading, back room and packs.
   The files in js/ui/ share their top-level names and load in the order index.html gives. */
'use strict';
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
        M.promo() ? tr('Your promoter adds {0}.', '+' + pct(M.promo())) : tr('A promoter would bring in more people.'),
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
          f => `<div class="tile">${card(f)}<span>${D.CR[f.c].n}<br><b class="good">${E(f.valueThen)}</b></span></div>`,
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
