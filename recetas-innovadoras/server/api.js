// Rutas de la API (/api/...).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ROOT, BASE_URL } = require('./config');
const { db, guardar, todasRecetas } = require('./datos');
const {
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
} = require('./seguridad');
const { enviarCorreo } = require('./correo');
const { json, redirigir, leerCuerpo } = require('./http');
const { GOOGLE, estadosOAuth, googleCallback } = require('./google');
const { sinPrivados, crearReceta } = require('./recetas');

/** Atiende todas las rutas /api/... */
async function api(req, res, url) {
  const partes = url.pathname.split('/').filter(Boolean); // ['api', recurso, sub...]
  const recurso = partes[1];
  const id = Number(partes[2]);
  const ip = req.socket.remoteAddress || '';
  const usuario = usuarioDe(req);
  const exigir = () => {
    if (!usuario) {
      json(res, 401, { error: 'Debes iniciar sesión.' });
      return false;
    }
    return true;
  };

  // ---- Cuentas ----
  if (recurso === 'registro' && req.method === 'POST') {
    if (limitado('registro:' + ip, 10))
      return json(res, 429, { error: 'Demasiados intentos. Intenta más tarde.' });
    const { nombre, email, password } = await leerCuerpo(req);
    const e = normEmail(email);
    if (String(nombre || '').trim().length < 2)
      return json(res, 400, { error: 'Escribe tu nombre.' });
    if (!emailRe.test(e)) return json(res, 400, { error: 'Escribe un correo válido.' });
    const ep = errorPassword(password);
    if (ep) return json(res, 400, { error: ep });
    if (db.usuarios.some((u) => u.email === e))
      return json(res, 409, { error: 'Ese correo ya está registrado. Inicia sesión.' });
    const u = {
      id: Date.now(),
      nombre: String(nombre).trim().slice(0, 60),
      email: e,
      hash: hashPass(password),
      proveedor: 'local',
      creado: new Date().toISOString(),
    };
    db.usuarios.push(u);
    guardar('usuarios.json', db.usuarios);
    return json(res, 201, publico(u, crearSesion(e)));
  }

  if (recurso === 'login' && req.method === 'POST') {
    const { email, password } = await leerCuerpo(req);
    const e = normEmail(email);
    if (limitado('login:' + ip + e, 8))
      return json(res, 429, { error: 'Demasiados intentos. Espera unos minutos.' });
    const u = db.usuarios.find((x) => x.email === e);
    let ok = false;
    try {
      ok = verPass(String(password || ''), u && u.hash ? u.hash : HASH_FALSO) && !!(u && u.hash);
    } catch {
      ok = false;
    }
    if (!ok)
      return json(res, 401, {
        error: 'Correo o contraseña incorrectos. ¿Aún no tienes cuenta? Regístrate primero.',
      });
    return json(res, 200, publico(u, crearSesion(u.email)));
  }

  if (recurso === 'logout' && req.method === 'POST') {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (m) {
      delete db.sesiones[sha(m[1])];
      guardar('sesiones.json', db.sesiones);
    }
    return json(res, 200, { ok: true });
  }

  if (recurso === 'olvide' && req.method === 'POST') {
    const { email } = await leerCuerpo(req);
    const e = normEmail(email);
    if (!emailRe.test(e)) return json(res, 400, { error: 'Escribe un correo válido.' });
    if (limitado('olvide:' + ip, 5))
      return json(res, 429, { error: 'Demasiados intentos. Intenta más tarde.' });
    const u = db.usuarios.find((x) => x.email === e && x.hash);
    if (u) {
      const token = crypto.randomBytes(32).toString('hex');
      db.resets[sha(token)] = { email: e, exp: Date.now() + 3600e3 }; // vale 1 hora
      guardar('resets.json', db.resets);
      enviarCorreo({
        para: e,
        asunto: 'Recupera tu contraseña · Recetas Innovadoras',
        texto: `Hola ${u.nombre},\n\nRecibimos una solicitud para cambiar tu contraseña. Entra a este enlace (vale 1 hora):\n\n${BASE_URL}/restablecer.html?token=${token}\n\nSi no fuiste tú, ignora este mensaje: tu contraseña no cambiará.\n\nRecetas Innovadoras`,
      }).catch((err) => console.error('No se pudo enviar el correo:', err.message));
    }
    return json(res, 200, { ok: true }); // misma respuesta exista o no el correo
  }

  if (recurso === 'restablecer' && req.method === 'POST') {
    const { token, password } = await leerCuerpo(req);
    const clave = sha(token || '');
    const r = db.resets[clave];
    if (!r || r.exp < Date.now())
      return json(res, 400, { error: 'El enlace no es válido o ya venció. Solicita uno nuevo.' });
    const ep = errorPassword(password);
    if (ep) return json(res, 400, { error: ep });
    const u = db.usuarios.find((x) => x.email === r.email);
    if (!u) return json(res, 400, { error: 'El enlace no es válido.' });
    u.hash = hashPass(password);
    delete db.resets[clave];
    Object.keys(db.sesiones).forEach((k) => {
      if (db.sesiones[k].email === u.email) delete db.sesiones[k];
    }); // cierra sesiones abiertas
    guardar('usuarios.json', db.usuarios);
    guardar('resets.json', db.resets);
    guardar('sesiones.json', db.sesiones);
    return json(res, 200, { ok: true });
  }

  // ---- Google / Apple ----
  if (recurso === 'auth') {
    const sub = partes[2];
    if (sub === 'estado')
      return json(res, 200, { google: !!(GOOGLE.id && GOOGLE.secreto), apple: false });
    if (sub === 'google' && partes[3] === 'callback') return googleCallback(url, res);
    if (sub === 'google') {
      if (!GOOGLE.id || !GOOGLE.secreto)
        return json(res, 501, { error: 'Google no está configurado.' });
      const state = crypto.randomBytes(16).toString('hex');
      estadosOAuth.set(state, Date.now() + 10 * 60e3);
      const q = new URLSearchParams({
        client_id: GOOGLE.id,
        redirect_uri: `${BASE_URL}/api/auth/google/callback`,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account',
      });
      return redirigir(res, 'https://accounts.google.com/o/oauth2/v2/auth?' + q);
    }
    if (sub === 'apple')
      return json(res, 501, {
        error: 'Apple requiere una cuenta Apple Developer y HTTPS. Ver README.',
      });
    return json(res, 404, { error: 'Ruta no encontrada' });
  }

  // ---- Recetas ----
  if (recurso === 'recetas') {
    if (req.method === 'GET') {
      if (partes[2]) {
        const r = todasRecetas().find((x) => x.id === id);
        return r
          ? json(res, 200, sinPrivados(r, usuario))
          : json(res, 404, { error: 'Receta no encontrada' });
      }
      const q = (url.searchParams.get('q') || '').toLowerCase().trim();
      const cats = url.searchParams.getAll('categoria');
      const tiempo = url.searchParams.get('tiempo') || 'todos';
      const soloComunidad = url.searchParams.get('comunidad') === '1';
      const lista = todasRecetas().filter(
        (r) =>
          (!soloComunidad || r.comunidad) &&
          (!q || r.nombre.toLowerCase().includes(q) || r.descripcion.toLowerCase().includes(q)) &&
          (!cats.length || cats.includes(r.categoria)) &&
          (tiempo === 'todos' ||
            (tiempo === 'lt15' && r.tiempo < 15) ||
            (tiempo === '15-30' && r.tiempo >= 15 && r.tiempo <= 30) ||
            (tiempo === 'gt30' && r.tiempo > 30)),
      );
      return json(
        res,
        200,
        (soloComunidad ? lista.reverse() : lista).map((r) => sinPrivados(r, usuario)),
      );
    }
    if (req.method === 'POST') {
      if (!exigir()) return;
      return crearReceta(req, res, usuario);
    }
    if (req.method === 'DELETE') {
      if (!exigir()) return;
      const r = db.comunidad.find((x) => x.id === id);
      if (!r) return json(res, 404, { error: 'Receta no encontrada' });
      if (r.autorEmail !== usuario.email)
        return json(res, 403, { error: 'Solo puedes eliminar tus propias recetas.' });
      [r.imagen, r.video].filter(Boolean).forEach((f) => fs.rm(path.join(ROOT, f), () => {}));
      db.comunidad = db.comunidad.filter((x) => x.id !== id);
      guardar('recetas-comunidad.json', db.comunidad);
      return json(res, 200, { ok: true });
    }
    return json(res, 405, { error: 'Método no permitido' });
  }

  if (recurso === 'categorias' && req.method === 'GET') {
    const mapa = {};
    todasRecetas().forEach((r) => {
      mapa[r.categoria] = mapa[r.categoria] || {
        nombre: r.categoria,
        total: 0,
        emoji: r.emoji,
        color: r.color,
        imagen: r.imagen,
        posicion: r.posicion,
      };
      if (!mapa[r.categoria].imagen && r.imagen) {
        mapa[r.categoria].imagen = r.imagen;
        mapa[r.categoria].posicion = r.posicion;
      }
      mapa[r.categoria].total++;
    });
    return json(res, 200, Object.values(mapa));
  }

  // ---- Favoritos (por usuario) ----
  if (recurso === 'favoritos') {
    if (!exigir()) return;
    let mios = db.favoritos[usuario.email] || [];
    if (req.method === 'GET') return json(res, 200, mios);
    if (!todasRecetas().some((r) => r.id === id))
      return json(res, 404, { error: 'Receta no encontrada' });
    if (req.method === 'POST') {
      if (!mios.includes(id)) mios.push(id);
    } else if (req.method === 'DELETE') mios = mios.filter((f) => f !== id);
    else return json(res, 405, { error: 'Método no permitido' });
    db.favoritos[usuario.email] = mios;
    guardar('favoritos.json', db.favoritos);
    return json(res, 200, mios);
  }

  if (recurso === 'contacto' && req.method === 'POST') {
    const { nombre, email, mensaje } = await leerCuerpo(req);
    if (!nombre || !emailRe.test(email || '') || !mensaje)
      return json(res, 400, { error: 'Completa nombre, correo válido y mensaje.' });
    db.contactos.push({
      nombre: String(nombre).slice(0, 60),
      email,
      mensaje: String(mensaje).slice(0, 1000),
      fecha: new Date().toISOString(),
    });
    guardar('contactos.json', db.contactos);
    return json(res, 201, { ok: true });
  }

  json(res, 404, { error: 'Ruta no encontrada' });
}

module.exports = { api };
