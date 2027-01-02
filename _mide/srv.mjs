import http from 'node:http'; import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const br = new Map(), api = new Map();
const comp = (k, b, ct) => { if (!/text|json|svg|javascript/.test(ct)) return [b, '']; k += b.length + ':' + crypto.createHash('md5').update(b).digest('hex'); if (!br.has(k)) br.set(k, zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })); return [br.get(k), 'br']; };
const srv = (raiz, puerto) => http.createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const manda = (k, b, ct, st = 200) => { const [x, e] = comp(raiz + k, b, ct); const h = { 'content-type': ct, 'content-length': x.length, 'cache-control': 'max-age=60' }; if (e) h['content-encoding'] = e; r.writeHead(st, h); r.end(x); };
  if (u.startsWith('/api/')) {
    if (q.method === 'POST' && /^\/api\/avisos\/tienda(-arte)?$/.test(u)) {
      if (!api.has('P' + u)) { const z = await fetch('https://underlegends.pages.dev' + u, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://underlegends.pages.dev' }, body: '{"anon":1}' }); api.set('P' + u, [Buffer.from(await z.arrayBuffer()), z.headers.get('content-type') || 'application/json', z.status]); console.log(u, z.status); }
      const [b, ct, st] = api.get('P' + u); return manda('P' + u, b, ct, st);
    }
    if (q.method !== 'GET') { r.writeHead(401, { 'content-type': 'application/json' }); return r.end('{"error":"sin_sesion"}'); }
    if (!api.has(q.url)) { try { const z = await fetch('https://underlegends.pages.dev' + q.url); api.set(q.url, [Buffer.from(await z.arrayBuffer()), z.headers.get('content-type') || '', z.status]); } catch (e) { api.set(q.url, [Buffer.from('{}'), 'application/json', 502]); } }
    const [b, ct, st] = api.get(q.url); return manda(q.url, b, ct, st);
  }
  let f = path.join(raiz, u); if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(raiz, 'index.html');
  manda(f, fs.readFileSync(f), T[path.extname(f)] || 'application/octet-stream');
}).listen(puerto, '127.0.0.1', () => console.log(puerto));
srv(path.resolve(process.env.RAIZ), Number(process.env.PUERTO));
