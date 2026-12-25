// Drives an installed Chrome, Edge or Chromium with nothing but Node. It always runs with an
// empty temporary profile, so it never touches anybody's own browser data or saved games.
const { spawn } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
const browserPath = CANDIDATES.find(p => p && fs.existsSync(p));
const wait = ms => new Promise(r => setTimeout(r, ms));
// The first piece of output that matches
const firstMatch = (stream, re) =>
  new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error('no answer: ' + text.slice(0, 400))), 20000);
    stream.on('data', d => {
      const m = (text += d).match(re);
      if (m) {
        clearTimeout(timer);
        resolve(m[0]);
      }
    });
  });

async function start() {
  const server = spawn(process.execPath, [path.join(__dirname, '../tools/serve.js')], {
      env: { ...process.env, PORT: '0' },
    }),
    profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chollopolis-test-')),
    browser = spawn(browserPath, [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--mute-audio',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      ...(process.env.CI ? ['--no-sandbox'] : []),
      'about:blank',
    ]);
  const [url, address] = await Promise.all([
    firstMatch(server.stdout, /http:\/\/localhost:\d+/),
    firstMatch(browser.stderr, /ws:\/\/\S+/),
  ]);
  const socket = new WebSocket(address);
  await new Promise((ok, no) => ((socket.onopen = ok), (socket.onerror = no)));
  const waiting = new Map(),
    pages = new Map();
  let id = 0;
  socket.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const [ok, no] = waiting.get(m.id);
      waiting.delete(m.id);
      m.error ? no(new Error(m.error.message)) : ok(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const x = m.params.exceptionDetails;
      pages.get(m.sessionId)?.errors.push(x.exception?.description || x.text);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, no) => {
      waiting.set(++id, [ok, no]);
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  // Each page gets storage of its own, as if it were a different player
  async function open({ width = 1280, height = 800, before = '' } = {}) {
    const { browserContextId } = await send('Target.createBrowserContext'),
      { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }),
      { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }),
      call = (m, p) => send(m, p, sessionId),
      page = { errors: [] };
    pages.set(sessionId, page);
    await Promise.all([call('Runtime.enable'), call('Page.enable')]);
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    if (before) await call('Page.addScriptToEvaluateOnNewDocument', { source: before });
    page.run = async (f, ...args) => {
      const r = await call('Runtime.evaluate', {
        expression: typeof f === 'string' ? f : `(${f})(${args.map(a => JSON.stringify(a)).join()})`,
        returnByValue: true,
        awaitPromise: true,
      });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    page.goto = async (to = url) => {
      await call('Page.navigate', { url: to });
      for (let k = 0; k < 200; k++) {
        if (await page.run('document.readyState === "complete" && !!window.Tutorial').catch(() => false)) return;
        await wait(50);
      }
      throw new Error('the page did not load');
    };
    page.click = async (x, y) => {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
        await call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    page.key = async (key, code = key, text = '') => {
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text });
      await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code });
    };
    page.screenshot = async file =>
      fs.writeFileSync(file, Buffer.from((await call('Page.captureScreenshot')).data, 'base64'));
    return page;
  }
  async function stop() {
    const closed = new Promise(r => browser.on('exit', r));
    await send('Browser.close').catch(() => {});
    await Promise.race([closed, wait(4000)]);
    socket.close();
    server.kill();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  return { url, open, stop, goOffline: () => server.kill() };
}
module.exports = { browserPath, start, wait };
