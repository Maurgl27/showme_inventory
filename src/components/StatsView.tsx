import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell
} from 'recharts';
import { Award, PieChart, ShieldCheck } from 'lucide-react';
import type { StatsResponse } from '../types';
import { formatPYG, formatPercent } from '../utils/format';

interface StatsViewProps {
  stats: StatsResponse | null;
  canViewCosts: boolean;
}

const CHART_COLORS = ['#0f766e', '#0284c7', '#4f46e5', '#d97706', '#059669', '#64748b'];

export const StatsView: React.FC<StatsViewProps> = ({ stats, canViewCosts }) => {
  if (!stats) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">Cargando estadísticas...</div>
    );
  }

  const shortCatName = (raw: string) => {
    const clean = raw.replace(/^\d+\.\s*/, '');
    if (clean.includes('Tecnología')) return 'Tecnología y Monitoreo';
    if (clean.includes('Campo')) return 'Campo y Herramientas';
    if (clean.includes('Infraestructura')) return 'Infraestructura Sede';
    if (clean.includes('Iluminación')) return 'Iluminación y Elec.';
    if (clean.includes('Oficina')) return 'Útiles de Oficina';
    if (clean.includes('Menaje')) return 'Menaje y Apoyo';
    return clean.slice(0, 22);
  };

  const unitChartData = stats.byCategory.map((c) => ({
    name: shortCatName(c.category_name),
    unidades: c.total_units,
    items: c.item_types,
    valor: c.total_value_pyg
  }));

  const kpis = stats.isoKpis;

  return (
    <div className="space-y-6">
      {/* ISO 9001 / 27001 KPIs */}
      {kpis && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand-700 dark:text-brand-400" />
                Indicadores Operativos ISO 9001 / ISO 27001
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Metas trimestrales de mejora continua y trazabilidad patrimonial
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Inventario Verificado (90d)
                </span>
                <span className="font-mono text-[11px] text-slate-400">Meta ≥ 98%</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {kpis.verifiedPercent.toFixed(1)}%
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    kpis.verifiedPercent >= 98 ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.min(100, kpis.verifiedPercent)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {kpis.verifiedCount} de {stats.totalItems} activos verificados físicamente
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Mantenimiento Preventivo al Día
                </span>
                <span className="font-mono text-[11px] text-slate-400">Meta ≥ 90%</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {kpis.maintenanceCompliancePercent.toFixed(1)}%
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    kpis.maintenanceCompliancePercent >= 90 ? 'bg-emerald-600' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(100, kpis.maintenanceCompliancePercent)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {kpis.maintenanceScheduledCount} programados · {kpis.maintenanceOverdueCount} vencidos
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Entregas con Acta Firmada
                </span>
                <span className="font-mono text-[11px] text-slate-400">Meta 100%</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {kpis.signedActasPercent.toFixed(1)}%
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    kpis.signedActasPercent >= 100 ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.min(100, kpis.signedActasPercent)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {kpis.signedActasCount} de {kpis.totalActasCount} actas firmadas
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Executive Table by Category */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              Valorización del Inventario por Categoría
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Resumen patrimonial actualizado en tiempo real desde SQLite
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200/80 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6">Categoría de Inventario</th>
                <th className="py-3 px-4 text-center">Tipos de Ítems</th>
                <th className="py-3 px-4 text-center">Unidades Totales</th>
                {canViewCosts && (
                  <>
                    <th className="py-3 px-4 text-right">Inversión Total (PYG)</th>
                    <th className="py-3 px-6 text-right">% del Inventario</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {stats.byCategory.map((cat, idx) => (
                <tr key={cat.category_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-3.5 px-6 font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    {cat.category_name}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-slate-700 dark:text-slate-300">
                    {cat.item_types}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-slate-700 dark:text-slate-300">
                    {cat.total_units}
                  </td>
                  {canViewCosts && (
                    <>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white">
                        {formatPYG(cat.total_value_pyg)}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <div className="w-20 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden hidden sm:block">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(2, cat.percentage * 100)}%`,
                                backgroundColor: CHART_COLORS[idx % CHART_COLORS.length]
                              }}
                            />
                          </div>
                          <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300 w-14 text-right">
                            {formatPercent(cat.percentage)}
                          </span>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 font-semibold text-sm">
                <td className="py-3.5 px-6 text-slate-900 dark:text-white">TOTAL INVENTARIO ACTIVO</td>
                <td className="py-3.5 px-4 text-center font-mono text-slate-900 dark:text-white">
                  {stats.totalItems}
                </td>
                <td className="py-3.5 px-4 text-center font-mono text-slate-900 dark:text-white">
                  {stats.totalUnits}
                </td>
                {canViewCosts && (
                  <>
                    <td className="py-3.5 px-4 text-right font-mono text-brand-700 dark:text-brand-400">
                      {formatPYG(stats.totalValuePyg)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono text-slate-900 dark:text-white">
                      100.00%
                    </td>
                  </>
                )}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Charts + Top Assets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Distribución de Unidades por Categoría
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Cantidad física acumulada en cada rubro operativo
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={unitChartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={135}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <Tooltip
                  formatter={(value: number) => [`${value} unid.`, 'Unidades']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: 12
                  }}
                />
                <Bar dataKey="unidades" radius={[0, 6, 6, 0]} barSize={20}>
                  {unitChartData.map((_entry, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {canViewCosts && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
              <Award className="w-4 h-4 text-amber-500" />
              Activos de Mayor Valor Patrimonial
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Ranking de los 8 equipos e infraestructura de mayor inversión
            </p>
            <div className="space-y-3">
              {stats.topAssets.map((asset, idx) => (
                <div
                  key={asset.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-400">#{idx + 1}</span>
                      <span className="text-xs font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {asset.id}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate mt-0.5">
                      {asset.description}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                      {formatPYG(asset.total_cost_pyg)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
