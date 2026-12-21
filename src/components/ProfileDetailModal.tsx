import React, { useState } from 'react';
import {
  Briefcase,
  Check,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import { CurrencyCode, TalentProfile } from '../types';
import { formatMoney } from '../data/rdcData';
import { Avatar } from './Avatar';
import { CoverBanner } from './MediaDisplay';

interface ProfileDetailModalProps {
  profile: TalentProfile | null;
  isCurrentUser: boolean;
  currency: CurrencyCode;
  exchangeRateCdf: number;
  onClose: () => void;
  onEditOwnProfile: () => void;
  onSendConnection: (payload: {
    toId: string;
    subject: string;
    reason: string;
    budgetLabel: string;
    message: string;
  }) => void;
  onDirectMessage: (profile: TalentProfile) => void;
}

export const ProfileDetailModal: React.FC<ProfileDetailModalProps> = ({
  profile,
  isCurrentUser,
  currency,
  exchangeRateCdf,
  onClose,
  onEditOwnProfile,
  onSendConnection,
  onDirectMessage,
}) => {
  const [showConnectForm, setShowConnectForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [reason, setReason] = useState('Collaboration projet');
  const [budgetLabel, setBudgetLabel] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  if (!profile) return null;

  const displayRate =
    profile.rateNumericUsd !== undefined && profile.rateUnit
      ? `${formatMoney(profile.rateNumericUsd, currency, exchangeRateCdf)} ${profile.rateUnit}`
      : profile.rateLabel;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setError('Veuillez renseigner un objet et un message détaillé.');
      return;
    }
    onSendConnection({
      toId: profile.id,
      subject: subject.trim(),
      reason,
      budgetLabel: budgetLabel.trim() || 'À discuter',
      message: message.trim(),
    });
    setError('');
    setSent(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1526]/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Profil de ${profile.name}`}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="h-[3px] w-full rdc-tricolor-bar" />
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div className="text-xs font-medium text-[#64748B]">
            <span className="text-[#0052A3]">{profile.category}</span>
            {profile.isPremium && (
              <>
                <span aria-hidden="true" className="mx-2">·</span>
                <span className="text-[#8A6400]">Compte Premium</span>
              </>
            )}
            <span aria-hidden="true" className="mx-2">·</span>
            <span className="font-mono tabular-nums">{profile.views.toLocaleString('fr-FR')} vues</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#42526B] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <CoverBanner
            coverUrl={profile.coverUrl}
            coverMediaKey={profile.coverMediaKey}
            alt={`Couverture de ${profile.name}`}
            className="h-36 sm:h-44"
          />
          <div className="px-6 py-6 sm:px-8 sm:py-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="flex items-start gap-5">
              <div className="-mt-14 sm:-mt-16 shrink-0">
                <Avatar
                  src={profile.avatarUrl}
                  mediaKey={profile.avatarMediaKey}
                  alt={profile.name}
                  initials={profile.initials}
                  tone={profile.monogramTone}
                  size="xl"
                  verified={profile.verified}
                  isPremium={profile.isPremium}
                />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1526]">
                  {profile.name}
                </h2>
                <p className="text-base text-[#42526B]">{profile.headline}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {profile.location}
                    {profile.commune ? ` (${profile.commune})` : ''}, {profile.province} · RD Congo
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#0052A3]">{profile.availability}</span>
                </div>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <p className="text-xs text-[#64748B]">Tarif indicatif ({currency})</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-[#0B1526] tabular-nums">
                {displayRate}
              </p>
              {profile.rateNumericUsd !== undefined && (
                <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
                  ≈{' '}
                  {formatMoney(
                    profile.rateNumericUsd,
                    currency === CurrencyCode.USD ? CurrencyCode.CDF : CurrencyCode.USD,
                    exchangeRateCdf
                  )}
                </p>
              )}
              <p className="mt-1 text-xs text-[#64748B]">{profile.satisfactionLabel}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-y border-[#E2E8F0] py-4">
            {isCurrentUser ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditOwnProfile();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0052A3] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
              >
                Modifier mon profil
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowConnectForm((v) => !v);
                    setSent(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0052A3] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer whitespace-nowrap"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Demander une mise en relation</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDirectMessage(profile);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#0B1526] hover:border-[#0052A3] hover:text-[#0052A3] cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>Ouvrir la messagerie</span>
                </button>
              </>
            )}
            <span className="ml-auto text-xs text-[#64748B]">
              Réponse moyenne : <strong className="text-[#0B1526]">{profile.responseTime}</strong>
            </span>
          </div>

          {showConnectForm && !isCurrentUser && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-6">
              {sent ? (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0052A3] text-white">
                    <Check className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#0B1526]">
                      Demande transmise à {profile.name}
                    </h3>
                    <p className="mt-1 text-sm text-[#42526B]">
                      Retrouvez le suivi de cette mise en relation dans votre onglet Messagerie.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h3 className="font-display text-lg font-semibold text-[#0B1526]">
                    Proposer une collaboration directe
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#42526B] mb-1">
                        Objet de la demande
                      </label>
                      <input
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Ex. Campagne lancement service Kinshasa"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#42526B] mb-1">
                        Motif
                      </label>
                      <select
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                      >
                        <option>Collaboration projet</option>
                        <option>Recrutement / Emploi</option>
                        <option>Sponsoring / Influence</option>
                        <option>Booking scène / Tournage</option>
                        <option>Mentorat / Coaching</option>
                        <option>Partenariat commercial</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42526B] mb-1">
                      Budget envisagé (USD ou FC, optionnel)
                    </label>
                    <input
                      type="text"
                      value={budgetLabel}
                      onChange={(e) => setBudgetLabel(e.target.value)}
                      placeholder="Ex. 1 500 $ ou 4 275 000 FC"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42526B] mb-1">
                      Message d’introduction
                    </label>
                    <textarea
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Présentez votre besoin, la province concernée et vos délais…"
                      className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                    />
                  </div>
                  {error && <p className="text-xs font-medium text-[#CE1021]">{error}</p>}
                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0B1526] px-4 py-2 text-sm font-medium text-white hover:bg-[#0052A3] cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Envoyer la demande</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowConnectForm(false)}
                      className="px-3 py-2 text-sm text-[#64748B] hover:text-[#0B1526] cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-8">
              <section>
                <h3 className="font-display text-lg font-semibold text-[#0B1526]">Présentation</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#42526B]">{profile.bio}</p>
              </section>

              <section>
                <h3 className="font-display text-lg font-semibold text-[#0B1526]">
                  Réalisations & études de cas
                </h3>
                <div className="mt-3 divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
                  {profile.portfolio.map((item) => (
                    <div key={item.id} className="py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="font-medium text-[#0B1526]">{item.title}</h4>
                        <span className="font-mono text-xs font-medium text-[#0052A3] tabular-nums">
                          {item.impact}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {item.client} · {item.year}
                      </p>
                      <p className="mt-2 text-sm text-[#42526B]">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="font-display text-lg font-semibold text-[#0B1526]">Parcours</h3>
                <div className="mt-3 space-y-4">
                  {profile.experiences.map((exp) => (
                    <div key={exp.id} className="flex gap-3">
                      <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-medium text-[#0B1526]">
                          {exp.role}{' '}
                          <span className="font-normal text-[#64748B]">· {exp.organization}</span>
                        </p>
                        <p className="font-mono text-xs text-[#64748B] tabular-nums">{exp.period}</p>
                        <p className="mt-1 text-sm text-[#42526B]">{exp.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="lg:col-span-4 space-y-6 lg:border-l lg:border-[#E2E8F0] lg:pl-8">
              <div>
                <h3 className="text-xs font-semibold text-[#0B1526]">Compétences clés</h3>
                <ul className="mt-3 space-y-2">
                  {profile.skills.map((skill) => (
                    <li
                      key={skill.id}
                      className="flex items-center justify-between text-sm border-b border-[#F1F5F9] pb-1.5"
                    >
                      <span className="text-[#0B1526]">{skill.name}</span>
                      <span className="text-xs text-[#64748B]">{skill.level}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#0B1526]">Langues</h3>
                <p className="mt-2 text-sm text-[#42526B]">{profile.languages.join(' · ')}</p>
              </div>

              {profile.socials.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#0B1526]">Présence & audience</h3>
                  <ul className="mt-3 space-y-2.5">
                    {profile.socials.map((soc, i) => (
                      <li key={i} className="text-sm">
                        <div className="flex items-center gap-1.5 font-medium text-[#0B1526]">
                          <Globe className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                          <span>{soc.platform}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          {soc.audience}
                          {soc.engagement ? ` · Engagement ${soc.engagement}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B] space-y-1.5">
                <p className="flex justify-between">
                  <span>Missions réalisées</span>
                  <span className="font-mono font-medium text-[#0B1526] tabular-nums">
                    {profile.completedProjects}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span>Expérience</span>
                  <span className="font-mono font-medium text-[#0B1526] tabular-nums">
                    {profile.yearsExperience} ans
                  </span>
                </p>
              </div>
            </aside>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
