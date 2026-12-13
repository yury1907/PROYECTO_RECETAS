// Detalle: ingredientes y pasos de una receta.
pintarLayout('buscar');

(async () => {
  const id = Number(new URLSearchParams(location.search).get('id'));
  const cont = document.getElementById('detalle');
  try {
    const [r, favs] = await Promise.all([api('/recetas/' + id), api('/favoritos')]);
    document.title = r.nombre + ' · Recetas Innovadoras';
    let esFav = favs.includes(r.id);
    const principal = r.video
      ? `<div class="foto grande"><video src="${esc(r.video)}" controls preload="metadata" playsinline></video></div>`
      : foto(r, 'grande');
    cont.innerHTML = `
      <div class="detalle">
        <div>
          ${principal}
          <h1 style="margin-top:18px">${esc(r.nombre)}</h1>
          <div class="chips"><span>⏱ ${r.tiempo} min</span><span>📊 ${esc(r.dificultad)}</span><a href="buscar.html?categoria=${encodeURIComponent(r.categoria)}">🏷 ${esc(r.categoria)}</a></div>
          ${r.comunidad ? `<p class="autor">👩‍🍳 Receta compartida por <strong>${esc(r.autor)}</strong></p>` : ''}
          <p class="sub">${esc(r.descripcion)}</p>
          <button class="btn btn-dark btn-block" id="fav"></button>
        </div>
        <div>
          <h2>Ingredientes</h2>
          <ul>${r.ingredientes.map((i) => `<li class="ing">${esc(i)}</li>`).join('')}</ul>
          <h2>Pasos</h2>
          <ol class="pasos">${r.pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
        </div>
      </div>`;
    const btn = document.getElementById('fav');
    const pintar = () => {
      btn.textContent = esFav ? '♥ Quitar de favoritos' : '♡ Agregar a favoritos';
    };
    pintar();
    btn.addEventListener('click', async () => {
      await api('/favoritos/' + r.id, esFav ? 'DELETE' : 'POST');
      esFav = !esFav;
      pintar();
    });
  } catch (e) {
    cont.innerHTML = '<p class="vacio">Receta no encontrada.</p>';
  }
})();
