import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  MapPin,
  Search,
  Send,
  X,
  ArrowUpRight,
} from 'lucide-react';
import {
  Application,
  ApplicationStatus,
  CurrencyCode,
  Opportunity,
  OpportunityType,
  TalentCategory,
} from '../types';
import { CATEGORY_OPTIONS } from '../data/seedData';
import {
  ALL_PROVINCES_OPTION,
  RDC_PROVINCE_NAMES,
  formatMoneyRange,
} from '../data/rdcData';

interface OpportunitiesViewProps {
  opportunities: Opportunity[];
  savedIds: string[];
  applications: Application[];
  currentUserId: string;
  currency: CurrencyCode;
  exchangeRateCdf: number;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onToggleSave: (oppId: string) => void;
  onApply: (opportunityId: string, message: string, proposedRate: string) => void;
  onWithdraw: (applicationId: string) => void;
  onOpenPublish: () => void;
}

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({
  opportunities,
  savedIds,
  applications,
  currentUserId,
  currency,
  exchangeRateCdf,
  onChangeCurrency,
  onToggleSave,
  onApply,
  onWithdraw,
  onOpenPublish,
}) => {
  const [viewMode, setViewMode] = useState<'all' | 'saved' | 'applied'>('all');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TalentCategory>(TalentCategory.ALL);
  const [provinceFilter, setProvinceFilter] = useState<string>(ALL_PROVINCES_OPTION);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);

  const [coverMessage, setCoverMessage] = useState('');
  const [proposedRate, setProposedRate] = useState('');
  const [formError, setFormError] = useState('');
  const [applySuccess, setApplySuccess] = useState(false);

  const myApplicationsMap = useMemo(() => {
    const map = new Map<string, Application>();
    applications
      .filter((a) => a.applicantId === currentUserId)
      .forEach((a) => map.set(a.opportunityId, a));
    return map;
  }, [applications, currentUserId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return opportunities.filter((opp) => {
      if (viewMode === 'saved' && !savedIds.includes(opp.id)) return false;
      if (viewMode === 'applied' && !myApplicationsMap.has(opp.id)) return false;
      if (categoryFilter !== TalentCategory.ALL && opp.category !== categoryFilter) {
        return false;
      }
      if (provinceFilter !== ALL_PROVINCES_OPTION && opp.province !== provinceFilter) {
        return false;
      }
      if (typeFilter !== 'all' && opp.type !== typeFilter) return false;
      if (!q) return true;
      return (
        opp.title.toLowerCase().includes(q) ||
        opp.organization.toLowerCase().includes(q) ||
        opp.category.toLowerCase().includes(q) ||
        opp.location.toLowerCase().includes(q) ||
        opp.province.toLowerCase().includes(q) ||
        opp.description.toLowerCase().includes(q)
      );
    });
  }, [
    opportunities,
    viewMode,
    savedIds,
    myApplicationsMap,
    categoryFilter,
    provinceFilter,
    typeFilter,
    query,
  ]);

  const getOppBudget = (opp: Opportunity) =>
    formatMoneyRange(
      opp.budgetMinUsd,
      opp.budgetMaxUsd,
      opp.budgetLabel,
      currency,
      opp.budgetUnit,
      exchangeRateCdf
    );

  const handleOpenDetail = (opp: Opportunity) => {
    setSelectedOpp(opp);
    setCoverMessage('');
    setProposedRate('');
    setFormError('');
    setApplySuccess(false);
  };

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOpp) return;
    if (!coverMessage.trim()) {
      setFormError('Veuillez rédiger quelques lignes de présentation pour accompagner votre candidature.');
      return;
    }
    onApply(selectedOpp.id, coverMessage.trim(), proposedRate.trim() || getOppBudget(selectedOpp));
    setFormError('');
    setApplySuccess(true);
  };

  const selectedApplication = selectedOpp ? myApplicationsMap.get(selectedOpp.id) : undefined;

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 pb-20 pt-8 sm:pt-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1526]">
            Opportunités en RD Congo
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#42526B] max-w-[64ch]">
            Emplois, missions, castings, campagnes d’influence, spectacles et mentorat à travers les 26 provinces.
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
            {[
              { id: 'all', label: `Toutes (${opportunities.length})` },
              { id: 'saved', label: `Enregistrées (${savedIds.length})` },
              { id: 'applied', label: `Candidatures (${myApplicationsMap.size})` },
            ].map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id as 'all' | 'saved' | 'applied')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#0B1526] shadow-xs'
                      : 'text-[#42526B] hover:text-[#0B1526]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="relative lg:col-span-5">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une mission, entreprise, ville ou casting…"
            className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm text-[#0B1526] placeholder:text-[#94A3B8] focus:border-[#0052A3] focus:outline-none"
          />
        </div>
        <select
          aria-label="Catégorie d’opportunité"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as TalentCategory)}
          className="h-11 lg:col-span-3 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none cursor-pointer"
        >
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Province RDC"
          value={provinceFilter}
          onChange={(e) => setProvinceFilter(e.target.value)}
          className="h-11 lg:col-span-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none cursor-pointer"
        >
          <option value={ALL_PROVINCES_OPTION}>Toute la RDC</option>
          {RDC_PROVINCE_NAMES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          aria-label="Type d’opportunité"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-11 lg:col-span-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none cursor-pointer"
        >
          <option value="all">Tous formats</option>
          {Object.values(OpportunityType).map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {/* Opportunities List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0B1526]">
            Aucune opportunité trouvée
          </h2>
          <p className="mt-2 text-sm text-[#64748B]">
            Modifiez vos critères ou publiez directement un nouveau besoin pour les talents congolais.
          </p>
          <button
            type="button"
            onClick={onOpenPublish}
            className="mt-5 rounded-lg bg-[#0052A3] px-4 py-2 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
          >
            Publier une offre
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white">
          {filtered.map((opp) => {
            const isSaved = savedIds.includes(opp.id);
            const app = myApplicationsMap.get(opp.id);
            return (
              <article
                key={opp.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 p-6 transition-colors hover:bg-[#F6F8FB]/80"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
                    <span className="font-medium text-[#0052A3]">{opp.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{opp.type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{opp.postedAt}</span>
                    {opp.featured && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#8A6400]">Sélection RDC</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenDetail(opp)}
                    className="text-left font-display text-lg sm:text-xl font-semibold text-[#0B1526] hover:text-[#0052A3] transition-colors cursor-pointer"
                  >
                    {opp.title}
                  </button>

                  <p className="text-sm text-[#42526B] line-clamp-2 max-w-[78ch]">
                    {opp.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-[#64748B]">
                    <span className="font-medium text-[#0B1526]">{opp.organization}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {opp.location} · {opp.province} ({opp.workMode})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {opp.applicantsCount} candidature{opp.applicantsCount > 1 ? 's' : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Clôture {opp.deadline}</span>
                  </div>
                </div>

                <div className="flex sm:flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0">
                  <div className="lg:text-right">
                    <p className="font-mono text-sm font-semibold text-[#0B1526] tabular-nums">
                      {getOppBudget(opp)}
                    </p>
                    {app && (
                      <p
                        className={`mt-0.5 text-xs font-medium ${
                          app.status === ApplicationStatus.WITHDRAWN
                            ? 'text-[#64748B]'
                            : 'text-[#0052A3]'
                        }`}
                      >
                        Candidature : {app.status}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleSave(opp.id)}
                      aria-label={isSaved ? 'Retirer des favoris' : 'Enregistrer l’offre'}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        isSaved
                          ? 'border-[#0052A3] bg-[#EEF5FC] text-[#0052A3]'
                          : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0B1526]'
                      }`}
                    >
                      <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(opp)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1526] px-4 py-2 text-xs font-medium text-white hover:bg-[#0052A3] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <span>{app ? 'Voir le suivi' : 'Consulter & postuler'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Opportunity Detail & Application Modal */}
      {selectedOpp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1526]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedOpp(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedOpp.title}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="h-[3px] w-full rdc-tricolor-bar" />
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <p className="text-xs font-medium text-[#0052A3]">
                {selectedOpp.category} · {selectedOpp.type} · {selectedOpp.province}
              </p>
              <button
                type="button"
                onClick={() => setSelectedOpp(null)}
                aria-label="Fermer"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#42526B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0B1526]">
                  {selectedOpp.title}
                </h2>
                <p className="mt-1 text-sm text-[#42526B]">
                  {selectedOpp.organization} · {selectedOpp.location} ({selectedOpp.workMode})
                </p>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-y border-[#E2E8F0] py-3 text-xs">
                  <div>
                    <span className="text-[#64748B]">Budget ({currency})</span>
                    <p className="font-mono text-sm font-semibold text-[#0052A3] tabular-nums">
                      {getOppBudget(selectedOpp)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Date limite</span>
                    <p className="font-mono text-sm font-semibold text-[#0B1526] tabular-nums">
                      {selectedOpp.deadline}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Candidatures</span>
                    <p className="font-mono text-sm font-semibold text-[#0B1526] tabular-nums">
                      {selectedOpp.applicantsCount}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-semibold text-[#0B1526]">
                  Détails de l’opportunité
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#42526B]">
                  {selectedOpp.description}
                </p>
              </div>

              <div>
                <h3 className="font-display text-base font-semibold text-[#0B1526]">
                  Critères recherchés
                </h3>
                <ul className="mt-2 space-y-1.5 text-sm text-[#42526B] list-disc pl-5">
                  {selectedOpp.requirements.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-5">
                {applySuccess || selectedApplication ? (
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0052A3] text-white">
                        <Check className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#0B1526]">
                          Candidature {selectedApplication?.status.toLowerCase() || 'envoyée'}
                        </h4>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          Proposition :{' '}
                          {selectedApplication?.proposedRate ||
                            proposedRate ||
                            getOppBudget(selectedOpp)}
                        </p>
                        <p className="mt-2 text-sm text-[#42526B]">
                          {selectedApplication?.message || coverMessage}
                        </p>
                      </div>
                    </div>
                    {selectedApplication &&
                      selectedApplication.status !== ApplicationStatus.WITHDRAWN && (
                        <button
                          type="button"
                          onClick={() => onWithdraw(selectedApplication.id)}
                          className="text-xs font-medium text-[#CE1021] hover:underline cursor-pointer"
                        >
                          Retirer ma candidature
                        </button>
                      )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitApplication} className="space-y-4">
                    <h4 className="font-display text-base font-semibold text-[#0B1526]">
                      Déposer votre candidature
                    </h4>
                    <div>
                      <label className="block text-xs font-medium text-[#42526B] mb-1">
                        Tarif ou prétention (USD ou FC, optionnel)
                      </label>
                      <input
                        type="text"
                        value={proposedRate}
                        onChange={(e) => setProposedRate(e.target.value)}
                        placeholder={`Ex. ${getOppBudget(selectedOpp)}`}
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#42526B] mb-1">
                        Message de motivation & références pertinentes
                      </label>
                      <textarea
                        rows={3}
                        value={coverMessage}
                        onChange={(e) => setCoverMessage(e.target.value)}
                        placeholder="Présentez votre expérience et vos disponibilités…"
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                      />
                    </div>
                    {formError && <p className="text-xs font-medium text-[#CE1021]">{formError}</p>}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0052A3] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Envoyer ma candidature</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
