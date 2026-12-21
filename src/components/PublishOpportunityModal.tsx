import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  CurrencyCode,
  Opportunity,
  OpportunityType,
  TalentCategory,
  WorkMode,
} from '../types';
import { CATEGORY_OPTIONS } from '../data/seedData';
import { RDC_PROVINCE_NAMES, formatMoney } from '../data/rdcData';

interface PublishOpportunityModalProps {
  open: boolean;
  defaultOrganization: string;
  currency: CurrencyCode;
  exchangeRateCdf: number;
  onClose: () => void;
  onPublish: (payload: Omit<Opportunity, 'id' | 'authorId' | 'postedAt' | 'applicantsCount'>) => void;
}

export const PublishOpportunityModal: React.FC<PublishOpportunityModalProps> = ({
  open,
  defaultOrganization,
  currency,
  exchangeRateCdf,
  onClose,
  onPublish,
}) => {
  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState(defaultOrganization);
  const [category, setCategory] = useState<TalentCategory>(TalentCategory.INFLUENCER);
  const [type, setType] = useState<OpportunityType>(OpportunityType.FREELANCE);
  const [province, setProvince] = useState('Kinshasa');
  const [location, setLocation] = useState('Kinshasa (Gombe)');
  const [workMode, setWorkMode] = useState<WorkMode>(WorkMode.REMOTE);
  const [budgetMinUsd, setBudgetMinUsd] = useState('1000');
  const [budgetMaxUsd, setBudgetMaxUsd] = useState('2200');
  const [deadline, setDeadline] = useState('31 janv. 2027');
  const [description, setDescription] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const minNum = Number(budgetMinUsd) || 0;
  const maxNum = Number(budgetMaxUsd) || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || minNum <= 0) {
      setError('Veuillez compléter le titre, le budget minimum (USD) et la description.');
      return;
    }

    const requirements = requirementsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const budgetLabel =
      maxNum > minNum
        ? `${minNum.toLocaleString('fr-FR')} – ${maxNum.toLocaleString('fr-FR')} $`
        : `${minNum.toLocaleString('fr-FR')} $`;

    onPublish({
      title: title.trim(),
      organization: organization.trim() || defaultOrganization,
      category,
      type,
      province,
      location: location.trim() || province,
      workMode,
      budgetLabel,
      budgetMinUsd: minNum,
      budgetMaxUsd: maxNum > minNum ? maxNum : undefined,
      deadline: deadline.trim() || 'À définir',
      description: description.trim(),
      requirements:
        requirements.length > 0
          ? requirements
          : ['Profil vérifié et portfolio à jour', 'Disponibilité confirmée en RDC ou à distance'],
    });

    setTitle('');
    setDescription('');
    setRequirementsText('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1526]/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Publier une opportunité"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="h-[3px] w-full rdc-tricolor-bar" />
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <h2 className="font-display text-xl font-semibold text-[#0B1526]">
            Publier une opportunité (RD Congo)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#42526B] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#42526B] mb-1">
              Intitulé de l’offre
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Recherche humoriste pour événement corporate à Lubumbashi"
              className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Organisation / Porteur
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Catégorie ciblée
              </label>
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
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Format de collaboration
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as OpportunityType)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              >
                {Object.values(OpportunityType).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Mode de travail
              </label>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              >
                {Object.values(WorkMode).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Province (RDC)
              </label>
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
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Ville / Commune
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex. Lubumbashi, Goma, Gombe…"
                className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Budget min. (USD $)
              </label>
              <input
                type="number"
                min={0}
                value={budgetMinUsd}
                onChange={(e) => setBudgetMinUsd(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42526B] mb-1">
                Budget max. (USD $, optionnel)
              </label>
              <input
                type="number"
                min={0}
                value={budgetMaxUsd}
                onChange={(e) => setBudgetMaxUsd(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <p className="font-mono text-xs text-[#64748B] tabular-nums">
            Équivalent affiché ({currency === CurrencyCode.CDF ? 'FC' : 'FC indicatif'}) :{' '}
            {formatMoney(minNum, CurrencyCode.CDF, exchangeRateCdf)}
            {maxNum > minNum ? ` – ${formatMoney(maxNum, CurrencyCode.CDF, exchangeRateCdf)}` : ''}
          </p>

          <div>
            <label className="block text-xs font-medium text-[#42526B] mb-1">
              Date limite de candidature
            </label>
            <input
              type="text"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#42526B] mb-1">
              Description détaillée
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Décrivez le contexte, les livrables attendus et les objectifs…"
              className="w-full rounded-lg border border-[#E2E8F0] p-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#42526B] mb-1">
              Critères recherchés (un par ligne, optionnel)
            </label>
            <textarea
              rows={3}
              value={requirementsText}
              onChange={(e) => setRequirementsText(e.target.value)}
              placeholder="Ex. Maîtrise français et lingala ou swahili&#10;Disponibilité confirmée"
              className="w-full rounded-lg border border-[#E2E8F0] p-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#CE1021]">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[#64748B] hover:text-[#0B1526] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0052A3] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
            >
              Publier maintenant
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
