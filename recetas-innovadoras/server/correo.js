// Cliente SMTP mínimo. Variables: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
// SMTP_FROM, SMTP_MODO (ssl | starttls | none)
const crypto = require('crypto');
const net = require('net');
const tls = require('tls');

/** Lee las respuestas del servidor de correo. */
function crearLector(sock) {
  let buf = '',
    pend = null,
    error = null;
  const cola = [];
  const emitir = () => {
    let m;
    while ((m = /^(?:\d{3}-[^\r\n]*\r\n)*\d{3}[ ][^\r\n]*\r\n/.exec(buf))) {
      buf = buf.slice(m[0].length);
      const r = { codigo: Number(m[0].slice(0, 3)), texto: m[0] };
      if (pend) {
        const p = pend;
        pend = null;
        p.ok(r);
      } else cola.push(r);
    }
  };
  sock.on('data', (d) => {
    buf += d.toString('utf8');
    emitir();
  });
  sock.on('error', (e) => {
    error = e;
    if (pend) {
      pend.no(e);
      pend = null;
    }
  });
  sock.on('close', () => {
    if (pend) {
      pend.no(new Error('SMTP: conexión cerrada'));
      pend = null;
    }
  });
  return {
    siguiente() {
      if (cola.length) return Promise.resolve(cola.shift());
      if (error) return Promise.reject(error);
      return new Promise((ok, no) => {
        pend = { ok, no };
      });
    },
  };
}

/** Envía un correo usando el protocolo SMTP. */
async function enviarSMTP(cfg, { para, asunto, texto }) {
  const verificar = process.env.SMTP_VERIFICAR_CERT !== '0';
  let sock = await new Promise((ok, no) => {
    const s =
      cfg.modo === 'ssl'
        ? tls.connect(
            { host: cfg.host, port: cfg.port, servername: cfg.host, rejectUnauthorized: verificar },
            () => ok(s),
          )
        : net.connect(cfg.port, cfg.host, () => ok(s));
    s.once('error', no);
    s.setTimeout(20000, () => s.destroy(new Error('SMTP: tiempo agotado')));
  });
  let lector = crearLector(sock);
  const cmd = async (linea, esperados) => {
    if (linea !== null) sock.write(linea + '\r\n');
    const r = await lector.siguiente();
    if (!esperados.includes(r.codigo)) throw new Error(`SMTP ${r.codigo}: ${r.texto.trim()}`);
    return r;
  };
  try {
    await cmd(null, [220]);
    await cmd('EHLO localhost', [250]);
    if (cfg.modo === 'starttls') {
      await cmd('STARTTLS', [220]);
      sock.removeAllListeners('data');
      sock = await new Promise((ok, no) => {
        const s = tls.connect(
          { socket: sock, servername: cfg.host, rejectUnauthorized: verificar },
          () => ok(s),
        );
        s.once('error', no);
      });
      lector = crearLector(sock);
      await cmd('EHLO localhost', [250]);
    }
    if (cfg.user) {
      await cmd('AUTH LOGIN', [334]);
      await cmd(Buffer.from(cfg.user).toString('base64'), [334]);
      await cmd(Buffer.from(cfg.pass || '').toString('base64'), [235]);
    }
    const desde = (/<([^>]+)>/.exec(cfg.from) || [null, cfg.from])[1];
    await cmd(`MAIL FROM:<${desde}>`, [250]);
    await cmd(`RCPT TO:<${para}>`, [250, 251]);
    await cmd('DATA', [354]);
    const cuerpo = Buffer.from(texto, 'utf8')
      .toString('base64')
      .replace(/(.{76})/g, '$1\r\n');
    const msg = [
      `From: ${cfg.from}`,
      `To: ${para}`,
      `Subject: =?UTF-8?B?${Buffer.from(asunto).toString('base64')}?=`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${crypto.randomUUID()}@recetas-innovadoras>`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: base64',
      '',
      cuerpo,
    ].join('\r\n');
    await cmd(msg + '\r\n.', [250]);
    sock.write('QUIT\r\n');
  } finally {
    sock.end();
  }
}

/** Envía el correo; sin SMTP configurado lo muestra en la terminal. */
async function enviarCorreo(datos) {
  const puerto = Number(process.env.SMTP_PORT) || 465;
  const cfg = {
    host: process.env.SMTP_HOST,
    port: puerto,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    modo: process.env.SMTP_MODO || (puerto === 465 ? 'ssl' : puerto === 587 ? 'starttls' : 'none'),
  };
  if (!cfg.host) {
    // modo desarrollo: el "correo" se muestra en la terminal del servidor
    const linea = `\n--- CORREO (SMTP no configurado, modo desarrollo) ---\nPara: ${datos.para}\nAsunto: ${datos.asunto}\n\n${datos.texto}\n-----------------------------------------------------\n`;
    console.log(linea);
    return;
  }
  await enviarSMTP(cfg, datos);
}

module.exports = { enviarCorreo };
