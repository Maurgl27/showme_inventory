import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Receipt,
  Plus,
  Search,
  Download,
  ExternalLink,
  Cloud,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Settings2,
  Upload
} from 'lucide-react';
import type {
  AccountingStatus,
  InventoryItem,
  InvoiceCategory,
  InvoiceRecord
} from '../types';
import { api } from '../api';
import { formatPYG } from '../utils/format';

interface InvoicesViewProps {
  invoices: InvoiceRecord[];
  items: InventoryItem[];
  driveWebhookUrl: string;
  canUpload: boolean;
  canVerify: boolean;
  canDelete: boolean;
  canViewCosts: boolean;
  canManageDrive: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const INVOICE_CATEGORIES: InvoiceCategory[] = [
  'Activo Fijo',
  'Servicio / Flete',
  'Mantenimiento',
  'Consumible / Campo',
  'Suscripción / Software',
  'Otro'
];

export const InvoicesView: React.FC<InvoicesViewProps> = ({
  invoices,
  items,
  driveWebhookUrl,
  canUpload,
  canVerify,
  canDelete,
  canViewCosts,
  canManageDrive,
  onRefresh,
  onNotify
}) => {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create invoice form
  const [showForm, setShowForm] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplierName, setSupplierName] = useState('');
  const [supplierRuc, setSupplierRuc] = useState('');
  const [category, setCategory] = useState<InvoiceCategory>('Activo Fijo');
  const [originalCurrency, setOriginalCurrency] = useState('PYG');
  const [totalPyg, setTotalPyg] = useState(0);
  const [linkedItemId, setLinkedItemId] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Drive configuration panel
  const [showDriveConfig, setShowDriveConfig] = useState(false);
  const [webhookDraft, setWebhookDraft] = useState(driveWebhookUrl);
  const [savingDrive, setSavingDrive] = useState(false);
  const [syncingId, setSyncingId] = useState<number | null>(null);

