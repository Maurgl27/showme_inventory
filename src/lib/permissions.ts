import type { UserRole } from '../types';

export interface RolePermissions {
  canViewCosts: boolean;
  canCreateEditItems: boolean;
  canDeleteItems: boolean;
  canCreateMovements: boolean;
  canEditAuditTemplates: boolean;
  canUploadInvoices: boolean;
  canVerifyInvoices: boolean;
  canDeleteInvoices: boolean;
  canManageUsers: boolean;
  canManageDrive: boolean;
  canManageLicenses: boolean;
}

export const ROLE_LABELS: Record<UserRole, { label: string; badgeClass: string; summary: string }> = {
  admin: {
    label: 'Administrador',
    badgeClass:
      'bg-brand-50 text-brand-800 border-brand-200 dark:bg-brand-950/70 dark:text-brand-300 dark:border-brand-800',
    summary: 'Control total: inventario, costos, usuarios, Google Drive y borrado.'
  },
  tecnico: {
    label: 'Técnico / Campo',
    badgeClass:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
    summary: 'Operación en campo: equipos (sin precios), actas, mantenimiento, auditorías y subir facturas.'
  },
  contador: {
    label: 'Contador Externo',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    summary: 'Solo lectura de inventario valorizado, verificación de facturas, Drive y reportes Excel.'
  }
};

export function getPermissions(role: UserRole): RolePermissions {
  if (role === 'admin') {
    return {
      canViewCosts: true,
      canCreateEditItems: true,
      canDeleteItems: true,
      canCreateMovements: true,
      canEditAuditTemplates: true,
      canUploadInvoices: true,
      canVerifyInvoices: true,
      canDeleteInvoices: true,
      canManageUsers: true,
      canManageDrive: true,
      canManageLicenses: true
    };
  }

  if (role === 'contador') {
    return {
      canViewCosts: true,
      canCreateEditItems: false,
      canDeleteItems: false,
      canCreateMovements: false,
      canEditAuditTemplates: false,
      canUploadInvoices: false,
      canVerifyInvoices: true,
      canDeleteInvoices: false,
      canManageUsers: false,
      canManageDrive: false,
      canManageLicenses: false
    };
  }

  // tecnico
  return {
    canViewCosts: false,
    canCreateEditItems: true,
    canDeleteItems: false,
    canCreateMovements: true,
    canEditAuditTemplates: false,
    canUploadInvoices: true,
    canVerifyInvoices: false,
    canDeleteInvoices: false,
    canManageUsers: false,
    canManageDrive: false,
    canManageLicenses: false
  };
}
