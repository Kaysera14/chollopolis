// Packs the game for itch.io: node tools/make-itch.js
// Leaves itch/web (what butler would push) and itch/chollopolis-X.Y.zip (what the web form takes).
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib');
const root = path.join(__dirname, '..'),
  out = path.join(root, 'itch/web');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const version = fs.readFileSync(path.join(root, 'js/changelog.js'), 'utf8').match(/v: '([\d.]+)'/)[1];
// Installing and offline play belong to the game's own site. Without the manifest the page does not ask for sw.js.
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');

fs.rmSync(out, { recursive: true, force: true });
const files = { 'index.html': Buffer.from(html) };
for (const [, f] of html.matchAll(/(?:src|href)="(?!https?:)([^"?#]+)/g))
  files[f] = fs.readFileSync(path.join(root, f));
files.LICENSE = fs.readFileSync(path.join(root, 'LICENSE'));
for (const [f, data] of Object.entries(files)) {
  fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
  fs.writeFileSync(path.join(out, f), data);
}

// A plain zip: each file with its header, then the index
const parts = [],
  index = [];
let offset = 0;
for (const [f, data] of Object.entries(files)) {
  const name = Buffer.from(f),
    packed = zlib.deflateRawSync(data, { level: 9 }),
    h = Buffer.alloc(26);
  h.writeUInt16LE(20, 0); // version needed
  h.writeUInt16LE(0x800, 2); // names in UTF-8
  h.writeUInt16LE(8, 4); // deflate
  h.writeUInt16LE(0, 6);
  h.writeUInt16LE(0x5c21, 8); // a fixed date, so the same game gives the same file
  h.writeUInt32LE(zlib.crc32(data), 10);
  h.writeUInt32LE(packed.length, 14);
  h.writeUInt32LE(data.length, 18);
  h.writeUInt16LE(name.length, 22);
  parts.push(Buffer.from('PK\x03\x04'), h, name, packed);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(offset, 10);
  index.push(Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), h, tail, name);
  offset += 4 + h.length + name.length + packed.length;
}
const size = index.reduce((a, b) => a + b.length, 0),
  end = Buffer.alloc(18),
  n = Object.keys(files).length;
end.writeUInt16LE(n, 4);
end.writeUInt16LE(n, 6);
end.writeUInt32LE(size, 8);
end.writeUInt32LE(offset, 12);
const zip = path.join(root, `itch/chollopolis-${version}.zip`);
fs.writeFileSync(zip, Buffer.concat([...parts, ...index, Buffer.from('PK\x05\x06'), end]));
console.log(path.relative(root, zip), Math.round(fs.statSync(zip).size / 1024) + ' KB', n + ' files');
