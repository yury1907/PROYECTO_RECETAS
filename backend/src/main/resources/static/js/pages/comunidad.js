// Comunidad: publicar, ver y eliminar recetas de los usuarios.
pintarLayout('comunidad');

const $ = (id) => document.getElementById(id);
const msg = (html, ok) => {
  $('msg').innerHTML = html;
  $('msg').className = 'msg ' + (ok ? 'ok' : 'error');
};
let archivoElegido = null;
const VISTA_VACIA =
  '<span class="zona-ico">📷 🎬</span><strong>Haz clic o arrastra tu foto o video *</strong><small>JPG, PNG, WEBP, GIF, MP4 o WEBM · máximo 50 MB</small>';
$('vista').innerHTML = VISTA_VACIA;

// --- Vista previa del archivo elegido ---
function elegir(f) {
  archivoElegido = f;
  if (!f) {
    $('vista').innerHTML = VISTA_VACIA;
    return;
  }
  if (!TIPOS_OK.includes(f.type)) {
    archivoElegido = null;
    $('vista').innerHTML = VISTA_VACIA;
    msg('Formato no permitido. Usa JPG, PNG, WEBP, GIF, MP4 o WEBM.', false);
    return;
  }
  const url = URL.createObjectURL(f);
  $('vista').innerHTML =
    (f.type.startsWith('video')
      ? `<video src="${url}" controls muted></video>`
      : `<img src="${url}" alt="Vista previa">`) +
    `<small>${esc(f.name)} · ${(f.size / 1048576).toFixed(1)} MB</small>`;
}
$('archivo').addEventListener('change', (e) => elegir(e.target.files[0] || null));
['dragover', 'dragenter'].forEach((n) =>
  $('zona').addEventListener(n, (e) => {
    e.preventDefault();
    $('zona').classList.add('arrastrando');
  }),
);
['dragleave', 'drop'].forEach((n) =>
  $('zona').addEventListener(n, () => $('zona').classList.remove('arrastrando')),
);
$('zona').addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f) elegir(f);
});

// --- Publicar ---
$('form-subir').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData();
  ['titulo', 'categoria', 'tiempo', 'dificultad', 'descripcion', 'ingredientes', 'pasos'].forEach(
    (k) => fd.append(k, $(k).value),
  );
  if (archivoElegido) fd.append('archivo', archivoElegido);
  $('publicar').disabled = true;
  msg('Publicando...', true);
  try {
    const r = await Comunidad.crear(fd);
    msg(
      `¡Tu receta ya está publicada en <strong>${esc(r.categoria)}</strong>! <a href="receta.html?id=${r.id}">Ver cómo se prepara →</a> · <a href="buscar.html?categoria=${encodeURIComponent(r.categoria)}">Ver la categoría</a>`,
      true,
    );
    $('form-subir').reset();
    elegir(null);
    cargar();
  } catch (err) {
    msg(esc(err.message), false);
  }
  $('publicar').disabled = false;
});

// --- Galería ---
async function cargar() {
  const [lista, favs] = await Promise.all([api('/recetas?comunidad=1'), api('/favoritos')]);
  $('galeria').innerHTML =
    lista
      .map((r) =>
        tarjeta(r, favs).replace(
          '</article>',
          `<p class="meta">${esc(r.categoria)}</p>${r.propia ? `<button class="btn btn-claro borrar" data-id="${r.id}">Eliminar</button>` : ''}</article>`,
        ),
      )
      .join('') ||
    '<p class="vacio">Aún no hay recetas de la comunidad. ¡Sé el primero en publicar!</p>';
}
$('galeria').addEventListener('click', async (e) => {
  const b = e.target.closest('.borrar');
  if (!b || !confirm('¿Eliminar esta receta?')) return;
  try {
    await api('/recetas/' + b.dataset.id, 'DELETE');
    cargar();
  } catch (err) {
    msg(esc(err.message), false);
  }
});

(async () => {
  const cats = await api('/categorias');
  $('categoria').innerHTML =
    '<option value="">Elige una categoría</option>' +
    cats.map((c) => `<option>${esc(c.nombre)}</option>`).join('');
  cargar();
})();
