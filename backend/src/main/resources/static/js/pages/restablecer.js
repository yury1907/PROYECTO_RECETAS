// Restablecer: guarda la nueva contraseña usando el enlace.
const $ = (id) => document.getElementById(id);
const token = new URLSearchParams(location.search).get('token');
if (!token) {
  $('msg').className = 'msg error';
  $('msg').textContent =
    'Este enlace no es válido. Solicita uno nuevo desde "¿Olvidaste la contraseña?".';
  $('guardar').disabled = true;
}

$('form-restablecer').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('msg');
  msg.className = 'msg error';
  msg.textContent = '';
  if ($('password').value !== $('password2').value) {
    msg.textContent = 'Las contraseñas no coinciden.';
    return;
  }
  try {
    await api('/restablecer', 'POST', { token, password: $('password').value });
    msg.className = 'msg ok';
    msg.textContent = '¡Listo! Tu contraseña fue cambiada. Te llevamos a iniciar sesión...';
    $('guardar').disabled = true;
    localStorage.removeItem('usuario');
    setTimeout(() => {
      location.href = 'login.html';
    }, 2200);
  } catch (err) {
    msg.textContent = err.message;
  }
});
