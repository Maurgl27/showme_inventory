import type { InventoryItem } from '../types';

export function printAuditSheets(params: {
  title: string;
  items: InventoryItem[];
  defaultChecklist: string[];
  auditorName?: string;
}) {
  const w = window.open('', '_blank', 'width=900,height=960');
  if (!w) return;

  const today = new Date().toISOString().slice(0, 10);

  const cardsHtml = params.items
    .map((item) => {
      const hasCustom = Array.isArray(item.audit_checklist) && item.audit_checklist.length > 0;
      const checks = hasCustom ? item.audit_checklist! : params.defaultChecklist;
      const rows = checks
        .map(
          (label, idx) => `
          <tr>
            <td style="width:28px;text-align:center;color:#64748b;">${idx + 1}</td>
            <td>${label}</td>
            <td style="width:44px;text-align:center;">☐</td>
            <td style="width:44px;text-align:center;">☐</td>
            <td style="width:180px;"></td>
          </tr>`
        )
        .join('');

      return `
        <div class="asset-block">
          <div class="asset-head">
            <div>
              <span class="code">${item.id}</span>
              <span class="name">${item.description}</span>
              <span class="badge ${hasCustom ? 'custom' : 'basic'}">
                ${hasCustom ? 'Auditoría Particular' : 'Auditoría Básica'}
              </span>
            </div>
            <div class="meta">
              ${item.brand_model || 'S/D'} · ${item.location_status}${
        item.assigned_to ? ` · Custodio: ${item.assigned_to}` : ''
      }
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Punto de Control / Verificación</th>
                <th>Sí</th>
                <th>No</th>
                <th>Observaciones</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="result-row">
            <span><strong>Resultado final:</strong> &nbsp; ☐ Conforme &nbsp;&nbsp; ☐ Con observaciones &nbsp;&nbsp; ☐ Faltante</span>
            <span>Firma / Iniciales: ________________</span>
          </div>
        </div>
      `;
    })
    .join('');

  w.document.write(`
    <!doctype html>
    <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Hoja de Auditoría — SHOWMEWHERE E.A.S.</title>
        <style>
          body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; padding: 24px; max-width: 860px; margin: 0 auto; }
          .doc-header { border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
          .brand { font-size: 17px; font-weight: 700; color: #0f766e; }
          .sub { font-size: 11px; color: #475569; margin-top: 2px; }
          .meta-box { text-align: right; font-size: 11px; color: #334155; }
          .asset-block { border: 1px solid #cbd5e1; border-radius: 10px; margin-bottom: 16px; overflow: hidden; break-inside: avoid; }
          .asset-head { background: #f8fafc; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
          .code { font-family: monospace; font-weight: 700; font-size: 12px; color: #0f766e; margin-right: 8px; }
          .name { font-weight: 700; font-size: 13px; color: #0f172a; }
          .badge { font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 999px; margin-left: 8px; }
          .badge.custom { background: #ccfbf1; color: #115e59; }
          .badge.basic { background: #e2e8f0; color: #475569; }
          .meta { font-size: 11px; color: #64748b; margin-top: 3px; }
          table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
          th { background: #f1f5f9; text-align: left; padding: 6px 8px; border-bottom: 1px solid #cbd5e1; font-size: 10.5px; text-transform: uppercase; color: #475569; }
          td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
          .result-row { padding: 8px 12px; font-size: 11px; display: flex; justify-content: space-between; background: #fafafa; color: #334155; }
          .footer-sig { margin-top: 28px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; font-size: 12px; text-align: center; break-inside: avoid; }
          .sig-line { border-top: 1px solid #334155; padding-top: 6px; }
          @media print { body { padding: 8px; } }
        </style>
      </head>
      <body>
        <div class="doc-header">
          <div>
            <div class="brand">SHOWMEWHERE E.A.S. · HOJA DE AUDITORÍA DE ACTIVOS</div>
            <div class="sub">${params.title} (ISO 9001:2015 / ISO/IEC 27001:2022)</div>
          </div>
          <div class="meta-box">
            <div><strong>Fecha:</strong> ${today}</div>
            <div><strong>Auditor:</strong> ${params.auditorName || '________________'}</div>
            <div><strong>Total activos:</strong> ${params.items.length}</div>
          </div>
        </div>
        ${cardsHtml}
        <div class="footer-sig">
          <div class="sig-line"><strong>Auditor / Responsable de Control</strong></div>
          <div class="sig-line"><strong>V°B° Dirección / Administración</strong></div>
        </div>
        <script>window.onload = () => { window.print(); };</script>
      </body>
    </html>
  `);
  w.document.close();
}
