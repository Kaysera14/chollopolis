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

  test('every control has a name, in every section', { timeout: 30000 }, async () => {
    const page = await B.open();
    await page.goto();
    await page.run(ready + `; Engine.A.pack(0); Engine.A.hire('scout'); Engine.A.hire('manager'); 0`);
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
