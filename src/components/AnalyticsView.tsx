import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import {
  ActivityLogItem,
  AnalyticsRange,
  ConnectionRequest,
  ConnectionStatus,
  CurrencyCode,
} from '../types';
import { formatMoney } from '../data/rdcData';

interface AnalyticsViewProps {
  totalViews: number;
  profileViewsHistory: { label: string; views: number; contacts: number; matches: number }[];
  categoryBreakdown: { name: string; talents: number; opportunites: number; total: number }[];
  provinceBreakdown: { province: string; total: number }[];
  connections: ConnectionRequest[];
  applicationsCount: number;
  opportunitiesCount: number;
  activityLog: ActivityLogItem[];
  currency: CurrencyCode;
  exchangeRateCdf: number;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onExportCsv: () => void;
  onOpenPremium: () => void;
}

const RANGE_MULTIPLIER: Record<AnalyticsRange, number> = {
  [AnalyticsRange.D7]: 0.25,
  [AnalyticsRange.D30]: 1,
  [AnalyticsRange.D90]: 2.6,
  [AnalyticsRange.M12]: 9.4,
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  totalViews,
  profileViewsHistory,
  categoryBreakdown,
  provinceBreakdown,
  connections,
  applicationsCount,
  opportunitiesCount,
  activityLog,
  currency,
  exchangeRateCdf,
  onChangeCurrency,
  onExportCsv,
  onOpenPremium,
}) => {
  const [range, setRange] = useState<AnalyticsRange>(AnalyticsRange.D30);
  const multiplier = RANGE_MULTIPLIER[range];

  const scaledSeries = useMemo(
    () =>
      profileViewsHistory.map((point) => ({
        label: point.label,
        Vues: Math.max(1, Math.round(point.views * multiplier)),
        Contacts: Math.max(1, Math.round(point.contacts * multiplier)),
      })),
    [profileViewsHistory, multiplier]
  );

  const displayViews = Math.round(totalViews * multiplier);
  const acceptedConnections = connections.filter(
    (c) => c.status === ConnectionStatus.ACCEPTED
  ).length;
  const responseRate =
    connections.length > 0
      ? Math.round(
          (connections.filter((c) => c.status !== ConnectionStatus.PENDING).length /
            connections.length) *
            100
        )
      : 0;

  const pipelineUsd = useMemo(
    () =>
      activityLog.reduce((sum, item) => sum + (item.amountUsd ?? 0), 0),
    [activityLog]
  );

  const maxProvinceTotal = Math.max(1, ...provinceBreakdown.map((p) => p.total));

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 pb-20 pt-8 sm:pt-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1526]">
            Tableau de bord analytique (RDC)
          </h1>
          <p className="mt-1.5 text-sm text-[#42526B]">
            Performance par province, visibilité des profils et volume d’opportunités en {currency}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0]/70 p-1">
            {[CurrencyCode.USD, CurrencyCode.CDF].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeCurrency(code)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-mono font-medium cursor-pointer ${
                  currency === code
                    ? 'bg-white text-[#0052A3] shadow-xs'
                    : 'text-[#42526B] hover:text-[#0B1526]'
                }`}
              >
                {code === CurrencyCode.USD ? 'USD ($)' : 'FC'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0]/70 p-1">
            {Object.values(AnalyticsRange).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  range === r
                    ? 'bg-white text-[#0B1526] shadow-xs'
                    : 'text-[#42526B] hover:text-[#0B1526]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-medium text-[#0B1526] hover:border-[#0052A3] hover:text-[#0052A3] whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exporter CSV</span>
          </button>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#E2E8F0] bg-white">
        <div className="p-6 border-b lg:border-b-0 border-r border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">Vues de profil ({range})</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {displayViews.toLocaleString('fr-FR')}
          </p>
          <p className="mt-1 font-mono text-xs text-[#0052A3] tabular-nums">+24 % vs période préc.</p>
        </div>
        <div className="p-6 border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">Volume d’opportunités suivi</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {formatMoney(pipelineUsd, currency, exchangeRateCdf)}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            1 $ ≈ {exchangeRateCdf.toLocaleString('fr-FR')} FC
          </p>
        </div>
        <div className="p-6 border-r border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">Taux de réponse</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {responseRate}%
          </p>
          <p className="mt-1 font-mono text-xs text-[#0052A3] tabular-nums">
            {acceptedConnections} relation{acceptedConnections > 1 ? 's' : ''} active{acceptedConnections > 1 ? 's' : ''}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B]">Candidatures actives</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {applicationsCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Sur {opportunitiesCount} offres RDC</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0B1526]">
                Évolution de la visibilité et des contacts
              </h2>
              <p className="text-xs text-[#64748B]">
                Consultations de votre profil comparées aux mises en relation directes
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#42526B]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0052A3]" />
                Vues
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#D4A500]" />
                Contacts
              </span>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={scaledSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="congoViewsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0052A3" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0052A3" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                    color: '#0B1526',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Vues"
                  stroke="#0052A3"
                  strokeWidth={2.2}
                  fill="url(#congoViewsFill)"
                />
                <Area
                  type="monotone"
                  dataKey="Contacts"
                  stroke="#D4A500"
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Province Activity */}
        <section className="lg:col-span-4 rounded-xl border border-[#E2E8F0] bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0B1526]">
              Activité par province (RDC)
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Répartition des talents et opportunités enregistrés
            </p>

            <div className="mt-6 space-y-4">
              {provinceBreakdown.map((item) => (
                <div key={item.province} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="text-[#0B1526] font-medium">{item.province}</span>
                    <span className="font-mono text-xs font-semibold text-[#0052A3] tabular-nums">
                      {item.total}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className="h-full rounded-full bg-[#0052A3]"
                      style={{ width: `${Math.round((item.total / maxProvinceTotal) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPremium}
            className="mt-6 border-t border-[#E2E8F0] pt-4 text-left text-xs font-medium text-[#0052A3] hover:underline cursor-pointer"
          >
            Débloquer la visibilité prioritaire sur les 26 provinces →
          </button>
        </section>
      </div>

      {/* Category Distribution + Activity Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-[#0B1526]">
            Activité par catégorie
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B] mb-5">
            Cumul des profils vérifiés et opportunités publiées
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryBreakdown}
                layout="vertical"
                margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={126}
                  tick={{ fill: '#0B1526', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="talents" name="Profils" fill="#0B1526" radius={[0, 4, 4, 0]} />
                <Bar
                  dataKey="opportunites"
                  name="Opportunités"
                  fill="#0052A3"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="px-6 py-5 border-b border-[#E2E8F0]">
            <h2 className="font-display text-lg font-semibold text-[#0B1526]">
              Journal des interactions récentes
            </h2>
            <p className="text-xs text-[#64748B]">
              Suivi consolidé des contacts, provinces et valeurs ({currency})
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F6F8FB] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-3">Interlocuteur</th>
                  <th className="py-3 px-3">Province</th>
                  <th className="py-3 px-3">Statut</th>
                  <th className="py-3 px-5 text-right">Valeur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-sm">
                {activityLog.slice(0, 8).map((row) => (
                  <tr key={row.id} className="hover:bg-[#F6F8FB]/70 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs text-[#64748B] whitespace-nowrap tabular-nums">
                      {row.date}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#0B1526] whitespace-nowrap">{row.actor}</p>
                      <p className="text-xs text-[#64748B]">{row.action}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#42526B] whitespace-nowrap">
                      {row.province}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs font-medium">
                      <span
                        className={
                          row.status === 'Validé'
                            ? 'text-[#0052A3]'
                            : row.status === 'En attente'
                              ? 'text-[#8A6400]'
                              : 'text-[#0B1526]'
                        }
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-xs font-medium text-[#0B1526] whitespace-nowrap tabular-nums">
                      {row.amountUsd !== undefined
                        ? formatMoney(row.amountUsd, currency, exchangeRateCdf)
                        : row.impactValue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
