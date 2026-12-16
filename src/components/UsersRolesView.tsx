import React, { useState } from 'react';
import { Users, ShieldCheck, ExternalLink, CheckCircle2 } from 'lucide-react';
import type { UserProfile, UserRole } from '../types';
import { api } from '../api';
import { ROLE_LABELS } from '../lib/permissions';

interface UsersRolesViewProps {
  profiles: UserProfile[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const UsersRolesView: React.FC<UsersRolesViewProps> = ({
  profiles,
  currentUserId,
  onRefresh,
  onNotify
}) => {
  const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const handleRoleChange = async (profile: UserProfile, role: UserRole) => {
    setSavingId(profile.user_id);
    try {
      await api.updateUserProfile(profile.user_id, { role });
      await onRefresh();
      onNotify(`Rol de ${profile.email} actualizado a ${ROLE_LABELS[role].label}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo actualizar el rol');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveName = async (profile: UserProfile) => {
    const fullName = (nameDrafts[profile.user_id] ?? profile.full_name ?? '').trim();
    setSavingId(profile.user_id);
    try {
      await api.updateUserProfile(profile.user_id, { full_name: fullName });
      await onRefresh();
      onNotify('Nombre guardado.');
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleActive = async (profile: UserProfile) => {
    if (profile.user_id === currentUserId) {
      onNotify('No podés suspender tu propio usuario administrador.');
      return;
    }
    setSavingId(profile.user_id);
    try {
      await api.updateUserProfile(profile.user_id, { active: !profile.active });
      await onRefresh();
      onNotify(profile.active ? 'Usuario suspendido.' : 'Usuario reactivado.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Role Explanation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['admin', 'tecnico', 'contador'] as UserRole[]).map((roleKey) => {
          const info = ROLE_LABELS[roleKey];
          return (
            <div
              key={roleKey}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-2"
            >
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${info.badgeClass}`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {info.label}
              </span>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {info.summary}
              </p>
            </div>
          );
        })}
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-brand-700 dark:text-brand-400" />
              Usuarios y Niveles de Acceso ({profiles.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Los nuevos usuarios creados en Supabase Auth aparecen acá automáticamente con rol Técnico.
            </p>
          </div>

          <a
            href="https://supabase.com/dashboard/project/jgtftduclbpfkegibhpd/auth/users"
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Invitar Usuario en Supabase
          </a>
        </div>

        {profiles.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
            No se encontraron perfiles todavía. Ejecutá el script SQL{' '}
            <code className="font-mono">supabase/migrations/20261216_roles_invoices_drive.sql</code> en
            Supabase SQL Editor para inicializar los roles.
          </div>
        ) : (
          <div className="space-y-2.5">
            {profiles.map((p) => {
              const isMe = p.user_id === currentUserId;
              return (
                <div
                  key={p.user_id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white font-mono">
                        {p.email}
                      </span>
                      {isMe && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                          Tu cuenta
                        </span>
                      )}
                      {!p.active && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          Suspendido
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={nameDrafts[p.user_id] ?? p.full_name ?? ''}
                        onChange={(e) =>
                          setNameDrafts((prev) => ({ ...prev, [p.user_id]: e.target.value }))
                        }
                        placeholder="Nombre y Apellido"
                        className="px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 w-44"
                      />
                      <button
                        disabled={savingId === p.user_id}
                        onClick={() => handleSaveName(p)}
                        title="Guardar nombre"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 hover:text-brand-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <select
                      disabled={savingId === p.user_id}
                      value={p.role}
                      onChange={(e) => handleRoleChange(p, e.target.value as UserRole)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="admin">Administrador</option>
                      <option value="tecnico">Técnico / Campo</option>
                      <option value="contador">Contador Externo</option>
                    </select>

                    {!isMe && (
                      <button
                        disabled={savingId === p.user_id}
                        onClick={() => handleToggleActive(p)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          p.active
                            ? 'border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {p.active ? 'Suspender' : 'Reactivar'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
