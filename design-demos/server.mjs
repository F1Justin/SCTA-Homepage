import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const rebirthPublic = path.join(repoRoot, '.worktrees/rebirth/public');
const mainPublic = path.join(repoRoot, 'public');
const constellationDir = path.join(repoRoot, '.worktrees/visual-exploration/experiments/constellation-lab');
const estuaryDir = path.join(repoRoot, '.worktrees/visual-exploration/experiments/estuary-atlas');
const fieldDir = path.join(__dirname, '../experiments/estuary-field');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.bin': 'application/octet-stream',
};

function resolveFile(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  if (decoded === '/' || decoded === '') decoded = '/index.html';
  if (decoded === '/constellation' || decoded === '/constellation/') decoded = '/constellation/index.html';
  if (decoded === '/estuary-atlas' || decoded === '/estuary-atlas/') decoded = '/estuary-atlas/index.html';

  if (decoded.startsWith('/constellation/')) {
    const rel = path.normalize(decoded.slice('/constellation/'.length)).replace(/^(\.\.[/\\])+/, '');
    const cand = path.join(constellationDir, rel);
    if (cand.startsWith(constellationDir) && fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }
  if (decoded === '/estuary-field' || decoded === '/estuary-field/') decoded = '/estuary-field/index.html';
  if (decoded.startsWith('/estuary-field/')) {
    const rel = path.normalize(decoded.slice('/estuary-field/'.length)).replace(/^(\.\.[/\\])+/, '');
    const cand = path.join(fieldDir, rel);
    if (cand.startsWith(fieldDir) && fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }
  if (decoded.startsWith('/estuary-atlas/')) {
    const rel = path.normalize(decoded.slice('/estuary-atlas/'.length)).replace(/^(\.\.[/\\])+/, '');
    const cand = path.join(estuaryDir, rel);
    if (cand.startsWith(estuaryDir) && fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }

  const clean = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');

  const roots = [__dirname, rebirthPublic, mainPublic];
  for (const root of roots) {
    const candidate = path.join(root, clean);
    if (candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

const port = Number(process.env.PORT || 4321);
const server = http.createServer((req, res) => {
  const filePath = resolveFile(req.url || '/');
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found: ' + (req.url || ''));
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=3600',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`SCTA Design Demos running at http://127.0.0.1:${port}/`);
});
