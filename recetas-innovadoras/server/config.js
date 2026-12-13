// Configuración: variables de entorno y rutas de carpetas.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

// ---- Lee .env (sin dependencias) ----
try {
  fs.readFileSync(path.join(ROOT, '.env'), 'utf8')
    .split(/\r?\n/)
    .forEach((l) => {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l);
      if (m && !l.trim().startsWith('#') && process.env[m[1]] === undefined)
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
} catch {
  /* sin .env */
}

const PORT = process.env.PORT || 3000;
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const PUBLIC = ROOT; // carpeta que contiene las páginas
const PRIVADO = [
  '/server.js',
  '/server/',
  '/package.json',
  '/README.md',
  '/data/',
  '/tools/',
  '/.env',
]; // no se sirven al navegador
const DATA = path.join(ROOT, 'data');
const UPLOADS = path.join(ROOT, 'uploads');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

module.exports = { ROOT, PORT, BASE_URL, PUBLIC, PRIVADO, DATA, UPLOADS };
