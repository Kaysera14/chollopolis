// Saving, reloading and going back, in a real browser
const { test, before, after } = require('node:test'),
  assert = require('node:assert/strict');
const { browserPath, start, wait } = require('./browser.js');
const skip = browserPath ? false : 'no Chrome, Edge or Chromium here';
let B;
before(async () => {
  if (!skip) B = await start();
});
after(() => B?.stop());
const press = a => document.querySelector(`[data-action=${a}]`).click();
const openGames = () => {
  document.getElementById('gear').click();
  document.querySelector('[data-action=settingsPart][data-id=games]').click();
};

test('a game can be loaded from a file and undone', { skip, timeout: 30000 }, async () => {
  const page = await B.open();
  await page.goto();
  await page.run(() => {
    Engine.A.endTutorial();
    Engine.S.lessons = ['all'];
    Engine.S.day = 5;
  });
  await page.run(openGames);
  await page.run(press, 'openLoadCode');
  // a file that is not a save changes nothing
  const pick = (text, f) => {
    const d = new DataTransfer(),
      e = document.getElementById('saveFile');
    d.items.add(new File([text], 'save.json'));
    e.files = d.files;
    e.dispatchEvent(new Event('change', { bubbles: true }));
  };
  await page.run(pick, '{"v":1}');
  await wait(200);
  assert.ok(await page.run('document.getElementById("err").textContent'));
  assert.equal(await page.run('Engine.S.day'), 5);
  const file = await page.run(() => JSON.stringify({ ...JSON.parse(Engine.save()), day: 31 }));
  await page.run(pick, file);
  await wait(300);
  assert.equal(await page.run('Engine.S.day'), 31);
  // the game it replaced is one click away, and so is this one afterwards
  for (const day of [5, 31]) {
    await page.run(openGames);
    await page.run(press, 'restoreBackup');
    await page.run(press, 'restoreBackupNow');
    assert.equal(await page.run('Engine.S.day'), day);
  }
  await page.goto();
  assert.equal(await page.run('Engine.S.day'), 31);
  assert.deepEqual(page.errors, []);
});

test('the previous session survives several reloads in a row', { skip, timeout: 30000 }, async () => {
  const page = await B.open();
  await page.goto();
  await page.run(() => {
    Engine.A.endTutorial();
    Engine.S.day = 9;
  });
  await page.goto();
  await page.run('Engine.S.day = 2, 0'); // something goes wrong
  await page.goto();
  await page.goto();
  assert.equal(await page.run('JSON.parse(localStorage.getItem("chollopolis2-antes")).day'), 9);
});

test('only the last tab plays, and the other cannot overwrite it', { skip, timeout: 30000 }, async () => {
  const page = await B.open();
  await page.goto();
  await page.run(() => {
    Engine.A.endTutorial();
    Engine.S.day = 8;
    localStorage.setItem('chollopolis2-tab', 'another tab');
    localStorage.setItem('chollopolis2', JSON.stringify({ ...JSON.parse(Engine.save()), day: 12 }));
    dispatchEvent(new Event('pagehide'));
  });
  assert.equal(await page.run('JSON.parse(localStorage.getItem("chollopolis2")).day'), 12);
  await page.run(press, 'playHere');
  await wait(1500);
  assert.equal(await page.run('Engine.S.day'), 12);
});
