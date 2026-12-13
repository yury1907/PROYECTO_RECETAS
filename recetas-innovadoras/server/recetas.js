// Lógica de recetas publicadas por la comunidad.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { UPLOADS } = require('./config');
const { db, guardar, todasRecetas } = require('./datos');
const { json } = require('./http');
const { MAX_BYTES, TIPOS, leerBuffer, leerMultipart, firmaOk, lineas } = require('./archivos');

/** Quita el correo del autor antes de enviar la receta. */
const sinPrivados = (r, usuario) => {
  const { autorEmail, ...x } = r;
  return { ...x, propia: !!(usuario && autorEmail && autorEmail === usuario.email) };
};
/** Lista de categorías existentes. */
const categoriasValidas = () => [...new Set(todasRecetas().map((r) => r.categoria))];

/** Valida y guarda una receta publicada por un usuario. */
async function crearReceta(req, res, usuario) {
  let buf;
  try {
    buf = await leerBuffer(req);
  } catch {
    return json(res, 413, { error: 'El archivo supera los 50 MB.' });
  }
  const mp = leerMultipart(buf, req.headers['content-type']);
  if (!mp) return json(res, 400, { error: 'Formulario inválido.' });
  const c = mp.campos;
  const titulo = (c.titulo || '').trim().slice(0, 80);
  const categoria = (c.categoria || '').trim();
  const ingredientes = lineas(c.ingredientes, 40, 120);
  const pasos = lineas(c.pasos, 40, 300);
  if (!titulo) return json(res, 400, { error: 'Escribe un título para tu receta.' });
  if (!categoriasValidas().includes(categoria))
    return json(res, 400, { error: 'Elige una categoría.' });
  if (!ingredientes.length)
    return json(res, 400, { error: 'Agrega al menos un ingrediente (uno por línea).' });
  if (!pasos.length)
    return json(res, 400, { error: 'Agrega al menos un paso de preparación (uno por línea).' });
  const a = mp.archivo;
  if (!a || !a.datos.length) return json(res, 400, { error: 'Selecciona una foto o un video.' });
  const ext = TIPOS[a.tipo];
  if (!ext)
    return json(res, 400, { error: 'Formato no permitido. Usa JPG, PNG, WEBP, GIF, MP4 o WEBM.' });
  if (a.datos.length > MAX_BYTES) return json(res, 413, { error: 'El archivo supera los 50 MB.' });
  if (!firmaOk(a.tipo, a.datos))
    return json(res, 400, { error: 'El archivo no es una imagen o video válido.' });

  const nombreArchivo = Date.now() + '-' + crypto.randomBytes(4).toString('hex') + ext;
  fs.writeFileSync(path.join(UPLOADS, nombreArchivo), a.datos);
  const ruta = 'uploads/' + nombreArchivo;
  const esVideo = a.tipo.startsWith('video');
  const modelo = db.recetasBase.find((r) => r.categoria === categoria) || {};
  const tiempo = Math.min(600, Math.max(1, parseInt(c.tiempo, 10) || 30));
  const receta = {
    id: Date.now(),
    nombre: titulo,
    categoria,
    tiempo,
    dificultad: ['Fácil', 'Media', 'Difícil'].includes(c.dificultad) ? c.dificultad : 'Fácil',
    emoji: '🍽️',
    color: modelo.color || 'linear-gradient(135deg,#f6d365,#fda085)',
    descripcion:
      (c.descripcion || '').trim().slice(0, 500) || 'Receta compartida por la comunidad.',
    ingredientes,
    pasos,
    imagen: esVideo ? '' : ruta,
    video: esVideo ? ruta : '',
    comunidad: true,
    autor: usuario.nombre,
    autorEmail: usuario.email,
    fecha: new Date().toISOString(),
  };
  db.comunidad.push(receta);
  guardar('recetas-comunidad.json', db.comunidad);
  return json(res, 201, sinPrivados(receta, usuario));
}

module.exports = { sinPrivados, crearReceta };
