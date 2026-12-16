import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  ArrowLeftRight,
  BarChart3,
  QrCode,
  Plus,
  Sun,
  Moon,
  Leaf,
  Menu,
  X,
  LogOut,
  Bell,
  KeyRound,
  Receipt,
  Users
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import type {
  AuditCheck,
  AuditSchedule,
  AuditTemplate,
  Category,
  InventoryItem,
  InvoiceRecord,
  ItemMovement,
  SoftwareLicense,
  StatsResponse,
  TabKey,
  UserProfile,
  UserRole
} from './types';
import { api } from './api';
import { supabase } from './lib/supabase';
import { getPermissions, ROLE_LABELS } from './lib/permissions';
import { computeSystemAlerts } from './utils/alerts';
import { LoginScreen } from './components/LoginScreen';
import { SetPasswordScreen } from './components/SetPasswordScreen';
import { InventoryView } from './components/InventoryView';
import { MovementsView } from './components/MovementsView';
import { AlertsAuditView } from './components/AlertsAuditView';
import { InvoicesView } from './components/InvoicesView';
import { LicensesOffboardingView } from './components/LicensesOffboardingView';
import { StatsView } from './components/StatsView';
import { QrExcelView } from './components/QrExcelView';
import { UsersRolesView } from './components/UsersRolesView';
import { ItemFormModal } from './components/ItemFormModal';
import { MovementModal } from './components/MovementModal';
import { ItemDetailModal } from './components/ItemDetailModal';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState<boolean>(() => {
    const hash = window.location.hash;
    return hash.includes('type=invite') || hash.includes('type=recovery');
  });
  const [activeTab, setActiveTab] = useState<TabKey>('inventory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dual theme: Light by default, persisted in localStorage
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('sw_theme');
    return saved === 'dark';
  });

  const [categories, setCategories] = useState<Category[]>([]);
  const [lanUrl, setLanUrl] = useState<string>('');
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<ItemMovement[]>([]);
  const [schedules, setSchedules] = useState<AuditSchedule[]>([]);
  const [auditChecks, setAuditChecks] = useState<AuditCheck[]>([]);
  const [auditTemplates, setAuditTemplates] = useState<AuditTemplate[]>([]);
  const [licenses, setLicenses] = useState<SoftwareLicense[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [driveWebhookUrl, setDriveWebhookUrl] = useState('');
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [rolePreview, setRolePreview] = useState<UserRole | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [movingItem, setMovingItem] = useState<InventoryItem | null>(null);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [qrPreselectedId, setQrPreselectedId] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('sw_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('sw_theme', 'light');
    }
  }, [darkMode]);

  const refreshAll = useCallback(async () => {
    try {
      const {
        data: { user }
      } = await supabase.auth.getUser();

      const profilePromise = user
        ? api.getMyProfile(user.id, user.email || '')
        : Promise.resolve(null);

      const [
        profileRes,
        metaRes,
        itemsRes,
        movementsRes,
        statsRes,
        schedulesRes,
        checksRes,
        templatesRes,
        licensesRes,
        invoicesRes,
        driveUrlRes
      ] = await Promise.all([
        profilePromise,
        api.getMeta(),
        api.getItems(),
        api.getMovements(),
        api.getStats(),
        api.getAuditSchedules(),
        api.getAuditChecks(),
        api.getAuditTemplates(),
        api.getSoftwareLicenses(),
        api.getInvoices(),
        api.getDriveWebhookUrl()
      ]);

      setMyProfile(profileRes);
      if (profileRes?.role === 'admin') {
        const profilesList = await api.getAllUserProfiles();
        setAllProfiles(profilesList);
      } else {
        setAllProfiles([]);
      }

      setCategories(metaRes.categories);
      setLanUrl(metaRes.lanUrl || window.location.origin);
      setItems(itemsRes);
      setMovements(movementsRes);
      setStats(statsRes);
      setSchedules(schedulesRes);
      setAuditChecks(checksRes);
      setAuditTemplates(templatesRes);
      setLicenses(licensesRes);
      setInvoices(invoicesRes);
      setDriveWebhookUrl(driveUrlRes);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error conectando con Supabase');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const realRole: UserRole = myProfile?.role || 'admin';
  const effectiveRole: UserRole = realRole === 'admin' && rolePreview ? rolePreview : realRole;
  const perms = useMemo(() => getPermissions(effectiveRole), [effectiveRole]);

  const systemAlerts = useMemo(
    () =>
      computeSystemAlerts({
        items,
        movements,
        schedules,
        licenses
      }),
    [items, movements, schedules, licenses]
  );

  const urgentAlertCount = useMemo(
    () => systemAlerts.filter((a) => a.severity === 'overdue' || a.severity === 'upcoming').length,
    [systemAlerts]
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession((prev) => {
        if (prev?.user?.id === nextSession?.user?.id && prev?.access_token === nextSession?.access_token) {
          return prev;
        }
        return nextSession;
      });
      setAuthLoading(false);
      if (event === 'PASSWORD_RECOVERY') {
        setNeedsPasswordSetup(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const sessionUserId = session?.user?.id ?? null;

  useEffect(() => {
    if (!sessionUserId) return;
    setLoading(true);
    refreshAll();
    // Deep link from scanned QR code (?item=SW-01-0001)
    const params = new URLSearchParams(window.location.search);
    const linkedItem = params.get('item');
    if (linkedItem) {
      setDetailItemId(linkedItem);
    }
  }, [sessionUserId, refreshAll]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setItems([]);
    setMovements([]);
    setStats(null);
  };

  const handleDeleteItem = async (item: InventoryItem) => {
    const confirmed = window.confirm(
      `¿Eliminar el activo ${item.id} (${item.description})? Esta acción también eliminará sus adjuntos e historial.`
    );
    if (!confirmed) return;
    await api.deleteItem(item.id);
    await refreshAll();
    notify(`Activo ${item.id} eliminado.`);
  };

  const handleResolveMovement = async (movement: ItemMovement) => {
    await api.resolveMovement(movement.id, 'Operativo - Campo');
    await refreshAll();
    notify(`Movimiento de ${movement.item_id} marcado como devuelto/resuelto.`);
  };

  const handleSignActa = async (movement: ItemMovement) => {
    await api.signMovementActa(movement.id);
    await refreshAll();
    notify(`Acta de ${movement.item_id} marcada como firmada.`);
  };

  const handleDeleteMovement = async (movement: ItemMovement) => {
    if (!window.confirm('¿Eliminar este registro del historial de movimientos?')) return;
    await api.deleteMovement(movement.id);
    await refreshAll();
    notify('Registro de movimiento eliminado.');
  };

  const navItems: { key: TabKey; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      key: 'inventory',
      label: 'Inventario Activo',
      icon: <Boxes className="w-4 h-4" />,
      badge: items.length
    },
    {
      key: 'movements',
      label: 'Movimientos y Actas',
      icon: <ArrowLeftRight className="w-4 h-4" />,
      badge: stats?.openMovementsCount || undefined
    },
    {
      key: 'invoices',
      label: 'Facturas y Drive',
      icon: <Receipt className="w-4 h-4" />,
      badge: invoices.length || undefined
    },
    {
      key: 'alerts',
      label: 'Alertas y Controles ISO',
      icon: <Bell className="w-4 h-4" />,
      badge: systemAlerts.length || undefined
    },
    ...(effectiveRole !== 'tecnico'
      ? [
          {
            key: 'licenses' as TabKey,
            label: 'Licencias y Offboarding',
            icon: <KeyRound className="w-4 h-4" />,
            badge: licenses.length || undefined
          }
        ]
      : []),
    {
      key: 'stats',
      label: 'Resumen y Estadísticas',
      icon: <BarChart3 className="w-4 h-4" />
    },
    {
      key: 'tools',
      label: 'Etiquetas QR y Excel',
      icon: <QrCode className="w-4 h-4" />
    },
    ...(perms.canManageUsers
      ? [
          {
            key: 'users' as TabKey,
            label: 'Usuarios y Roles',
            icon: <Users className="w-4 h-4" />,
            badge: allProfiles.length || undefined
          }
        ]
      : [])
  ];

  const pageTitles: Record<TabKey, { title: string; subtitle: string }> = {
    inventory: {
      title: 'Inventario General de Activos',
      subtitle: 'Control patrimonial bajo estándares ISO 9001 e ISO/IEC 27001'
    },
    movements: {
      title: 'Movimientos, Custodia y Actas Digitales',
      subtitle: 'Registro de entregas, devoluciones, checklist de accesorios y actas imprimibles'
    },
    invoices: {
      title: 'Facturas, Comprobantes y Respaldo Google Drive',
      subtitle: 'Carga centralizada de comprobantes, revisión contable y copia automática en Drive'
    },
    alerts: {
      title: 'Alertas ISO y Controles Periódicos',
      subtitle: 'Vencimientos de mantenimiento, calibraciones, controles cada X semanas y mini-auditorías'
    },
    licenses: {
      title: 'Licencias, Software y Offboarding',
      subtitle: 'Control de suscripciones corporativas y checklist de desvinculación (ISO 27001)'
    },
    stats: {
      title: 'Resumen Ejecutivo e Indicadores ISO',
      subtitle: 'Valorización patrimonial y metas de mejora continua (ISO 9001 / 27001)'
    },
    tools: {
      title: 'Etiquetas QR e Importación / Exportación Excel',
      subtitle: 'Generación de códigos QR imprimibles y sincronización con planillas .xlsx / .csv'
    },
    users: {
      title: 'Gestión de Usuarios y Niveles de Acceso',
      subtitle: 'Asignación de roles: Administrador, Técnico de Campo y Contador Externo'
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-400">
        Verificando sesión...
      </div>
    );
  }

  if (!session) {
    return (
      <LoginScreen darkMode={darkMode} onToggleTheme={() => setDarkMode((d) => !d)} />
    );
  }

  if (needsPasswordSetup) {
    return (
      <SetPasswordScreen
        email={session.user.email}
        onDone={() => {
          setNeedsPasswordSetup(false);
          notify('Contraseña guardada correctamente.');
        }}
      />
    );
  }

  if (myProfile && !myProfile.active) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Acceso Suspendido</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tu cuenta ({session.user.email}) fue desactivada temporalmente por un administrador.
          </p>
          <button
            onClick={handleSignOut}
            className="px-4 py-2 rounded-xl bg-brand-700 text-white text-xs font-semibold"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-700 text-white flex items-center justify-center shadow-sm">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                SHOWMEWHERE E.A.S.
              </h1>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                RUC: 80174669-8
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((nav) => {
            const active = activeTab === nav.key;
            return (
              <button
                key={nav.key}
                onClick={() => setActiveTab(nav.key)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between transition ${
                  active
                    ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {nav.icon}
                  {nav.label}
                </span>
                {nav.badge !== undefined && (
                  <span
                    className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                      active
                        ? 'bg-brand-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {nav.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={session.user.email || ''}>
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Sesión activa</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${ROLE_LABELS[effectiveRole].badgeClass}`}
              >
                {ROLE_LABELS[effectiveRole].label}
              </span>
            </div>
            <div className="truncate font-mono text-[10px] mt-1">{session.user.email}</div>
          </div>

          {realRole === 'admin' && (
            <div className="space-y-1">
              <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                Probar vista como:
              </label>
              <select
                value={rolePreview || 'admin'}
                onChange={(e) => {
                  const v = e.target.value as UserRole;
                  setRolePreview(v === 'admin' ? null : v);
                  setActiveTab('inventory');
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700"
              >
                <option value="admin">Administrador (Real)</option>
                <option value="tecnico">Técnico / Campo (Preview)</option>
                <option value="contador">Contador Externo (Preview)</option>
              </select>
            </div>
          )}

          <button
            onClick={handleSignOut}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 flex items-center justify-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-brand-700 text-white flex items-center justify-center">
                  <Leaf className="w-4 h-4" />
                </div>
                <span className="text-sm font-bold">SHOWMEWHERE</span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {navItems.map((nav) => (
                <button
                  key={nav.key}
                  onClick={() => {
                    setActiveTab(nav.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2.5 ${
                    activeTab === nav.key
                      ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {nav.icon}
                  {nav.label}
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-20 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-8 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {pageTitles[activeTab].title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                  {pageTitles[activeTab].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={() => setActiveTab('alerts')}
                title="Ver alertas y controles ISO"
                className="relative p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                <Bell className="w-4 h-4" />
                {systemAlerts.length > 0 && (
                  <span
                    className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${
                      urgentAlertCount > 0 ? 'bg-rose-600' : 'bg-sky-600'
                    }`}
                  >
                    {systemAlerts.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setDarkMode((d) => !d)}
                title={darkMode ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              {perms.canCreateEditItems && (
                <button
                  onClick={() => {
                    setEditingItem(null);
                    setFormOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo Activo</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 px-4 sm:px-8 py-6">
          <div className="max-w-7xl mx-auto">
            {loading ? (
              <div className="py-20 text-center text-sm text-slate-400">
                Cargando inventario de SHOWMEWHERE E.A.S...
              </div>
            ) : (
              <>
                {activeTab === 'inventory' && (
                  <InventoryView
                    items={items}
                    categories={categories}
                    stats={stats}
                    canViewCosts={perms.canViewCosts}
                    canCreateEdit={perms.canCreateEditItems}
                    canDelete={perms.canDeleteItems}
                    canCreateMovements={perms.canCreateMovements}
                    onViewDetail={(item) => setDetailItemId(item.id)}
                    onEditItem={(item) => {
                      setEditingItem(item);
                      setFormOpen(true);
                    }}
                    onMoveItem={(item) => setMovingItem(item)}
                    onDeleteItem={handleDeleteItem}
                    onQuickQr={(item) => {
                      setQrPreselectedId(item.id);
                      setActiveTab('tools');
                    }}
                  />
                )}

                {activeTab === 'movements' && (
                  <MovementsView
                    movements={movements}
                    canEdit={perms.canCreateMovements}
                    canDelete={perms.canDeleteItems}
                    onResolve={handleResolveMovement}
                    onSignActa={handleSignActa}
                    onDelete={handleDeleteMovement}
                  />
                )}

                {activeTab === 'invoices' && (
                  <InvoicesView
                    invoices={invoices}
                    items={items}
                    driveWebhookUrl={driveWebhookUrl}
                    canUpload={perms.canUploadInvoices}
                    canVerify={perms.canVerifyInvoices}
                    canDelete={perms.canDeleteInvoices}
                    canViewCosts={perms.canViewCosts}
                    canManageDrive={perms.canManageDrive}
                    onRefresh={refreshAll}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'alerts' && (
                  <AlertsAuditView
                    alerts={systemAlerts}
                    schedules={schedules}
                    auditChecks={auditChecks}
                    auditTemplates={auditTemplates}
                    items={items}
                    categories={categories}
                    userEmail={session.user.email}
                    onOpenItem={(id) => setDetailItemId(id)}
                    onRefresh={refreshAll}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'licenses' && (
                  <LicensesOffboardingView
                    licenses={licenses}
                    items={items}
                    onRefresh={refreshAll}
                    onMoveItem={(item) => setMovingItem(item)}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'stats' && (
                  <StatsView stats={stats} canViewCosts={perms.canViewCosts} />
                )}

                {activeTab === 'tools' && (
                  <QrExcelView
                    items={items}
                    categories={categories}
                    byCategory={stats?.byCategory || []}
                    lanUrl={lanUrl}
                    preselectedId={qrPreselectedId}
                    onImported={refreshAll}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'users' && perms.canManageUsers && (
                  <UsersRolesView
                    profiles={allProfiles}
                    currentUserId={session.user.id}
                    onRefresh={refreshAll}
                    onNotify={notify}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <ItemFormModal
        isOpen={formOpen}
        categories={categories}
        auditTemplates={auditTemplates}
        editingItem={editingItem}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          refreshAll();
          notify(editingItem ? 'Activo actualizado correctamente.' : 'Nuevo activo registrado.');
        }}
      />

      <MovementModal
        item={movingItem}
        onClose={() => setMovingItem(null)}
        onSaved={() => {
          refreshAll();
          notify('Movimiento registrado en el historial.');
        }}
      />

      <ItemDetailModal
        itemId={detailItemId}
        lanUrl={lanUrl}
        canViewCosts={perms.canViewCosts}
        canEdit={perms.canCreateEditItems}
        canMove={perms.canCreateMovements}
        onClose={() => setDetailItemId(null)}
        onEdit={(item) => {
          setEditingItem(item);
          setFormOpen(true);
        }}
        onMove={(item) => setMovingItem(item)}
        onChanged={refreshAll}
      />

      {/* Toast */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium shadow-xl border border-slate-700/80">
          {toast}
        </div>
      )}
    </div>
  );
}
