// Inicio: muestra las recetas destacadas.
pintarLayout('inicio');

document.getElementById('form-buscar').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = document.getElementById('q').value.trim();
  location.href = 'buscar.html' + (q ? '?q=' + encodeURIComponent(q) : '');
});

(async () => {
  const [recetas, favs] = await Promise.all([api('/recetas'), api('/favoritos')]);
  document.getElementById('populares').innerHTML = recetas
    .slice(0, 4)
    .map((r) => tarjeta(r, favs))
    .join('');
})();
