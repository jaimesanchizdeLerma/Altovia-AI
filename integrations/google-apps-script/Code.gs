// Altovia AI showcase — Gmail notification webhook template.
// Store all values in Apps Script > Project Settings > Script Properties:
// HOOK_TOKEN, NOTIFY_TO, SENDER_NAME. Do not paste live values into source control.

function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  const expectedToken = props.getProperty('HOOK_TOKEN') || '';
  const notifyTo = props.getProperty('NOTIFY_TO') || '';
  const senderName = props.getProperty('SENDER_NAME') || 'Altovia AI · Demo';
  const jsonOut = (obj) => ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);

  if (!expectedToken || !notifyTo) return jsonOut({ ok: false, error: 'not_configured' });
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > 24000) return jsonOut({ ok: false, error: 'payload_too_large' });
    const data = JSON.parse(raw || '{}');
    if (typeof data.token !== 'string' || data.token !== expectedToken) {
      return jsonOut({ ok: false, error: 'unauthorized' });
    }

    const subject = String(data.subject || 'Nuevo pedido de demostración').slice(0, 150);
    const html = String(data.body_html || '').slice(0, 20000);
    if (!html) return jsonOut({ ok: false, error: 'empty_body' });
    const replyTo = typeof data.reply_to === 'string' &&
      /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(data.reply_to) ? data.reply_to : undefined;

    GmailApp.sendEmail(notifyTo, subject, 'Notificación HTML de Altovia AI.', {
      htmlBody: html,
      name: senderName.slice(0, 80),
      replyTo: replyTo,
    });
    return jsonOut({ ok: true });
  } catch (error) {
    console.error('gmail_webhook_failed', error && error.name ? error.name : 'Error');
    return jsonOut({ ok: false, error: 'delivery_failed' });
  }
}
