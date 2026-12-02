import React, { useMemo, useState } from 'react';
import { CheckCircle2, Trash2, Search, Clock, MapPin, User } from 'lucide-react';
import type { ItemMovement } from '../types';
import { getStatusBadgeClass } from '../utils/format';

interface MovementsViewProps {
  movements: ItemMovement[];
  onResolve: (movement: ItemMovement) => void;
  onDelete: (movement: ItemMovement) => void;
}

export const MovementsView: React.FC<MovementsViewProps> = ({
  movements,
  onResolve,
  onDelete
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'resolved'>('all');

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    return movements.filter((m) => {
      const matchMode =
        filterMode === 'all' ||
        (filterMode === 'open' && !m.is_resolved) ||
        (filterMode === 'resolved' && Boolean(m.is_resolved));

      const matchSearch =
        !t ||
        m.item_id.toLowerCase().includes(t) ||
        (m.item_description || '').toLowerCase().includes(t) ||
        m.status_type.toLowerCase().includes(t) ||
        m.responsible.toLowerCase().includes(t) ||
        m.location.toLowerCase().includes(t) ||
        m.notes.toLowerCase().includes(t);

      return matchMode && matchSearch;
    });
  }, [movements, search, filterMode]);

  const openCount = movements.filter((m) => !m.is_resolved).length;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código, equipo, responsable o ubicación..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-600"
          />
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          {([
            ['all', `Todos (${movements.length})`],
            ['open', `Activos (${openCount})`],
            ['resolved', 'Resueltos']
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilterMode(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                filterMode === key
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center">
          <Clock className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Sin movimientos registrados
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Desde la pestaña <strong>Inventario Activo</strong> podés usar el botón de intercambio (⇄) en cualquier activo para registrar salidas a campo, mantenimientos, roturas o devoluciones.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((m) => (
            <div
              key={m.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition ${
                m.is_resolved
                  ? 'border-slate-200/60 dark:border-slate-800/60 opacity-75'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60 px-2 py-0.5 rounded-md">
                    {m.item_id}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusBadgeClass(
                      m.status_type
                    )}`}
                  >
                    {m.status_type}
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Cant: {m.quantity} {m.item_unit || 'Unid.'}
                  </span>
                  {Boolean(m.is_resolved) && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resuelto / Devuelto
                    </span>
                  )}
                </div>

                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {m.item_description}
                </h4>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {m.movement_date}
                  </span>
                  {m.responsible && (
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5" /> {m.responsible}
                    </span>
                  )}
                  {m.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {m.location}
                    </span>
                  )}
                </div>

                {m.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800/80">
                    {m.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!m.is_resolved && (
                  <button
                    onClick={() => onResolve(m)}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Marcar Devuelto
                  </button>
                )}
                <button
                  onClick={() => onDelete(m)}
                  title="Eliminar registro"
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
