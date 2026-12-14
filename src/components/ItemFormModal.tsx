import React, { useEffect, useState } from 'react';
import { X, Save, Sparkles, Package, UserCheck, Wrench, ShieldAlert, Plus, Trash2 } from 'lucide-react';
import type {
  AuditTemplate,
  Category,
  DataClassification,
  DiskEncryptedOption,
  InventoryItem,
  StatusColor
} from '../types';
import { api } from '../api';
import {
  formatPYG,
  getStatusBadgeClass,
  PRESET_LOCATIONS,
  PRESET_STATUSES,
  STATUS_COLOR_OPTIONS
} from '../utils/format';

interface ItemFormModalProps {
  isOpen: boolean;
  categories: Category[];
  auditTemplates: AuditTemplate[];
  editingItem: InventoryItem | null;
  onClose: () => void;
  onSaved: () => void;
}

type FormSection = 'general' | 'custody' | 'maintenance' | 'security';

function addDaysIso(baseDate: string, days: number): string {
  const d = new Date(`${baseDate.slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  isOpen,
  categories,
  auditTemplates,
  editingItem,
  onClose,
  onSaved
}) => {
  const [section, setSection] = useState<FormSection>('general');

  // Block 1: Identification & Value
  const [id, setId] = useState('');
  const [categoryId, setCategoryId] = useState('01');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('Unid.');
  const [originalCurrency, setOriginalCurrency] = useState('PYG');
  const [unitCostPyg, setUnitCostPyg] = useState(0);
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));

  // Block 2: Custody
  const [locationStatus, setLocationStatus] = useState('Operativo - Campo');
  const [statusColor, setStatusColor] = useState<StatusColor>('auto');
  const [assignedTo, setAssignedTo] = useState('');
  const [areaProject, setAreaProject] = useState('');
  const [notes, setNotes] = useState('');

  // Block 3: Maintenance & Calibration
  const [warrantyExpiresAt, setWarrantyExpiresAt] = useState('');
  const [inspectionIntervalDays, setInspectionIntervalDays] = useState<string>('');
  const [lastMaintenanceAt, setLastMaintenanceAt] = useState('');
  const [nextMaintenanceAt, setNextMaintenanceAt] = useState('');
  const [requiresCalibration, setRequiresCalibration] = useState(false);
  const [calibrationIntervalDays, setCalibrationIntervalDays] = useState<string>('');
  const [nextCalibrationAt, setNextCalibrationAt] = useState('');
  const [auditChecklist, setAuditChecklist] = useState<string[]>([]);
  const [newCheckItem, setNewCheckItem] = useState('');

  // Block 4: Security & Disposal (ISO 27001)
  const [dataClassification, setDataClassification] = useState<DataClassification>('Interno');
  const [diskEncrypted, setDiskEncrypted] = useState<DiskEncryptedOption>('N/A');
  const [disposalDate, setDisposalDate] = useState('');
  const [disposalReason, setDisposalReason] = useState('');
  const [secureWipeVerified, setSecureWipeVerified] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSection('general');
    setError('');
    if (editingItem) {
      setId(editingItem.id);
      setCategoryId(editingItem.category_id);
      setSubcategory(editingItem.subcategory);
      setDescription(editingItem.description);
      setBrandModel(editingItem.brand_model);
      setSerialNumber(editingItem.serial_number || '');
      setQuantity(editingItem.quantity);
      setUnit(editingItem.unit);
      setOriginalCurrency(editingItem.original_currency);
      setUnitCostPyg(editingItem.unit_cost_pyg);
      setSupplierInvoice(editingItem.supplier_invoice);
      setPurchaseDate(editingItem.purchase_date);
      setLocationStatus(editingItem.location_status);
      setStatusColor(editingItem.status_color || 'auto');
      setAssignedTo(editingItem.assigned_to || '');
      setAreaProject(editingItem.area_project || '');
      setNotes(editingItem.notes || '');
      setWarrantyExpiresAt(editingItem.warranty_expires_at || '');
      setInspectionIntervalDays(
        editingItem.inspection_interval_days ? String(editingItem.inspection_interval_days) : ''
      );
      setLastMaintenanceAt(editingItem.last_maintenance_at || '');
      setNextMaintenanceAt(editingItem.next_maintenance_at || '');
      setRequiresCalibration(Boolean(editingItem.requires_calibration));
      setCalibrationIntervalDays(
        editingItem.calibration_interval_days ? String(editingItem.calibration_interval_days) : ''
      );
      setNextCalibrationAt(editingItem.next_calibration_at || '');
      setAuditChecklist(Array.isArray(editingItem.audit_checklist) ? editingItem.audit_checklist : []);
      setNewCheckItem('');
      setDataClassification(editingItem.data_classification || 'Interno');
      setDiskEncrypted(editingItem.disk_encrypted || 'N/A');
      setDisposalDate(editingItem.disposal_date || '');
      setDisposalReason(editingItem.disposal_reason || '');
      setSecureWipeVerified(Boolean(editingItem.secure_wipe_verified));
    } else {
      setCategoryId('01');
      setSubcategory('');
      setDescription('');
      setBrandModel('');
      setSerialNumber('');
      setQuantity(1);
      setUnit('Unid.');
      setOriginalCurrency('PYG');
      setUnitCostPyg(0);
      setSupplierInvoice('');
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setLocationStatus('Operativo - Campo');
      setStatusColor('auto');
      setAssignedTo('');
      setAreaProject('');
      setNotes('');
      setWarrantyExpiresAt('');
      setInspectionIntervalDays('');
      setLastMaintenanceAt('');
      setNextMaintenanceAt('');
      setRequiresCalibration(false);
      setCalibrationIntervalDays('');
      setNextCalibrationAt('');
      setAuditChecklist([]);
      setNewCheckItem('');
      setDataClassification('Interno');
      setDiskEncrypted('N/A');
      setDisposalDate('');
      setDisposalReason('');
      setSecureWipeVerified(false);
      api.getNextId('01').then((res) => setId(res.id)).catch(() => {});
    }
  }, [isOpen, editingItem]);

  if (!isOpen) return null;

  const handleCategoryChange = async (nextCat: string) => {
    setCategoryId(nextCat);
    if (!editingItem) {
      try {
        const res = await api.getNextId(nextCat);
        setId(res.id);
      } catch {
        // ignore
      }
    }
  };

  const applyInspectionInterval = (days: number) => {
    setInspectionIntervalDays(String(days));
    const base = lastMaintenanceAt || new Date().toISOString().slice(0, 10);
    setNextMaintenanceAt(addDaysIso(base, days));
  };

  const totalCostPyg = Math.max(0, Math.round(quantity * unitCostPyg));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!description.trim()) {
      setSection('general');
      setError('Ingresá una descripción para el activo.');
      return;
    }

    setSaving(true);
    try {
      const catObj = categories.find((c) => c.id === categoryId);
      const payload: Partial<InventoryItem> = {
        id: id.trim(),
        category_id: categoryId,
        category_name: catObj ? catObj.name : `${categoryId}. Otros`,
        subcategory: subcategory.trim(),
        description: description.trim(),
        brand_model: brandModel.trim() || 'S/D',
        serial_number: serialNumber.trim(),
        quantity: Number(quantity) || 1,
        unit: unit.trim() || 'Unid.',
        original_currency: originalCurrency.trim() || 'PYG',
        unit_cost_pyg: Math.round(Number(unitCostPyg) || 0),
        total_cost_pyg: totalCostPyg,
        supplier_invoice: supplierInvoice.trim(),
        purchase_date: purchaseDate.trim(),
        location_status: locationStatus.trim() || 'Operativo - Campo',
        status_color: statusColor,
        assigned_to: assignedTo.trim(),
        area_project: areaProject.trim(),
        notes: notes.trim(),
        warranty_expires_at: warrantyExpiresAt || null,
        inspection_interval_days: inspectionIntervalDays ? Number(inspectionIntervalDays) : null,
        last_maintenance_at: lastMaintenanceAt || null,
        next_maintenance_at: nextMaintenanceAt || null,
        requires_calibration: requiresCalibration,
        calibration_interval_days: calibrationIntervalDays ? Number(calibrationIntervalDays) : null,
        next_calibration_at: nextCalibrationAt || null,
        data_classification: dataClassification,
        disk_encrypted: diskEncrypted,
        disposal_date: disposalDate || null,
        disposal_reason: disposalReason.trim(),
        secure_wipe_verified: secureWipeVerified,
        audit_checklist: auditChecklist
      };

      if (editingItem) {
        await api.updateItem(editingItem.id, payload);
      } else {
        await api.createItem(payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el activo');
    } finally {
      setSaving(false);
    }
  };

  const sectionTabs: { key: FormSection; label: string; icon: React.ReactNode }[] = [
    { key: 'general', label: 'Identificación', icon: <Package className="w-3.5 h-3.5" /> },
    { key: 'custody', label: 'Custodia', icon: <UserCheck className="w-3.5 h-3.5" /> },
    { key: 'maintenance', label: 'Mantenimiento ISO', icon: <Wrench className="w-3.5 h-3.5" /> },
    { key: 'security', label: 'Seguridad / Baja', icon: <ShieldAlert className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {editingItem ? `Editar Activo · ${editingItem.id}` : 'Registrar Nuevo Activo'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registro Maestro compatible con ISO 9001 e ISO/IEC 27001
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5 bg-slate-50/70 dark:bg-slate-950/50">
          {sectionTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSection(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                section === t.key
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {section === 'general' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Código General
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={id}
                      onChange={(e) => setId(e.target.value)}
                      disabled={Boolean(editingItem)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-none focus:border-brand-600"
                      required
                    />
                    {!editingItem && (
                      <Sparkles className="w-3.5 h-3.5 text-brand-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Categoría
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Descripción del Artículo / Activo *
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ej: Batería Inteligente DJI Mavic 3"
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Subcategoría / Tipo
                  </label>
                  <input
                    type="text"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    placeholder="Activo Fijo, Insumo..."
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Marca / Modelo
                  </label>
                  <input
                    type="text"
                    value={brandModel}
                    onChange={(e) => setBrandModel(e.target.value)}
                    placeholder="Ej: DJI Mavic 3"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    N° de Serie (ISO)
                  </label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="S/N del fabricante"
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Cantidad
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Unidad
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Moneda Orig.
                  </label>
                  <input
                    type="text"
                    value={originalCurrency}
                    onChange={(e) => setOriginalCurrency(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Costo Unit. (PYG)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={unitCostPyg}
                    onChange={(e) => setUnitCostPyg(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-brand-50/70 dark:bg-brand-950/30 border border-brand-200/70 dark:border-brand-900/50 flex items-center justify-between">
                <span className="text-xs font-medium text-brand-800 dark:text-brand-300">
                  Costo Total Neto Calculado (PYG)
                </span>
                <span className="text-sm font-bold font-mono text-brand-700 dark:text-brand-400">
                  {formatPYG(totalCostPyg)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Proveedor y N° Factura
                  </label>
                  <input
                    type="text"
                    value={supplierInvoice}
                    onChange={(e) => setSupplierInvoice(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Fecha Compra
                  </label>
                  <input
                    type="text"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    placeholder="YYYY-MM-DD o S/D"
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </>
          )}

          {section === 'custody' && (
            <>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Estado / Ubicación Actual (elegir o escribir libremente)
                  </label>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getStatusBadgeClass(
                      locationStatus,
                      statusColor
                    )}`}
                  >
                    {locationStatus || 'Operativo - Campo'}
                  </span>
                </div>

                <input
                  type="text"
                  list="item-status-presets"
                  value={locationStatus}
                  onChange={(e) => setLocationStatus(e.target.value)}
                  placeholder="Ej: Operativo - Campo, En Depósito - Sede..."
                  className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
                <datalist id="item-status-presets">
                  {PRESET_STATUSES.flatMap((st) =>
                    PRESET_LOCATIONS.slice(0, 4).map((loc) => (
                      <option key={`${st}-${loc}`} value={`${st} - ${loc}`} />
                    ))
                  )}
                </datalist>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Operativo - Campo',
                    'En Depósito - Sede',
                    'En uso - Campo',
                    'Instalado - Sede',
                    'En mantenimiento - Taller',
                    'Stock Oficina'
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLocationStatus(preset)}
                      className="px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-brand-500 transition"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-medium text-slate-500">Color de etiqueta:</span>
                  {STATUS_COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStatusColor(opt.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 transition ${
                        statusColor === opt.value
                          ? 'border-brand-600 bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-300'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${opt.dotClass}`} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Responsable Actual (Custodio ISO 27001)
                  </label>
                  <input
                    type="text"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="Nombre del responsable asignado"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Área / Proyecto
                  </label>
                  <input
                    type="text"
                    value={areaProject}
                    onChange={(e) => setAreaProject(e.target.value)}
                    placeholder="Ej: Carbono Chaco, Fotogrametría, Sede"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Notas / Observaciones
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Accesorios incluidos, detalles de uso, observaciones de auditoría..."
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
            </>
          )}

          {section === 'maintenance' && (
            <>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Frecuencia de Inspección / Mantenimiento (ISO 9001 7.1.3)
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      [14, '2 sem.'],
                      [30, '1 mes'],
                      [90, '3 meses'],
                      [180, '6 meses']
                    ].map(([days, label]) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => applyInspectionInterval(Number(days))}
                        className="px-2 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-slate-800 transition"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Cada cuántos días
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={inspectionIntervalDays}
                      onChange={(e) => setInspectionIntervalDays(e.target.value)}
                      placeholder="Ej: 30, 90..."
                      className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Último mantenimiento
                    </label>
                    <input
                      type="date"
                      value={lastMaintenanceAt}
                      onChange={(e) => setLastMaintenanceAt(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Próximo programado (Alerta)
                    </label>
                    <input
                      type="date"
                      value={nextMaintenanceAt}
                      onChange={(e) => setNextMaintenanceAt(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requiresCalibration}
                    onChange={(e) => setRequiresCalibration(e.target.checked)}
                    className="rounded border-slate-300 text-brand-700"
                  />
                  Equipo de medición / precisión que requiere calibración periódica (ISO 9001 7.1.5)
                </label>

                {requiresCalibration && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Intervalo calibración (días)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={calibrationIntervalDays}
                        onChange={(e) => setCalibrationIntervalDays(e.target.value)}
                        placeholder="Ej: 180 o 365"
                        className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Próxima calibración (Alerta)
                      </label>
                      <input
                        type="date"
                        value={nextCalibrationAt}
                        onChange={(e) => setNextCalibrationAt(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Vencimiento de Garantía (opcional)
                </label>
                <input
                  type="date"
                  value={warrantyExpiresAt}
                  onChange={(e) => setWarrantyExpiresAt(e.target.value)}
                  className="w-full sm:w-1/2 px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>

              {/* Custom Audit Checklist per product */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                      Auditoría Particular de este Producto
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {auditChecklist.length === 0
                        ? 'Actualmente usa la Auditoría Básica General'
                        : `Auditoría particular activa (${auditChecklist.length} puntos)`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {auditTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setAuditChecklist([...tpl.items])}
                        className="px-2 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-slate-800 transition"
                      >
                        Cargar: {tpl.name.split(' ')[0]}
                      </button>
                    ))}
                    {auditChecklist.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAuditChecklist([])}
                        className="px-2 py-1 text-[11px] font-medium rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        Usar Básica
                      </button>
                    )}
                  </div>
                </div>

                {auditChecklist.length > 0 && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {auditChecklist.map((point, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-400 w-5">{idx + 1}.</span>
                        <input
                          type="text"
                          value={point}
                          onChange={(e) =>
                            setAuditChecklist((prev) =>
                              prev.map((p, i) => (i === idx ? e.target.value : p))
                            )
                          }
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setAuditChecklist((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCheckItem}
                    onChange={(e) => setNewCheckItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = newCheckItem.trim();
                        if (val) {
                          setAuditChecklist((prev) => [...prev, val]);
                          setNewCheckItem('');
                        }
                      }
                    }}
                    placeholder="Agregar punto de control particular (ej: Revisar estado de hélices)..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newCheckItem.trim();
                      if (val) {
                        setAuditChecklist((prev) => [...prev, val]);
                        setNewCheckItem('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Añadir
                  </button>
                </div>
              </div>
            </>
          )}

          {section === 'security' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Clasificación de Datos (ISO 27001)
                  </label>
                  <select
                    value={dataClassification}
                    onChange={(e) => setDataClassification(e.target.value as DataClassification)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <option value="Público">Público</option>
                    <option value="Interno">Interno</option>
                    <option value="Confidencial">Confidencial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Cifrado de Disco / Almacenamiento
                  </label>
                  <select
                    value={diskEncrypted}
                    onChange={(e) => setDiskEncrypted(e.target.value as DiskEncryptedOption)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <option value="N/A">N/A (No almacena datos)</option>
                    <option value="Sí">Sí (BitLocker / FileVault activo)</option>
                    <option value="No">No (Pendiente de cifrar)</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                  Disposición Final / Baja Segura (ISO 27001 A.7.14)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Fecha de baja
                    </label>
                    <input
                      type="date"
                      value={disposalDate}
                      onChange={(e) => setDisposalDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Motivo de baja
                    </label>
                    <input
                      type="text"
                      value={disposalReason}
                      onChange={(e) => setDisposalReason(e.target.value)}
                      placeholder="Obsolescencia, daño irreparable, venta..."
                      className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={secureWipeVerified}
                    onChange={(e) => setSecureWipeVerified(e.target.checked)}
                    className="rounded border-slate-300 text-brand-700"
                  />
                  Borrado seguro / sanitización de discos o tarjetas SD verificado antes de reparar o dar de baja
                </label>
              </div>
            </>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-brand-700 hover:bg-brand-800 text-white shadow-sm flex items-center gap-2 disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Guardando...' : editingItem ? 'Guardar Cambios' : 'Crear Activo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
