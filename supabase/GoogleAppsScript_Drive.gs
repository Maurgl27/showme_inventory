/**
 * SHOWMEWHERE E.A.S. — Respaldo Automático de Facturas a Google Drive
 *
 * Cómo activarlo en 2 minutos (en tu cuenta maurigimenez00@gmail.com):
 * 1. Entrá a https://script.google.com y tocá "Nuevo proyecto".
 * 2. Borrá el contenido inicial y pegá TODO este archivo.
 * 3. Tocá "Implementar" -> "Nueva implementación" -> Tipo: "Aplicación web".
 *    - Ejecutar como: "Yo (maurigimenez00@gmail.com)"
 *    - Quién tiene acceso: "Cualquier persona"
 * 4. Autorizá los permisos de Google Drive cuando te lo pida.
 * 5. Copiá la URL de la Aplicación web (https://script.google.com/macros/s/.../exec)
 *    y pegala en la app: Facturas y Comprobantes -> Configurar Google Drive.
 */

var ROOT_FOLDER_NAME = 'SHOWMEWHERE_Facturas';

function getOrCreateFolder(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var fileName = payload.fileName || ('Factura_' + Date.now() + '.pdf');
    var mimeType = payload.mimeType || 'application/pdf';
    var base64Data = payload.base64Data || '';
    var invoiceDate = payload.invoiceDate || new Date().toISOString().slice(0, 10);

    if (!base64Data) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Falta base64Data' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var parts = invoiceDate.split('-');
    var year = parts[0] || String(new Date().getFullYear());
    var month = parts[1] || '01';

    var rootFolder = getOrCreateFolder(DriveApp.getRootFolder(), ROOT_FOLDER_NAME);
    var yearFolder = getOrCreateFolder(rootFolder, year);
    var monthFolder = getOrCreateFolder(yearFolder, year + '-' + month);

    var decoded = Utilities.base64Decode(base64Data);
    var blob = Utilities.newBlob(decoded, mimeType, fileName);
    var file = monthFolder.createFile(blob);

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        fileId: file.getId(),
        webViewLink: file.getUrl(),
        folderPath: ROOT_FOLDER_NAME + '/' + year + '/' + year + '-' + month
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
