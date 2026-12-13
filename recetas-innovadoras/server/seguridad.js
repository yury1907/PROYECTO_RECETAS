// Contraseñas, sesiones y límite de intentos.
const crypto = require('crypto');
const { db, guardar } = require('./datos');

/** Huella SHA-256 (para no guardar tokens en texto plano). */
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Quita espacios y pasa el correo a minúsculas. */
const normEmail = (e) =>
  String(e || '')
    .trim()
    .toLowerCase();

/** Cifra una contraseña con scrypt y una sal aleatoria. */
const hashPass = (p) => {
  const sal = crypto.randomBytes(16);
  return sal.toString('hex') + ':' + crypto.scryptSync(p, sal, 64).toString('hex');
};
/** Compara una contraseña con su versión cifrada. */
const verPass = (p, almacenado) => {
  const [sal, h] = String(almacenado).split(':');
  const x = crypto.scryptSync(p, Buffer.from(sal, 'hex'), 64);
  return crypto.timingSafeEqual(x, Buffer.from(h, 'hex'));
};
const HASH_FALSO = hashPass('contraseña-falsa-para-igualar-tiempos');
/** Devuelve el mensaje de error de la contraseña, o null si es válida. */
const errorPassword = (p) =>
  typeof p === 'string' && p.length >= 8 && p.length <= 100 && /[A-Za-z]/.test(p) && /\d/.test(p)
    ? null
    : 'La contraseña debe tener al menos 8 caracteres, con letras y números.';

/** Crea un token de sesión válido por 7 días. */
function crearSesion(email) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sesiones[sha(token)] = { email, exp: Date.now() + 7 * 864e5 };
  guardar('sesiones.json', db.sesiones);
  return token;
}
/** Obtiene el usuario a partir de la cabecera Authorization. */
function usuarioDe(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const s = m && db.sesiones[sha(m[1])];
  if (!s || s.exp < Date.now()) return null;
  return db.usuarios.find((u) => u.email === s.email) || null;
}
/** Datos del usuario que sí se envían al navegador. */
const publico = (u, token) => ({ nombre: u.nombre, email: u.email, token });

const intentos = new Map();
/** Indica si una clave superó el límite de intentos. */
function limitado(clave, max = 5, ventana = 15 * 60e3) {
  const ahora = Date.now();
  let r = intentos.get(clave);
  if (!r || r.hasta < ahora) r = { n: 0, hasta: ahora + ventana };
  r.n++;
  intentos.set(clave, r);
  return r.n > max;
}

module.exports = {
  sha,
  emailRe,
  normEmail,
  hashPass,
  verPass,
  HASH_FALSO,
  errorPassword,
  crearSesion,
  usuarioDe,
  publico,
  limitado,
};