  // Accountant inline notes
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchSearch =
        !t ||
        inv.invoice_number.toLowerCase().includes(t) ||
        inv.supplier_name.toLowerCase().includes(t) ||
        inv.supplier_ruc.toLowerCase().includes(t) ||
        inv.notes.toLowerCase().includes(t);
      const matchMonth = !monthFilter || inv.invoice_date.startsWith(monthFilter);
      const matchCat = catFilter === 'all' || inv.category === catFilter;
      const matchStatus = statusFilter === 'all' || inv.accounting_status === statusFilter;
      return matchSearch && matchMonth && matchCat && matchStatus;
    });
  }, [invoices, search, monthFilter, catFilter, statusFilter]);

  const totalAmount = useMemo(
    () => filtered.reduce((acc, i) => acc + Number(i.total_pyg || 0), 0),
    [filtered]
  );
  const pendingCount = filtered.filter((i) => i.accounting_status === 'Pendiente').length;
  const verifiedCount = filtered.filter((i) => i.accounting_status === 'Verificada').length;
  const syncedDriveCount = filtered.filter((i) => i.drive_sync_status === 'synced').length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceNumber.trim() || !supplierName.trim()) return;
    setSubmitting(true);
    try {
      const created = await api.createInvoice(
        {
          invoice_number: invoiceNumber,
          invoice_date: invoiceDate,
          supplier_name: supplierName,
          supplier_ruc: supplierRuc,
          category,
          original_currency: originalCurrency,
          total_pyg: totalPyg,
          linked_item_id: linkedItemId || null,
          notes
        },
        file
      );
      setInvoiceNumber('');
      setSupplierName('');
      setSupplierRuc('');
      setTotalPyg(0);
      setLinkedItemId('');
      setNotes('');
      setFile(null);
      setShowForm(false);
      await onRefresh();
      if (created.drive_sync_status === 'synced') {
        onNotify('Factura guardada y respaldada en Google Drive.');
      } else if (created.drive_sync_status === 'error') {
        onNotify(`Factura guardada en Supabase. Error en Drive: ${created.drive_error}`);
      } else {
        onNotify('Factura guardada en Supabase Storage.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al registrar factura');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDriveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDrive(true);
    try {
      await api.saveDriveWebhookUrl(webhookDraft);
      await onRefresh();
      setShowDriveConfig(false);
      onNotify('Conexión con Google Drive guardada.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo guardar URL de Drive');
    } finally {
      setSavingDrive(false);
    }
  };

  const handleRetryDrive = async (inv: InvoiceRecord) => {
    setSyncingId(inv.id);
    try {
      await api.retryInvoiceDriveSync(inv);
      await onRefresh();
      onNotify(`Factura ${inv.invoice_number} respaldada en Google Drive.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al sincronizar con Drive');
    } finally {
      setSyncingId(null);
    }
  };

  const handleUpdateAccounting = async (inv: InvoiceRecord, status: AccountingStatus) => {
    const note = noteDrafts[inv.id] ?? inv.accountant_notes ?? '';
    await api.updateInvoiceAccounting(inv.id, {
      accounting_status: status,
      accountant_notes: note
    });
    await onRefresh();
    onNotify(`Factura ${inv.invoice_number} marcada como ${status}.`);
  };

  const handleDelete = async (inv: InvoiceRecord) => {
    if (!window.confirm(`¿Eliminar la factura ${inv.invoice_number} (${inv.supplier_name})?`)) {
      return;
    }
    await api.deleteInvoice(inv);
    await onRefresh();
    onNotify('Factura eliminada.');
  };

  const handleExportAccountingExcel = () => {
    const rows = filtered.map((inv) => ({
      Fecha: inv.invoice_date,
      'N° Factura': inv.invoice_number,
      Proveedor: inv.supplier_name,
      RUC: inv.supplier_ruc,
      Categoría: inv.category,
      'Moneda Orig.': inv.original_currency,
      'Monto Neto (PYG)': inv.total_pyg,
      'Activo Vinculado': inv.linked_item_id || '',
      'Estado Contable': inv.accounting_status,
      'Nota Contador': inv.accountant_notes || '',
      'Link Google Drive': inv.drive_web_link || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Facturas');
    const suffix = monthFilter || new Date().toISOString().slice(0, 7);
    XLSX.writeFile(wb, `Facturas_SHOWMEWHERE_${suffix}.xlsx`);
    onNotify('Reporte contable Excel descargado.');
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
            Comprobantes
          </span>
          <div className="text-2xl font-bold font-mono mt-1 text-slate-900 dark:text-white">
            {filtered.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {verifiedCount} verificadas · {pendingCount} pendientes
          </div>
        </div>

        {canViewCosts && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
              Total Facturado (PYG)
            </span>
            <div className="text-xl font-bold font-mono mt-1 text-brand-700 dark:text-brand-400">
              {formatPYG(totalAmount)}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Según filtros activos</div>
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
            Respaldo Google Drive
          </span>
          <div className="text-2xl font-bold font-mono mt-1 text-sky-700 dark:text-sky-400">
            {syncedDriveCount} / {filtered.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {driveWebhookUrl ? 'Integración activa' : 'Pendiente de configurar'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-center gap-2">
          {canUpload && (
            <button
              onClick={() => setShowForm((v) => !v)}
              className="w-full py-2 px-3 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              Cargar Factura / Gasto
            </button>
          )}
          <div className="flex gap-2">
            {canViewCosts && (
              <button
                onClick={handleExportAccountingExcel}
                className="flex-1 py-1.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Excel
              </button>
            )}
            {canManageDrive && (
              <button
                onClick={() => {
                  setWebhookDraft(driveWebhookUrl);
                  setShowDriveConfig((v) => !v);
                }}
                className="flex-1 py-1.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1"
              >
                <Settings2 className="w-3.5 h-3.5" /> Drive
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Google Drive Config Panel (Admin) */}
      {showDriveConfig && canManageDrive && (
        <form
          onSubmit={handleSaveDriveUrl}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-sky-200 dark:border-sky-900 p-5 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Cloud className="w-4 h-4 text-sky-600" />
              Conectar Respaldo Automático a Google Drive (maurigimenez00@gmail.com)
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            1. Abrí{' '}
            <a
              href="https://script.google.com"
              target="_blank"
              rel="noreferrer"
              className="text-brand-700 dark:text-brand-400 underline"
            >
              script.google.com
            </a>{' '}
            con tu correo, creá un proyecto nuevo y pegá el código de{' '}
            <code className="font-mono">supabase/GoogleAppsScript_Drive.gs</code>.
            <br />
            2. Tocá <strong>Implementar → Nueva implementación → Aplicación web</strong> (Ejecutar como:{' '}
            <em>Yo</em> · Acceso: <em>Cualquier persona</em>).
            <br />
            3. Pegá la URL generada (<code className="font-mono">.../exec</code>) abajo:
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={webhookDraft}
              onChange={(e) => setWebhookDraft(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="flex-1 px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
            <button
              type="submit"
              disabled={savingDrive}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              {savingDrive ? 'Guardando...' : 'Guardar URL Drive'}
            </button>
          </div>
        </form>
      )}

      {/* Upload Invoice Form */}
      {showForm && canUpload && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Registrar Nueva Factura / Comprobante
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                N° Factura / Comprobante *
              </label>
              <input
                type="text"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="001-001-0001234"
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Fecha *</label>
              <input
                type="date"
                required
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Proveedor *
              </label>
              <input
                type="text"
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Razón social"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                RUC Proveedor
              </label>
              <input
                type="text"
                value={supplierRuc}
                onChange={(e) => setSupplierRuc(e.target.value)}
                placeholder="80000000-0"
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Categoría Contable
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as InvoiceCategory)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                {INVOICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Moneda Orig.
              </label>
              <input
                type="text"
                value={originalCurrency}
                onChange={(e) => setOriginalCurrency(e.target.value)}
                placeholder="PYG o USD (100)"
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Monto Total (PYG)
              </label>
              <input
                type="number"
                min={0}
                value={totalPyg}
                onChange={(e) => setTotalPyg(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Activo vinculado (opcional)
              </label>
              <select
                value={linkedItemId}
                onChange={(e) => setLinkedItemId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <option value="">Gasto general / Sin vincular</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.id} · {i.description.slice(0, 24)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Notas / Concepto
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalle de la compra, servicio, combustible..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Archivo PDF o Foto de Factura
              </label>
              <label
                className={`w-full px-3 py-2 rounded-xl border border-dashed text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition ${
                  file
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                    : 'border-brand-400 dark:border-brand-700 bg-brand-50/40 dark:bg-brand-950/20 text-brand-800 dark:text-brand-300'
                }`}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {file
                    ? `✓ ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`
                    : 'Seleccionar PDF o Imagen...'}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 text-xs text-slate-500"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? 'Subiendo y respaldando...' : 'Guardar Factura'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por N° factura, proveedor o RUC..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          />
        </div>

        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
        />

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
        >
          <option value="all">Todas las categorías</option>
          {INVOICE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
        >
          <option value="all">Todos los estados</option>
          <option value="Pendiente">Pendiente</option>
          <option value="Verificada">Verificada</option>
          <option value="Observada">Observada</option>
        </select>
      </div>

      {/* Invoices List */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center">
          <Receipt className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No hay facturas registradas
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {canUpload
              ? 'Usá "Cargar Factura / Gasto" para subir comprobantes y respaldarlos en Drive.'
              : 'Cuando el equipo cargue comprobantes aparecerán acá para verificación contable.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((inv) => {
            const stBadge =
              inv.accounting_status === 'Verificada'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                : inv.accounting_status === 'Observada'
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                  : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';

            return (
              <div
                key={inv.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60 px-2 py-0.5 rounded-md">
                        {inv.invoice_number}
                      </span>
                      <span className="text-xs font-mono text-slate-400">{inv.invoice_date}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${stBadge}`}>
                        {inv.accounting_status}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {inv.category}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {inv.supplier_name}
                      {inv.supplier_ruc && (
                        <span className="text-xs font-mono font-normal text-slate-400 ml-2">
                          RUC: {inv.supplier_ruc}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      {canViewCosts && (
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {formatPYG(inv.total_pyg)}
                        </span>
                      )}
                      {inv.linked_item_id && (
                        <span className="font-mono text-brand-700 dark:text-brand-400">
                          Activo: {inv.linked_item_id}
                        </span>
                      )}
                      {inv.notes && <span>{inv.notes}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {inv.signed_url && (
                      <a
                        href={inv.signed_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Ver Archivo
                      </a>
                    )}

                    {inv.drive_sync_status === 'synced' && inv.drive_web_link ? (
                      <a
                        href={inv.drive_web_link}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        En Drive
                      </a>
                    ) : (
                      inv.storage_path &&
                      driveWebhookUrl && (
                        <button
                          disabled={syncingId === inv.id}
                          onClick={() => handleRetryDrive(inv)}
                          className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncingId === inv.id ? 'animate-spin' : ''}`} />
                          Enviar a Drive
                        </button>
                      )
                    )}

                    {canDelete && (
                      <button
                        onClick={() => handleDelete(inv)}
                        title="Eliminar factura"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Accountant Review Strip */}
                {(canVerify || inv.accountant_notes) && (
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
                    {canVerify ? (
                      <>
                        <input
                          type="text"
                          value={noteDrafts[inv.id] ?? inv.accountant_notes ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [inv.id]: e.target.value }))
                          }
                          placeholder="Nota contable (opcional: ej. deducible IVA 10%, falta timbrado)..."
                          className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleUpdateAccounting(inv, 'Verificada')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                              inv.accounting_status === 'Verificada'
                                ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/30'
                                : 'border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 text-emerald-700/60 dark:text-emerald-400/60 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 hover:text-emerald-800 dark:hover:text-emerald-300'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" /> Verificada
                          </button>
                          <button
                            onClick={() => handleUpdateAccounting(inv, 'Observada')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                              inv.accounting_status === 'Observada'
                                ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-500/30'
                                : 'border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 text-rose-700/60 dark:text-rose-400/60 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 hover:text-rose-800 dark:hover:text-rose-300'
                            }`}
                          >
                            <AlertCircle className="w-3 h-3" /> Observada
                          </button>
                          <button
                            onClick={() => handleUpdateAccounting(inv, 'Pendiente')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                              inv.accounting_status === 'Pendiente'
                                ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-500/30'
                                : 'border border-slate-200 dark:border-slate-700 bg-transparent text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 hover:text-amber-600 dark:hover:text-amber-300'
                            }`}
                          >
                            <Clock className="w-3 h-3" /> Pendiente
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <strong>Nota contable:</strong> {inv.accountant_notes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
