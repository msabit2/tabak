// Basit statik sunucu: node serve.js  →  http://localhost:5173
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = __dirname;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const port = process.env.PORT || 5173;
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(root, path.normalize(p));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Bulunamadı'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log(`Port ${port} zaten kullanımda: Tabak büyük ihtimalle zaten açık → http://localhost:${port}`);
    console.log(`Başka bir portta açmak için: PORT=5174 node serve.js`);
    process.exit(0);
  }
  throw e;
}).listen(port, () => console.log('Tabak: http://localhost:' + port));
