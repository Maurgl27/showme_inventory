import React, { useEffect, useState } from 'react';
import { X, Save, Sparkles } from 'lucide-react';
import type { Category, InventoryItem } from '../types';
import { api } from '../api';
import { formatPYG } from '../utils/format';

interface ItemFormModalProps {
  isOpen: boolean;
  categories: Category[];
  editingItem: InventoryItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  isOpen,
  categories,
  editingItem,
  onClose,
  onSaved
}) => {
  const [id, setId] = useState('');
  const [categoryId, setCategoryId] = useState('01');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('Unid.');
  const [originalCurrency, setOriginalCurrency] = useState('PYG');
  const [unitCostPyg, setUnitCostPyg] = useState(0);
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [locationStatus, setLocationStatus] = useState('Operativo - Campo');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingItem) {
      setId(editingItem.id);
      setCategoryId(editingItem.category_id);
      setSubcategory(editingItem.subcategory);
      setDescription(editingItem.description);
      setBrandModel(editingItem.brand_model);
      setQuantity(editingItem.quantity);
      setUnit(editingItem.unit);
      setOriginalCurrency(editingItem.original_currency);
      setUnitCostPyg(editingItem.unit_cost_pyg);
      setSupplierInvoice(editingItem.supplier_invoice);
      setPurchaseDate(editingItem.purchase_date);
      setLocationStatus(editingItem.location_status);
      setNotes(editingItem.notes || '');
    } else {
      setCategoryId('01');
      setSubcategory('');
      setDescription('');
      setBrandModel('');
      setQuantity(1);
      setUnit('Unid.');
      setOriginalCurrency('PYG');
      setUnitCostPyg(0);
      setSupplierInvoice('');
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setLocationStatus('Operativo - Campo');
      setNotes('');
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

  const totalCostPyg = Math.max(0, Math.round(quantity * unitCostPyg));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!description.trim()) {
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
        quantity: Number(quantity) || 1,
        unit: unit.trim() || 'Unid.',
        original_currency: originalCurrency.trim() || 'PYG',
        unit_cost_pyg: Math.round(Number(unitCostPyg) || 0),
        total_cost_pyg: totalCostPyg,
        supplier_invoice: supplierInvoice.trim(),
        purchase_date: purchaseDate.trim(),
        location_status: locationStatus.trim() || 'Operativo - Campo',
        notes: notes.trim()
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {editingItem ? `Editar Activo · ${editingItem.id}` : 'Registrar Nuevo Activo'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Completá los datos patrimoniales del equipo o insumo
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Subcategoría / Tipo
              </label>
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Ej: Activo Fijo Principal, Herramienta..."
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Marca / Modelo / Código
              </label>
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder="Ej: DJI / Cod: 123456"
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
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
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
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
                placeholder="Unid., Kit, Set..."
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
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
                placeholder="PYG o USD (250.00)"
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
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
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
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
                placeholder="Ej: Factura 001-036-001444"
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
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
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Estado / Ubicación Actual
            </label>
            <input
              type="text"
              value={locationStatus}
              onChange={(e) => setLocationStatus(e.target.value)}
              placeholder="Ej: Operativo - Campo, Instalado - Sede, En Depósito..."
              className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Notas / Observaciones
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Número de serie, garantía, accesorios incluidos..."
              className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
            />
          </div>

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
