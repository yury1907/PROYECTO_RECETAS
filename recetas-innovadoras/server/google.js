// Inicio de sesión con Google (OAuth 2.0).
const https = require('https');
const { BASE_URL } = require('./config');
const { db, guardar } = require('./datos');
const { emailRe, normEmail, crearSesion, publico } = require('./seguridad');
const { redirigir } = require('./http');

const GOOGLE = { id: process.env.GOOGLE_CLIENT_ID, secreto: process.env.GOOGLE_CLIENT_SECRET };
const estadosOAuth = new Map();
/** Hace una petición HTTPS y devuelve el JSON. */
const pedir = (urlStr, { metodo = 'GET', cabeceras = {}, cuerpo } = {}) =>
  new Promise((ok, no) => {
    const u = new URL(urlStr);
    const r = https.request(
      { hostname: u.hostname, path: u.pathname + u.search, method: metodo, headers: cabeceras },
      (res) => {
        let s = '';
        res.on('data', (c) => {
          s += c;
        });
        res.on('end', () => {
          try {
            ok({ estado: res.statusCode, datos: JSON.parse(s) });
          } catch {
            no(new Error('Respuesta inválida'));
          }
        });
      },
    );
    r.on('error', no);
    r.setTimeout(10000, () => r.destroy(new Error('Tiempo agotado')));
    if (cuerpo) r.write(cuerpo);
    r.end();
  });

/** Recibe la respuesta de Google e inicia la sesión. */
async function googleCallback(url, res) {
  const volverError = (m) => redirigir(res, '/login.html#error=' + encodeURIComponent(m));
  const code = url.searchParams.get('code');
  const exp = estadosOAuth.get(url.searchParams.get('state'));
  estadosOAuth.delete(url.searchParams.get('state'));
  if (!code || !exp || exp < Date.now())
    return volverError('No se pudo iniciar sesión con Google. Intenta de nuevo.');
  try {
    const tk = await pedir('https://oauth2.googleapis.com/token', {
      metodo: 'POST',
      cabeceras: { 'Content-Type': 'application/x-www-form-urlencoded' },
      cuerpo: new URLSearchParams({
        code,
        client_id: GOOGLE.id,
        client_secret: GOOGLE.secreto,
        redirect_uri: `${BASE_URL}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }).toString(),
    });
    if (!tk.datos.access_token) throw new Error('sin token');
    const info = (
      await pedir('https://openidconnect.googleapis.com/v1/userinfo', {
        cabeceras: { Authorization: 'Bearer ' + tk.datos.access_token },
      })
    ).datos;
    const email = normEmail(info.email);
    if (!emailRe.test(email) || !info.email_verified) throw new Error('correo no verificado');
    let u = db.usuarios.find((x) => x.email === email);
    if (!u) {
      u = {
        id: Date.now(),
        nombre: String(info.name || email.split('@')[0]).slice(0, 60),
        email,
        hash: null,
        proveedor: 'google',
        creado: new Date().toISOString(),
      };
      db.usuarios.push(u);
      guardar('usuarios.json', db.usuarios);
    }
    const sesion = Buffer.from(JSON.stringify(publico(u, crearSesion(u.email)))).toString(
      'base64url',
    );
    redirigir(res, '/login.html#sesion=' + sesion);
  } catch (e) {
    volverError('No se pudo iniciar sesión con Google.');
  }
}

module.exports = { GOOGLE, estadosOAuth, googleCallback };
