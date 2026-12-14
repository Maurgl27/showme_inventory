import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Trash2,
  AlertTriangle,
  Clock,
  ShieldAlert
} from 'lucide-react';
import type { AuditCheck, AuditSchedule, Category, InventoryItem } from '../types';
import { api } from '../api';
import { downloadIcsReminder, type AlertSeverity, type SystemAlert } from '../utils/alerts';

interface AlertsAuditViewProps {
  alerts: SystemAlert[];
  schedules: AuditSchedule[];
  auditChecks: AuditCheck[];
  items: InventoryItem[];
  categories: Category[];
  onOpenItem: (itemId: string) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AlertsAuditView: React.FC<AlertsAuditViewProps> = ({
  alerts,
  schedules,
  items,
  categories,
  onOpenItem,
  onRefresh,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<'alerts' | 'schedules' | 'audit'>('alerts');
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');

  // New schedule form
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [schName, setSchName] = useState('');
  const [schCat, setSchCat] = useState<string>('');
  const [schWeeks, setSchWeeks] = useState(2);
  const [schLeadDays, setSchLeadDays] = useState(5);
  const [schNextDate, setSchNextDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [savingSch, setSavingSch] = useState(false);

  // Mini-audit filter
  const [auditCatFilter, setAuditCatFilter] = useState('all');
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const filteredAlerts = useMemo(() => {
    if (severityFilter === 'all') return alerts;
    return alerts.filter((a) => a.severity === severityFilter);
  }, [alerts, severityFilter]);

  const overdueCount = alerts.filter((a) => a.severity === 'overdue').length;
  const upcomingCount = alerts.filter((a) => a.severity === 'upcoming').length;
  const gapCount = alerts.filter((a) => a.severity === 'gap').length;

  const auditItems = useMemo(() => {
    if (auditCatFilter === 'all') return items;
    return items.filter((i) => i.category_id === auditCatFilter);
  }, [items, auditCatFilter]);

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schName.trim()) return;
    setSavingSch(true);
    try {
      await api.createAuditSchedule({
        name: schName.trim(),
        scope_category_id: schCat || null,
        interval_days: Math.max(1, schWeeks * 7),
        lead_days_warning: schLeadDays,
        next_due_at: schNextDate
      });
      setSchName('');
      setSchCat('');
      setShowScheduleForm(false);
      await onRefresh();
      onNotify('Regla de control periódico creada.');
    } finally {
      setSavingSch(false);
    }
  };

  const handleCompleteSchedule = async (sch: AuditSchedule) => {
    const res = await api.completeAuditSchedule(sch.id, sch.interval_days);
    await onRefresh();
    onNotify(`Control "${sch.name}" completado. Próxima fecha: ${res.next_due_at}`);
  };

  const handleDeleteSchedule = async (sch: AuditSchedule) => {
    if (!window.confirm(`¿Eliminar la regla "${sch.name}"?`)) return;
    await api.deleteAuditSchedule(sch.id);
    await onRefresh();
    onNotify('Regla eliminada.');
  };

  const handleVerifyItem = async (
    item: InventoryItem,
    statusFound: AuditCheck['status_found']
  ) => {
    setVerifyingId(item.id);
    try {
      await api.recordAuditCheck({
        item_id: item.id,
        schedule_id: selectedScheduleId ? Number(selectedScheduleId) : null,
        status_found: statusFound
      });
      await onRefresh();
      onNotify(`${item.id} verificado (${statusFound}).`);
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip + Sub-navigation */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 gap-1">
          <button
            onClick={() => setSubTab('alerts')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition ${
              subTab === 'alerts'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
            Alertas Activas ({alerts.length})
          </button>
          <button
            onClick={() => setSubTab('schedules')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition ${
              subTab === 'schedules'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Controles Periódicos ({schedules.length})
          </button>
          <button
            onClick={() => setSubTab('audit')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition ${
              subTab === 'audit'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Mini-Auditoría Física
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold">
            {overdueCount} vencidas
          </span>
          <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-semibold">
            {upcomingCount} próximas
          </span>
          <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold">
            {gapCount} brechas ISO
          </span>
        </div>
      </div>

      {/* SUBTAB 1: ALERTS */}
      {subTab === 'alerts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([
              ['all', `Todas (${alerts.length})`],
              ['overdue', `Vencidas (${overdueCount})`],
              ['upcoming', `Próximas (${upcomingCount})`],
              ['gap', `Brechas ISO (${gapCount})`]
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSeverityFilter(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  severityFilter === key
                    ? 'bg-brand-700 text-white border-brand-700'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                ¡Todo al día según los criterios ISO!
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                No hay alertas pendientes en esta categoría.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAlerts.map((alert) => {
                const badgeStyle =
                  alert.severity === 'overdue'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                    : alert.severity === 'upcoming'
                      ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                      : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800';

                return (
                  <div
                    key={alert.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-xl border shrink-0 ${badgeStyle}`}>
                        {alert.severity === 'overdue' ? (
                          <AlertTriangle className="w-4 h-4" />
                        ) : alert.severity === 'upcoming' ? (
                          <Clock className="w-4 h-4" />
                        ) : (
                          <ShieldAlert className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {alert.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {alert.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {alert.dueDate && (
                        <button
                          onClick={() =>
                            downloadIcsReminder({
                              title: alert.title,
                              description: alert.description,
                              dateStr: alert.dueDate!
                            })
                          }
                          title="Agregar recordatorio al calendario (.ics)"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Calendario
                        </button>
                      )}
                      {alert.itemId && (
                        <button
                          onClick={() => onOpenItem(alert.itemId!)}
                          className="px-3 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition"
                        >
                          Ver Activo
                        </button>
                      )}
                      {alert.scheduleId && (
                        <button
                          onClick={() => {
                            setSelectedScheduleId(String(alert.scheduleId));
                            setSubTab('audit');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition"
                        >
                          Iniciar Control
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: PERIODIC SCHEDULES */}
      {subTab === 'schedules' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Reglas de Control de Inventario (cada X semanas)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Programá revisiones periódicas globales o por categoría y exportalas a tu calendario
              </p>
            </div>
            <button
              onClick={() => setShowScheduleForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva Regla
            </button>
          </div>

          {showScheduleForm && (
            <form
              onSubmit={handleCreateSchedule}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Nombre del Control *
                  </label>
                  <input
                    type="text"
                    required
                    value={schName}
                    onChange={(e) => setSchName(e.target.value)}
                    placeholder="Ej: Control quincenal de herramientas de campo"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Categoría (opcional)
                  </label>
                  <select
                    value={schCat}
                    onChange={(e) => setSchCat(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <option value="">Todo el inventario</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Repetir cada (semanas)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={schWeeks}
                    onChange={(e) => setSchWeeks(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Avisar cuántos días antes
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={schLeadDays}
                    onChange={(e) => setSchLeadDays(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Próxima fecha
                  </label>
                  <input
                    type="date"
                    value={schNextDate}
                    onChange={(e) => setSchNextDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleForm(false)}
                  className="px-3 py-1.5 text-xs text-slate-500"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSch}
                  className="px-4 py-2 rounded-xl bg-brand-700 text-white text-xs font-semibold"
                >
                  {savingSch ? 'Guardando...' : 'Crear Regla'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3">
            {schedules.map((sch) => {
              const catLabel = sch.scope_category_id
                ? categories.find((c) => c.id === sch.scope_category_id)?.name ||
                  `Cat. ${sch.scope_category_id}`
                : 'Todo el inventario';

              return (
                <div
                  key={sch.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {sch.name}
                      </h4>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-400">
                        Cada {sch.interval_days} días ({Math.round((sch.interval_days / 7) * 10) / 10} sem.)
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Alcance: {catLabel} · Próximo control:{' '}
                      <strong className="font-mono text-slate-700 dark:text-slate-200">
                        {sch.next_due_at}
                      </strong>
                      {sch.last_completed_at && ` · Último: ${sch.last_completed_at}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() =>
                        downloadIcsReminder({
                          title: `Control ISO: ${sch.name}`,
                          description: `Alcance: ${catLabel}`,
                          dateStr: sch.next_due_at,
                          intervalDays: sch.interval_days
                        })
                      }
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      .ics
                    </button>
                    <button
                      onClick={() => handleCompleteSchedule(sch)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Marcar Completado
                    </button>
                    <button
                      onClick={() => handleDeleteSchedule(sch)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 3: MINI-AUDIT MODE */}
      {subTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Verificación Física Rápida (Meta ISO 9001 ≥ 98%)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Marcá cada activo verificado en depósito o campo para dejar evidencia fechada
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={selectedScheduleId}
                onChange={(e) => setSelectedScheduleId(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <option value="">Verificación libre (sin regla)</option>
                {schedules.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={auditCatFilter}
                onChange={(e) => setAuditCatFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <option value="all">Todas las categorías</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {auditItems.map((item) => (
              <div
                key={item.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                      {item.id}
                    </span>
                    <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                      {item.description}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {item.location_status} · Última verificación:{' '}
                    <span className="font-mono">
                      {item.last_verified_at ? item.last_verified_at.slice(0, 10) : 'Nunca'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    disabled={verifyingId === item.id}
                    onClick={() => handleVerifyItem(item, 'Conforme')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition"
                  >
                    ✓ Conforme
                  </button>
                  <button
                    disabled={verifyingId === item.id}
                    onClick={() => handleVerifyItem(item, 'Con observaciones')}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-xs font-semibold transition"
                  >
                    Observación
                  </button>
                  <button
                    disabled={verifyingId === item.id}
                    onClick={() => handleVerifyItem(item, 'No encontrado')}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold transition"
                  >
                    Faltante
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
