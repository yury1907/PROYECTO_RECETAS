// Subida de archivos: lectura multipart y validación de contenido.

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB
const TIPOS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};
/** Lee un archivo subido respetando el tamaño máximo. */
const leerBuffer = (req) =>
  new Promise((ok, no) => {
    const trozos = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > MAX_BYTES + 1e6) {
        req.destroy();
        no(new Error('grande'));
      } else trozos.push(c);
    });
    req.on('end', () => ok(Buffer.concat(trozos)));
    req.on('error', no);
  });
/** Separa los campos y el archivo de un formulario. */
function leerMultipart(buf, tipoContenido) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/.exec(tipoContenido || '');
  if (!m) return null;
  const sep = Buffer.from('--' + (m[1] || m[2]));
  const campos = {};
  let archivo = null;
  let pos = buf.indexOf(sep);
  while (pos !== -1) {
    const sig = buf.indexOf(sep, pos + sep.length);
    if (sig === -1) break;
    const parte = buf.subarray(pos + sep.length + 2, sig - 2);
    const corte = parte.indexOf('\r\n\r\n');
    if (corte !== -1) {
      const cab = parte.subarray(0, corte).toString('utf8');
      const cuerpo = parte.subarray(corte + 4);
      const nombre = (/name="([^"]*)"/.exec(cab) || [])[1];
      const tipo = ((/Content-Type:\s*([^\r\n]+)/i.exec(cab) || [])[1] || '').trim().toLowerCase();
      if (nombre && /filename="/.test(cab)) archivo = { nombre, tipo, datos: cuerpo };
      else if (nombre) campos[nombre] = cuerpo.toString('utf8');
    }
    pos = sig;
  }
  return { campos, archivo };
}
// Comprueba que el contenido real del archivo corresponde al tipo declarado
/** Comprueba que el contenido del archivo coincide con su tipo. */
function firmaOk(tipo, d) {
  const h = d.subarray(0, 16);
  if (tipo === 'image/jpeg') return h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff;
  if (tipo === 'image/png') return h.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (tipo === 'image/gif') return h.subarray(0, 3).toString() === 'GIF';
  if (tipo === 'image/webp')
    return h.subarray(0, 4).toString() === 'RIFF' && h.subarray(8, 12).toString() === 'WEBP';
  if (tipo === 'video/mp4') return h.subarray(4, 8).toString() === 'ftyp';
  if (tipo === 'video/webm') return h.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return false;
}
/** Convierte un texto en una lista, una línea por elemento. */
const lineas = (t, max, largo) =>
  String(t || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max)
    .map((s) => s.slice(0, largo));

module.exports = { MAX_BYTES, TIPOS, leerBuffer, leerMultipart, firmaOk, lineas };
