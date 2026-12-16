import React, { useMemo, useState } from 'react';
import {
  Search,
  Filter,
  Eye,
  Pencil,
  Trash2,
  ArrowLeftRight,
  QrCode,
  Paperclip,
  Package,
  Layers,
  Wallet,
  AlertTriangle
} from 'lucide-react';
import type { Category, InventoryItem, StatsResponse } from '../types';
import { formatPYG, getStatusBadgeClass } from '../utils/format';

interface InventoryViewProps {
  items: InventoryItem[];
  categories: Category[];
  stats: StatsResponse | null;
  canViewCosts: boolean;
  canCreateEdit: boolean;
  canDelete: boolean;
  canCreateMovements: boolean;
  onViewDetail: (item: InventoryItem) => void;
  onEditItem: (item: InventoryItem) => void;
  onMoveItem: (item: InventoryItem) => void;
  onDeleteItem: (item: InventoryItem) => void;
  onQuickQr: (item: InventoryItem) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  items,
  categories,
  stats,
  canViewCosts,
  canCreateEdit,
  canDelete,
  canCreateMovements,
  onViewDetail,
  onEditItem,
  onMoveItem,
  onDeleteItem,
  onQuickQr
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const uniqueStatuses = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.location_status) set.add(i.location_status);
    });
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !term ||
        item.id.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term) ||
        item.brand_model.toLowerCase().includes(term) ||
        item.subcategory.toLowerCase().includes(term) ||
        item.supplier_invoice.toLowerCase().includes(term) ||
        item.location_status.toLowerCase().includes(term);

      const matchCat = categoryFilter === 'all' || item.category_id === categoryFilter;
      const matchStatus = statusFilter === 'all' || item.location_status === statusFilter;
      return matchSearch && matchCat && matchStatus;
    });
  }, [items, search, categoryFilter, statusFilter]);

  const filteredTotalValue = useMemo(
    () => filtered.reduce((acc, i) => acc + Number(i.total_cost_pyg || 0), 0),
    [filtered]
  );

  const filteredTotalUnits = useMemo(
    () => filtered.reduce((acc, i) => acc + Number(i.quantity || 0), 0),
    [filtered]
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Activos Registrados
            </span>
            <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-400 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono">
              {stats?.totalItems ?? items.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">tipos de ítems</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Unidades Totales
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono">
              {stats?.totalUnits ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">en inventario</span>
          </div>
        </div>

        {canViewCosts && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Valorización Total
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 font-mono">
                {formatPYG(stats?.totalValuePyg ?? 0)}
              </span>
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Movimientos Activos
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono">
              {stats?.openMovementsCount ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {stats?.issueCount ? `${stats.issueCount} incidencias` : 'Sin incidencias'}
            </span>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código SW, descripción, marca, proveedor o factura..."
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex items-center">
            <Filter className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="pl-9 pr-8 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition"
            >
              <option value="all">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition"
          >
            <option value="all">Todos los estados</option>
            {uniqueStatuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Mostrando <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> de{' '}
            {items.length} activos ({filteredTotalUnits} unidades)
          </span>
          {canViewCosts && (
            <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
              Subtotal visible: {formatPYG(filteredTotalValue)}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200/80 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Código</th>
                <th className="py-3.5 px-4">Artículo / Activo</th>
                <th className="py-3.5 px-4 hidden md:table-cell">Categoría</th>
                <th className="py-3.5 px-4 text-center">Cant.</th>
                {canViewCosts && <th className="py-3.5 px-4 text-right">Valor Neto (PYG)</th>}
                <th className="py-3.5 px-4">Estado / Ubicación</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canViewCosts ? 7 : 6} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    No se encontraron activos con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="group hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      <button
                        onClick={() => onViewDetail(item)}
                        className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline"
                      >
                        {item.id}
                      </button>
                      {item.purchase_date && item.purchase_date !== 'S/D' && (
                        <div className="text-[11px] text-slate-400 mt-0.5">{item.purchase_date}</div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-md">
                      <button
                        onClick={() => onViewDetail(item)}
                        className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-brand-700 dark:hover:text-brand-400 transition line-clamp-2"
                      >
                        {item.description}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{item.brand_model || 'S/D'}</span>
                        {item.subcategory && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">•</span>
                            <span>{item.subcategory}</span>
                          </>
                        )}
                        {Number(item.attachment_count || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60 px-1.5 py-0.5 rounded-md">
                            <Paperclip className="w-3 h-3" />
                            {item.attachment_count}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top hidden md:table-cell">
                      <span className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-[200px]">
                        {item.category_name}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap align-top">
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {item.quantity}
                      </span>
                      <span className="text-xs text-slate-400 ml-1">{item.unit}</span>
                    </td>

                    {canViewCosts && (
                      <td className="py-3.5 px-4 text-right whitespace-nowrap align-top">
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {formatPYG(item.total_cost_pyg)}
                        </div>
                        {item.original_currency && item.original_currency !== 'PYG' && (
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {item.original_currency}
                          </div>
                        )}
                      </td>
                    )}

                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusBadgeClass(
                          item.location_status,
                          item.status_color
                        )}`}
                      >
                        {item.location_status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-right align-top">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onViewDetail(item)}
                          title="Ver ficha y adjuntos"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:text-slate-400 dark:hover:text-brand-400 dark:hover:bg-slate-800 transition"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canCreateMovements && (
                          <button
                            onClick={() => onMoveItem(item)}
                            title="Cambiar estado / movimiento"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50 dark:text-slate-400 dark:hover:text-sky-400 dark:hover:bg-slate-800 transition"
                          >
                            <ArrowLeftRight className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => onQuickQr(item)}
                          title="Etiqueta QR"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 dark:text-slate-400 dark:hover:text-indigo-400 dark:hover:bg-slate-800 transition"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        {canCreateEdit && (
                          <button
                            onClick={() => onEditItem(item)}
                            title="Editar activo"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 dark:text-slate-400 dark:hover:text-amber-400 dark:hover:bg-slate-800 transition"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => onDeleteItem(item)}
                            title="Eliminar activo"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-slate-800 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
