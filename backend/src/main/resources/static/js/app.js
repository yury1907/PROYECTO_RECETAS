// ===== Código compartido por todas las pantallas =====
// Funciona de dos formas:
//  1) Con el servidor (node server.js): usa la API /api/... (cuentas reales, correo, archivos en uploads/).
//  2) Sin servidor (abrir el .html o Live Server): modo demostración con js/data.js y el navegador.
class ErrorApi extends Error {}

/** Escapa texto para evitar código malicioso en la página. */
const esc = (t) =>
  String(t ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
/** Valida el formato del correo. */
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e || '');
/** Devuelve el mensaje de error de la contraseña, o null si es válida. */
const errorPassword = (p) =>
  typeof p === 'string' && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p)
    ? null
    : 'La contraseña debe tener al menos 8 caracteres, con letras y números.';
/** Convierte un texto en una lista, una línea por elemento. */
const lineas = (t) =>
  String(t || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Lee un valor de localStorage. */
const leerLS = (k, def) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v ?? def;
  } catch {
    return def;
  }
};
/** Guarda un valor en localStorage. */
const guardarLS = (k, v) => localStorage.setItem(k, JSON.stringify(v));
/** Usuario con sesión iniciada, o null. */
const usuario = () => leerLS('usuario', null);

// ---------- Archivos de la comunidad (validación y base de datos local) ----------
const MAX_ARCHIVO = 50 * 1024 * 1024;
const TIPOS_OK = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'];

/** Valida el formulario de una receta. */
function validarReceta(fd) {
  const archivo = fd.get('archivo');
  if (!(fd.get('titulo') || '').trim()) return 'Escribe un título para tu receta.';
  if (!fd.get('categoria')) return 'Elige una categoría.';
  if (!lineas(fd.get('ingredientes')).length)
    return 'Agrega al menos un ingrediente (uno por línea).';
  if (!lineas(fd.get('pasos')).length)
    return 'Agrega al menos un paso de preparación (uno por línea).';
  if (!archivo || !archivo.size) return 'Selecciona una foto o un video.';
  if (!TIPOS_OK.includes(archivo.type))
    return 'Formato no permitido. Usa JPG, PNG, WEBP, GIF, MP4 o WEBM.';
  if (archivo.size > MAX_ARCHIVO) return 'El archivo supera los 50 MB.';
  return null;
}

