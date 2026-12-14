import React, { useEffect, useState } from 'react';
import { X, ArrowLeftRight, Plus } from 'lucide-react';
import type { AccessoryCheckItem, InventoryItem } from '../types';
import { api } from '../api';
import { MOVEMENT_STATUS_OPTIONS } from '../utils/format';

interface MovementModalProps {
  item: InventoryItem | null;
  onClose: () => void;
  onSaved: () => void;
}

const DEFAULT_ACCESSORIES = ['Cargador / Fuente', 'Baterías', 'Estuche / Maletín', 'Cables', 'Tarjeta SD'];

export const MovementModal: React.FC<MovementModalProps> = ({ item, onClose, onSaved }) => {
  const [movementKind, setMovementKind] = useState('Asignación');
  const [statusType, setStatusType] = useState('En uso / Campo');
  const [physicalCondition, setPhysicalCondition] = useState('Bueno');
  const [quantity, setQuantity] = useState(1);
  const [responsible, setResponsible] = useState('');
  const [location, setLocation] = useState('');
  const [movementDate, setMovementDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [accessories, setAccessories] = useState<AccessoryCheckItem[]>([]);
  const [customAccessory, setCustomAccessory] = useState('');
  const [actaSigned, setActaSigned] = useState(true);
  const [updateItemStatus, setUpdateItemStatus] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!item) return;
    setMovementKind('Asignación');
    setStatusType('En uso / Campo');
    setPhysicalCondition('Bueno');
    setQuantity(1);
    setResponsible(item.assigned_to || '');
    setLocation(item.area_project || '');
    setMovementDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setAccessories(DEFAULT_ACCESSORIES.map((name) => ({ name, present: false })));
    setCustomAccessory('');
    setActaSigned(true);
    setUpdateItemStatus(true);
    setError('');
  }, [item]);

  if (!item) return null;

  const toggleAccessory = (idx: number) => {
    setAccessories((prev) =>
      prev.map((a, i) => (i === idx ? { ...a, present: !a.present } : a))
    );
  };

  const addCustomAccessory = () => {
    const name = customAccessory.trim();
    if (!name) return;
    setAccessories((prev) => [...prev, { name, present: true }]);
    setCustomAccessory('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.createMovement({
        item_id: item.id,
        status_type: statusType,
        quantity,
        responsible,
        location,
        notes,
        movement_date: movementDate,
        update_item_status: updateItemStatus,
        movement_kind: movementKind,
        physical_condition: physicalCondition,
        accessories_checklist: accessories,
        acta_signed: actaSigned
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el movimiento');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Acta de Movimiento / Custodia (ISO 27001)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="font-mono text-brand-700 dark:text-brand-400">{item.id}</span> ·{' '}
              {item.description}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Tipo de Acta
              </label>
              <select
                value={movementKind}
                onChange={(e) => setMovementKind(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <option value="Asignación">Entrega / Asignación</option>
                <option value="Devolución">Devolución</option>
                <option value="Mantenimiento">Envío a Mantenimiento</option>
                <option value="Incidencia">Reporte de Incidencia</option>
                <option value="Baja">Baja Patrimonial</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Estado Resultante
              </label>
              <select
                value={statusType}
                onChange={(e) => setStatusType(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                {MOVEMENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Condición Física
              </label>
              <select
                value={physicalCondition}
                onChange={(e) => setPhysicalCondition(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <option value="Excelente">Excelente</option>
                <option value="Bueno">Bueno</option>
                <option value="Con detalles">Con detalles</option>
                <option value="Dañado">Dañado</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Responsable / Custodio
              </label>
              <input
                type="text"
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
                placeholder="Nombre del técnico / encargado"
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Cant. (máx. {item.quantity})
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, item.quantity)}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Ubicación / Proyecto Destino
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Chaco - Parcela 4, Sede Central..."
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Fecha
              </label>
              <input
                type="date"
                value={movementDate}
                onChange={(e) => setMovementDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>

          {/* Accessories Checklist */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
              Checklist de Accesorios Entregados / Devueltos
            </span>
            <div className="flex flex-wrap gap-2">
              {accessories.map((acc, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleAccessory(idx)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                    acc.present
                      ? 'bg-brand-50 dark:bg-brand-950/60 border-brand-300 dark:border-brand-700 text-brand-800 dark:text-brand-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {acc.present ? '✓ ' : '+ '}
                  {acc.name}
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customAccessory}
                onChange={(e) => setCustomAccessory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomAccessory();
                  }
                }}
                placeholder="Agregar otro accesorio (ej: Hélices repuesto)..."
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={addCustomAccessory}
                className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-medium flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Observaciones / Motivo
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalle de salida, falla detectada o mantenimiento..."
              className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={actaSigned}
                onChange={(e) => setActaSigned(e.target.checked)}
                className="rounded border-slate-300 text-brand-700"
              />
              Acta digital confirmada / firmada por el responsable (Meta ISO 100%)
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={updateItemStatus}
                onChange={(e) => setUpdateItemStatus(e.target.checked)}
                className="rounded border-slate-300 text-brand-700"
              />
              Actualizar estado y custodio principal del activo en la tabla general
            </label>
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
              <ArrowLeftRight className="w-4 h-4" />
              {saving ? 'Registrando...' : 'Registrar Acta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
