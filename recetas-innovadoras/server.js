// Backend en JavaScript (Node.js) sin dependencias externas.
// Ejecutar: node server.js  ->  http://localhost:3000
// Configuración opcional (correo, Google) en el archivo .env (ver .env.example).
const http = require('http');
const { PORT, BASE_URL } = require('./server/config');
const { api } = require('./server/api');
const { estatico } = require('./server/estaticos');
const { json } = require('./server/http');

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/'))
      api(req, res, url).catch((e) => {
        console.error(e);
        if (!res.headersSent) json(res, 500, { error: 'Error interno' });
      });
    else estatico(req, res, url);
  })
  .listen(PORT, () => console.log(`Recetas Innovadoras en ${BASE_URL}`));
