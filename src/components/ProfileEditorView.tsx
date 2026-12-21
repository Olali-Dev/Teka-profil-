import React, { useMemo, useRef, useState } from 'react';
import { Camera, Check, CreditCard, Eye, Plus, Trash2 } from 'lucide-react';
import {
  AvailabilityStatus,
  CurrencyCode,
  PaymentTransaction,
  PremiumPlanId,
  SkillLevel,
  SubscriptionState,
  TalentCategory,
  TalentProfile,
  WorkMode,
} from '../types';
import { CATEGORY_OPTIONS } from '../data/seedData';
import {
  PREMIUM_PLANS,
  RDC_LANGUAGES,
  RDC_PROVINCE_NAMES,
  formatMoney,
} from '../data/rdcData';
import {
  compressImageToDataUrl,
  deleteMediaBlob,
  saveMediaBlob,
  validateUploadFile,
} from '../store/mediaStore';
import { Avatar } from './Avatar';
import { CoverBanner } from './MediaDisplay';

interface ProfileEditorViewProps {
  profile: TalentProfile;
  currency: CurrencyCode;
  exchangeRateCdf: number;
  subscription: SubscriptionState;
  transactions: PaymentTransaction[];
  onSave: (updated: Partial<TalentProfile>) => void;
  onPreview: (profile: TalentProfile) => void;
  onOpenPremium: () => void;
  onCancelPremium: () => void;
}

