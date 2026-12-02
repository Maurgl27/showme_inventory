import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  FileSpreadsheet,
  Download,
  Upload,
  Printer,
  CheckSquare,
  Square,
  CheckCircle2
} from 'lucide-react';
import type { Category, CategoryStat, InventoryItem } from '../types';
import { exportInventoryToExcel, parseSpreadsheetFile } from '../utils/excel';
import { api } from '../api';
import { formatPYG } from '../utils/format';
import {
  buildQrPayload,
  getSavedCustomUrl,
  getSavedQrMode,
  saveCustomUrl,
  saveQrMode,
  type QrMode
} from '../utils/qr';

interface QrExcelViewProps {
  items: InventoryItem[];
  categories: Category[];
  byCategory: CategoryStat[];
  lanUrl: string;
  preselectedId: string | null;
  onImported: () => void;
  onNotify: (msg: string) => void;
}

export const QrExcelView: React.FC<QrExcelViewProps> = ({
  items,
  categories,
  byCategory,
  lanUrl,
  preselectedId,
  onImported,
  onNotify
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [qrCatFilter, setQrCatFilter] = useState('all');
  const [qrMode, setQrMode] = useState<QrMode>(() => getSavedQrMode());
  const [customUrl, setCustomUrl] = useState<string>(() => getSavedCustomUrl());
  const [qrImages, setQrImages] = useState<Record<string, string>>({});

  // Excel import preview state
  const [importPreview, setImportPreview] = useState<Partial<InventoryItem>[]>([]);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (preselectedId) {
      setSelectedIds([preselectedId]);
    } else if (items.length > 0 && selectedIds.length === 0) {
      setSelectedIds(items.slice(0, 6).map((i) => i.id));
    }
  }, [preselectedId, items.length]);

  const filteredForQr = useMemo(() => {
    if (qrCatFilter === 'all') return items;
    return items.filter((i) => i.category_id === qrCatFilter);
  }, [items, qrCatFilter]);

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.includes(i.id)),
    [items, selectedIds]
  );

  useEffect(() => {
    let cancelled = false;
    async function generateAll() {
      const next: Record<string, string> = {};
      for (const item of selectedItems) {
        const payload = buildQrPayload(item, qrMode, lanUrl, customUrl);
        next[item.id] = await QRCode.toDataURL(payload, {
          width: 160,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' }
        });
      }
      if (!cancelled) setQrImages(next);
    }
    if (selectedItems.length > 0) generateAll();
    else setQrImages({});
    return () => {
      cancelled = true;
    };
  }, [selectedItems, qrMode, lanUrl, customUrl]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllVisible = () => {
    setSelectedIds(filteredForQr.map((i) => i.id));
  };

  const clearSelection = () => setSelectedIds([]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      if (rows.length === 0) {
        onNotify('No se detectaron filas válidas en el archivo.');
        return;
      }
      setImportPreview(rows);
    } catch {
      onNotify('Error al leer el archivo Excel/CSV.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (importPreview.length === 0) return;
    setImporting(true);
    try {
      const res = await api.importItems(importPreview);
      setImportPreview([]);
      onImported();
      onNotify(`Importación completada: ${res.inserted} nuevos y ${res.updated} actualizados.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al importar datos.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Excel Section */}
      <div className="no-print bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Exportar e Importar Excel (.xlsx / .csv)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Mantené sincronizada tu planilla oficial de SHOWMEWHERE E.A.S. con todas sus columnas y resumen por categoría.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => {
                exportInventoryToExcel(items, byCategory);
                onNotify('Archivo Excel (.xlsx) descargado correctamente.');
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition"
            >
              <Download className="w-4 h-4" />
              Exportar a Excel (.xlsx)
            </button>

            <label className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm transition">
              <Upload className="w-4 h-4" />
              Importar Excel / CSV
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {importPreview.length > 0 && (
          <div className="p-4 rounded-2xl bg-brand-50/70 dark:bg-brand-950/30 border border-brand-200 dark:border-brand-900/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-brand-900 dark:text-brand-200">
                Vista previa: {importPreview.length} filas detectadas listas para importar (los códigos existentes se actualizarán)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setImportPreview([])}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmImport}
                  disabled={importing}
                  className="px-4 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {importing ? 'Importando...' : 'Confirmar Importación'}
                </button>
              </div>
            </div>

            <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                  <tr>
                    <th className="py-2 px-3">Código</th>
                    <th className="py-2 px-3">Descripción</th>
                    <th className="py-2 px-3 text-center">Cant.</th>
                    <th className="py-2 px-3 text-right">Total PYG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importPreview.slice(0, 15).map((r, i) => (
                    <tr key={i}>
                      <td className="py-2 px-3 font-mono text-brand-700 dark:text-brand-400">
                        {r.id || '(auto)'}
                      </td>
                      <td className="py-2 px-3 text-slate-800 dark:text-slate-200">{r.description}</td>
                      <td className="py-2 px-3 text-center font-mono">{r.quantity}</td>
                      <td className="py-2 px-3 text-right font-mono">{formatPYG(r.total_cost_pyg)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Printable QR Labels Section */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-5">
        <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Generador de Etiquetas QR Imprimibles
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Elegí qué información guarda el código QR: texto directo offline (sin internet), link por Wi-Fi local o URL online.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={qrCatFilter}
              onChange={(e) => setQrCatFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              onClick={selectAllVisible}
              className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Seleccionar todos
            </button>
            <button
              onClick={clearSelection}
              className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Limpiar
            </button>
            <button
              onClick={() => window.print()}
              disabled={selectedItems.length === 0}
              className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 shadow-sm transition"
            >
              <Printer className="w-4 h-4" />
              Imprimir ({selectedItems.length})
            </button>
          </div>
        </div>

        {/* QR Mode Selector */}
        <div className="no-print p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Contenido del código QR:
            </span>
            <div className="inline-flex flex-wrap p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
              {([
                ['offline', 'Texto Offline (Sin internet)'],
                ['wifi', 'Link Wi-Fi Local'],
                ['custom', 'URL Online']
              ] as const).map(([modeKey, label]) => (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => {
                    setQrMode(modeKey);
                    saveQrMode(modeKey);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    qrMode === modeKey
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {qrMode === 'offline' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Al escanear con cualquier celular (incluso sin señal en campo), muestra directamente la ficha de texto: empresa, RUC, código <span className="font-mono">SW</span>, descripción, marca y estado.
            </p>
          )}

          {qrMode === 'wifi' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Abre la ficha interactiva desde celulares conectados al mismo Wi-Fi de esta PC usando{' '}
              <code className="font-mono text-brand-700 dark:text-brand-400">{lanUrl}</code> (requiere que la app esté abierta en tu PC).
            </p>
          )}

          {qrMode === 'custom' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                Dominio online:
              </span>
              <input
                type="url"
                value={customUrl}
                onChange={(e) => {
                  setCustomUrl(e.target.value);
                  saveCustomUrl(e.target.value);
                }}
                placeholder="https://inventario.showmewhere.com"
                className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-brand-600"
              />
            </div>
          )}
        </div>

        {/* Selector list (hidden on print) */}
        <div className="no-print max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredForQr.map((item) => {
            const checked = selectedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleId(item.id)}
                className="w-full px-3.5 py-2.5 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
              >
                {checked ? (
                  <CheckSquare className="w-4 h-4 text-brand-700 dark:text-brand-400 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                )}
                <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400 w-24 shrink-0">
                  {item.id}
                </span>
                <span className="text-xs text-slate-800 dark:text-slate-200 truncate flex-1">
                  {item.description}
                </span>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  {item.location_status}
                </span>
              </button>
            );
          })}
        </div>

        {/* Printable Label Grid */}
        {selectedItems.length > 0 && (
          <div className="qr-print-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {selectedItems.map((item) => (
              <div
                key={item.id}
                className="qr-label-card p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 flex items-center gap-3.5"
              >
                {qrImages[item.id] ? (
                  <img
                    src={qrImages[item.id]}
                    alt={`QR ${item.id}`}
                    className="w-20 h-20 rounded-lg bg-white p-1 border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                    SHOWMEWHERE E.A.S.
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {item.id}
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 mt-0.5 leading-snug">
                    {item.description}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-1">
                    {item.category_name}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
