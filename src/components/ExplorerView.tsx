import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AvailabilityStatus,
  CurrencyCode,
  PremiumPlanId,
  TalentCategory,
  TalentProfile,
} from '../types';
import { CATEGORY_OPTIONS, HERO_IMAGE_PATH } from '../data/seedData';
import {
  ALL_PROVINCES_OPTION,
  RDC_PROVINCE_NAMES,
  formatMoney,
} from '../data/rdcData';
import { Avatar } from './Avatar';

interface ExplorerViewProps {
  profiles: TalentProfile[];
  opportunitiesCount: number;
  connectionsCount: number;
  totalViews: number;
  currency: CurrencyCode;
  exchangeRateCdf: number;
  currentPlanId: PremiumPlanId;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onViewProfile: (profile: TalentProfile) => void;
  onGoToOpportunities: () => void;
  onGoToProfileEditor: () => void;
  onOpenPremium: () => void;
}

export const ExplorerView: React.FC<ExplorerViewProps> = ({
  profiles,
  opportunitiesCount,
  connectionsCount,
  totalViews,
  currency,
  exchangeRateCdf,
  currentPlanId,
  onChangeCurrency,
  onViewProfile,
  onGoToOpportunities,
  onGoToProfileEditor,
  onOpenPremium,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<TalentCategory>(TalentCategory.ALL);
  const [selectedProvince, setSelectedProvince] = useState<string>(ALL_PROVINCES_OPTION);
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'experience' | 'recent'>('popular');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = profiles.filter((p) => {
      if (selectedCategory !== TalentCategory.ALL && p.category !== selectedCategory) {
        return false;
      }
      if (selectedProvince !== ALL_PROVINCES_OPTION && p.province !== selectedProvince) {
        return false;
      }
      if (availabilityFilter !== 'all' && p.availability !== availabilityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.headline.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.province.toLowerCase().includes(q) ||
        (p.commune?.toLowerCase().includes(q) ?? false) ||
        p.category.toLowerCase().includes(q) ||
        p.skills.some((s) => s.name.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'popular') return [...list].sort((a, b) => b.views - a.views);
    if (sortBy === 'experience') {
      return [...list].sort((a, b) => b.yearsExperience - a.yearsExperience);
    }
    return list;
  }, [profiles, searchQuery, selectedCategory, selectedProvince, availabilityFilter, sortBy]);

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 pb-20 pt-8 sm:pt-10 space-y-12">
      {/* Editorial 2-column Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between py-2">
          <div className="space-y-5">
            <p className="text-sm font-medium text-[#0052A3]">
              République démocratique du Congo · 26 provinces connectées
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-[1.08] tracking-tight text-[#0B1526] text-balance">
              Valorisez les talents congolais et connectez-vous aux vraies opportunités.
            </h1>
            <p className="max-w-[60ch] text-base leading-relaxed text-[#42526B]">
              De Kinshasa à Lubumbashi, de Goma à Matadi, TEKA PROFIL réunit chercheurs d’emploi,
              influenceurs, humoristes, jeunes talents, acteurs, musiciens, coachs, entrepreneurs et
              entreprises dans une plateforme professionnelle unifiée avec paiement Mobile Money RDC.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onGoToProfileEditor}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1526] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#0052A3] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052A3]"
            >
              <span>Valoriser mon profil</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onGoToOpportunities}
              className="inline-flex items-center gap-1.5 border-b border-[#0B1526]/30 pb-0.5 text-sm font-medium text-[#0B1526] transition-colors hover:border-[#0052A3] hover:text-[#0052A3] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Explorer les opportunités</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[380px] overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#E2E8F0]">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Professionnels, créateurs et entrepreneurs de la RD Congo réunis autour d’une table de studio"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0052A3]/10 to-[#F6F8FB] p-8 text-center">
              <p className="font-display text-2xl font-semibold text-[#0B1526]">
                TEKA PROFIL · RD Congo
              </p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1526]/85 via-[#0B1526]/40 to-transparent p-6">
            <div aria-hidden="true" className="mb-3 h-[2px] w-20 rdc-tricolor-bar" />
            <p className="text-sm font-medium text-white">
              Kinshasa · Lubumbashi · Goma · Bukavu · Kolwezi · Matadi · Kisangani
            </p>
            <p className="mt-1 text-xs text-white/85">
              Tarifs en USD ($) et Franc congolais (FC) · M-Pesa, Orange Money, Airtel Money, Afrimoney
            </p>
          </div>
        </div>
      </section>

      {/* Full-width 4-column KPI strip */}
      <section
        aria-label="Indicateurs de la plateforme"
        className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E8F0] bg-white rounded-xl"
      >
        <div className="p-6 border-b lg:border-b-0 border-r border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">Profils actifs vérifiés</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {profiles.length}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Présence nationale · 26 provinces</p>
        </div>
        <div className="p-6 border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">Opportunités ouvertes</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {opportunitiesCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Emplois, castings, sponsoring, scènes</p>
        </div>
        <div className="p-6 border-r border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">Mises en relation</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {connectionsCount}
          </p>
          <p className="mt-1 text-xs text-[#0052A3]">Échanges directs & sécurisés</p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B]">Consultations de profil</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1526] tabular-nums">
            {totalViews.toLocaleString('fr-FR')}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Devise active : {currency === CurrencyCode.USD ? 'Dollar (USD)' : 'Franc congolais (FC)'}
          </p>
        </div>
      </section>

      {/* Subtle Premium & Mobile Money RDC Callout */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-6 rounded-xl border border-[#E2E8F0] bg-[#0B1526] p-6 sm:p-7 text-white overflow-hidden">
        <div className="space-y-1.5 max-w-[68ch]">
          <p className="text-xs font-medium text-[#F7D618]">
            {currentPlanId === PremiumPlanId.FREE
              ? 'TEKA PROFIL Premium · Paiement local RDC'
              : 'Abonnement Premium actif sur votre compte'}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white">
            {currentPlanId === PremiumPlanId.FREE
              ? 'Boostez votre visibilité dans les 26 provinces dès 12 $ / mois'
              : 'Gérez votre formule Premium et vos reçus de paiement USD / FC'}
          </h2>
          <p className="text-sm text-white/75">
            Réglez par M-Pesa (Vodacom), Orange Money, Airtel Money, Afrimoney ou carte bancaire Visa/Mastercard. Taux affiché : 1 $ ≈{' '}
            <span className="font-mono tabular-nums">
              {exchangeRateCdf.toLocaleString('fr-FR')} FC
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPremium}
          className="rounded-lg bg-[#F7D618] px-5 py-3 text-sm font-semibold text-[#0B1526] transition-colors hover:bg-[#E6C60D] whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          {currentPlanId === PremiumPlanId.FREE ? 'Passer Premium' : 'Gérer mon abonnement'}
        </button>
      </section>

      {/* Search & Category Directory */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0B1526]">
              Annuaire des talents et entreprises en RDC
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Filtrez par province, catégorie, compétence ou disponibilité pour initier une collaboration.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0]/70 p-1">
              {[
                { code: CurrencyCode.USD, label: 'USD ($)' },
                { code: CurrencyCode.CDF, label: 'FC (CDF)' },
              ].map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeCurrency(item.code)}
                  className={`rounded-md px-3 py-1 text-xs font-mono font-medium cursor-pointer transition-colors ${
                    currency === item.code
                      ? 'bg-white text-[#0052A3] shadow-xs'
                      : 'text-[#42526B] hover:text-[#0B1526]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">
              {filteredProfiles.length} profil{filteredProfiles.length > 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {/* Interactive Controls */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="relative lg:col-span-5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un nom, métier, commune, compétence (ex. rumba, Gombe, coaching…)"
                className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm text-[#0B1526] placeholder:text-[#94A3B8] transition-colors focus:border-[#0052A3] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-3">
              <select
                aria-label="Filtrer par province de la RDC"
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none cursor-pointer"
              >
                <option value={ALL_PROVINCES_OPTION}>{ALL_PROVINCES_OPTION}</option>
                {RDC_PROVINCE_NAMES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 relative flex items-center">
              <SlidersHorizontal
                className="pointer-events-none absolute left-3 h-4 w-4 text-[#64748B]"
                aria-hidden="true"
              />
              <select
                aria-label="Filtrer par disponibilité"
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none cursor-pointer"
              >
                <option value="all">Disponibilité</option>
                {Object.values(AvailabilityStatus).map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Trier les profils"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'popular' | 'experience' | 'recent')}
                className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none cursor-pointer"
              >
                <option value="popular">Plus consultés</option>
                <option value="experience">Expérience</option>
                <option value="recent">Sélection</option>
              </select>
            </div>
          </div>

          {/* Horizontal Category Filter Buttons */}
          <div
            role="tablist"
            aria-label="Filtrer par catégorie"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
          >
            {CATEGORY_OPTIONS.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0052A3] text-white'
                      : 'bg-white text-[#42526B] border border-[#E2E8F0] hover:border-[#0052A3]/50 hover:text-[#0B1526]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Talent Directory Grid */}
        {filteredProfiles.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
            <h3 className="font-display text-lg font-semibold text-[#0B1526]">
              Aucun profil ne correspond à votre recherche
            </h3>
            <p className="mt-2 text-sm text-[#64748B]">
              Essayez d’élargir vos filtres de province, catégorie ou disponibilité.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory(TalentCategory.ALL);
                setSelectedProvince(ALL_PROVINCES_OPTION);
                setAvailabilityFilter('all');
              }}
              className="mt-5 rounded-lg bg-[#0052A3] px-4 py-2 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredProfiles.map((profile) => {
              const displayRate =
                profile.rateNumericUsd !== undefined && profile.rateUnit
                  ? `${formatMoney(profile.rateNumericUsd, currency, exchangeRateCdf)} ${profile.rateUnit}`
                  : profile.rateLabel;
              return (
                <article
                  key={profile.id}
                  onClick={() => onViewProfile(profile)}
                  className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6 transition-colors hover:border-[#0052A3]/60 cursor-pointer"
                >
                  <div>
                    <div className="flex items-start gap-4">
                      <Avatar
                        src={profile.avatarUrl}
                        mediaKey={profile.avatarMediaKey}
                        alt={profile.name}
                        initials={profile.initials}
                        tone={profile.monogramTone}
                        size="lg"
                        verified={profile.verified}
                        isPremium={profile.isPremium}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#0052A3] truncate">
                          {profile.category}
                          {profile.isPremium ? ' · Premium' : ''}
                          {profile.isCurrentUser ? ' · Vous' : ''}
                        </p>
                        <h3 className="mt-0.5 font-display text-lg font-semibold text-[#0B1526] truncate group-hover:text-[#0052A3] transition-colors">
                          {profile.name}
                        </h3>
                        <p className="mt-0.5 text-sm text-[#42526B] line-clamp-2">
                          {profile.headline}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                      <span>
                        {profile.location}
                        {profile.commune ? ` (${profile.commune})` : ''} · {profile.province}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          profile.availability === AvailabilityStatus.AVAILABLE ||
                          profile.availability === AvailabilityStatus.HIRING
                            ? 'font-medium text-[#0052A3]'
                            : 'text-[#42526B]'
                        }
                      >
                        {profile.availability}
                      </span>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-[#42526B] line-clamp-2">
                      {profile.bio}
                    </p>

                    <p className="mt-4 text-xs text-[#64748B] truncate">
                      {profile.skills.slice(0, 3).map((s) => s.name).join(' · ')}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-[#0B1526] tabular-nums truncate">
                        {displayRate}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Réponse {profile.responseTime.toLowerCase()} · {profile.yearsExperience} ans exp.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0B1526] group-hover:text-[#0052A3] whitespace-nowrap shrink-0">
                      <span>Voir la fiche</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
