// Archivos estáticos (con Range para videos).
const fs = require('fs');
const path = require('path');
const { PUBLIC, PRIVADO } = require('./config');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
};

/** Sirve páginas, estilos, imágenes y videos. */
function estatico(req, res, url) {
  let ruta;
  try {
    ruta = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    return res.end();
  }
  if (ruta === '/') ruta = '/index.html';
  const archivo = path.normalize(path.join(PUBLIC, ruta));
  // Se revisa la ruta ya normalizada (evita saltarse el bloqueo con "//" o mayúsculas)
  const relativa = '/' + path.relative(PUBLIC, archivo).split(path.sep).join('/').toLowerCase();
  const esPrivada = PRIVADO.some((p) => relativa.startsWith(p.toLowerCase()));
  if (!archivo.startsWith(PUBLIC) || esPrivada) {
    res.writeHead(403);
    return res.end('Prohibido');
  }
  fs.stat(archivo, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 No encontrado');
    }
    const tipo = MIME[path.extname(archivo).toLowerCase()] || 'application/octet-stream';
    const base = {
      'Content-Type': tipo,
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
    };
    const r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (r) {
      const ini = r[1] ? Number(r[1]) : 0;
      const fin = r[2] ? Math.min(Number(r[2]), st.size - 1) : st.size - 1;
      if (ini > fin) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
        return res.end();
      }
      res.writeHead(206, {
        ...base,
        'Content-Range': `bytes ${ini}-${fin}/${st.size}`,
        'Content-Length': fin - ini + 1,
      });
      return fs.createReadStream(archivo, { start: ini, end: fin }).pipe(res);
    }
    res.writeHead(200, { ...base, 'Content-Length': st.size });
    fs.createReadStream(archivo).pipe(res);
  });
}

module.exports = { estatico };
