export type MailTemplate =
  | { name: 'verify-email'; code: string; minutes: number }
  | { name: 'reset-password'; code: string; minutes: number }
  | { name: 'two-factor-code'; code: string; minutes: number }
  | { name: 'test-email' }
  | { name: 'link-google'; code: string; minutes: number }
  | { name: 'new-order'; siteName: string; number: number; total: string };

const layout = (appName: string, title: string, body: string) => `
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
  <h2 style="margin:0 0 16px">${appName}</h2>
  <h3 style="margin:0 0 12px">${title}</h3>
  ${body}
  <p style="color:#888;font-size:12px;margin-top:24px">Si no fuiste tu, ignora este mensaje.</p>
</div>`;

/** Escapa un texto que escribio un usuario (nombre del sitio) antes de ponerlo en el HTML del correo. */
const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const codeBlock = (code: string, minutes: number) =>
  `<p>Tu codigo es:</p><p style="font-size:32px;letter-spacing:6px;font-weight:bold">${code}</p>
   <p>Vence en ${minutes} minutos. No lo compartas con nadie.</p>`;

function build(appName: string, title: string, body: string, text: string) {
  return {
    subject: `${title} - ${appName}`,
    html: layout(appName, title, body),
    text: `${title}: ${text}`,
  };
}

/** Devuelve asunto, html y texto plano. Los datos llegan validados desde el service. */
export function renderTemplate(template: MailTemplate, appName: string) {
  switch (template.name) {
    case 'verify-email':
      return build(appName, 'Verifica tu correo', codeBlock(template.code, template.minutes), template.code);
    case 'reset-password':
      return build(appName, 'Restablece tu contrasena', codeBlock(template.code, template.minutes), template.code);
    case 'two-factor-code':
      return build(appName, 'Codigo de verificacion', codeBlock(template.code, template.minutes), template.code);
    case 'test-email':
      return build(appName, 'Correo de prueba', '<p>La configuracion de correo funciona.</p>', 'La configuracion de correo funciona');
    case 'link-google':
      return build(
        appName,
        'Confirma la vinculacion con Google',
        codeBlock(template.code, template.minutes),
        template.code,
      );
    case 'new-order':
      return build(
        appName,
        `Nuevo pedido #${template.number}`,
        `<p>Recibiste un pedido en <strong>${esc(template.siteName)}</strong> por <strong>${esc(template.total)}</strong>.</p>
         <p>Entra a tu panel para aceptarlo o rechazarlo.</p>`,
        `Pedido #${template.number} en ${template.siteName} por ${template.total}. Entra a tu panel para aceptarlo o rechazarlo.`,
      );
  }
}
