// Servidor local de Próxima: sirve dist/ en http://localhost:5174 y abre la app en ventana limpia.
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 5174);
const args = new Set(process.argv.slice(2));
const openWindow = args.has('--open') || args.has('--app-window');
const preferAppWindow = args.has('--app-window');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function openApp(url) {
  if (preferAppWindow) {
    const candidates = [
      'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
      'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
      'C:\Program Files\Google\Chrome\Application\chrome.exe',
      'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    ];
    const bin = candidates.find((p) => fs.existsSync(p));
    if (bin) {
      spawn(bin, [`--app=${url}`, '--window-size=1440,920'], { detached: true, stdio: 'ignore' }).unref();
      return;
    }
  }
  spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
}

async function isAlreadyRunning() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 650);
    const r = await fetch(`http://127.0.0.1:${PORT}/api/ping`, { signal: ctrl.signal });
    clearTimeout(t);
    return r.ok;
  } catch {
    return false;
  }
}

function ensureBuild() {
  if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) return;
  console.log('Compilando Próxima por primera vez...');
  execSync('npm run build', { cwd: ROOT_DIR, stdio: 'inherit' });
}

async function main() {
  const url = `http://localhost:${PORT}`;
  if (await isAlreadyRunning()) {
    console.log(`Próxima ya estaba en marcha: ${url}`);
    if (openWindow) openApp(url);
    return;
  }
  ensureBuild();

  const server = http.createServer((req, res) => {
    const raw = (req.url || '/').split('?')[0];
    if (raw === '/api/ping') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true,"app":"proxima"}');
      return;
    }
    if (raw === '/api/shutdown' && req.method === 'POST') {
      const a = req.socket.remoteAddress || '';
      if (a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
        setTimeout(() => process.exit(0), 120);
        return;
      }
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    let rel = decodeURIComponent(raw);
    if (rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(DIST_DIR, rel));
    if (!file.startsWith(DIST_DIR)) {
      res.writeHead(403);
      res.end();
      return;
    }
    const target = fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(DIST_DIR, 'index.html');
    if (target.endsWith('index.html')) {
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
      fs.createReadStream(target).pipe(res);
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000',
    });
    fs.createReadStream(target).pipe(res);
  });

  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Próxima · Academia RPO lista en ${url}`);
    if (openWindow) openApp(url);
  });
}

main();
