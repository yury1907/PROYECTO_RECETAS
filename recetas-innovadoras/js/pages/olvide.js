// Olvidé la contraseña: pide el enlace de recuperación.
const $ = (id) => document.getElementById(id);

$('form-olvide').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('msg');
  msg.className = 'msg';
  msg.textContent = '';
  $('demo').hidden = true;
  $('enviar').disabled = true;
  try {
    const r = await api('/olvide', 'POST', { email: $('email').value.trim() });
    msg.className = 'msg ok';
    msg.textContent =
      'Si ese correo está registrado, te enviamos un enlace para crear una nueva contraseña. Revisa tu bandeja de entrada y el spam. El enlace vale 1 hora.';
    if (r.demo) {
      // modo demostración (sin servidor de correo)
      $('demo').hidden = false;
      $('demo').innerHTML =
        `<strong>Modo demostración:</strong> sin servidor no se pueden enviar correos reales. Este es el enlace que llegaría a tu correo: <a href="${esc(r.enlace)}">Crear nueva contraseña</a>`;
    }
  } catch (err) {
    msg.className = 'msg error';
    msg.textContent = err.message;
  }
  $('enviar').disabled = false;
});
