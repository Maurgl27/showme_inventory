import type { StatusColor } from '../types';

export function formatPYG(amount: number | null | undefined): string {
  const n = Math.round(Number(amount || 0));
  return `Gs. ${n.toLocaleString('es-PY')}`;
}

export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(2)}%`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const STATUS_COLOR_OPTIONS: { value: StatusColor; label: string; dotClass: string }[] = [
  { value: 'auto', label: 'Automático', dotClass: 'bg-gradient-to-r from-emerald-500 to-amber-500' },
  { value: 'emerald', label: 'Verde', dotClass: 'bg-emerald-500' },
  { value: 'amber', label: 'Amarillo', dotClass: 'bg-amber-500' },
  { value: 'sky', label: 'Azul', dotClass: 'bg-sky-500' },
  { value: 'rose', label: 'Rojo', dotClass: 'bg-rose-500' },
  { value: 'slate', label: 'Gris', dotClass: 'bg-slate-400' }
];

export const PRESET_STATUSES = [
  'Operativo',
  'En uso',
  'En Depósito',
  'Instalado',
  'En mantenimiento',
  'Stock Oficina',
  'Dañado / Roto',
  'Perdido',
  'Dado de baja',
  'Devuelto'
];

export const PRESET_LOCATIONS = [
  'Campo',
  'Sede',
  'Oficina',
  'Depósito',
  'Vehículo',
  'Taller',
  'Comedor/Campo',
  'Campo/Oficina'
];

export const MOVEMENT_STATUS_OPTIONS = [
  'Operativo',
  'En uso',
  'En Depósito',
  'Instalado',
  'En mantenimiento',
  'Dañado / Roto',
  'Perdido',
  'Dado de baja',
  'Devuelto'
];

const COLOR_CLASS_MAP: Record<Exclude<StatusColor, 'auto'>, string> = {
  emerald:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  amber:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  sky:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  rose:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  slate:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
};

export function getStatusBadgeClass(status: string, explicitColor?: StatusColor): string {
  if (explicitColor && explicitColor !== 'auto' && COLOR_CLASS_MAP[explicitColor]) {
    return COLOR_CLASS_MAP[explicitColor];
  }
  const s = (status || '').toLowerCase();
  if (s.includes('dañado') || s.includes('roto') || s.includes('perdido') || s.includes('baja')) {
    return COLOR_CLASS_MAP.rose;
  }
  if (s.includes('mantenimiento')) {
    return COLOR_CLASS_MAP.amber;
  }
  if (s.includes('uso') || s.includes('préstamo')) {
    return COLOR_CLASS_MAP.sky;
  }
  if (s.includes('depósito') || s.includes('deposito') || s.includes('stock')) {
    return COLOR_CLASS_MAP.slate;
  }
  return COLOR_CLASS_MAP.emerald;
}
