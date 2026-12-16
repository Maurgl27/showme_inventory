export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { webhookUrl, fileName, mimeType, base64Data, invoiceDate } = body;

    if (
      typeof webhookUrl !== 'string' ||
      !webhookUrl.startsWith('https://script.google.com/macros/s/')
    ) {
      return res.status(400).json({
        ok: false,
        error:
          'URL inválida. Debe comenzar con https://script.google.com/macros/s/ y terminar en /exec'
      });
    }

    if (!base64Data) {
      return res.status(400).json({ ok: false, error: 'Falta el archivo en base64.' });
    }

    const upstream = await fetch(webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        fileName: fileName || `Factura_${Date.now()}.pdf`,
        mimeType: mimeType || 'application/pdf',
        base64Data,
        invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10)
      })
    });

    const rawText = await upstream.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (!parsed) {
      const looksLikeLogin =
        rawText.includes('ServiceLogin') ||
        rawText.includes('accounts.google.com') ||
        rawText.includes('Sign in');
      return res.status(502).json({
        ok: false,
        error: looksLikeLogin
          ? 'Google Apps Script pidió iniciar sesión. En Apps Script → Implementar → Administrar implementaciones, cambiá "Quién tiene acceso" a "Cualquier persona".'
          : `Google Apps Script devolvió una respuesta inesperada (HTTP ${upstream.status}). Verificá la URL /exec.`
      });
    }

    if (!upstream.ok || !parsed.ok) {
      return res.status(502).json({
        ok: false,
        error: parsed.error || `Error en Google Apps Script (HTTP ${upstream.status})`
      });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Error interno conectando con Google Drive'
    });
  }
}
