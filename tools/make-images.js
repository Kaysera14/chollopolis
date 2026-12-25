// Draws the images in docs/ that show the game elsewhere: the link preview and the app icons.
// They are made with the game's own kiosk and cards: node tools/make-images.js
const path = require('path'),
  fs = require('fs'),
  { start, wait } = require('../tests/browser.js');
const docs = f => path.join(__dirname, '../docs', f);
(async () => {
  const B = await start();
  const page = await B.open({ width: 1280, height: 640, before: "localStorage.setItem('chollopolis-lang', 'en')" });
  await page.goto();
  await page.run(() => {
    Engine.A.endTutorial(false);
    const S = Engine.S;
    Object.assign(S, { level: 4, money: 1e6, lessons: ['all'] });
    Engine.A.pack(0);
    Engine.A.pack(1);
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    // a gold one, a rainbow one and two holos, all in good shape
    const picks = [
      [44, 4],
      [11, 3],
      [23, 2],
      [56, 2],
    ];
    S.items = Engine.itemsIn('inv').slice(0, 4);
    S.items.forEach((i, k) =>
      Object.assign(i, { c: picks[k][0], v: picks[k][1], ed: 0, fake: 0, condition: 95, st: 'inv' }),
    );
    document.querySelector('[data-nav=home]').click();
  });
  await wait(600);
  await page.run(async () => {
    const scene = document.querySelector('.scene'),
      cards = document.querySelector('#px');
    scene.querySelector('.town').remove();
    scene.querySelector('circle').remove(); // the sun would sit behind the words
    const sky = scene.querySelector('stop').getAttribute('stop-color');
    document.body.innerHTML = `<div id="preview"><h1>Buy low.<br>Read the listing twice.<br>Sell high.</h1><p>A card-flipping tycoon game,<br>free in your browser</p><b class="logo">Chollópolis</b></div>`;
    const box = document.getElementById('preview');
    box.append(scene, cards);
    document.head.insertAdjacentHTML(
      'beforeend',
      `<style>
        html, body { display: block; margin: 0; overflow: hidden }
        #preview { position: fixed; inset: 0; background: ${sky}; color: #1b1b1a }
        #preview .scene { position: absolute; inset: auto 0 0 auto; width: 1920px; height: 512px }
        #preview #px { position: absolute; inset: auto 206px 143px auto; display: flex; gap: 12px; z-index: 1 }
        #preview #px .card { --w: 88px }
        #preview h1 { position: absolute; z-index: 2; left: 64px; top: 148px; margin: 0; font: 500 52px/60px Figtree; letter-spacing: -0.02em }
        #preview p { position: absolute; z-index: 2; left: 64px; top: 344px; margin: 0; width: 400px; font: 400 24px/32px Figtree }
        #preview .logo { position: absolute; z-index: 2; left: 64px; top: 64px; font-size: 32px; line-height: 40px; padding: 8px 16px 4px }
      </style>`,
    );
    await document.fonts.ready;
  });
  await wait(300);
  await page.screenshot(docs('preview.png'));

  const svg = fs.readFileSync(path.join(__dirname, '../favicon.svg'), 'utf8');
  for (const [file, size, scale] of [
    ['icon-192.png', 192, 1],
    ['icon-512.png', 512, 1],
    ['icon-maskable.png', 512, 0.76],
  ]) {
    const p = await B.open({ width: size, height: size });
    await p.goto();
    await p.run(
      (svg, scale) => {
        document.documentElement.innerHTML = `<body style="margin:0;display:block;background:#c9341a;overflow:hidden">${svg}</body>`;
        document.querySelector('rect').setAttribute('rx', 0); // the system rounds it
        const s = document.querySelector('svg').style;
        s.cssText = `display:block;width:100vw;height:100vh;transform:scale(${scale});transform-origin:50% 100%`;
      },
      svg,
      scale,
    );
    await p.screenshot(docs(file));
  }
  await B.stop();
})();