const idb = {
  abrir() {
    return new Promise((ok, no) => {
      const q = indexedDB.open('recetas-innovadoras-v2', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('rec', { keyPath: 'id' });
      q.onsuccess = () => ok(q.result);
      q.onerror = () => no(q.error);
    });
  },
  async tx(modo, fn) {
    const db = await this.abrir();
    return new Promise((ok, no) => {
      const t = db.transaction('rec', modo);
      const r = fn(t.objectStore('rec'));
      t.oncomplete = () => ok(r && r.result);
      t.onerror = () => no(t.error);
    });
  },
  todas() {
    return this.tx('readonly', (s) => s.getAll());
  },
  guardar(o) {
    return this.tx('readwrite', (s) => s.put(o));
  },
  borrar(id) {
    return this.tx('readwrite', (s) => s.delete(id));
  },
};
const urlsLocales = new Map();
/** Prepara una receta guardada en el navegador. */
function recetaLocal(p) {
  let u = urlsLocales.get(p.id);
  if (!u) {
    u = URL.createObjectURL(p.blob);
    urlsLocales.set(p.id, u);
  }
  const { blob, autorEmail, ...r } = p;
  return {
    ...r,
    imagen: p.tipo === 'video' ? '' : u,
    video: p.tipo === 'video' ? u : '',
    propia: autorEmail === (usuario() || {}).email,
  };
}
/** Recetas base más las publicadas en este navegador. */
async function todasLocales() {
  let propias = [];
  try {
    propias = (await idb.todas()).map(recetaLocal);
  } catch (e) {
    /* IndexedDB no disponible */
  }
  return [...RECETAS.map((r) => ({ ...r, propia: false })), ...propias];
}

// ---------- Modo local (sin servidor) ----------
/** Cifra la contraseña en modo sin servidor. */
async function hashLocal(pass, sal) {
  if (!(window.crypto && crypto.subtle))
    throw new ErrorApi('Abre el proyecto con Live Server o con node server.js para usar cuentas.');
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ':' + pass));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Genera un texto aleatorio. */
const aleatorio = () =>
  [...crypto.getRandomValues(new Uint8Array(16))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

/** Imita la API cuando no hay servidor. */
async function apiLocal(url, metodo, cuerpo) {
  const u = new URL(url, 'http://local');
  const p = u.pathname.split('/').filter(Boolean);
  const recurso = p[0];
  const id = Number(p[1]);
  const yo = usuario();
  const exigir = () => {
    if (!yo) throw new ErrorApi('Debes iniciar sesión.');
  };
  const b = cuerpo || {};

  if (recurso === 'registro') {
    const e = (b.email || '').trim().toLowerCase();
    if ((b.nombre || '').trim().length < 2) throw new ErrorApi('Escribe tu nombre.');
    if (!emailOk(e)) throw new ErrorApi('Escribe un correo válido.');
    const ep = errorPassword(b.password);
    if (ep) throw new ErrorApi(ep);
    const us = leerLS('usuarios', {});
    if (us[e]) throw new ErrorApi('Ese correo ya está registrado. Inicia sesión.');
    const sal = aleatorio();
    us[e] = { nombre: b.nombre.trim(), sal, hash: await hashLocal(b.password, sal) };
    guardarLS('usuarios', us);
    return { nombre: us[e].nombre, email: e, token: 'local' };
  }
  if (recurso === 'login') {
    const e = (b.email || '').trim().toLowerCase();
    const us = leerLS('usuarios', {});
    const c = us[e];
    if (!c || c.hash !== (await hashLocal(b.password || '', c.sal)))
      throw new ErrorApi(
        'Correo o contraseña incorrectos. ¿Aún no tienes cuenta? Regístrate primero.',
      );
    return { nombre: c.nombre, email: e, token: 'local' };
  }
  if (recurso === 'logout') return { ok: true };
  if (recurso === 'olvide') {
    const e = (b.email || '').trim().toLowerCase();
    if (!emailOk(e)) throw new ErrorApi('Escribe un correo válido.');
    if (!leerLS('usuarios', {})[e]) return { ok: true };
    const token = aleatorio() + aleatorio();
    const rs = leerLS('resets', {});
    rs[token] = { email: e, exp: Date.now() + 3600e3 };
    guardarLS('resets', rs);
    // En modo demostración no hay servidor de correo: se muestra el enlace que llegaría por correo.
    return { ok: true, demo: true, enlace: 'restablecer.html?token=' + token };
  }
  if (recurso === 'restablecer') {
    const rs = leerLS('resets', {});
    const r = rs[b.token];
    if (!r || r.exp < Date.now())
      throw new ErrorApi('El enlace no es válido o ya venció. Solicita uno nuevo.');
    const ep = errorPassword(b.password);
    if (ep) throw new ErrorApi(ep);
    const us = leerLS('usuarios', {});
    const sal = aleatorio();
    us[r.email] = { ...us[r.email], sal, hash: await hashLocal(b.password, sal) };
    guardarLS('usuarios', us);
    delete rs[b.token];
    guardarLS('resets', rs);
    return { ok: true };
  }

  if (recurso === 'recetas') {
    const todas = await todasLocales();
    if (metodo === 'DELETE') {
      exigir();
      const r = todas.find((x) => x.id === id);
      if (!r || !r.comunidad) throw new ErrorApi('Receta no encontrada');
      if (!r.propia) throw new ErrorApi('Solo puedes eliminar tus propias recetas.');
      await idb.borrar(id);
      return { ok: true };
    }
    if (p[1]) {
      const r = todas.find((x) => x.id === id);
      if (!r) throw new ErrorApi('Receta no encontrada');
      return r;
    }
    const q = (u.searchParams.get('q') || '').toLowerCase().trim();
    const cats = u.searchParams.getAll('categoria');
    const t = u.searchParams.get('tiempo') || 'todos';
    const soloCom = u.searchParams.get('comunidad') === '1';
    const lista = todas.filter(
      (r) =>
        (!soloCom || r.comunidad) &&
        (!q || r.nombre.toLowerCase().includes(q) || r.descripcion.toLowerCase().includes(q)) &&
        (!cats.length || cats.includes(r.categoria)) &&
        (t === 'todos' ||
          (t === 'lt15' && r.tiempo < 15) ||
          (t === '15-30' && r.tiempo >= 15 && r.tiempo <= 30) ||
          (t === 'gt30' && r.tiempo > 30)),
    );
    return soloCom ? lista.reverse() : lista;
  }
  if (recurso === 'categorias') {
    const mapa = {};
    (await todasLocales()).forEach((r) => {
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
    return Object.values(mapa);
  }
  if (recurso === 'favoritos') {
    exigir();
    const clave = 'favoritos:' + yo.email;
    let favs = leerLS(clave, []);
    if (metodo === 'POST' && !favs.includes(id)) favs.push(id);
    if (metodo === 'DELETE') favs = favs.filter((f) => f !== id);
    guardarLS(clave, favs);
    return favs;
  }
  if (recurso === 'contacto') {
    if (!b.nombre || !emailOk(b.email) || !b.mensaje)
      throw new ErrorApi('Completa nombre, correo válido y mensaje.');
    const lista = leerLS('contactos', []);
    lista.push({ ...b, fecha: new Date().toISOString() });
    guardarLS('contactos', lista);
    return { ok: true };
  }
  throw new ErrorApi('Ruta no encontrada');
}

// ---------- Cliente de API (servidor si existe, local si no) ----------
let _backend;
/** Detecta si el servidor está funcionando. */
const hayBackend = () =>
  (_backend ??= (async () => {
    if (location.protocol === 'file:') return false;
    try {
      const r = await fetch('/api/categorias');
      return r.ok && (r.headers.get('content-type') || '').includes('json');
    } catch {
      return false;
    }
  })());
/** Cabecera con el token de sesión. */
const cabeceraAuth = () => {
  const u = usuario();
  return u && u.token && u.token !== 'local' ? { Authorization: 'Bearer ' + u.token } : {};
};

/** Borra la sesión y envía al login. */
async function sesionVencida() {
  localStorage.removeItem('usuario');
  if (!/(login|registro|olvide|restablecer)\.html$/.test(location.pathname))
    location.href = 'login.html';
}

/** Atiende todas las rutas /api/... */
const api = async (url, metodo = 'GET', cuerpo) => {
  // Registro y login van a Spring Boot (MySQL); lo demás sigue en modo local
  const enMySQL = /^\/(registro|login)$/.test(url) && location.protocol !== 'file:';
  if (!enMySQL && !(await hayBackend())) return apiLocal(url, metodo, cuerpo);
  const r = await fetch('/api' + url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await r.json().catch(() => ({}));
  if (r.status === 401 && !/^\/(login|registro)/.test(url)) {
    await sesionVencida();
    throw new ErrorApi('Tu sesión venció. Inicia sesión de nuevo.');
  }
  if (!r.ok) throw new ErrorApi(datos.error || 'Error de servidor');
  if (enMySQL) return { nombre: datos.nombre, email: datos.email, token: 'local' };
  return datos;
};

/** Cierra la sesión. */
async function cerrarSesion() {
  try {
    await api('/logout', 'POST');
  } catch (e) {
    /* sin conexión */
  }
  localStorage.removeItem('usuario');
  location.href = 'login.html';
}

// ---------- Comunidad: publicar una receta con foto o video ----------
const Comunidad = {
  async crear(fd) {
    const err = validarReceta(fd);
    if (err) throw new ErrorApi(err);
    if (await hayBackend()) {
      const r = await fetch('/api/recetas', { method: 'POST', headers: cabeceraAuth(), body: fd });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) {
        await sesionVencida();
        throw new ErrorApi('Tu sesión venció. Inicia sesión de nuevo.');
      }
      if (!r.ok) throw new ErrorApi(d.error || 'No se pudo publicar.');
      return d;
    }
    const yo = usuario();
    const archivo = fd.get('archivo');
    const modelo = RECETAS.find((r) => r.categoria === fd.get('categoria')) || {};
    const receta = {
      id: Date.now(),
      nombre: fd.get('titulo').trim(),
      categoria: fd.get('categoria'),
      tiempo: Math.min(600, Math.max(1, parseInt(fd.get('tiempo'), 10) || 30)),
      dificultad: ['Fácil', 'Media', 'Difícil'].includes(fd.get('dificultad'))
        ? fd.get('dificultad')
        : 'Fácil',
      emoji: '🍽️',
      color: modelo.color || 'linear-gradient(135deg,#f6d365,#fda085)',
      descripcion: (fd.get('descripcion') || '').trim() || 'Receta compartida por la comunidad.',
      ingredientes: lineas(fd.get('ingredientes')),
      pasos: lineas(fd.get('pasos')),
      comunidad: true,
      autor: yo.nombre,
      autorEmail: yo.email,
      fecha: new Date().toISOString(),
      tipo: archivo.type.startsWith('video') ? 'video' : 'imagen',
      blob: archivo,
    };
    await idb.guardar(receta);
    return recetaLocal(receta);
  },
};

// ---------- Acceso con Google / Apple ----------
/** Acceso con Google o Apple. */
async function iniciarSocial(proveedor, msg) {
  const nombre = proveedor === 'google' ? 'Google' : 'Apple';
  msg.className = 'msg error';
  if (!(await hayBackend())) {
    msg.textContent = `Para entrar con ${nombre} ejecuta el servidor (node server.js) y configura las credenciales. Mira el README.`;
    return;
  }
  const est = await (await fetch('/api/auth/estado')).json();
  if (!est[proveedor]) {
    msg.textContent = `El acceso con ${nombre} aún no está configurado en el servidor. Mira el README (sección "Google y Apple").`;
    return;
  }
  location.href = '/api/auth/' + proveedor;
}

// ---------- Encabezado, pie y tarjetas ----------
/** Dibuja el encabezado y el pie. */
function pintarLayout(activo) {
  if (!usuario()) {
    location.href = 'login.html';
    return;
  }
  const enlaces = [
    ['inicio', 'Inicio'],
    ['buscar', 'Buscar'],
    ['categorias', 'Categorías'],
    ['favoritas', 'Favoritas'],
    ['comunidad', 'Comunidad'],
    ['perfil', 'Perfil'],
    ['index', '🗺'],
  ];
  document.getElementById('header').innerHTML = `
    <div class="contenedor">
      <a class="logo" href="inicio.html"><span class="ico">🍳</span><b>RECETAS<br>INNOVADORAS</b></a>
      <nav class="nav">${enlaces.map(([k, t]) => `<a href="${k}.html" class="${k === activo ? 'activo' : ''}">${t}</a>`).join('')}</nav>
      <a class="avatar" href="perfil.html" title="Mi perfil">👤</a>
    </div>`;
  document.getElementById('footer').innerHTML =
    '© 2026 Recetas Innovadoras · Cocina, disfruta y comparte buenos momentos.';
}

// Imagen o video de una receta (con color de respaldo si falta)
/** HTML de la imagen o video de una receta. */
function medio(r) {
  return r.video
    ? `<video src="${esc(r.video)}#t=0.5" muted preload="metadata" playsinline></video><span class="insignia">▶ Video</span>`
    : `<img src="${esc(r.imagen)}" alt="${esc(r.nombre)}" loading="lazy" style="object-position:${esc(r.posicion || 'center')}" onerror="this.remove()">`;
}
/** Contenedor de la foto con color de respaldo. */
const foto = (r, clase = '') =>
  `<div class="foto ${clase}" style="background:${esc(r.color)}">${medio(r)}</div>`;

/** HTML de la tarjeta de una receta. */
function tarjeta(r, favoritos) {
  const on = favoritos.includes(r.id) ? 'on' : '';
  return `<article class="card">
    <div class="foto" style="background:${esc(r.color)}">${medio(r)}
      <button class="heart ${on}" data-id="${r.id}" aria-label="Marcar favorita">♥</button></div>
    <h3>${esc(r.nombre)}</h3>
    <p class="meta">⏱ ${r.tiempo} min${r.comunidad ? ' · por ' + esc(r.autor) : ''}</p>
    <a class="btn btn-dark" href="receta.html?id=${r.id}">Ver receta</a></article>`;
}

// Corazón: agrega o quita favorito y avisa a la página con el evento "fav-cambio".
document.addEventListener('click', async (e) => {
  const b = e.target.closest('.heart');
  if (!b) return;
  const id = Number(b.dataset.id);
  const eraOn = b.classList.contains('on');
  try {
    const favs = await api('/favoritos/' + id, eraOn ? 'DELETE' : 'POST');
    b.classList.toggle('on', !eraOn);
    document.dispatchEvent(new CustomEvent('fav-cambio', { detail: favs }));
  } catch (err) {
    /* sesión vencida: ya redirige */
  }
});

// Los errores esperados de la API (sesión vencida, etc.) ya se muestran o redirigen: no ensuciar la consola.
window.addEventListener('unhandledrejection', (e) => {
  if (e.reason instanceof ErrorApi) e.preventDefault();
});
