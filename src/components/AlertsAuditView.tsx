import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Plus,
  Printer,
  Save,
  Trash2,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Download
} from 'lucide-react';
import type {
  AuditCheck,
  AuditSchedule,
  AuditTemplate,
  Category,
  InventoryItem
} from '../types';
import { api } from '../api';
import {
  downloadIcsReminder,
  openGoogleCalendarReminder,
  type AlertSeverity,
  type SystemAlert
} from '../utils/alerts';
import { printAuditSheets } from '../utils/auditPrint';

interface AlertsAuditViewProps {
  alerts: SystemAlert[];
  schedules: AuditSchedule[];
  auditChecks: AuditCheck[];
  auditTemplates: AuditTemplate[];
  items: InventoryItem[];
  categories: Category[];
  userEmail?: string;
  onOpenItem: (itemId: string) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AlertsAuditView: React.FC<AlertsAuditViewProps> = ({
  alerts,
  schedules,
  auditChecks,
  auditTemplates,
  items,
  categories,
  userEmail,
  onOpenItem,
  onRefresh,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<'alerts' | 'schedules' | 'audit' | 'sheets'>('alerts');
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

  // Audit Sheets & Templates state
  const [sheetCatFilter, setSheetCatFilter] = useState('all');
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);
  const [draftTemplateItems, setDraftTemplateItems] = useState<string[]>([]);
  const [newTemplatePoint, setNewTemplatePoint] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Online audit sheet per-item interactive state
  const [onlineChecks, setOnlineChecks] = useState<Record<string, Record<number, boolean>>>({});
  const [onlineNotes, setOnlineNotes] = useState<Record<string, string>>({});
  const [savingSheetItemId, setSavingSheetItemId] = useState<string | null>(null);

  // Latest AuditCheck per item_id (auditChecks is ordered verified_at DESC)
  const latestCheckByItem = useMemo(() => {
    const map = new Map<string, AuditCheck>();
    for (const c of auditChecks) {
      if (!map.has(c.item_id)) {
        map.set(c.item_id, c);
      }
    }
    return map;
  }, [auditChecks]);

  const defaultTemplate = useMemo(
    () => auditTemplates.find((t) => t.is_default) || auditTemplates[0] || null,
    [auditTemplates]
  );

  const defaultChecklist = useMemo(
    () =>
      defaultTemplate?.items && defaultTemplate.items.length > 0
        ? defaultTemplate.items
        : [
            'Presencia física confirmada',
            'Etiqueta código SW / QR legible',
            'Estado físico externo conforme',
            'Limpieza y resguardo adecuados'
          ],
    [defaultTemplate]
  );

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

  const sheetItems = useMemo(() => {
    if (sheetCatFilter === 'all') return items;
    return items.filter((i) => i.category_id === sheetCatFilter);
  }, [items, sheetCatFilter]);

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

  const startEditingTemplate = (tpl: AuditTemplate) => {
    setEditingTemplateId(tpl.id);
    setDraftTemplateItems([...tpl.items]);
    setNewTemplatePoint('');
  };

  const handleSaveTemplate = async () => {
    if (editingTemplateId === null) return;
    setSavingTemplate(true);
    try {
      await api.updateAuditTemplate(editingTemplateId, { items: draftTemplateItems });
      setEditingTemplateId(null);
      await onRefresh();
      onNotify('Plantilla de auditoría actualizada.');
    } finally {
      setSavingTemplate(false);
    }
  };

  const toggleOnlinePoint = (itemId: string, pointIdx: number) => {
    setOnlineChecks((prev) => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || {}),
        [pointIdx]: !prev[itemId]?.[pointIdx]
      }
    }));
  };

  const handleCompleteOnlineSheet = async (item: InventoryItem, checklist: string[]) => {
    setSavingSheetItemId(item.id);
    try {
      const checkedMap = onlineChecks[item.id] || {};
      const results = checklist.map((label, idx) => ({
        label,
        passed: Boolean(checkedMap[idx])
      }));
      const allPassed = results.every((r) => r.passed);
      const statusFound: AuditCheck['status_found'] = allPassed
        ? 'Conforme'
        : 'Con observaciones';

      await api.recordAuditCheck({
        item_id: item.id,
        schedule_id: selectedScheduleId ? Number(selectedScheduleId) : null,
        status_found: statusFound,
        notes: onlineNotes[item.id] || '',
        checklist_results: results
      });
      await onRefresh();
      onNotify(`Auditoría de ${item.id} guardada (${statusFound}).`);
    } finally {
      setSavingSheetItemId(null);
    }
  };

  const renderStatusPill = (check?: AuditCheck) => {
    if (!check) {
      return <span className="text-slate-400">Última verificación: Nunca</span>;
    }
    const dateStr = check.verified_at.slice(0, 10);
    if (check.status_found === 'Conforme') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
          ✓ Conforme · {dateStr}
        </span>
      );
    }
    if (check.status_found === 'Con observaciones') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
          ⚠ Observación · {dateStr}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
        ✕ Faltante · {dateStr}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip + Sub-navigation */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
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
          <button
            onClick={() => setSubTab('sheets')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition ${
              subTab === 'sheets'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Hojas de Auditoría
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
                        <>
                          <button
                            onClick={() =>
                              openGoogleCalendarReminder({
                                title: alert.title,
                                description: alert.description,
                                dateStr: alert.dueDate!
                              })
                            }
                            title="Abrir en Google Calendar para agendar recordatorio"
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            Google Cal
                          </button>
                          <button
                            onClick={() =>
                              downloadIcsReminder({
                                title: alert.title,
                                description: alert.description,
                                dateStr: alert.dueDate!
                              })
                            }
                            title="Descargar archivo .ics (Outlook / Apple Calendar)"
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            .ics
                          </button>
                        </>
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
                Programá revisiones periódicas y agéndalas con 1 clic en Google Calendar o descargando .ics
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
                        openGoogleCalendarReminder({
                          title: `Control ISO: ${sch.name}`,
                          description: `Alcance: ${catLabel}`,
                          dateStr: sch.next_due_at,
                          intervalDays: sch.interval_days
                        })
                      }
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Google Calendar
                    </button>
                    <button
                      onClick={() =>
                        downloadIcsReminder({
                          title: `Control ISO: ${sch.name}`,
                          description: `Alcance: ${catLabel}`,
                          dateStr: sch.next_due_at,
                          intervalDays: sch.interval_days
                        })
                      }
                      title="Descargar archivo .ics para Outlook / Apple Calendar"
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Download className="w-3.5 h-3.5" />
                      .ics
                    </button>
                    <button
                      onClick={() => handleCompleteSchedule(sch)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completado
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

      {/* SUBTAB 3: MINI-AUDIT MODE (COLOR-CODED) */}
      {subTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Verificación Física Rápida (Meta ISO 9001 ≥ 98%)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Marcá cada activo verificado; el último resultado queda resaltado con su color correspondiente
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
            {auditItems.map((item) => {
              const lastCheck = latestCheckByItem.get(item.id);
              const status = lastCheck?.status_found;
              return (
                <div
                  key={item.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                        {item.id}
                      </span>
                      <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {item.description}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span>{item.location_status}</span>
                      <span>·</span>
                      {renderStatusPill(lastCheck)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      disabled={verifyingId === item.id}
                      onClick={() => handleVerifyItem(item, 'Conforme')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                        status === 'Conforme'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      ✓ Conforme
                    </button>
                    <button
                      disabled={verifyingId === item.id}
                      onClick={() => handleVerifyItem(item, 'Con observaciones')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                        status === 'Con observaciones'
                          ? 'bg-amber-600 text-white shadow-sm'
                          : 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      Observación
                    </button>
                    <button
                      disabled={verifyingId === item.id}
                      onClick={() => handleVerifyItem(item, 'No encontrado')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                        status === 'No encontrado'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      Faltante
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 4: AUDIT SHEETS (BASIC TEMPLATE EDITOR + PRINTABLE + ONLINE FILL) */}
      {subTab === 'sheets' && (
        <div className="space-y-6">
          {/* Template Editor */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Plantillas de Hoja de Auditoría (Básica y Especializadas)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Editá los puntos de la <strong>Auditoría Básica</strong> (usada por defecto) o de las plantillas para Dron, PC y Herramientas. También podés personalizar cada equipo en <em>Editar Activo → Mantenimiento ISO</em>.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {auditTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => startEditingTemplate(tpl)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    editingTemplateId === tpl.id
                      ? 'bg-brand-700 text-white border-brand-700'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-brand-500'
                  }`}
                >
                  {tpl.is_default ? '★ ' : ''}
                  {tpl.name} ({tpl.items.length})
                </button>
              ))}
            </div>

            {editingTemplateId !== null && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="space-y-2">
                  {draftTemplateItems.map((pt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400 w-5">{idx + 1}.</span>
                      <input
                        type="text"
                        value={pt}
                        onChange={(e) =>
                          setDraftTemplateItems((prev) =>
                            prev.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      <button
                        onClick={() =>
                          setDraftTemplateItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTemplatePoint}
                    onChange={(e) => setNewTemplatePoint(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (newTemplatePoint.trim()) {
                          setDraftTemplateItems((prev) => [...prev, newTemplatePoint.trim()]);
                          setNewTemplatePoint('');
                        }
                      }
                    }}
                    placeholder="Añadir nuevo punto de verificación..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newTemplatePoint.trim()) {
                        setDraftTemplateItems((prev) => [...prev, newTemplatePoint.trim()]);
                        setNewTemplatePoint('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Añadir
                  </button>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <button
                    onClick={() => setEditingTemplateId(null)}
                    className="px-3 py-1.5 text-xs text-slate-500"
                  >
                    Cerrar
                  </button>
                  <button
                    onClick={handleSaveTemplate}
                    disabled={savingTemplate}
                    className="px-4 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingTemplate ? 'Guardando...' : 'Guardar Plantilla'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Printable + Interactive Online Audit Generator */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Generar Hoja de Auditoría (Imprimir Física o Completar Online)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cada equipo muestra su <strong>Auditoría Particular</strong> si tiene una configurada, o la <strong>Auditoría Básica</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sheetCatFilter}
                  onChange={(e) => setSheetCatFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <option value="all">Todos los activos ({items.length})</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() =>
                    printAuditSheets({
                      title:
                        sheetCatFilter === 'all'
                          ? 'Auditoría General de Inventario'
                          : categories.find((c) => c.id === sheetCatFilter)?.name || 'Auditoría',
                      items: sheetItems,
                      defaultChecklist,
                      auditorName: userEmail
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir Hoja ({sheetItems.length})
                </button>
              </div>
            </div>

            {/* Interactive Online Audit Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-h-[620px] overflow-y-auto pr-1">
              {sheetItems.map((item) => {
                const hasCustom =
                  Array.isArray(item.audit_checklist) && item.audit_checklist.length > 0;
                const checklist = hasCustom ? item.audit_checklist! : defaultChecklist;
                const checkedMap = onlineChecks[item.id] || {};
                const lastCheck = latestCheckByItem.get(item.id);

                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                            {item.id}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              hasCustom
                                ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300'
                                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {hasCustom ? 'Particular' : 'Básica'}
                          </span>
                        </div>
                        <h4 className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                          {item.description}
                        </h4>
                      </div>
                      {renderStatusPill(lastCheck)}
                    </div>

                    <div className="space-y-1.5">
                      {checklist.map((point, idx) => (
                        <label
                          key={idx}
                          className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(checkedMap[idx])}
                            onChange={() => toggleOnlinePoint(item.id, idx)}
                            className="mt-0.5 rounded border-slate-300 text-brand-700"
                          />
                          <span>{point}</span>
                        </label>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <input
                        type="text"
                        value={onlineNotes[item.id] || ''}
                        onChange={(e) =>
                          setOnlineNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Observación opcional..."
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      <button
                        disabled={savingSheetItemId === item.id}
                        onClick={() => handleCompleteOnlineSheet(item, checklist)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 disabled:opacity-50"
                      >
                        {savingSheetItemId === item.id ? 'Guardando...' : 'Completar OK'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
