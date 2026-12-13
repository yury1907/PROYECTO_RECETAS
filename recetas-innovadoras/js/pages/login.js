// Login: inicio de sesión con correo o Google.
const $ = (id) => document.getElementById(id);
const enMarco = window.self !== window.top; // dentro del mapa (index.html)

// Regreso desde Google: login.html#sesion=... o #error=...
(function () {
  const h = location.hash;
  if (h.startsWith('#sesion=')) {
    try {
      const b64 = h.slice(8).replace(/-/g, '+').replace(/_/g, '/');
      const u = JSON.parse(
        new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))),
      );
      guardarLS('usuario', u);
      history.replaceState(null, '', location.pathname);
      location.href = 'inicio.html';
    } catch (e) {
      $('msg').textContent = 'No se pudo completar el acceso.';
    }
  } else if (h.startsWith('#error=')) {
    $('msg').textContent = decodeURIComponent(h.slice(7));
    history.replaceState(null, '', location.pathname);
  } else if (usuario() && !enMarco) location.href = 'inicio.html';
})();

$('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('msg').textContent = '';
  try {
    const u = await api('/login', 'POST', {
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
