// Plays the whole tutorial in a real browser, in both languages and on two screen sizes.
const { describe, test, before, after } = require('node:test'),
  assert = require('node:assert/strict');
const { browserPath, start, wait } = require('./browser.js');
const skip = browserPath ? false : 'no Chrome, Edge or Chromium here';
let B;
before(async () => {
  if (!skip) B = await start();
});
after(() => B?.stop());

// What a player would press now: the middle of the button, only if nothing covers it
function nextClick() {
  const visible = e => !!e && !e.hidden && e.getClientRects().length > 0,
    s = Engine.S.tutorialStep,
    p = Tutorial.STEPS[s],
    next = document.querySelector('#tour-next');
  if (!Tutorial.isActive() || !visible(document.querySelector('.speech'))) return null;
  let e = next;
  if (!visible(next)) {
    const allowed = p.allow?.();
    if (p.allow && !allowed) return null;
    // without a button of its own the step points at the menu, or at something to wait for
    e = allowed ? [...document.querySelectorAll(allowed)].find(visible) : p.spotlight?.();
    if (!allowed && !e?.matches('[data-nav]')) return null;
    if (e && !e.matches('button')) e = e.querySelector('button');
  }
  if (!visible(e) || e.disabled) return null;
  const r = e.getBoundingClientRect(),
    x = r.left + r.width / 2,
    y = r.top + r.height / 2,
    top = document.elementFromPoint(x, y);
  return top && e.contains(top) ? { x, y } : { covered: `step ${s}: ${e.outerHTML.slice(0, 90)}` };
}

describe('tutorial', { concurrency: true, skip }, () => {
  for (const lang of ['en', 'es'])
    for (const [size, width, height] of [
      ['desktop', 1280, 800],
      ['phone', 375, 740],
    ])
      test(`the tutorial can be finished, ${lang} on ${size}`, { timeout: 60000 }, async () => {
        const page = await B.open({ width, height, before: `localStorage.setItem('chollopolis-lang', '${lang}')` });
        await page.goto();
        assert.equal(await page.run('document.documentElement.lang'), lang);
        await page.run(() => {
          window.steps = [];
          // the page itself keeps the titles, because a slow machine could miss one by looking from outside
          window.titles = new Set();
          const note = () => titles.add(document.querySelector('#tour-title')?.textContent || '');
          note();
          new MutationObserver(note).observe(document.body, { childList: true, subtree: true, characterData: true });
          const go = Engine.A.tutorialStep;
          Engine.A.tutorialStep = n => (window.steps.push(n), go(n));
        });
        const last = await page.run('Tutorial.STEPS.length');
        let covered = '',
          blocked = 0;
        for (const end = Date.now() + 50000; Date.now() < end; await wait(120)) {
          if (!(await page.run('Engine.inTutorial()'))) break;
          const c = await page.run(nextClick);
          if (c?.covered) {
            covered = c.covered;
            if (++blocked > 25) break; // three seconds with something in the way
          } else {
            blocked = 0;
            if (c) await page.click(c.x, c.y);
          }
        }
        const state = await page.run(() => ({
          steps: window.steps,
          titles: [...window.titles].filter(Boolean).length,
          inTutorial: Engine.inTutorial(),
          done: Engine.S.tutorialDone,
          sales: Engine.S.stats.sales,
          filters: Engine.has('filters'),
          wide: document.documentElement.scrollWidth - innerWidth,
        }));
        assert.equal(state.inTutorial, false, `stuck at step ${state.steps.at(-1)} ${blocked ? covered : ''}`);
        // every step, in order, without going back or jumping
        assert.deepEqual(
          state.steps,
          Array.from({ length: last - 1 }, (_, i) => i + 1),
        );
        assert.ok(state.done && state.filters && state.sales === 1);
        assert.ok(state.titles >= last, 'every step has its own title');
        assert.ok(state.wide <= 0, 'nothing sticks out sideways');
        assert.deepEqual(page.errors, []);
      });
});
