import type { ItemMovement } from '../types';

export function printMovementActa(movement: ItemMovement) {
  const w = window.open('', '_blank', 'width=820,height=920');
  if (!w) return;

  const accessories = Array.isArray(movement.accessories_checklist)
    ? movement.accessories_checklist
    : [];
  const actaNum = movement.acta_code || `ACTA-${movement.id}`;

  const accessoriesHtml =
    accessories.length > 0
      ? accessories
          .map(
            (a) =>
              `<li style="margin:4px 0;">${a.present ? '☑' : '☐'} ${a.name}</li>`
          )
          .join('')
      : '<li style="color:#64748b;">Sin accesorios adicionales detallados</li>';

  w.document.write(`
    <!doctype html>
    <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>${actaNum} — SHOWMEWHERE E.A.S.</title>
        <style>
          body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; padding: 32px; max-width: 760px; margin: 0 auto; }
          .header { border-bottom: 2px solid #0f766e; padding-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
          .brand { font-size: 18px; font-weight: 700; color: #0f766e; }
          .sub { font-size: 11px; color: #475569; margin-top: 2px; }
          .badge { font-family: monospace; font-size: 13px; font-weight: 700; background: #f0fdfa; color: #0f766e; border: 1px solid #99f6e4; padding: 6px 10px; border-radius: 8px; }
          h2 { font-size: 15px; margin: 22px 0 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; border-left: 3px solid #0f766e; padding-left: 8px; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          td { padding: 8px 10px; border: 1px solid #e2e8f0; }
          td.label { width: 32%; background: #f8fafc; font-weight: 600; color: #334155; }
          ul { list-style: none; padding-left: 4px; font-size: 13px; margin: 8px 0; }
          .clause { margin-top: 18px; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 11px; color: #475569; line-height: 1.5; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 56px; font-size: 12px; text-align: center; }
          .sig-line { border-top: 1px solid #334155; padding-top: 8px; }
          @media print { body { padding: 12px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">SHOWMEWHERE E.A.S. · RUC 80174669-8</div>
            <div class="sub">Acta Digital de Custodia y Movimiento de Activos (ISO/IEC 27001 A.5.9 / A.5.10)</div>
          </div>
          <div class="badge">${actaNum}</div>
        </div>

        <h2>1. Datos del Movimiento</h2>
        <table>
          <tr><td class="label">Tipo de Movimiento</td><td><strong>${movement.movement_kind || 'Asignación'}</strong> (${movement.status_type})</td></tr>
          <tr><td class="label">Fecha</td><td>${movement.movement_date}</td></tr>
          <tr><td class="label">Responsable / Custodio</td><td>${movement.responsible || '—'}</td></tr>
          <tr><td class="label">Ubicación de Entrega (Origen)</td><td>${movement.origin_location || '—'}</td></tr>
          <tr><td class="label">Ubicación de Destino</td><td>${movement.destination_location || '—'}</td></tr>
          <tr><td class="label">Ubicación Actual</td><td><strong>${movement.current_location || movement.location || '—'}</strong></td></tr>
          <tr><td class="label">Estado del Acta</td><td>${movement.acta_signed ? 'Confirmada / Firmada' : 'Pendiente de firma'}</td></tr>
        </table>

        <h2>2. Identificación del Activo</h2>
        <table>
          <tr><td class="label">Código Único</td><td><strong style="font-family:monospace;">${movement.item_id}</strong></td></tr>
          <tr><td class="label">Descripción</td><td>${movement.item_description || '—'}</td></tr>
          <tr><td class="label">Marca / Modelo</td><td>${movement.item_brand_model || 'S/D'}</td></tr>
          <tr><td class="label">N° de Serie</td><td>${movement.item_serial_number || 'S/D'}</td></tr>
          <tr><td class="label">Cantidad</td><td>${movement.quantity} ${movement.item_unit || 'Unid.'}</td></tr>
          <tr><td class="label">Condición Física</td><td>${movement.physical_condition || 'Bueno'}</td></tr>
        </table>

        <h2>3. Checklist de Accesorios y Observaciones</h2>
        <ul>${accessoriesHtml}</ul>
        <p style="font-size:13px; margin-top:8px;"><strong>Observaciones:</strong> ${movement.notes || 'Sin observaciones adicionales.'}</p>

        <div class="clause">
          <strong>Compromiso de Custodia (ISO/IEC 27001):</strong> El responsable declara recibir/entregar el activo y los accesorios indicados en las condiciones descriptas, comprometiéndose a su uso operativo autorizado, resguardo físico y reporte inmediato ante fallas, extravío o incidentes de seguridad.
        </div>

        <div class="signatures">
          <div>
            <div class="sig-line">
              <strong>${movement.responsible || 'Responsable / Custodio'}</strong><br />
              Firma y C.I.
            </div>
          </div>
          <div>
            <div class="sig-line">
              <strong>Administración / Control Patrimonial</strong><br />
              SHOWMEWHERE E.A.S.
            </div>
          </div>
        </div>
        <script>window.onload = () => { window.print(); };</script>
      </body>
    </html>
  `);
  w.document.close();
}
