const net = require('net');
const tls = require('tls');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { env } = require('../../config/env');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readSmtpResponse(socket) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      // Last line of multi-line SMTP response has a space after the 3-digit code
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        const line = lines[i];
        if (/^\d{3} /.test(line)) {
          cleanup();
          resolve({ code: Number(line.slice(0, 3)), message: buffer.trim() });
          return;
        }
      }
    };
    const onErr = (err) => {
      cleanup();
      reject(err);
    };
    const onClose = () => {
      cleanup();
      reject(new Error('SMTP connection closed unexpectedly.'));
    };
    const cleanup = () => {
      socket.off('data', onData);
      socket.off('error', onErr);
      socket.off('close', onClose);
    };
    socket.on('data', onData);
    socket.on('error', onErr);
    socket.on('close', onClose);
  });
}

async function sendSmtpCommand(socket, command, expectedCodes) {
  if (command !== null) {
    socket.write(`${command}\r\n`);
  }
  const resp = await readSmtpResponse(socket);
  if (!expectedCodes.includes(resp.code)) {
    throw new Error(`SMTP error (${resp.code}): ${resp.message}`);
  }
  return resp;
}

async function sendViaSmtp({ to, subject, html, qrPngBuffer }) {
  const host = env.smtpHost;
  const port = env.smtpPort || 587;
  const secure = env.smtpSecure;

  let socket = await new Promise((resolve, reject) => {
    const conn = secure
      ? tls.connect({ host, port, servername: host }, () => resolve(conn))
      : net.connect({ host, port }, () => resolve(conn));
    conn.setTimeout(15000, () => conn.destroy(new Error('SMTP connection timed out.')));
    conn.once('error', reject);
  });

  try {
    await sendSmtpCommand(socket, null, [220]);
    await sendSmtpCommand(socket, `EHLO localhost`, [250]);

    if (!secure) {
      await sendSmtpCommand(socket, 'STARTTLS', [220]);
      socket = await new Promise((resolve, reject) => {
        const tlsSock = tls.connect({ socket, servername: host }, () => resolve(tlsSock));
        tlsSock.once('error', reject);
      });
      await sendSmtpCommand(socket, `EHLO localhost`, [250]);
    }

    if (env.smtpUser && env.smtpPass) {
      await sendSmtpCommand(socket, 'AUTH LOGIN', [334]);
      await sendSmtpCommand(socket, Buffer.from(env.smtpUser, 'utf8').toString('base64'), [334]);
      await sendSmtpCommand(socket, Buffer.from(env.smtpPass, 'utf8').toString('base64'), [235]);
    }

    const fromAddr = env.smtpFrom || env.smtpUser;
    await sendSmtpCommand(socket, `MAIL FROM:<${fromAddr}>`, [250]);
    await sendSmtpCommand(socket, `RCPT TO:<${to}>`, [250, 251]);
    await sendSmtpCommand(socket, 'DATA', [354]);

    const boundary = `----=_CertVerify_${crypto.randomBytes(12).toString('hex')}`;
    const mimeLines = [
      `From: CertVerify <${fromAddr}>`,
      `To: <${to}>`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/related; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: 7bit',
      '',
      html,
      '',
      `--${boundary}`,
      'Content-Type: image/png; name="biometric-registration-qr.png"',
      'Content-Transfer-Encoding: base64',
      'Content-ID: <biometric-qr>',
      'Content-Disposition: inline; filename="biometric-registration-qr.png"',
      '',
      qrPngBuffer.toString('base64').replace(/(.{76})/g, '$1\r\n'),
      '',
      `--${boundary}--`,
      '.',
    ];

    await sendSmtpCommand(socket, mimeLines.join('\r\n'), [250]);
    await sendSmtpCommand(socket, 'QUIT', [221]).catch(() => {});
  } finally {
    socket.destroy();
  }
}

async function sendBiometricRegistrationEmail({ to, fullName, roleName, registrationUrl }) {
  const qrPngBuffer = await QRCode.toBuffer(registrationUrl, { width: 260, margin: 2 });
  const subject = 'CertVerify — Register Your Face Biometrics';
  const html = `
    <div style="font-family: Arial, sans-serif; color: #0D2B2C; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #D6E5E0; border-radius: 16px;">
      <h2 style="margin-top: 0; color: #0D3B3D;">Welcome to CertVerify, ${escapeHtml(fullName)}</h2>
      <p>Your <strong>${escapeHtml(roleName)}</strong> account has been created by the institution administrator.</p>
      <p>Before logging in, please scan the QR code below with your device camera (or open the registration link) to capture and register your face biometrics:</p>
      <div style="text-align: center; margin: 24px 0;">
        <img src="cid:biometric-qr" alt="Biometric Registration QR Code" width="220" height="220" style="border: 1px solid #D6E5E0; border-radius: 12px; padding: 8px;" />
      </div>
      <p style="font-size: 13px; color: #5F7A78;">
        Or open directly: <a href="${escapeHtml(registrationUrl)}" style="color: #0B7A60;">${escapeHtml(registrationUrl)}</a>
      </p>
      <p style="font-size: 12px; color: #5F7A78;">This registration QR code expires in ${env.biometricTokenExpiryHours} hours and can only be used once.</p>
    </div>
  `;

  if (!env.smtpHost) {
    if (env.nodeEnv !== 'test') {
      console.log(`[EMAIL DEV PREVIEW] To: ${to} | Subject: ${subject} | Biometric Registration URL: ${registrationUrl}`);
    }
    return { sent: false, mode: 'dev_preview', registrationUrl };
  }

  await sendViaSmtp({ to, subject, html, qrPngBuffer });
  return { sent: true, mode: 'smtp', registrationUrl };
}

module.exports = {
  sendBiometricRegistrationEmail,
};
