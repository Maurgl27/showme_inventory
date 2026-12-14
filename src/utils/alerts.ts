import type { AuditSchedule, InventoryItem, ItemMovement, SoftwareLicense } from '../types';

export type AlertSeverity = 'overdue' | 'upcoming' | 'gap';
export type AlertKind =
  | 'maintenance'
  | 'calibration'
  | 'warranty'
  | 'audit'
  | 'license'
  | 'acta'
  | 'security';

export interface SystemAlert {
  id: string;
  severity: AlertSeverity;
  kind: AlertKind;
  title: string;
  description: string;
  dueDate?: string;
  daysDiff?: number;
  itemId?: string;
  scheduleId?: number;
  licenseId?: number;
}

function diffDaysFromToday(dateStr: string): number {
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00`);
  const target = new Date(`${dateStr.slice(0, 10)}T12:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeSystemAlerts(params: {
  items: InventoryItem[];
  movements: ItemMovement[];
  schedules: AuditSchedule[];
  licenses: SoftwareLicense[];
}): SystemAlert[] {
  const alerts: SystemAlert[] = [];
  const { items, movements, schedules, licenses } = params;

  // 1. Item-level Maintenance, Calibration, Warranty & Security Gaps
  for (const item of items) {
    if (item.next_maintenance_at) {
      const diff = diffDaysFromToday(item.next_maintenance_at);
      if (diff < 0) {
        alerts.push({
          id: `maint-over-${item.id}`,
          severity: 'overdue',
          kind: 'maintenance',
          title: `Mantenimiento vencido · ${item.id}`,
          description: `${item.description} (venció hace ${Math.abs(diff)} días)`,
          dueDate: item.next_maintenance_at,
          daysDiff: diff,
          itemId: item.id
        });
      } else if (diff <= 14) {
        alerts.push({
          id: `maint-up-${item.id}`,
          severity: 'upcoming',
          kind: 'maintenance',
          title: `Mantenimiento próximo · ${item.id}`,
          description: `${item.description} (en ${diff === 0 ? 'hoy' : `${diff} días`})`,
          dueDate: item.next_maintenance_at,
          daysDiff: diff,
          itemId: item.id
        });
      }
    }

    if (item.next_calibration_at) {
      const diff = diffDaysFromToday(item.next_calibration_at);
      if (diff < 0) {
        alerts.push({
          id: `cal-over-${item.id}`,
          severity: 'overdue',
          kind: 'calibration',
          title: `Calibración vencida (ISO 9001 7.1.5) · ${item.id}`,
          description: `${item.description} (venció hace ${Math.abs(diff)} días)`,
          dueDate: item.next_calibration_at,
          daysDiff: diff,
          itemId: item.id
        });
      } else if (diff <= 14) {
        alerts.push({
          id: `cal-up-${item.id}`,
          severity: 'upcoming',
          kind: 'calibration',
          title: `Calibración próxima · ${item.id}`,
          description: `${item.description} (en ${diff === 0 ? 'hoy' : `${diff} días`})`,
          dueDate: item.next_calibration_at,
          daysDiff: diff,
          itemId: item.id
        });
      }
    }

    if (item.warranty_expires_at) {
      const diff = diffDaysFromToday(item.warranty_expires_at);
      if (diff >= 0 && diff <= 30) {
        alerts.push({
          id: `war-up-${item.id}`,
          severity: 'upcoming',
          kind: 'warranty',
          title: `Garantía por vencer · ${item.id}`,
          description: `${item.description} (vence en ${diff} días)`,
          dueDate: item.warranty_expires_at,
          daysDiff: diff,
          itemId: item.id
        });
      }
    }

    if (item.data_classification === 'Confidencial' && item.disk_encrypted === 'No') {
      alerts.push({
        id: `sec-enc-${item.id}`,
        severity: 'gap',
        kind: 'security',
        title: `Equipo confidencial sin cifrado (ISO 27001) · ${item.id}`,
        description: `${item.description} — Activar cifrado de disco`,
        itemId: item.id
      });
    }

    if (item.disposal_date && !item.secure_wipe_verified) {
      alerts.push({
        id: `sec-wipe-${item.id}`,
        severity: 'gap',
        kind: 'security',
        title: `Baja sin borrado seguro verificado · ${item.id}`,
        description: `${item.description} — Confirmar sanitización de datos`,
        itemId: item.id
      });
    }
  }

  // 2. Periodic Inventory Audit Schedules
  for (const sch of schedules) {
    if (!sch.active) continue;
    const diff = diffDaysFromToday(sch.next_due_at);
    const lead = Number(sch.lead_days_warning ?? 5);
    if (diff < 0) {
      alerts.push({
        id: `audit-over-${sch.id}`,
        severity: 'overdue',
        kind: 'audit',
        title: `Control de inventario vencido: ${sch.name}`,
        description: `Debía ejecutarse el ${sch.next_due_at} (cada ${sch.interval_days} días)`,
        dueDate: sch.next_due_at,
        daysDiff: diff,
        scheduleId: sch.id
      });
    } else if (diff <= lead) {
      alerts.push({
        id: `audit-up-${sch.id}`,
        severity: 'upcoming',
        kind: 'audit',
        title: `Control de inventario próximo: ${sch.name}`,
        description: `Programado para ${sch.next_due_at} (en ${diff === 0 ? 'hoy' : `${diff} días`})`,
        dueDate: sch.next_due_at,
        daysDiff: diff,
        scheduleId: sch.id
      });
    }
  }

  // 3. Unsigned Custody Actas
  for (const m of movements) {
    if (!m.acta_signed) {
      alerts.push({
        id: `acta-gap-${m.id}`,
        severity: 'gap',
        kind: 'acta',
        title: `Acta pendiente de firma · ${m.item_id}`,
        description: `${m.item_description || m.item_id} — Responsable: ${m.responsible || 'Sin asignar'}`,
        itemId: m.item_id
      });
    }
  }

  // 4. Software Licenses expiring
  for (const lic of licenses) {
    if (lic.status === 'Revocada' || !lic.renewal_date) continue;
    const diff = diffDaysFromToday(lic.renewal_date);
    if (diff < 0) {
      alerts.push({
        id: `lic-over-${lic.id}`,
        severity: 'overdue',
        kind: 'license',
        title: `Licencia vencida: ${lic.software_name}`,
        description: `Asignada a ${lic.assigned_to || 'Equipo'} (venció ${lic.renewal_date})`,
        dueDate: lic.renewal_date,
        daysDiff: diff,
        licenseId: lic.id
      });
    } else if (diff <= 15) {
      alerts.push({
        id: `lic-up-${lic.id}`,
        severity: 'upcoming',
        kind: 'license',
        title: `Licencia por renovar: ${lic.software_name}`,
        description: `Asignada a ${lic.assigned_to || 'Equipo'} (vence en ${diff} días)`,
        dueDate: lic.renewal_date,
        daysDiff: diff,
        licenseId: lic.id
      });
    }
  }

  const order: Record<AlertSeverity, number> = { overdue: 0, upcoming: 1, gap: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function openGoogleCalendarReminder(params: {
  title: string;
  description: string;
  dateStr: string;
  intervalDays?: number;
}) {
  const start = params.dateStr.replace(/-/g, '');
  const nextDay = new Date(`${params.dateStr.slice(0, 10)}T12:00:00`);
  nextDay.setDate(nextDay.getDate() + 1);
  const end = nextDay.toISOString().slice(0, 10).replace(/-/g, '');

  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', `[SHOWMEWHERE ISO] ${params.title}`);
  url.searchParams.set('dates', `${start}/${end}`);
  url.searchParams.set(
    'details',
    `${params.description}\n\nSistema de Inventario: ${window.location.origin}`
  );
  if (params.intervalDays && params.intervalDays > 0) {
    url.searchParams.set('recur', `RRULE:FREQ=DAILY;INTERVAL=${params.intervalDays}`);
  }
  window.open(url.toString(), '_blank', 'noopener,noreferrer');
}

export function downloadIcsReminder(params: {
  title: string;
  description: string;
  dateStr: string;
  intervalDays?: number;
}) {
  const cleanDate = params.dateStr.replace(/-/g, '');
  const uid = `sw-${Date.now()}@showmewhere.com`;
  const rrule = params.intervalDays
    ? `RRULE:FREQ=DAILY;INTERVAL=${params.intervalDays}`
    : '';

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SHOWMEWHERE EAS//Inventario ISO//ES',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART;VALUE=DATE:${cleanDate}`,
    `SUMMARY:${params.title}`,
    `DESCRIPTION:${params.description.replace(/\n/g, ' ')}`,
    ...(rrule ? [rrule] : []),
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Recordatorio_ISO_${cleanDate}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
