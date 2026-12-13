# Recetas Innovadoras

Frontend en HTML + CSS + JavaScript y backend en Node.js (sin dependencias). Todo está en una sola carpeta.

## Cómo abrirlo
**Opción A: sin servidor (modo demostración).** Abre `index.html` con doble clic o con *Open with Live Server*.
Las cuentas, favoritos y recetas que publiques se guardan solo en ese navegador. No se envían correos reales.

**Opción B: con el servidor (todo real).** Instala Node.js 18+, abre la terminal en esta carpeta y ejecuta `node server.js`;
luego entra a http://localhost:3000. Cuentas con contraseña cifrada, correo, fotos y videos en `uploads/`.

## Flujo de acceso
1. **Registro** (`registro.html`): nombre, correo y contraseña (mínimo 8 caracteres, con letras y números). Sin cuenta no se entra a la página.
2. **Login** (`login.html`) con correo y contraseña, o con Google/Apple (ver abajo).
3. **¿Olvidaste la contraseña?** (`olvide.html`): se envía un correo con un enlace que vale 1 hora y sirve una sola vez (`restablecer.html`). Al cambiarla se cierran las demás sesiones.
   - Con el servidor y sin configurar correo, el "correo" aparece en la terminal donde corre `node server.js`.
   - Para correo real: copia `.env.example` como `.env` y llena `SMTP_*` (Gmail: contraseña de aplicación, puerto 465).
4. En **Perfil → Cambiar contraseña** lleva al mismo flujo.

## Recetas de la comunidad
En `comunidad.html` cualquier usuario con sesión publica una receta con **nombre, categoría, tiempo, dificultad, ingredientes, pasos y una foto o video** (máx. 50 MB).
La receta aparece en su categoría (por ejemplo Pastas), en Buscar y en la Comunidad; al abrirla se ve cómo se prepara. Solo su autor puede eliminarla.

## Google y Apple
- **Google:** crea credenciales OAuth en Google Cloud Console (tipo "Aplicación web"), agrega como URI de redirección `http://localhost:3000/api/auth/google/callback`
  y pon `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env`. El botón se activa solo. *(Implementado, pero no probado contra Google real.)*
- **Apple:** requiere cuenta Apple Developer de pago, un dominio con HTTPS y una clave `.p8`; no se puede probar en localhost. El botón existe y muestra el aviso; la integración queda pendiente.
- En el prototipo, quien entra con Google queda registrado con su correo verificado por Google (sin contraseña).

## Estructura
- `index.html`: mapa con todas las pantallas. Pantallas: login, registro, olvide, restablecer, inicio, buscar, categorias, receta, favoritas, comunidad, perfil.
- `js/app.js` (código compartido y modo sin servidor) y `js/pages/` (un script por pantalla). `js/data.js` y `data/recetas.json` tienen las recetas base.
- `img/`: fotos de las recetas. Para cambiarlas edita `imagen` en `data/recetas.json` **y** en `js/data.js`.
- `server.js`: arranca el servidor. El código está en `server/` (configuración, datos, seguridad, correo, API, etc.). `data/` y `uploads/` los usa el servidor (no se sirven los de `data/` al navegador).

## API (para replicar en Spring Boot + MySQL)
- Cuentas: `POST /api/registro`, `/api/login`, `/api/logout`, `/api/olvide`, `/api/restablecer`; `GET /api/auth/estado`, `/api/auth/google`.
  Sesión: cabecera `Authorization: Bearer <token>` (en Spring: JWT o sesión con Spring Security; contraseñas con BCrypt).
- Recetas: `GET /api/recetas` (`?q=`, `?categoria=`, `?tiempo=`, `?comunidad=1`), `GET /api/recetas/{id}`, `GET /api/categorias`.
- Comunidad: `POST /api/recetas` (multipart: `titulo`, `categoria`, `tiempo`, `dificultad`, `descripcion`, `ingredientes`, `pasos`, `archivo`), `DELETE /api/recetas/{id}` (solo el autor).
- `GET/POST/DELETE /api/favoritos/{id}` (por usuario) y `POST /api/contacto`.
- En MySQL: tablas `usuario`, `receta` (con `autor_id`, `imagen`/`video`), `ingrediente`, `paso`, `categoria`, `favorito`, `token_recuperacion`.

## Seguridad: lo que ya cubre y lo pendiente
Cubre: contraseñas con scrypt y sal, sesiones por token, límite de intentos, enlaces de recuperación de un solo uso que vencen,
validación del contenido real de los archivos y texto de usuarios escapado en pantalla.
Pendiente: verificar el correo al registrarse, HTTPS en producción, moderación de lo publicado, y que el modo sin servidor es solo demostración
(sus "cuentas" viven en el navegador y no son seguras).
