// Static preview only. For the optional local Bailian relay, see play/start_game.py.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { build, root } = require('./build.cjs');
const media = /^\/(?:favicon\.svg|game\.(?:css|js)|art\/[\w-]+\.webp|audio\/\d+(?:-[A-Za-z]+)?\.mp3|music\/[\w-]+\.(?:ogg|mp3))$/;
const types = {
  '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg'
};

function preview(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const route = req.url.split('?')[0];
  const page = route === '/' || route === '/index.html';
  if (!['GET', 'HEAD'].includes(req.method) || (!page && !media.test(route))) {
    res.writeHead(404).end();
    return;
  }
  try {
    if (page) {
      // Rebuild once per navigation, never on individual asset requests.
      delete require.cache[require.resolve('./course.cjs')];
      build();
    }
    const file = page ? 'index.html' : route.slice(1);
    const result = fs.readFileSync(path.join(root, 'dist', file));
    if (!page && /\?v=[a-f0-9]{12}$/.test(req.url)) {
      res.setHeader('Cache-Control', 'private, max-age=604800');
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)], 'Content-Length': result.length });
    res.end(req.method === 'GET' ? result : undefined);
  } catch (error) {
    if (!page && error.code === 'ENOENT') return res.writeHead(404).end();
    console.error(error.message);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(error.message);
  }
}
if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  const server = http.createServer(preview);
  server.listen(port, '127.0.0.1', () => {
    console.log(`Cloud Island  http://127.0.0.1:${server.address().port}/  Reload to rebuild. Ctrl+C to stop.`);
  });
}
module.exports = preview;
