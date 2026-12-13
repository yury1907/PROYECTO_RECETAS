// Categorías: muestra cada categoría con su total de recetas.
pintarLayout('categorias');

(async () => {
  const cats = await api('/categorias');
  document.getElementById('cats').innerHTML = cats
    .map(
      (c) => `
    <a class="cat" href="buscar.html?categoria=${encodeURIComponent(c.nombre)}">
      <div class="foto" style="background:${c.color}"><img src="${c.imagen}" alt="${c.nombre}" style="object-position:${c.posicion || 'center'}"></div>
      <strong>${c.nombre}</strong><span class="meta">${c.total} ${c.total === 1 ? 'receta' : 'recetas'}</span>
    </a>`,
    )
    .join('');
})();