export const ProfileEditorView: React.FC<ProfileEditorViewProps> = ({
  profile,
  currency,
  exchangeRateCdf,
  subscription,
  transactions,
  onSave,
  onPreview,
  onOpenPremium,
  onCancelPremium,
}) => {
  const [name, setName] = useState(profile.name);
  const [headline, setHeadline] = useState(profile.headline);
  const [category, setCategory] = useState<TalentCategory>(profile.category);
  const [province, setProvince] = useState(profile.province);
  const [location, setLocation] = useState(profile.location);
  const [commune, setCommune] = useState(profile.commune || '');
  const [availability, setAvailability] = useState<AvailabilityStatus>(profile.availability);
  const [rateNumericUsd, setRateNumericUsd] = useState<number>(profile.rateNumericUsd ?? 350);
  const [rateUnit, setRateUnit] = useState(profile.rateUnit || '/ jour');
  const [yearsExperience, setYearsExperience] = useState(profile.yearsExperience);
  const [bio, setBio] = useState(profile.bio);
  const [workModes, setWorkModes] = useState<WorkMode[]>(profile.workModes);
  const [skills, setSkills] = useState(profile.skills);
  const [portfolio, setPortfolio] = useState(profile.portfolio);
  const [languagesText, setLanguagesText] = useState(profile.languages.join(', '));

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState<SkillLevel>(SkillLevel.ADVANCED);

  const [newPfTitle, setNewPfTitle] = useState('');
  const [newPfClient, setNewPfClient] = useState('');
  const [newPfImpact, setNewPfImpact] = useState('');
  const [newPfSummary, setNewPfSummary] = useState('');

  const [savedNotice, setSavedNotice] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateUploadFile(file, 'image');
    if (err) {
      setMediaError(err);
      e.target.value = '';
      return;
    }
    setUploadingAvatar(true);
    setMediaError('');
    try {
      const key = `avatar-${profile.id}-${Date.now()}`;
      const dataUrl = await compressImageToDataUrl(file, 640, 0.88);
      await saveMediaBlob(key, file);
      if (profile.avatarMediaKey) {
        await deleteMediaBlob(profile.avatarMediaKey).catch(() => {});
      }
      onSave({ avatarUrl: dataUrl, avatarMediaKey: key });
    } catch {
      setMediaError('Impossible d’enregistrer la photo de profil.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateUploadFile(file, 'image');
    if (err) {
      setMediaError(err);
      e.target.value = '';
      return;
    }
    setUploadingCover(true);
    setMediaError('');
    try {
      const key = `cover-${profile.id}-${Date.now()}`;
      const dataUrl = await compressImageToDataUrl(file, 1600, 0.84);
      await saveMediaBlob(key, file);
      if (profile.coverMediaKey) {
        await deleteMediaBlob(profile.coverMediaKey).catch(() => {});
      }
      onSave({ coverUrl: dataUrl, coverMediaKey: key });
    } catch {
      setMediaError('Impossible d’enregistrer la photo de couverture.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    if (profile.avatarMediaKey) {
      await deleteMediaBlob(profile.avatarMediaKey).catch(() => {});
    }
    onSave({ avatarUrl: undefined, avatarMediaKey: undefined });
  };

  const handleRemoveCover = async () => {
    if (profile.coverMediaKey) {
      await deleteMediaBlob(profile.coverMediaKey).catch(() => {});
    }
    onSave({ coverUrl: undefined, coverMediaKey: undefined });
  };

  const activePlan = useMemo(
    () => PREMIUM_PLANS.find((p) => p.id === subscription.planId) ?? PREMIUM_PLANS[0],
    [subscription.planId]
  );

  const completionPercent = useMemo(() => {
    let score = 0;
    if (name.trim()) score += 15;
    if (headline.trim().length > 10) score += 15;
    if (bio.trim().length > 40) score += 20;
    if (skills.length >= 3) score += 15;
    if (profile.experiences.length >= 1) score += 15;
    if (portfolio.length >= 1) score += 10;
    if (rateNumericUsd > 0) score += 10;
    return Math.min(100, score);
  }, [name, headline, bio, skills.length, profile.experiences.length, portfolio.length, rateNumericUsd]);

  const toggleWorkMode = (mode: WorkMode) => {
    setWorkModes((prev) =>
      prev.includes(mode)
        ? prev.length > 1
          ? prev.filter((m) => m !== mode)
          : prev
        : [...prev, mode]
    );
  };

  const handleAddSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    setSkills((prev) => [...prev, { id: `sk-${Date.now()}`, name: trimmed, level: newSkillLevel }]);
    setNewSkillName('');
  };

  const handleAddPortfolio = () => {
    if (!newPfTitle.trim() || !newPfImpact.trim()) return;
    setPortfolio((prev) => [
      {
        id: `pf-${Date.now()}`,
        title: newPfTitle.trim(),
        client: newPfClient.trim() || 'Projet indépendant RDC',
        year: '2026',
        impact: newPfImpact.trim(),
        summary: newPfSummary.trim() || 'Réalisation ajoutée au profil TEKA PROFIL.',
      },
      ...prev,
    ]);
    setNewPfTitle('');
    setNewPfClient('');
    setNewPfImpact('');
    setNewPfSummary('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parts = name.trim().split(/\s+/).filter(Boolean);
    const initials = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'TP';
    const languages = languagesText
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean);

    onSave({
      name: name.trim() || profile.name,
      initials,
      headline: headline.trim(),
      category,
      province,
      location: location.trim() || province,
      commune: commune.trim() || undefined,
      country: 'RD Congo',
      availability,
      workModes,
      rateNumericUsd: Number(rateNumericUsd) || 0,
      rateUnit,
      rateLabel: `${formatMoney(Number(rateNumericUsd) || 0, CurrencyCode.USD, exchangeRateCdf)} ${rateUnit}`,
      yearsExperience: Number(yearsExperience) || 0,
      bio: bio.trim(),
      skills,
      languages: languages.length > 0 ? languages : ['Français'],
      portfolio,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8 pb-20 pt-8 sm:pt-10 space-y-8">
      <form onSubmit={handleSave} className="space-y-8">
        {/* Cover & Avatar Header Card */}
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          <CoverBanner
            coverUrl={profile.coverUrl}
            coverMediaKey={profile.coverMediaKey}
            alt={`Photo de couverture de ${name}`}
            className="h-44 sm:h-56"
          >
            <div className="absolute right-4 bottom-4 flex items-center gap-2">
              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleUploadCover}
              />
              {(profile.coverUrl || profile.coverMediaKey) && (
                <button
                  type="button"
                  onClick={handleRemoveCover}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1526]/75 px-3 py-2 text-xs font-medium text-white hover:bg-[#CE1021] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Retirer</span>
                </button>
              )}
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3.5 py-2 text-xs font-medium text-[#0B1526] hover:bg-white cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-[#0052A3]" aria-hidden="true" />
                <span>
                  {uploadingCover
                    ? 'Envoi…'
                    : profile.coverUrl || profile.coverMediaKey
                      ? 'Changer la couverture'
                      : 'Ajouter une couverture'}
                </span>
              </button>
            </div>
          </CoverBanner>

          <div className="px-6 pb-6 pt-3 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="relative -mt-14 sm:-mt-16 shrink-0">
                <Avatar
                  src={profile.avatarUrl}
                  mediaKey={profile.avatarMediaKey}
                  alt={name}
                  initials={profile.initials}
                  tone={profile.monogramTone}
                  size="xl"
                  verified={profile.verified}
                  isPremium={profile.isPremium}
                />
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={handleUploadAvatar}
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Changer la photo de profil"
                  aria-label="Changer la photo de profil"
                  className="absolute -top-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#0052A3] text-white hover:bg-[#003E7E] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="pb-1">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0B1526]">
                  Mon profil professionnel
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="font-medium text-[#0052A3] hover:underline cursor-pointer"
                  >
                    {uploadingAvatar ? 'Chargement…' : 'Importer une photo de profil'}
                  </button>
                  {(profile.avatarUrl || profile.avatarMediaKey) && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="text-[#CE1021] hover:underline cursor-pointer"
                    >
                      Supprimer la photo
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onPreview({
                    ...profile,
                    name,
                    headline,
                    category,
                    province,
                    location,
                    commune: commune || undefined,
                    country: 'RD Congo',
                    availability,
                    workModes,
                    rateNumericUsd,
                    rateUnit,
                    rateLabel: `${formatMoney(rateNumericUsd, currency, exchangeRateCdf)} ${rateUnit}`,
                    yearsExperience,
                    bio,
                    skills,
                    portfolio,
                    languages: languagesText.split(',').map((l) => l.trim()).filter(Boolean),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0B1526] hover:border-[#0052A3] hover:text-[#0052A3] cursor-pointer whitespace-nowrap"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Prévisualiser</span>
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052A3] px-5 py-2 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer whitespace-nowrap"
              >
                {savedNotice ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Enregistré</span>
                  </>
                ) : (
                  <span>Enregistrer</span>
                )}
              </button>
            </div>
          </div>

          {mediaError && (
            <p className="px-6 pb-4 text-xs font-medium text-[#CE1021]">{mediaError}</p>
          )}
        </div>

        {/* Completion Progress */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div>
            <p className="text-sm font-medium text-[#0B1526]">
              Niveau de complétion de votre vitrine
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Un profil complet reçoit en moyenne 3× plus de demandes directes à travers la RDC.
            </p>
          </div>
          <div className="flex items-center gap-3 min-w-[200px]">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className="h-full bg-[#0052A3] transition-all duration-300"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
            <span className="font-mono text-sm font-semibold text-[#0B1526] tabular-nums">
              {completionPercent}%
            </span>
          </div>
        </div>

        {/* Section 1: Identity & RDC Location */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#0B1526]">
            01. Identité, localisation RDC et tarification
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">Nom complet / Entreprise</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">Catégorie principale</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TalentCategory)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              >
                {CATEGORY_OPTIONS.filter((c) => c !== TalentCategory.ALL).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42526B] mb-1">Titre d’accroche</label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Ex. Humoriste stand-up · Animateur d’événements & auteur"
                className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">Province (26 provinces RDC)</label>
              <select
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              >
                {RDC_PROVINCE_NAMES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#42526B] mb-1">Ville</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex. Kinshasa, Lubumbashi…"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#42526B] mb-1">Commune (opt.)</label>
                <input
                  type="text"
                  value={commune}
                  onChange={(e) => setCommune(e.target.value)}
                  placeholder="Ex. Gombe, Ngaliema…"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#42526B] mb-1">Tarif de référence (USD $)</label>
                <input
                  type="number"
                  min={0}
                  value={rateNumericUsd}
                  onChange={(e) => setRateNumericUsd(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none tabular-nums"
                />
                <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
                  ≈ {formatMoney(rateNumericUsd, CurrencyCode.CDF, exchangeRateCdf)}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#42526B] mb-1">Unité tarifaire</label>
                <select
                  value={rateUnit}
                  onChange={(e) => setRateUnit(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                >
                  <option value="/ jour">/ jour</option>
                  <option value="/ campagne">/ campagne</option>
                  <option value="/ événement">/ événement</option>
                  <option value="/ session">/ session</option>
                  <option value="/ concert">/ concert</option>
                  <option value="/ mois">/ mois</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#42526B] mb-1">Disponibilité</label>
                <select
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                >
                  {Object.values(AvailabilityStatus).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#42526B] mb-1">Années d’exp.</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm font-mono text-[#0B1526] focus:border-[#0052A3] focus:outline-none tabular-nums"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <span className="block text-xs font-medium text-[#42526B] mb-2">Modes de collaboration</span>
              <div className="flex flex-wrap gap-2">
                {Object.values(WorkMode).map((mode) => {
                  const selected = workModes.includes(mode);
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => toggleWorkMode(mode)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0052A3] text-white'
                          : 'border border-[#E2E8F0] bg-white text-[#42526B] hover:text-[#0B1526]'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42526B] mb-1">Présentation professionnelle</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] p-3 text-sm leading-relaxed text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Langues parlées (références RDC : {RDC_LANGUAGES.join(', ')})
              </label>
              <input
                type="text"
                value={languagesText}
                onChange={(e) => setLanguagesText(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Skills */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#0B1526]">
            02. Compétences et niveaux de maîtrise
          </h2>
          <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {skills.map((skill) => (
              <div key={skill.id} className="flex items-center justify-between py-3 gap-4">
                <span className="text-sm font-medium text-[#0B1526]">{skill.name}</span>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-[#64748B]">{skill.level}</span>
                  <button
                    type="button"
                    onClick={() => setSkills((prev) => prev.filter((s) => s.id !== skill.id))}
                    aria-label={`Supprimer ${skill.name}`}
                    className="text-[#64748B] hover:text-[#CE1021] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Ajouter une compétence (ex. Montage vidéo, Animation bilingue lingala/français…)"
              className="h-10 flex-1 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
            <select
              value={newSkillLevel}
              onChange={(e) => setNewSkillLevel(e.target.value as SkillLevel)}
              className="h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            >
              {Object.values(SkillLevel).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddSkill}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0B1526] bg-white px-4 py-2 text-sm font-medium text-[#0B1526] hover:bg-[#0B1526] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajouter</span>
            </button>
          </div>
        </section>

        {/* Section 3: Portfolio */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#0B1526]">
            03. Portfolio et réalisations chiffrées
          </h2>

          <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {portfolio.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-semibold text-[#0B1526]">
                    {item.title}{' '}
                    <span className="font-normal text-[#64748B]">· {item.client} ({item.year})</span>
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#0052A3] tabular-nums">{item.impact}</p>
                  <p className="mt-1 text-sm text-[#42526B]">{item.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPortfolio((prev) => prev.filter((p) => p.id !== item.id))}
                  aria-label={`Supprimer ${item.title}`}
                  className="text-[#64748B] hover:text-[#CE1021] shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            <input
              type="text"
              value={newPfTitle}
              onChange={(e) => setNewPfTitle(e.target.value)}
              placeholder="Titre de la réalisation"
              className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
            <input
              type="text"
              value={newPfClient}
              onChange={(e) => setNewPfClient(e.target.value)}
              placeholder="Client / Partenaire"
              className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
            <input
              type="text"
              value={newPfImpact}
              onChange={(e) => setNewPfImpact(e.target.value)}
              placeholder="Résultat (ex. +45 % ventes)"
              className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
            <textarea
              rows={2}
              value={newPfSummary}
              onChange={(e) => setNewPfSummary(e.target.value)}
              placeholder="Bref résumé de votre contribution..."
              className="md:col-span-2 rounded-lg border border-[#E2E8F0] p-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddPortfolio}
              className="inline-flex h-10 self-end items-center justify-center gap-1.5 rounded-lg border border-[#0B1526] bg-white px-4 text-sm font-medium text-[#0B1526] hover:bg-[#0B1526] hover:text-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajouter au portfolio</span>
            </button>
          </div>
        </section>
      </form>

      {/* Section 4: Abonnement Premium & Facturation RDC */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#0B1526]">
              04. Abonnement Premium & Paiements (RDC)
            </h2>
            <p className="text-sm text-[#42526B]">
              Formule actuelle :{' '}
              <strong className="text-[#0052A3]">{activePlan.name}</strong>
              {subscription.renewsAt ? ` · Renouvellement prévu le ${subscription.renewsAt}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {subscription.planId !== PremiumPlanId.FREE && (
              <button
                type="button"
                onClick={onCancelPremium}
                className="text-xs font-medium text-[#CE1021] hover:underline cursor-pointer"
              >
                Revenir au gratuit
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPremium}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0052A3] px-4 py-2 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer whitespace-nowrap"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>
                {subscription.planId === PremiumPlanId.FREE
                  ? 'Passer Premium'
                  : 'Changer de formule'}
              </span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F6F8FB] text-xs font-medium text-[#64748B]">
                <th className="py-2.5 px-4">Référence</th>
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Formule</th>
                <th className="py-2.5 px-4">Moyen de paiement</th>
                <th className="py-2.5 px-4">Statut</th>
                <th className="py-2.5 px-4 text-right">Montant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-sm">
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 px-4 font-mono text-xs text-[#0B1526] whitespace-nowrap tabular-nums">
                    {tx.reference}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#64748B] whitespace-nowrap tabular-nums">
                    {tx.createdAt}
                  </td>
                  <td className="py-3 px-4 text-[#0B1526] whitespace-nowrap">{tx.planName}</td>
                  <td className="py-3 px-4 text-[#42526B] whitespace-nowrap">
                    {tx.methodLabel} · <span className="font-mono text-xs">{tx.accountMasked}</span>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-[#0052A3] whitespace-nowrap">
                    {tx.status}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-medium text-[#0B1526] whitespace-nowrap tabular-nums">
                    {formatMoney(tx.amountUsd, currency, exchangeRateCdf)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
