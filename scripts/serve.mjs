// Local preview: `node scripts/serve.mjs [port] [--lan]`.
// --lan also lets phones and other devices on the same network open it.
// Serves the site under /genuary-2027/, the same path GitHub Pages uses, and
// rebuilds the pages when the metadata changes. Refresh the browser to see edits.

import { createServer } from 'http';
import { createReadStream, statSync, watch } from 'fs';
import { networkInterfaces } from 'os';
import { dirname, extname, join, resolve, sep } from 'path';
import { fileURLToPath } from 'url';
import { build } from './build.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '/genuary-2027/';
const LAN = process.argv.includes('--lan');
const PORT = Number(process.argv.slice(2).find((arg) => /^\d+$/.test(arg))) || 8027;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.glsl': 'text/plain; charset=utf-8',
  '.frag': 'text/plain; charset=utf-8', '.vert': 'text/plain; charset=utf-8',
};

function rebuild() {
  try {
    const { changed } = build();
    if (changed) console.log(`Rebuilt ${changed} file(s).`);
  } catch (error) {
    console.error(error.message);
  }
}

function send(res, status, text, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
  res.end(text);
}

const server = createServer((req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return send(res, 400, 'Bad request');
  }
  if (path === '/' || path === BASE.slice(0, -1)) return send(res, 302, '', { Location: BASE });
  if (!path.startsWith(BASE)) return send(res, 404, 'Not found');

  let file = resolve(ROOT, `./${path.slice(BASE.length)}`);
  const inside = file === ROOT || file.startsWith(ROOT + sep);
  if (!inside || file.includes(`${sep}.git`)) return send(res, 404, 'Not found');
  let stats;
  try {
    stats = statSync(file);
    if (stats.isDirectory()) {
      if (!path.endsWith('/')) return send(res, 302, '', { Location: `${path}/` });
      file = join(file, 'index.html');
      stats = statSync(file);
    }
  } catch {
    return send(res, 404, 'Not found');
  }

  const headers = {
    'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
    'Accept-Ranges': 'bytes',
  };
  // Safari only plays video from servers that answer range requests.
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  let start = 0;
  let end = stats.size - 1;
  if (range) {
    start = Number(range[1]);
    if (range[2]) end = Math.min(end, Number(range[2]));
    if (start > end) return send(res, 416, '', { 'Content-Range': `bytes */${stats.size}` });
    headers['Content-Range'] = `bytes ${start}-${end}/${stats.size}`;
  }
  headers['Content-Length'] = Math.max(0, end - start + 1);
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD' || stats.size === 0) return res.end();
  return createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${PORT} is already in use. Try: node scripts/serve.mjs ${PORT + 1}` : error.message);
  process.exit(1);
});

rebuild();
let timer;
for (const dir of ['data', 'templates/entry']) {
  watch(join(ROOT, dir), (_, name) => {
    if (name && !name.endsWith('.json')) return;
    clearTimeout(timer);
    timer = setTimeout(rebuild, 100);
  });
}
server.listen(PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Gallery:  http://localhost:${PORT}${BASE}`);
  console.log(`A day:    http://localhost:${PORT}${BASE}days/01/?preview`);
  console.log(`Template: http://localhost:${PORT}${BASE}templates/entry/`);
  if (!LAN) return;
  for (const address of Object.values(networkInterfaces()).flat()) {
    // Node 18.0 to 18.3 reported the family as a number.
    if ((address.family === 'IPv4' || address.family === 4) && !address.internal) {
      console.log(`On a phone on the same Wi-Fi: http://${address.address}:${PORT}${BASE}`);
    }
  }
});
