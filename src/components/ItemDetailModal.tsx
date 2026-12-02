import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Upload,
  FileText,
  Image as ImageIcon,
  Trash2,
  ExternalLink,
  Printer,
  Pencil,
  ArrowLeftRight,
  Clock
} from 'lucide-react';
import type { InventoryItem, ItemDetail } from '../types';
import { api } from '../api';
import { formatFileSize, formatPYG, getStatusBadgeClass } from '../utils/format';
import {
  buildQrPayload,
  getSavedCustomUrl,
  getSavedQrMode,
  saveQrMode,
  type QrMode
} from '../utils/qr';

interface ItemDetailModalProps {
  itemId: string | null;
  lanUrl: string;
  onClose: () => void;
  onEdit: (item: InventoryItem) => void;
  onMove: (item: InventoryItem) => void;
  onChanged: () => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  itemId,
  lanUrl,
  onClose,
  onEdit,
  onMove,
  onChanged
}) => {
  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [qrMode, setQrMode] = useState<QrMode>(() => getSavedQrMode());
  const [uploading, setUploading] = useState(false);
  const [uploadType, setUploadType] = useState<'foto' | 'factura'>('foto');

  const regenerateQr = async (data: ItemDetail, mode: QrMode) => {
    const payload = buildQrPayload(data, mode, lanUrl, getSavedCustomUrl());
    const qr = await QRCode.toDataURL(payload, {
      width: 180,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' }
    });
    setQrUrl(qr);
  };

  const loadDetail = async (id: string) => {
    setLoading(true);
    try {
      const data = await api.getItemDetail(id);
      setDetail(data);
      const currentMode = getSavedQrMode();
      setQrMode(currentMode);
      await regenerateQr(data, currentMode);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (itemId) {
      loadDetail(itemId);
    } else {
      setDetail(null);
      setQrUrl('');
    }
  }, [itemId]);

  useEffect(() => {
    if (!itemId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [itemId, onClose]);

  if (!itemId) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !detail) return;
    setUploading(true);
    try {
      await api.uploadAttachment(detail.id, file, uploadType);
      await loadDetail(detail.id);
      onChanged();
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteAttachment = async (attId: number) => {
    if (!detail) return;
    await api.deleteAttachment(attId);
    await loadDetail(detail.id);
    onChanged();
  };

  const handlePrintSingleLabel = () => {
    if (!detail || !qrUrl) return;
    const w = window.open('', '_blank', 'width=420,height=320');
    if (!w) return;
    w.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Etiqueta ${detail.id}</title>
          <style>
            body { font-family: system-ui, sans-serif; display:flex; align-items:center; justify-content:center; padding:24px; margin:0; }
            .card { border:1.5px solid #0f172a; border-radius:12px; padding:16px; display:flex; gap:16px; align-items:center; width:340px; }
            .meta { flex:1; min-width:0; }
            .brand { font-size:10px; font-weight:700; letter-spacing:0.08em; color:#0f766e; text-transform:uppercase; }
            .code { font-family:monospace; font-size:18px; font-weight:700; margin:4px 0; color:#0f172a; }
            .desc { font-size:12px; color:#334155; line-height:1.3; }
            .cat { font-size:10px; color:#64748b; margin-top:6px; }
            img { width:104px; height:104px; }
          </style>
        </head>
        <body>
          <div class="card">
            <img src="${qrUrl}" alt="QR" />
            <div class="meta">
              <div class="brand">SHOWMEWHERE E.A.S.</div>
              <div class="code">${detail.id}</div>
              <div class="desc">${detail.description}</div>
              <div class="cat">${detail.category_name}</div>
            </div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    w.document.close();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60 px-2.5 py-0.5 rounded-md">
                {detail?.id || itemId}
              </span>
              {detail && (
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusBadgeClass(
                    detail.location_status
                  )}`}
                >
                  {detail.location_status}
                </span>
              )}
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate mt-1">
              {detail?.description || 'Cargando ficha...'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {detail && (
              <>
                <button
                  onClick={() => {
                    onClose();
                    onMove(detail);
                  }}
                  title="Registrar movimiento"
                  className="p-2 rounded-xl text-slate-500 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-slate-800 transition"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onEdit(detail);
                  }}
                  title="Editar activo"
                  className="p-2 rounded-xl text-slate-500 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-slate-800 transition"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {loading || !detail ? (
            <div className="py-12 text-center text-sm text-slate-400">Cargando información...</div>
          ) : (
            <>
              {/* Top Info + QR */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-2 grid grid-cols-2 gap-3 text-sm">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Categoría
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {detail.category_name}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Subcategoría
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {detail.subcategory || '—'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Marca / Modelo
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {detail.brand_model || 'S/D'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Cantidad y Unidad
                    </span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {detail.quantity} {detail.unit}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Valor Total Neto
                    </span>
                    <span className="font-mono font-bold text-brand-700 dark:text-brand-400 mt-0.5 block">
                      {formatPYG(detail.total_cost_pyg)}
                    </span>
                    {detail.original_currency !== 'PYG' && (
                      <span className="text-[11px] font-mono text-slate-400">
                        Orig: {detail.original_currency}
                      </span>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Fecha Compra
                    </span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {detail.purchase_date || 'S/D'}
                    </span>
                  </div>
                  <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Proveedor y N° Factura
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {detail.supplier_invoice || 'Sin comprobante'}
                    </span>
                  </div>
                </div>

                {/* QR Box */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between text-center gap-2">
                  <div className="w-full space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                      Etiqueta QR del Activo
                    </span>
                    <select
                      value={qrMode}
                      onChange={async (e) => {
                        const nextMode = e.target.value as QrMode;
                        setQrMode(nextMode);
                        saveQrMode(nextMode);
                        if (detail) await regenerateQr(detail, nextMode);
                      }}
                      className="w-full px-2 py-1 text-[11px] rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <option value="offline">Texto Offline (sin internet)</option>
                      <option value="wifi">Link Wi-Fi local</option>
                      <option value="custom">URL online personalizada</option>
                    </select>
                  </div>
                  {qrUrl && (
                    <img
                      src={qrUrl}
                      alt={`QR ${detail.id}`}
                      className="w-36 h-36 rounded-xl bg-white p-2 border border-slate-200"
                    />
                  )}
                  <button
                    onClick={handlePrintSingleLabel}
                    className="w-full py-2 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir Etiqueta
                  </button>
                </div>
              </div>

              {/* Attachments Section */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Fotos del Equipo y Comprobantes / Facturas
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Guardados localmente en <code className="font-mono">data/uploads/</code>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={uploadType}
                      onChange={(e) => setUploadType(e.target.value as 'foto' | 'factura')}
                      className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <option value="foto">Tipo: Foto</option>
                      <option value="factura">Tipo: Factura / PDF</option>
                    </select>
                    <label className="px-3.5 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? 'Subiendo...' : 'Adjuntar archivo'}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={handleUpload}
                        disabled={uploading}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {detail.attachments.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                    Todavía no hay fotos ni comprobantes adjuntos a este activo.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detail.attachments.map((att) => {
                      const isImg = att.mime_type.startsWith('image/');
                      const url = `/uploads/${att.stored_name}`;
                      return (
                        <div
                          key={att.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3"
                        >
                          {isImg ? (
                            <img
                              src={url}
                              alt={att.file_name}
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-400 flex items-center justify-center shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              {att.file_name}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                              <span className="inline-flex items-center gap-1 capitalize">
                                {att.attachment_type === 'foto' ? (
                                  <ImageIcon className="w-3 h-3" />
                                ) : (
                                  <FileText className="w-3 h-3" />
                                )}
                                {att.attachment_type}
                              </span>
                              <span>•</span>
                              <span>{formatFileSize(att.file_size)}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              title="Abrir archivo"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-white dark:hover:bg-slate-800 transition"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                            <button
                              onClick={() => handleDeleteAttachment(att.id)}
                              title="Eliminar adjunto"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-800 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Movements History */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Historial de Movimientos y Estados ({detail.movements.length})
                </h3>
                {detail.movements.length === 0 ? (
                  <p className="text-xs text-slate-400">Sin movimientos registrados para este activo.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.movements.map((m) => (
                      <div
                        key={m.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${getStatusBadgeClass(
                              m.status_type
                            )}`}
                          >
                            {m.status_type}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            {m.responsible || 'Sin responsable'}
                          </span>
                          {m.location && <span className="text-slate-400">· {m.location}</span>}
                        </div>
                        <span className="text-slate-400 inline-flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3" /> {m.movement_date}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
