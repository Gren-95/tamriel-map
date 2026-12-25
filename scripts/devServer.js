// Local preview with live reload. GitHub Pages does not use this file.
import { createServer } from 'node:http';
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 5179);
const RELOAD_DELAY_MS = 120;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};
// Reconnecting after a server restart also reloads the page.
const CLIENT = `<script>{let lost=false;const s=new EventSource('/__reload');
s.onmessage=()=>location.reload();s.onerror=()=>{lost=true};s.onopen=()=>{if(lost)location.reload()};}</script>`;

const clients = new Set();

function openReloadStream(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
  res.write(': connected\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
}

async function serveFile(pathname, res) {
  const file = path.resolve(ROOT, `.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`);
  const isInsideRoot = file.startsWith(ROOT + path.sep);
  const type = TYPES[path.extname(file)];
  if (!isInsideRoot || !type) {
    res.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(type.startsWith('text/html') ? body.toString().replace('</body>', `${CLIENT}</body>`) : body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}

createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (pathname === '/__reload') openReloadStream(req, res);
  else serveFile(pathname, res);
}).listen(PORT, '127.0.0.1', () => process.stdout.write(`Preview: http://localhost:${PORT}\n`));

let timer;
watch(ROOT, { recursive: true }, (_event, name) => {
  if (!name || name.startsWith('.git')) return;
  clearTimeout(timer);
  timer = setTimeout(() => clients.forEach((client) => client.write('data: reload\n\n')), RELOAD_DELAY_MS);
});
