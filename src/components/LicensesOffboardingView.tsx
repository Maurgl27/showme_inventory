import React, { useMemo, useState } from 'react';
import { KeyRound, Plus, Trash2, UserX, CheckCircle2, Package } from 'lucide-react';
import type { InventoryItem, SoftwareLicense } from '../types';
import { api } from '../api';
import { formatPYG } from '../utils/format';

interface LicensesOffboardingViewProps {
  licenses: SoftwareLicense[];
  items: InventoryItem[];
  onRefresh: () => Promise<void>;
  onMoveItem: (item: InventoryItem) => void;
  onNotify: (msg: string) => void;
}

export const LicensesOffboardingView: React.FC<LicensesOffboardingViewProps> = ({
  licenses,
  items,
  onRefresh,
  onMoveItem,
  onNotify
}) => {
  const [showForm, setShowForm] = useState(false);
  const [softwareName, setSoftwareName] = useState('');
  const [vendor, setVendor] = useState('');
  const [licenseType, setLicenseType] = useState('Suscripción');
  const [assignedTo, setAssignedTo] = useState('');
  const [linkedItemId, setLinkedItemId] = useState('');
  const [renewalDate, setRenewalDate] = useState('');
  const [costPyg, setCostPyg] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedPerson, setSelectedPerson] = useState('');

  const allPeople = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.assigned_to?.trim()) set.add(i.assigned_to.trim());
    });
    licenses.forEach((l) => {
      if (l.assigned_to?.trim() && l.status !== 'Revocada') set.add(l.assigned_to.trim());
    });
    return Array.from(set).sort();
  }, [items, licenses]);

  const personAssets = useMemo(
    () =>
      selectedPerson
        ? items.filter((i) => (i.assigned_to || '').trim().toLowerCase() === selectedPerson.toLowerCase())
        : [],
    [items, selectedPerson]
  );

  const personLicenses = useMemo(
    () =>
      selectedPerson
        ? licenses.filter(
            (l) =>
              l.status !== 'Revocada' &&
              (l.assigned_to || '').trim().toLowerCase() === selectedPerson.toLowerCase()
          )
        : [],
    [licenses, selectedPerson]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!softwareName.trim()) return;
    setSaving(true);
    try {
      await api.createSoftwareLicense({
        software_name: softwareName,
        vendor,
        license_type: licenseType,
        assigned_to: assignedTo,
        linked_item_id: linkedItemId || null,
        renewal_date: renewalDate || null,
        cost_pyg: costPyg,
        status: 'Activa',
        notes
      });
      setSoftwareName('');
      setVendor('');
      setAssignedTo('');
      setLinkedItemId('');
      setRenewalDate('');
      setCostPyg(0);
      setNotes('');
      setShowForm(false);
      await onRefresh();
      onNotify('Licencia registrada.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (lic: SoftwareLicense) => {
    await api.updateSoftwareLicense(lic.id, { status: 'Revocada' });
    await onRefresh();
    onNotify(`Licencia "${lic.software_name}" marcada como Revocada.`);
  };

  const handleDelete = async (lic: SoftwareLicense) => {
    if (!window.confirm(`¿Eliminar licencia "${lic.software_name}"?`)) return;
    await api.deleteSoftwareLicense(lic.id);
    await onRefresh();
    onNotify('Licencia eliminada.');
  };

  return (
    <div className="space-y-6">
      {/* Offboarding Assistant */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <UserX className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              Checklist de Desvinculación / Offboarding (ISO/IEC 27001)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Seleccioná un miembro del equipo para ver todos los equipos y accesos asignados que deben recuperarse o revocarse
            </p>
          </div>

          <select
            value={selectedPerson}
            onChange={(e) => setSelectedPerson(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-w-[240px]"
          >
            <option value="">Seleccionar responsable...</option>
            {allPeople.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {selectedPerson && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" />
                Equipos Físicos Asignados ({personAssets.length})
              </h3>
              {personAssets.length === 0 ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Sin equipos físicos pendientes de devolución.
                </p>
              ) : (
                <div className="space-y-2">
                  {personAssets.map((a) => (
                    <div
                      key={a.id}
                      className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {a.id}
                        </span>
                        <p className="truncate text-slate-700 dark:text-slate-200">{a.description}</p>
                      </div>
                      <button
                        onClick={() => onMoveItem(a)}
                        className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold shrink-0"
                      >
                        Registrar Devolución
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                Licencias / Cuentas Activas ({personLicenses.length})
              </h3>
              {personLicenses.length === 0 ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Sin licencias activas pendientes de revocar.
                </p>
              ) : (
                <div className="space-y-2">
                  {personLicenses.map((l) => (
                    <div
                      key={l.id}
                      className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {l.software_name}
                        </span>
                        <p className="text-[11px] text-slate-400">{l.vendor || l.license_type}</p>
                      </div>
                      <button
                        onClick={() => handleRevoke(l)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold shrink-0"
                      >
                        Revocar Acceso
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Software Licenses List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-brand-700 dark:text-brand-400" />
              Control de Licencias, Software y Cuentas ({licenses.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Registro centralizado de licencias corporativas, suscripciones cloud y renovaciones
            </p>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Nueva Licencia
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Software / Servicio *
                </label>
                <input
                  type="text"
                  required
                  value={softwareName}
                  onChange={(e) => setSoftwareName(e.target.value)}
                  placeholder="Ej: DJI Terra, Pix4D, Google Workspace..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Proveedor
                </label>
                <input
                  type="text"
                  value={vendor}
                  onChange={(e) => setVendor(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Asignada a (Usuario)
                </label>
                <input
                  type="text"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  placeholder="Nombre del usuario"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Tipo</label>
                <select
                  value={licenseType}
                  onChange={(e) => setLicenseType(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <option value="Suscripción">Suscripción</option>
                  <option value="Perpetua">Perpetua</option>
                  <option value="Cuenta Cloud">Cuenta Cloud</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Equipo vinculado
                </label>
                <select
                  value={linkedItemId}
                  onChange={(e) => setLinkedItemId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <option value="">Ninguno / Nube</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.id} · {i.description.slice(0, 26)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Fecha renovación
                </label>
                <input
                  type="date"
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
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
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3 py-1.5 text-xs text-slate-500"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-xl bg-brand-700 text-white text-xs font-semibold"
              >
                {saving ? 'Guardando...' : 'Guardar Licencia'}
              </button>
            </div>
          </form>
        )}

        {licenses.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
            No hay licencias registradas todavía. Usá "+ Nueva Licencia" para cargar software, cuentas o suscripciones.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                  <th className="py-2.5 px-3">Software / Servicio</th>
                  <th className="py-2.5 px-3">Usuario Asignado</th>
                  <th className="py-2.5 px-3">Equipo</th>
                  <th className="py-2.5 px-3">Renovación</th>
                  <th className="py-2.5 px-3 text-right">Costo</th>
                  <th className="py-2.5 px-3">Estado</th>
                  <th className="py-2.5 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {licenses.map((lic) => (
                  <tr key={lic.id}>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      {lic.software_name}
                      <div className="text-[11px] font-normal text-slate-400">
                        {lic.vendor || lic.license_type}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                      {lic.assigned_to || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono text-brand-700 dark:text-brand-400">
                      {lic.linked_item_id || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {lic.renewal_date || '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">{formatPYG(lic.cost_pyg)}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          lic.status === 'Revocada'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        }`}
                      >
                        {lic.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {lic.status !== 'Revocada' && (
                          <button
                            onClick={() => handleRevoke(lic)}
                            className="px-2 py-1 rounded-lg text-[11px] font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-slate-800"
                          >
                            Revocar
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(lic)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
