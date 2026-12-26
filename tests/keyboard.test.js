// The game without a mouse: the tutorial with nothing but Enter, the shortcuts, and names for every control
const { describe, test, before, after } = require('node:test'),
  assert = require('node:assert/strict');
const { browserPath, start, wait } = require('./browser.js');
const skip = browserPath ? false : 'no Chrome, Edge or Chromium here';
let B;
before(async () => {
  if (!skip) B = await start();
});
after(() => B?.stop());
const ready = `Engine.A.endTutorial(false); Object.assign(Engine.S, { tutorialDone: true, goal: 99, lessons: ['all'], level: 4, money: 1e6, rep: 900 });
  Engine.S.upgrades = ['filters', 'magnifier', 'bolt', 'noble', 'warehouse', 'autopilot', 'paddle', 'recert', 'restoreKit'];
  document.querySelectorAll('dialog[open]').forEach(d => d.close()); 0`;

describe('keyboard', { concurrency: true, skip }, () => {
  test('the whole tutorial with only the Enter key', { timeout: 60000 }, async () => {
    const page = await B.open();
    await page.goto();
    for (const end = Date.now() + 25000; Date.now() < end && (await page.run('Engine.inTutorial()')); await wait(150)) {
      const on = await page.run('document.activeElement !== document.body && document.activeElement.matches("button")');
      if (on) await page.key('Enter', 'Enter', '\r');
    }
    const s = await page.run(
      '({ step: Engine.S.tutorialStep, done: Engine.S.tutorialDone, sales: Engine.S.stats.sales })',
    );
    assert.ok(s.done && s.sales === 1, `stuck at step ${s.step}`);
    assert.deepEqual(page.errors, []);
  });

  test('buying, listing, grading and moving around', { timeout: 30000 }, async () => {
    const page = await B.open();
    await page.goto();
    await page.run(ready);
    await page.key('2');
    assert.equal(await page.run('document.getElementById("view").dataset.view'), 'market');
    await page.run("document.querySelector('#nav [data-nav=market]').click()");
    await page.key('ArrowRight');
    await page.key('ArrowRight');
    const second = await page.run('+document.querySelector("[data-cursor] [data-action=buy]").dataset.id');
    assert.equal(second, await page.run('+document.querySelectorAll("#feed [data-action=buy]")[1].dataset.id'));
    await page.key('b');
    assert.ok(!(await page.run(`Engine.S.listings.some(a => a.id === ${second})`)), 'B buys the one under the cursor');
    await page.run(`document.querySelectorAll('dialog[open]').forEach(d => d.close()); Engine.A.pack(0); 0`);
    await wait(200);
    await page.run(
      `document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelector('#nav [data-nav=inventory]').click()`,
    );
    const count = st => page.run(`Engine.itemsIn('${st}').length`);
    await page.run('Engine.S.warnGradingCost = false, 0');
    await page.key('ArrowDown');
    await page.key('s');
    await page.key('s');
    assert.equal(await count('listed'), 2, 'S sells one after another');
    await page.key('g');
    assert.equal(await count('grading'), 1);
    // letters typed in the search box are only letters
    await page.key('/');
    await page.key('s', 'KeyS', 's');
    assert.equal(await page.run('document.getElementById("q").value'), 's');
    assert.equal(await count('listed'), 2);
    assert.deepEqual(page.errors, []);
  });

  test('a lot bought from its own window shows what it was worth', { timeout: 30000 }, async () => {
    const page = await B.open();
    await page.goto();
    await page.run(ready);
    const opened = await page.run(() => {
      const S = Engine.S;
      Object.assign(S, { money: 1e6, items: [], upgrades: GameData.UPGRADES.map(u => u.id) });
      let a;
      for (let k = 0; k < 300 && !a; k++) {
        a = S.listings.find(x => x.its);
        if (!a) {
          S.cooldown = 0;
          Engine.A.rotateNow();
        }
      }
      if (!a) return false;
      showListing(a.id);
      document.querySelector('#dlg [data-action=buyFromDialog]').click();
      return true;
    });
    assert.ok(opened, 'there is a lot on sale');
    const hidden = () =>
      page.run(`(() => {
        const l = [...document.querySelectorAll('#dlg .afterFlip')];
        return l.length ? l.filter(e => getComputedStyle(e).visibility === 'hidden').length : -1;
      })()`);
    await wait(150);
    assert.ok((await hidden()) > 0, 'the result waits for the cards');
    for (let k = 0; k < 60 && (await hidden()); k++) await wait(100);
    assert.equal(await hidden(), 0, 'and then shows, with its buttons');
    assert.deepEqual(page.errors, []);
  });

  test('an order is delivered from its page', { timeout: 30000 }, async () => {
    const page = await B.open();
    await page.goto();
    await page.run(ready);
    const r = await page.run(() => {
      const S = Engine.S,
        press = a => document.querySelector(`[data-action=${a}]`).click();
      S.stats.sales = 3;
      Engine.A.pack(0);
      const [one, two] = S.items;
      Object.assign(two, { c: one.c, v: one.v });
      const order = { v: 0, condition: 0, grade: 0, says: 0, t: 500, t0: 500 };
      S.orders = [
        { ...order, id: 9001, who: 0, c: one.c, pay: 111 },
        { ...order, id: 9002, who: 1, c: one.c, pay: 222 },
      ];
      S.items = [one, two];
      showView('orders');
      render();
      const start = S.money;
      press('deliver'); // two would do, so it asks which
      const asked = document.querySelectorAll('#dlg [data-action=deliverThis]').length;
      press('deliverThis');
      press('deliver'); // only one is left
      return { asked, earned: S.money - start, items: S.items.length, orders: S.orders.length, served: S.served };
    });
    assert.deepEqual(r, { asked: 2, earned: 333, items: 0, orders: 0, served: [0, 1] });
    assert.deepEqual(page.errors, []);
  });

  test('a gap in the album goes on the wish list and comes off it', { timeout: 30000 }, async () => {
    const page = await B.open();
    await page.goto();
    await page.run(ready);
    const r = await page.run(() => {
      const S = Engine.S,
        press = s => document.querySelector(s).click(),
        seen = [];
      S.upgrades.push('errands');
      S.stats.sales = 3;
      showView('collection');
      render();
      press('.albumSet .missing');
      seen.push(S.wishes.length, document.querySelectorAll('.wishes > div').length);
      press('.wishes [data-action=wish]');
      seen.push(S.wishes.length);
      showView('orders');
      render();
      press('[data-action=errandMax][data-id="120"]');
      press('#errand-on');
      seen.push(S.errands.max, S.errands.on);
      return seen;
    });
    assert.deepEqual(r, [1, 1, 0, 120, false]);
    assert.deepEqual(page.errors, []);
  });

  test('every control has a name, in every section', { timeout: 30000 }, async () => {
    const page = await B.open();
    await page.goto();
    await page.run(
      ready +
        `; Engine.A.pack(0); Engine.A.hire('scout'); Engine.A.hire('manager'); Engine.S.stats.sales = 3; Engine.S.upgrades.push('errands'); Engine.A.toggleWish(GameData.ALBUM_SETS[11].k.at(-1)); Engine.S.orderTimer = 0; Engine.step(0.1); 0`,
    );
    await wait(200);
    const bad = await page.run(async () => {
      const out = [];
      for (const v of [...document.querySelectorAll('#nav [data-nav]')].map(b => b.dataset.nav).concat('gear')) {
        document.querySelectorAll('dialog[open]').forEach(d => d.close());
        (v === 'gear' ? document.getElementById('gear') : document.querySelector(`#nav [data-nav=${v}]`)).click();
        for (const p of document.querySelectorAll('.settingsPart')) p.hidden = false;
        for (const e of document.querySelectorAll('button, input, select, textarea, a')) {
          const name =
            e.getAttribute('aria-label') ||
            e.title ||
            (e.matches('input,select,textarea')
              ? [...(e.labels || [])].map(l => l.textContent).join('')
              : e.textContent);
          if (!name?.trim()) out.push(`${v}: ${e.outerHTML.slice(0, 90)}`);
        }
        if (document.querySelectorAll('#view h1').length !== 1 && v !== 'home') out.push(`${v}: needs one h1`);
      }
      return [...new Set(out)];
    });
    assert.deepEqual(bad, []);
  });
});
