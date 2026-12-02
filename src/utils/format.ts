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

export function getStatusBadgeClass(status: string): string {
  const s = (status || '').toLowerCase();
  if (s.includes('dañado') || s.includes('roto') || s.includes('perdido') || s.includes('baja')) {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60';
  }
  if (s.includes('mantenimiento')) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60';
  }
  if (s.includes('uso') || s.includes('préstamo')) {
    return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60';
  }
  if (s.includes('instalado')) {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60';
  }
  if (s.includes('depósito') || s.includes('stock')) {
    return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
  return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60';
}

export const MOVEMENT_STATUS_OPTIONS = [
  'En uso / Campo',
  'En mantenimiento',
  'Dañado / Roto',
  'Perdido',
  'Dado de baja',
  'Operativo - Campo',
  'En Depósito / Campo',
  'Instalado - Sede'
];
