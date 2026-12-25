// Installs the game, takes the server away and plays on
const { test, before, after } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('fs'),
  path = require('path');
const { browserPath, start, wait } = require('./browser.js');
const skip = browserPath ? false : 'no Chrome, Edge or Chromium here';
let B;
before(async () => {
  if (!skip) B = await start();
});
after(() => B?.stop());

test('the game opens and plays without a connection', { skip, timeout: 40000 }, async () => {
  const page = await B.open();
  await page.goto();
  await page.run(async () => {
    // a file from an older version, which must be cleared away
    await (await caches.open('chollopolis')).put('js/ui.js?v=0.0.1', new Response('old'));
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.run(() => {
    Engine.A.endTutorial();
    Engine.S.day = 21;
  });
  await page.goto(); // now through the service worker
  await wait(800);
  const kept = await page.run(async () => (await (await caches.open('chollopolis')).keys()).map(r => r.url));
  assert.ok(!kept.some(u => u.includes('v=0.0.1')), 'old files are gone');
  B.goOffline();
  await wait(300);
  await page.goto();
  assert.equal(await page.run('fetch("README.md").then(() => "online", () => "offline")'), 'offline');
  assert.equal(await page.run('Engine.S.day'), 21);
  const before = await page.run('Engine.S.time');
  await wait(900);
  assert.ok((await page.run('Engine.S.time')) > before, 'time goes by');
  assert.deepEqual(page.errors, []);
});

test('everything the manifest and the link preview point at exists', () => {
  const root = f => path.join(__dirname, '..', f),
    manifest = JSON.parse(fs.readFileSync(root('manifest.webmanifest'), 'utf8')),
    html = fs.readFileSync(root('index.html'), 'utf8');
  for (const { src, sizes } of manifest.icons) {
    const d = fs.readFileSync(root(src));
    assert.equal(`${d.readUInt32BE(16)}x${d.readUInt32BE(20)}`, sizes, src);
  }
  const image = html.match(/og:image" content="[^"]*chollopolis\/([^"]+)"/)[1],
    d = fs.readFileSync(root(image));
  assert.deepEqual([d.readUInt32BE(16), d.readUInt32BE(20)], [1280, 640]);
  assert.equal(new Set([...html.matchAll(/\?v=([^"]+)"/g)].map(m => m[1])).size, 1, 'one ?v= for every file');
});
