import nodemailer from 'nodemailer';

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendPasswordResetEmail(to: string, code: string): Promise<void> {
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });

  await transport.sendMail({
    from: process.env.EMAIL_FROM || `Cuentos Sofia <${process.env.SMTP_USER}>`,
    to,
    subject: `${code} es tu código para restablecer la contraseña`,
    text:
      `Tu código es: ${code}\n\n` +
      'Vence en 15 minutos. Si no pediste cambiar tu contraseña, ignora este correo.',
    html:
      '<div style="font-family:sans-serif;max-width:420px;margin:auto;color:#3b2a5c">' +
      '<h2>Restablece tu contraseña</h2><p>Escribe este código en la página:</p>' +
      `<p style="font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p>` +
      '<p>Vence en 15 minutos. Si no pediste cambiar tu contraseña, ignora este correo.</p></div>',
  });
}
