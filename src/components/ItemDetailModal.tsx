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
  Clock,
  Wrench,
  Shield,
  Plus
} from 'lucide-react';
import type { InventoryItem, ItemDetail, ItemMaintenanceLog } from '../types';
import { api } from '../api';
import { formatFileSize, formatPYG, getStatusBadgeClass } from '../utils/format';
import {
  buildQrPayload,
  getSavedCustomUrl,
  getSavedQrMode,
  saveQrMode,
  type QrMode
} from '../utils/qr';
import { printMovementActa } from '../utils/actaPrint';

interface ItemDetailModalProps {
  itemId: string | null;
  lanUrl: string;
  canViewCosts: boolean;
  canEdit: boolean;
  canMove: boolean;
  onClose: () => void;
  onEdit: (item: InventoryItem) => void;
  onMove: (item: InventoryItem) => void;
  onChanged: () => void;
}

type DetailTab = 'ficha' | 'vida' | 'custodia';

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  itemId,
  lanUrl,
  canViewCosts,
  canEdit,
  canMove,
  onClose,
  onEdit,
  onMove,
  onChanged
}) => {
  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<DetailTab>('ficha');
  const [loading, setLoading] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [qrMode, setQrMode] = useState<QrMode>(() => getSavedQrMode());
  const [uploading, setUploading] = useState(false);
  const [uploadType, setUploadType] = useState<'foto' | 'factura'>('foto');

  // Maintenance form state
  const [showMaintForm, setShowMaintForm] = useState(false);
  const [logType, setLogType] = useState<ItemMaintenanceLog['log_type']>('Preventivo');
  const [performedAt, setPerformedAt] = useState(new Date().toISOString().slice(0, 10));
  const [nextDueAt, setNextDueAt] = useState('');
  const [technician, setTechnician] = useState('');
  const [costPyg, setCostPyg] = useState(0);
  const [batteryCycles, setBatteryCycles] = useState('');
  const [firmwareVersion, setFirmwareVersion] = useState('');
  const [summary, setSummary] = useState('');
  const [savingMaint, setSavingMaint] = useState(false);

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
      setActiveSubTab('ficha');
      setShowMaintForm(false);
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

  const handleAddMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !summary.trim()) return;
    setSavingMaint(true);
    try {
      await api.createMaintenanceLog({
        item_id: detail.id,
        log_type: logType,
        performed_at: performedAt,
        next_due_at: nextDueAt || null,
        technician_provider: technician,
        cost_pyg: costPyg,
        summary,
        battery_cycles: batteryCycles ? Number(batteryCycles) : null,
        firmware_version: firmwareVersion
      });
      setSummary('');
      setTechnician('');
      setCostPyg(0);
      setBatteryCycles('');
      setFirmwareVersion('');
      setNextDueAt('');
      setShowMaintForm(false);
      await loadDetail(detail.id);
      onChanged();
    } finally {
      setSavingMaint(false);
    }
  };

  const handleDeleteMaint = async (logId: number) => {
    if (!detail) return;
    await api.deleteMaintenanceLog(logId);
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
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60 px-2.5 py-0.5 rounded-md">
                {detail?.id || itemId}
              </span>
              {detail && (
                <>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusBadgeClass(
                      detail.location_status,
                      detail.status_color
                    )}`}
                  >
                    {detail.location_status}
                  </span>
                  {detail.data_classification && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      <Shield className="w-3 h-3" /> {detail.data_classification}
                    </span>
                  )}
                </>
              )}
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate mt-1">
              {detail?.description || 'Cargando ficha...'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {detail && (
              <>
                {canMove && (
                  <button
                    onClick={() => {
                      onClose();
                      onMove(detail);
                    }}
                    title="Registrar acta / movimiento"
                    className="p-2 rounded-xl text-slate-500 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-slate-800 transition"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                )}
                {canEdit && (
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
                )}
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

        {/* Sub-tabs */}
        <div className="px-6 pt-2.5 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5 bg-slate-50/70 dark:bg-slate-950/50">
          {([
            ['ficha', 'Ficha y Seguridad ISO'],
            ['vida', `Hoja de Vida Técnica (${detail?.maintenanceLogs?.length ?? 0})`],
            ['custodia', `Custodia y Actas (${detail?.movements?.length ?? 0})`]
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveSubTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubTab === key
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {loading || !detail ? (
            <div className="py-12 text-center text-sm text-slate-400">Cargando información...</div>
          ) : (
            <>
              {activeSubTab === 'ficha' && (
                <>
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
                          Marca / Modelo / Serie
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                          {detail.brand_model || 'S/D'}
                          {detail.serial_number ? ` · S/N: ${detail.serial_number}` : ''}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                          Custodio / Proyecto
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                          {detail.assigned_to || 'Sin asignar'}
                          {detail.area_project ? ` · ${detail.area_project}` : ''}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                          {canViewCosts ? 'Valor Total Neto' : 'Cantidad'}
                        </span>
                        <span className="font-mono font-bold text-brand-700 dark:text-brand-400 mt-0.5 block">
                          {canViewCosts
                            ? formatPYG(detail.total_cost_pyg)
                            : `${detail.quantity} ${detail.unit}`}
                        </span>
                        {canViewCosts && (
                          <span className="text-[11px] text-slate-400">
                            {detail.quantity} {detail.unit}
                          </span>
                        )}
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                          Próximo Mantenimiento
                        </span>
                        <span className="font-mono font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                          {detail.next_maintenance_at || 'No programado'}
                        </span>
                        {detail.inspection_interval_days && (
                          <span className="text-[11px] text-slate-400">
                            Cada {detail.inspection_interval_days} días
                          </span>
                        )}
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                          Seguridad ISO 27001
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 block">
                          Cifrado: {detail.disk_encrypted || 'N/A'}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {detail.last_verified_at
                            ? `Verif.: ${detail.last_verified_at.slice(0, 10)}`
                            : 'Sin verificación física'}
                        </span>
                      </div>
                      <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                          Proveedor y N° Factura ({detail.purchase_date || 'S/D'})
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
                          Guardados de forma privada en Supabase Storage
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
                          const url = att.signed_url || `/uploads/${att.stored_name}`;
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
                </>
              )}

              {activeSubTab === 'vida' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-brand-700 dark:text-brand-400" />
                        Hoja de Vida Técnica (ISO 9001 / 20000-1)
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Registro cronológico de mantenimientos, calibraciones, inspecciones y firmware
                      </p>
                    </div>
                    <button
                      onClick={() => setShowMaintForm((v) => !v)}
                      className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Registrar Mantenimiento
                    </button>
                  </div>

                  {showMaintForm && (
                    <form
                      onSubmit={handleAddMaintenance}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Tipo de intervención
                          </label>
                          <select
                            value={logType}
                            onChange={(e) =>
                              setLogType(e.target.value as ItemMaintenanceLog['log_type'])
                            }
                            className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          >
                            <option value="Preventivo">Preventivo</option>
                            <option value="Inspección">Inspección</option>
                            <option value="Calibración">Calibración</option>
                            <option value="Correctivo">Correctivo</option>
                            <option value="Firmware/Software">Firmware / Software</option>
                            <option value="Limpieza">Limpieza</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Fecha realizada
                          </label>
                          <input
                            type="date"
                            value={performedAt}
                            onChange={(e) => setPerformedAt(e.target.value)}
                            required
                            className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Próximo vencimiento (opcional)
                          </label>
                          <input
                            type="date"
                            value={nextDueAt}
                            onChange={(e) => setNextDueAt(e.target.value)}
                            className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Técnico / Proveedor
                          </label>
                          <input
                            type="text"
                            value={technician}
                            onChange={(e) => setTechnician(e.target.value)}
                            placeholder="Interno o servicio técnico"
                            className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Costo (PYG)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={costPyg}
                            onChange={(e) => setCostPyg(Math.max(0, Number(e.target.value)))}
                            className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Ciclos batería / FW
                          </label>
                          <input
                            type="text"
                            value={firmwareVersion}
                            onChange={(e) => setFirmwareVersion(e.target.value)}
                            placeholder="v1.4 / 12 ciclos"
                            className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          Detalle técnico del trabajo *
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={summary}
                          onChange={(e) => setSummary(e.target.value)}
                          placeholder="Ej: Calibración IMU y brújula, limpieza de sensores multiespectrales..."
                          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowMaintForm(false)}
                          className="px-3 py-1.5 text-xs text-slate-500"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingMaint}
                          className="px-4 py-1.5 rounded-xl bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          {savingMaint ? 'Guardando...' : 'Guardar en Hoja de Vida'}
                        </button>
                      </div>
                    </form>
                  )}

                  {detail.maintenanceLogs.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                      Todavía no hay intervenciones técnicas registradas para este equipo.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {detail.maintenanceLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="px-2 py-0.5 rounded-full font-semibold bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-400">
                                {log.log_type}
                              </span>
                              <span className="font-mono text-slate-500">{log.performed_at}</span>
                              {log.technician_provider && (
                                <span className="text-slate-600 dark:text-slate-300">
                                  · {log.technician_provider}
                                </span>
                              )}
                              {log.cost_pyg > 0 && (
                                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                                  · {formatPYG(log.cost_pyg)}
                                </span>
                              )}
                              {log.firmware_version && (
                                <span className="font-mono text-[11px] text-slate-400">
                                  ({log.firmware_version})
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300">{log.summary}</p>
                            {log.next_due_at && (
                              <p className="text-[11px] font-mono text-slate-400">
                                Próximo programado: {log.next_due_at}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => handleDeleteMaint(log.id)}
                            title="Eliminar registro"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeSubTab === 'custodia' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Historial de Custodia y Actas ({detail.movements.length})
                  </h3>
                  {detail.movements.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Sin movimientos registrados para este activo.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.movements.map((m) => (
                        <div
                          key={m.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full border font-medium ${getStatusBadgeClass(
                                m.status_type
                              )}`}
                            >
                              {m.movement_kind ? `${m.movement_kind} · ` : ''}
                              {m.status_type}
                            </span>
                            <span className="text-slate-700 dark:text-slate-300 font-medium">
                              {m.responsible || 'Sin responsable'}
                            </span>
                            {m.location && <span className="text-slate-400">· {m.location}</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-400 inline-flex items-center gap-1 font-mono">
                              <Clock className="w-3 h-3" /> {m.movement_date}
                            </span>
                            <button
                              onClick={() =>
                                printMovementActa({
                                  ...m,
                                  item_description: detail.description,
                                  item_brand_model: detail.brand_model,
                                  item_serial_number: detail.serial_number,
                                  item_unit: detail.unit
                                })
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold flex items-center gap-1 hover:bg-white dark:hover:bg-slate-800"
                            >
                              <Printer className="w-3 h-3" /> Acta
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
