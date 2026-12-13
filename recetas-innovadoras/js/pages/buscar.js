// Buscar: filtra recetas por texto, categoría y tiempo.
pintarLayout('buscar');

const params = new URLSearchParams(location.search);
const q = document.getElementById('q');
q.value = params.get('q') || '';
const catInicial = params.get('categoria');

async function cargar() {
  const url = new URLSearchParams();
  if (q.value.trim()) url.set('q', q.value.trim());
  document.querySelectorAll('#cats input:checked').forEach((c) => url.append('categoria', c.value));
  url.set('tiempo', document.querySelector('input[name=tiempo]:checked').value);
  const [lista, favs] = await Promise.all([api('/recetas?' + url), api('/favoritos')]);
  document.getElementById('resultados').innerHTML =
    lista.map((r) => tarjeta(r, favs)).join('') ||
    '<p class="vacio">No encontramos recetas con esos filtros.</p>';
}

(async () => {
  const cats = await api('/categorias');
  document.getElementById('cats').innerHTML = cats
    .map(
      (c) =>
        `<label><input type="checkbox" value="${c.nombre}" ${c.nombre === catInicial ? 'checked' : ''}> ${c.nombre}</label>`,
    )
    .join('');
  document
    .querySelectorAll('#cats input, input[name=tiempo]')
    .forEach((el) => el.addEventListener('change', cargar));
  q.addEventListener('input', cargar);
  cargar();
})();
