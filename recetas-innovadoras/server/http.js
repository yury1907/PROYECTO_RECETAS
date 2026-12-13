// Respuestas y lectura de peticiones.

/** Responde con un objeto JSON. */
const json = (res, codigo, cuerpo) => {
  res.writeHead(codigo, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(cuerpo));
};
/** Redirige el navegador a otra dirección. */
const redirigir = (res, url) => {
  res.writeHead(302, { Location: url });
  res.end();
};
/** Lee el cuerpo JSON de una petición. */
const leerCuerpo = (req) =>
  new Promise((ok) => {
    let s = '';
    req.on('data', (c) => {
      s += c;
      if (s.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        ok(JSON.parse(s || '{}'));
      } catch {
        ok({});
      }
    });
  });

module.exports = { json, redirigir, leerCuerpo };
