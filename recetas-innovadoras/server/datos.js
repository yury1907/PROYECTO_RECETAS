// Persistencia en archivos JSON.
const fs = require('fs');
const path = require('path');
const { DATA } = require('./config');

/** Lee un archivo JSON de data/; si falla devuelve el valor por defecto. */
const leer = (archivo, defecto) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, archivo), 'utf8'));
  } catch {
    return defecto;
  }
};
/** Escribe datos en un archivo JSON de data/. */
const guardar = (archivo, datos) =>
  fs.writeFileSync(path.join(DATA, archivo), JSON.stringify(datos, null, 2));

// Datos en memoria. Se comparten a través del objeto "db".
let favoritos = leer('favoritos.json', {});
if (Array.isArray(favoritos)) favoritos = {}; // formato antiguo

const db = {
  recetasBase: leer('recetas.json', []),
  comunidad: leer('recetas-comunidad.json', []),
  usuarios: leer('usuarios.json', []),
  sesiones: leer('sesiones.json', {}),
  resets: leer('resets.json', {}),
  favoritos,
  contactos: leer('contactos.json', []),
};
/** Une las recetas base con las de la comunidad. */
const todasRecetas = () => [...db.recetasBase, ...db.comunidad];

module.exports = { db, guardar, todasRecetas };
