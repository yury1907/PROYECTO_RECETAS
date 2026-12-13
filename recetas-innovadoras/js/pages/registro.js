// Registro: crea una cuenta nueva.
const $ = (id) => document.getElementById(id);

$('form-registro').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('msg').className = 'msg error';
  $('msg').textContent = '';
  if ($('password').value !== $('password2').value) {
    $('msg').textContent = 'Las contraseñas no coinciden.';
    return;
  }
  try {
    const u = await api('/registro', 'POST', {
      nombre: $('nombre').value.trim(),
      email: $('email').value.trim(),
      password: $('password').value,
    });
    guardarLS('usuario', u);
    location.href = 'inicio.html';
  } catch (err) {
    $('msg').textContent = err.message;
  }
});
$('btn-google').addEventListener('click', () => iniciarSocial('google', $('msg-social')));
$('btn-apple').addEventListener('click', () => iniciarSocial('apple', $('msg-social')));
