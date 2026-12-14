import * as XLSX from 'xlsx';
import type { CategoryStat, InventoryItem } from '../types';

export function exportInventoryToExcel(items: InventoryItem[], byCategory: CategoryStat[]) {
  const wb = XLSX.utils.book_new();

  const headerRows = [
    ['SHOWMEWHERE E.A.S. (RUC: 80174669-8) — INVENTARIO GENERAL DE ACTIVOS, EQUIPOS E INSUMOS'],
    ['Gestión de Proyectos de Carbono, Monitoreo Ambiental, Fotogrametría e Infraestructura Operativa'],
    [],
    [
      'ID General',
      'ID Cat.',
      'Categoría',
      'Subcategoría / Tipo',
      'Descripción del Artículo / Activo',
      'Marca / Modelo / Código',
      'Cant.',
      'Unidad',
      'Moneda Orig.',
      'Costo Unitario Neto (PYG)',
      'Costo Total Neto (PYG)',
      'Proveedor y N° Factura',
      'Fecha Compra',
      'Estado / Ubicación',
      'N° de Serie',
      'Responsable Actual',
      'Clasificación ISO 27001',
      'Próximo Mantenimiento'
    ]
  ];

  const dataRows = items.map((item) => [
    item.id,
    item.category_id,
    item.category_name,
    item.subcategory,
    item.description,
    item.brand_model,
    item.quantity,
    item.unit,
    item.original_currency,
    item.unit_cost_pyg,
    item.total_cost_pyg,
    item.supplier_invoice,
    item.purchase_date,
    item.location_status,
    item.serial_number || '',
    item.assigned_to || '',
    item.data_classification || 'Interno',
    item.next_maintenance_at || ''
  ]);

  const totalUnits = items.reduce((a, b) => a + Number(b.quantity || 0), 0);
  const totalUnitCost = items.reduce((a, b) => a + Number(b.unit_cost_pyg || 0), 0);
  const totalCost = items.reduce((a, b) => a + Number(b.total_cost_pyg || 0), 0);

  const footerRow = [
    '',
    '',
    '',
    'TOTAL VALORIZADO EN INVENTARIO (PYG)',
    '',
    '',
    totalUnits,
    '',
    '',
    totalUnitCost,
    totalCost,
    '',
    '',
    ''
  ];

  const wsItems = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows, footerRow]);
  wsItems['!cols'] = [
    { wch: 13 },
    { wch: 8 },
    { wch: 36 },
    { wch: 26 },
    { wch: 48 },
    { wch: 26 },
    { wch: 7 },
    { wch: 8 },
    { wch: 16 },
    { wch: 22 },
    { wch: 22 },
    { wch: 38 },
    { wch: 13 },
    { wch: 24 }
  ];
  XLSX.utils.book_append_sheet(wb, wsItems, 'Inventario Activos y Equipos');

  const summaryRows = [
    ['SHOWMEWHERE E.A.S. — RESUMEN EJECUTIVO DE INVENTARIO E INVERSIONES'],
    ['Valorización por Categoría'],
    [],
    ['Categoría de Inventario', 'Tipos de Ítems', 'Unidades Totales', 'Inversión Total (PYG)', '% del Inventario'],
    ...byCategory.map((c) => [
      c.category_name,
      c.item_types,
      c.total_units,
      c.total_value_pyg,
      Number((c.percentage * 100).toFixed(2))
    ]),
    ['TOTAL INVENTARIO ACTIVO', items.length, totalUnits, totalCost, 100]
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 42 }, { wch: 16 }, { wch: 18 }, { wch: 24 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen por Categoría');

  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Inventario_SHOWMEWHERE_${dateStr}.xlsx`);
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val ?? '')
    .replace(/[^\d.,-]/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export async function parseSpreadsheetFile(file: File): Promise<Partial<InventoryItem>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  // Find header row containing "ID General" or "Descripción"
  let headerIdx = matrix.findIndex((row) =>
    row.some((cell) => {
      const s = String(cell).toLowerCase();
      return s.includes('id general') || s.includes('descripción del artículo') || s.includes('descripcion');
    })
  );
  if (headerIdx < 0) headerIdx = 0;

  const headers = matrix[headerIdx].map((h) => String(h).toLowerCase().trim());

  const findCol = (keywords: string[], fallback: number) => {
    const idx = headers.findIndex((h) => keywords.some((k) => h.includes(k)));
    return idx >= 0 ? idx : fallback;
  };

  const colId = findCol(['id general', 'código', 'codigo', 'id'], 0);
  const colCatId = findCol(['id cat'], 1);
  const colCatName = findCol(['categoría', 'categoria'], 2);
  const colSubcat = findCol(['subcategoría', 'subcategoria', 'tipo'], 3);
  const colDesc = findCol(['descripción', 'descripcion', 'artículo', 'articulo', 'nombre'], 4);
  const colBrand = findCol(['marca', 'modelo'], 5);
  const colQty = findCol(['cant'], 6);
  const colUnit = findCol(['unidad'], 7);
  const colCurrency = findCol(['moneda'], 8);
  const colUnitCost = findCol(['costo unitario', 'precio unitario'], 9);
  const colTotalCost = findCol(['costo total', 'total neto'], 10);
  const colSupplier = findCol(['proveedor', 'factura'], 11);
  const colDate = findCol(['fecha'], 12);
  const colStatus = findCol(['estado', 'ubicación', 'ubicacion'], 13);

  const parsed: Partial<InventoryItem>[] = [];

  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.length === 0) continue;

    const rawId = String(row[colId] ?? '').trim();
    const rawDesc = String(row[colDesc] ?? '').trim();
    const rawSubcat = String(row[colSubcat] ?? '').trim();

    if (!rawDesc || rawDesc.toUpperCase().includes('TOTAL VALORIZADO') || rawSubcat.toUpperCase().includes('TOTAL VALORIZADO')) {
      continue;
    }
    if (rawId.toUpperCase().includes('SHOWMEWHERE') || rawDesc.toUpperCase().includes('RESUMEN EJECUTIVO')) {
      break;
    }

    const catName = String(row[colCatName] ?? '').trim();
    let catId = String(row[colCatId] ?? '').trim();
    if (!catId && catName) {
      const m = catName.match(/^(\d+)/);
      catId = m ? m[1].padStart(2, '0') : '01';
    }
    if (!catId) catId = '01';

    const quantity = Math.max(1, Math.round(parseNumber(row[colQty] || 1)));
    const unitCost = Math.max(0, Math.round(parseNumber(row[colUnitCost])));
    const rawTotal = parseNumber(row[colTotalCost]);
    const totalCost = rawTotal > 0 ? Math.round(rawTotal) : quantity * unitCost;

    parsed.push({
      id: rawId || undefined,
      category_id: catId.padStart(2, '0'),
      category_name: catName || undefined,
      subcategory: rawSubcat,
      description: rawDesc,
      brand_model: String(row[colBrand] ?? 'S/D').trim() || 'S/D',
      quantity,
      unit: String(row[colUnit] ?? 'Unid.').trim() || 'Unid.',
      original_currency: String(row[colCurrency] ?? 'PYG').trim() || 'PYG',
      unit_cost_pyg: unitCost,
      total_cost_pyg: totalCost,
      supplier_invoice: String(row[colSupplier] ?? '').trim(),
      purchase_date: String(row[colDate] ?? '').trim(),
      location_status: String(row[colStatus] ?? 'Operativo - Campo').trim() || 'Operativo - Campo'
    });
  }

  return parsed;
}
