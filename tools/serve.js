// Local server without dependencies: node tools/serve.js  ->  http://localhost:8123
// PORT=0 picks a free port, which the browser tests use.
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  root = path.join(__dirname, '..');
const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  png: 'image/png',
  svg: 'image/svg+xml',
  webmanifest: 'application/manifest+json',
};
http
  .createServer((q, r) => {
    const name = decodeURIComponent(q.url.split('?')[0]).slice(1) || 'index.html',
      file = path.join(root, name);
    if (
      !/^(index\.html|favicon\.svg|sw\.js|manifest\.webmanifest|(js|js\/ui|css|lang|docs)\/[\w-]+\.(js|css|png))$/.test(
        name,
      ) ||
      !fs.existsSync(file)
    ) {
      r.writeHead(404);
      return r.end('Not found');
    }
    r.writeHead(200, { 'content-type': types[name.split('.').pop()] + ';charset=utf-8', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(r);
  })
  .listen(process.env.PORT ?? 8123, '127.0.0.1', function () {
    console.log('http://localhost:' + this.address().port);
  });
