import React, { useEffect, useState } from 'react';
import { X, ArrowLeftRight, Plus } from 'lucide-react';
import type { AccessoryCheckItem, InventoryItem, StatusColor } from '../types';
import { api } from '../api';
import {
  getStatusBadgeClass,
  PRESET_LOCATIONS,
  PRESET_STATUSES,
  STATUS_COLOR_OPTIONS
} from '../utils/format';

interface MovementModalProps {
  item: InventoryItem | null;
  onClose: () => void;
  onSaved: () => void;
}

const DEFAULT_ACCESSORIES = ['Cargador / Fuente', 'Baterías', 'Estuche / Maletín', 'Cables', 'Tarjeta SD'];

export const MovementModal: React.FC<MovementModalProps> = ({ item, onClose, onSaved }) => {
  const [movementKind, setMovementKind] = useState('Asignación');
  const [statusType, setStatusType] = useState('En uso');
  const [statusColor, setStatusColor] = useState<StatusColor>('auto');
  const [physicalCondition, setPhysicalCondition] = useState('Bueno');
  const [quantity, setQuantity] = useState(1);
  const [responsible, setResponsible] = useState('');
  const [originLocation, setOriginLocation] = useState('');
  const [destinationLocation, setDestinationLocation] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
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
    setStatusType('En uso');
    setStatusColor(item.status_color || 'auto');
    setPhysicalCondition('Bueno');
    setQuantity(1);
    setResponsible(item.assigned_to || '');
    // Extract existing location part if formatted like "Estado - Ubicación"
    const parts = (item.location_status || '').split(' - ');
    const prevLoc = parts.length > 1 ? parts.slice(1).join(' - ') : item.area_project || '';
    setOriginLocation(prevLoc || 'Depósito');
    setDestinationLocation('');
    setCurrentLocation(prevLoc || 'Campo');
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

  const previewBadgeText = currentLocation.trim()
    ? `${statusType.trim() || 'Operativo'} - ${currentLocation.trim()}`
    : statusType.trim() || 'Operativo';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.createMovement({
        item_id: item.id,
        status_type: statusType.trim() || 'Operativo',
        quantity,
        responsible,
        location: currentLocation.trim() || destinationLocation.trim() || originLocation.trim(),
        origin_location: originLocation.trim(),
        destination_location: destinationLocation.trim(),
        current_location: currentLocation.trim(),
        status_color: statusColor,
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
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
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
                Estado (elegir o escribir)
              </label>
              <input
                type="text"
                list="preset-statuses-list"
                value={statusType}
                onChange={(e) => setStatusType(e.target.value)}
                placeholder="Ej: En uso, Operativo..."
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
              <datalist id="preset-statuses-list">
                {PRESET_STATUSES.map((st) => (
                  <option key={st} value={st} />
                ))}
              </datalist>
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

          {/* 3 Locations */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ubicaciones del Movimiento
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getStatusBadgeClass(
                  previewBadgeText,
                  statusColor
                )}`}
              >
                Vista en tabla: {previewBadgeText}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Ubicación de Entrega (Origen)
                </label>
                <input
                  type="text"
                  list="preset-locations-list"
                  value={originLocation}
                  onChange={(e) => setOriginLocation(e.target.value)}
                  placeholder="Ej: Depósito Sede"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Ubicación de Destino
                </label>
                <input
                  type="text"
                  list="preset-locations-list"
                  value={destinationLocation}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDestinationLocation(val);
                    setCurrentLocation(val);
                  }}
                  placeholder="Ej: Chaco - Parcela 4"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-brand-700 dark:text-brand-400 mb-1">
                  Ubicación Actual (Sincroniza)
                </label>
                <input
                  type="text"
                  list="preset-locations-list"
                  value={currentLocation}
                  onChange={(e) => setCurrentLocation(e.target.value)}
                  placeholder="Ej: Campo, Depósito..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-brand-300 dark:border-brand-700"
                />
              </div>
            </div>

            <datalist id="preset-locations-list">
              {PRESET_LOCATIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>

            {/* Color selector */}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Responsable / Custodio
              </label>
              <input
                type="text"
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
                placeholder="Nombre del encargado"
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
                placeholder="Agregar otro accesorio..."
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
              Sincronizar automáticamente el Estado, Ubicación Actual y Color en el Inventario Activo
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
