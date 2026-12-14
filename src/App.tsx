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
  KeyRound
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import type {
  AuditCheck,
  AuditSchedule,
  AuditTemplate,
  Category,
  InventoryItem,
  ItemMovement,
  SoftwareLicense,
  StatsResponse,
  TabKey
} from './types';
import { api } from './api';
import { supabase } from './lib/supabase';
import { computeSystemAlerts } from './utils/alerts';
import { LoginScreen } from './components/LoginScreen';
import { SetPasswordScreen } from './components/SetPasswordScreen';
import { InventoryView } from './components/InventoryView';
import { MovementsView } from './components/MovementsView';
import { AlertsAuditView } from './components/AlertsAuditView';
import { LicensesOffboardingView } from './components/LicensesOffboardingView';
import { StatsView } from './components/StatsView';
import { QrExcelView } from './components/QrExcelView';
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
      const [
        metaRes,
        itemsRes,
        movementsRes,
        statsRes,
        schedulesRes,
        checksRes,
        templatesRes,
        licensesRes
      ] = await Promise.all([
        api.getMeta(),
        api.getItems(),
        api.getMovements(),
        api.getStats(),
        api.getAuditSchedules(),
        api.getAuditChecks(),
        api.getAuditTemplates(),
        api.getSoftwareLicenses()
      ]);
      setCategories(metaRes.categories);
      setLanUrl(metaRes.lanUrl || window.location.origin);
      setItems(itemsRes);
      setMovements(movementsRes);
      setStats(statsRes);
      setSchedules(schedulesRes);
      setAuditChecks(checksRes);
      setAuditTemplates(templatesRes);
      setLicenses(licensesRes);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error conectando con Supabase');
    } finally {
      setLoading(false);
    }
  }, [notify]);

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
      setSession(nextSession);
      setAuthLoading(false);
      if (event === 'PASSWORD_RECOVERY') {
        setNeedsPasswordSetup(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    setLoading(true);
    refreshAll();
    // Deep link from scanned QR code (?item=SW-01-0001)
    const params = new URLSearchParams(window.location.search);
    const linkedItem = params.get('item');
    if (linkedItem) {
      setDetailItemId(linkedItem);
    }
  }, [session, refreshAll]);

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
      key: 'alerts',
      label: 'Alertas y Controles ISO',
      icon: <Bell className="w-4 h-4" />,
      badge: systemAlerts.length || undefined
    },
    {
      key: 'licenses',
      label: 'Licencias y Offboarding',
      icon: <KeyRound className="w-4 h-4" />,
      badge: licenses.length || undefined
    },
    {
      key: 'stats',
      label: 'Resumen y Estadísticas',
      icon: <BarChart3 className="w-4 h-4" />
    },
    {
      key: 'tools',
      label: 'Etiquetas QR y Excel',
      icon: <QrCode className="w-4 h-4" />
    }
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
      subtitle: 'Valorización patrimonial en PYG y metas de mejora continua (ISO 9001 / 27001)'
    },
    tools: {
      title: 'Etiquetas QR e Importación / Exportación Excel',
      subtitle: 'Generación de códigos QR imprimibles y sincronización con planillas .xlsx / .csv'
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
            <div className="font-semibold text-slate-700 dark:text-slate-200">Sesión activa</div>
            <div className="truncate font-mono text-[10px] mt-0.5">{session.user.email}</div>
          </div>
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
                    onResolve={handleResolveMovement}
                    onSignActa={handleSignActa}
                    onDelete={handleDeleteMovement}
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

                {activeTab === 'stats' && <StatsView stats={stats} />}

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
