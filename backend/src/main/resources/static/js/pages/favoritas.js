// Favoritas: lista las recetas marcadas por el usuario.
pintarLayout('favoritas');

async function cargar() {
  const [recetas, favs] = await Promise.all([api('/recetas'), api('/favoritos')]);
  const mias = recetas.filter((r) => favs.includes(r.id));
  document.getElementById('lista').innerHTML =
    mias.map((r) => tarjeta(r, favs)).join('') ||
    '<p class="vacio">Aún no tienes favoritas. <a href="buscar.html"><b>Explora recetas</b></a> y toca el corazón.</p>';
}
cargar();
document.addEventListener('fav-cambio', cargar); // al quitar un corazón, la tarjeta desaparece
