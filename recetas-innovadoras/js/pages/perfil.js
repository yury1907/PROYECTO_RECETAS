// Perfil: datos del usuario, contacto y cierre de sesión.
pintarLayout('perfil');

const u = usuario();
document.getElementById('nombre').textContent = u.nombre;
document.getElementById('correo').textContent = u.email;
document.getElementById('c-nombre').value = u.nombre;
document.getElementById('c-email').value = u.email;
document.getElementById('salir').addEventListener('click', cerrarSesion);

document.getElementById('form-contacto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('msg');
  try {
    await api('/contacto', 'POST', {
      nombre: document.getElementById('c-nombre').value.trim(),
      email: document.getElementById('c-email').value.trim(),
      mensaje: document.getElementById('c-msg').value.trim(),
    });
    msg.className = 'msg ok';
    msg.textContent = '¡Mensaje enviado! Gracias por escribirnos.';
    document.getElementById('c-msg').value = '';
  } catch (err) {
    msg.className = 'msg error';
    msg.textContent = err.message;
  }
});
