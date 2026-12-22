import React, { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Download,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  BillingCycle,
  CurrencyCode,
  PaymentMethod,
  PaymentTransaction,
  PremiumPlanId,
  SubscriptionState,
} from '../types';
import {
  PAYMENT_METHODS,
  PREMIUM_PLANS,
  formatMoney,
  getPlanPriceUsd,
} from '../data/rdcData';

interface PremiumModalProps {
  open: boolean;
  currency: CurrencyCode;
  exchangeRateCdf: number;
  subscription: SubscriptionState;
  userName: string;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onClose: () => void;
  onConfirmPayment: (payload: {
    planId: PremiumPlanId;
    billingCycle: BillingCycle;
    method: PaymentMethod;
    accountRaw: string;
    currencyPaid: CurrencyCode;
    isSimulation?: boolean;
  }) => PaymentTransaction | null;
}

export const PremiumModal: React.FC<PremiumModalProps> = ({
  open,
  currency,
  exchangeRateCdf,
  subscription,
  userName,
  onChangeCurrency,
  onClose,
  onConfirmPayment,
}) => {
  const [step, setStep] = useState<'plans' | 'checkout' | 'ussd' | 'receipt'>('plans');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(BillingCycle.MONTHLY);
  const [selectedPlanId, setSelectedPlanId] = useState<PremiumPlanId>(
    PremiumPlanId.TALENT_PRO
  );
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(PaymentMethod.MPESA);
  const [phoneInput, setPhoneInput] = useState('+243 81 ');
  const [cardHolder, setCardHolder] = useState(userName);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [error, setError] = useState('');
  const [lastTransaction, setLastTransaction] = useState<PaymentTransaction | null>(null);

  const selectedPlan = useMemo(
    () => PREMIUM_PLANS.find((p) => p.id === selectedPlanId) ?? PREMIUM_PLANS[1],
    [selectedPlanId]
  );

  const methodSpec = useMemo(
    () => PAYMENT_METHODS.find((m) => m.id === selectedMethod) ?? PAYMENT_METHODS[0],
    [selectedMethod]
  );

  if (!open) return null;

  const amountUsd = getPlanPriceUsd(selectedPlan, billingCycle);
  const amountLabel = formatMoney(amountUsd, currency, exchangeRateCdf);
  const secondaryLabel =
    currency === CurrencyCode.USD
      ? formatMoney(amountUsd, CurrencyCode.CDF, exchangeRateCdf)
      : formatMoney(amountUsd, CurrencyCode.USD, exchangeRateCdf);

  const handleClose = () => {
    setStep('plans');
    setError('');
    setPinConfirm('');
    onClose();
  };

  const handleChoosePlan = (planId: PremiumPlanId) => {
    if (planId === PremiumPlanId.FREE) return;
    setSelectedPlanId(planId);
    setError('');
    setStep('checkout');
  };

  const handleSelectMethod = (methodId: PaymentMethod) => {
    setSelectedMethod(methodId);
    setError('');
    const spec = PAYMENT_METHODS.find((m) => m.id === methodId);
    if (spec?.kind === 'mobile') {
      const prefix = spec.prefixes?.split(',')[0]?.trim().slice(1) || '81';
      setPhoneInput(`+243 ${prefix} `);
    }
  };

  const handleFillDemoCard = () => {
    setCardHolder(userName || 'Membre Démo');
    setCardNumber('4242 4242 4242 4242');
    setCardExpiry('12/29');
    setCardCvv('123');
    setError('');
  };

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (methodSpec.kind === 'mobile') {
      const digits = phoneInput.replace(/\D/g, '');
      if (digits.length < 10) {
        setError('Veuillez saisir un numéro Mobile Money congolais valide (+243 XX XXX XXXX).');
        return;
      }
      setError('');
      setStep('ussd');
      return;
    }

    const cardDigits = cardNumber.replace(/\D/g, '');
    if (!cardHolder.trim() || cardDigits.length < 12 || !cardExpiry.trim() || cardCvv.length < 3) {
      setError('Veuillez renseigner des informations fictives complètes ou cliquer sur « Remplir avec une carte de test ».');
      return;
    }
    setError('');
    const tx = onConfirmPayment({
      planId: selectedPlanId,
      billingCycle,
      method: selectedMethod,
      accountRaw: cardDigits,
      currencyPaid: currency,
      isSimulation: true,
    });
    if (tx) {
      setLastTransaction(tx);
      setStep('receipt');
    }
  };

  const handleConfirmUssd = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinConfirm.trim().length < 4) {
      setError('Saisissez un code de test à 4 chiffres (exemple : 1234).');
      return;
    }
    setError('');
    const tx = onConfirmPayment({
      planId: selectedPlanId,
      billingCycle,
      method: selectedMethod,
      accountRaw: phoneInput,
      currencyPaid: currency,
      isSimulation: true,
    });
    if (tx) {
      setLastTransaction(tx);
      setStep('receipt');
    }
  };

  const handleDownloadReceipt = () => {
    if (!lastTransaction) return;
    const text = [
      'TEKA PROFIL — REÇU DE PAIEMENT DÉMONSTRATION (RDC)',
      '----------------------------------------------',
      `Référence : ${lastTransaction.reference}`,
      `Date      : ${lastTransaction.createdAt}`,
      `Titulaire : ${userName}`,
      `Formule   : ${lastTransaction.planName} (${
        lastTransaction.billingCycle === BillingCycle.ANNUAL ? 'Annuel' : 'Mensuel'
      })`,
      `Moyen     : ${lastTransaction.methodLabel}`,
      `Compte    : ${lastTransaction.accountMasked}`,
      `Montant USD : ${lastTransaction.amountUsd} $`,
      `Montant CDF : ${lastTransaction.amountCdf.toLocaleString('fr-FR')} FC`,
      `Statut    : Simulation locale (sans débit)`,
      '----------------------------------------------',
      'NOTE : Mode démonstration — aucun débit réel effectué.',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recu-demo-${lastTransaction.reference}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1526]/55 p-4 backdrop-blur-[2px]"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Abonnement Premium et paiement démonstration RDC"
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="h-[3px] w-full rdc-tricolor-bar" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0B1526]">
              {step === 'plans' && 'Comptes TEKA PROFIL Premium — RD Congo'}
              {step === 'checkout' && `Paiement démonstration · ${selectedPlan.name}`}
              {step === 'ussd' && `Confirmation ${methodSpec.label} (démo)`}
              {step === 'receipt' && 'Compte Premium activé (démonstration)'}
            </h2>
            <p className="text-xs text-[#64748B]">
              Mode démonstration · Aucun débit réel · Taux indicatif : 1 $ ≈ {exchangeRateCdf.toLocaleString('fr-FR')} FC
            </p>
          </div>

          <div className="flex items-center gap-3">
            {step === 'plans' && (
              <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
                {[CurrencyCode.USD, CurrencyCode.CDF].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeCurrency(code)}
                    className={`rounded-md px-2.5 py-1 text-xs font-mono font-medium cursor-pointer transition-colors ${
                      currency === code
                        ? 'bg-white text-[#0052A3] shadow-xs'
                        : 'text-[#64748B] hover:text-[#0B1526]'
                    }`}
                  >
                    {code === CurrencyCode.USD ? 'USD ($)' : 'CDF (FC)'}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Fermer"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#42526B] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">
          {step === 'plans' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-[#42526B] max-w-[60ch]">
                  Testez les formules Premium en dollars américains (USD) ou en francs congolais (FC). Le paiement est actuellement en mode démonstration sans débit réel.
                </p>
                <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1 self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setBillingCycle(BillingCycle.MONTHLY)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      billingCycle === BillingCycle.MONTHLY
                        ? 'bg-white text-[#0B1526] shadow-xs'
                        : 'text-[#64748B]'
                    }`}
                  >
                    Mensuel
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle(BillingCycle.ANNUAL)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      billingCycle === BillingCycle.ANNUAL
                        ? 'bg-white text-[#0B1526] shadow-xs'
                        : 'text-[#64748B]'
                    }`}
                  >
                    Annuel (−20 %)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {PREMIUM_PLANS.map((plan) => {
                  const priceUsd = getPlanPriceUsd(plan, billingCycle);
                  const isCurrent = subscription.planId === plan.id;
                  return (
                    <article
                      key={plan.id}
                      className={`flex flex-col justify-between rounded-xl p-6 border ${
                        plan.highlighted
                          ? 'border-[#0052A3] bg-[#F8FBFF]'
                          : 'border-[#E2E8F0] bg-white'
                      }`}
                    >
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-lg font-semibold text-[#0B1526]">
                              {plan.name}
                            </h3>
                            {plan.highlighted && (
                              <span className="text-xs font-medium text-[#8A6400]">
                                Recommandé
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#64748B]">{plan.tagline}</p>
                        </div>

                        <div className="border-y border-[#E2E8F0] py-4">
                          <p className="font-mono text-2xl font-semibold text-[#0B1526] tabular-nums">
                            {formatMoney(priceUsd, currency, exchangeRateCdf)}
                            <span className="text-xs font-sans font-normal text-[#64748B]">
                              {billingCycle === BillingCycle.ANNUAL ? ' / an' : ' / mois'}
                            </span>
                          </p>
                          {priceUsd > 0 && (
                            <p className="mt-0.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                              ≈{' '}
                              {formatMoney(
                                priceUsd,
                                currency === CurrencyCode.USD
                                  ? CurrencyCode.CDF
                                  : CurrencyCode.USD,
                                exchangeRateCdf
                              )}
                            </p>
                          )}
                          <p className="mt-2 text-xs font-medium text-[#0052A3]">
                            {plan.limitsSummary}
                          </p>
                        </div>

                        <ul className="space-y-2.5 text-sm text-[#42526B]">
                          {plan.features.map((feat, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#0052A3]"
                                aria-hidden="true"
                              />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-6">
                        {isCurrent ? (
                          <div className="w-full rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] py-2.5 text-center text-xs font-medium text-[#42526B]">
                            Formule actuelle
                          </div>
                        ) : plan.id === PremiumPlanId.FREE ? (
                          <button
                            type="button"
                            onClick={handleClose}
                            className="w-full rounded-lg border border-[#E2E8F0] py-2.5 text-xs font-medium text-[#42526B] hover:text-[#0B1526] cursor-pointer"
                          >
                            Rester sur Découverte
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleChoosePlan(plan.id)}
                            className={`w-full rounded-lg py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                              plan.highlighted
                                ? 'bg-[#0052A3] text-white hover:bg-[#003E7E]'
                                : 'bg-[#0B1526] text-white hover:bg-[#1E293B]'
                            }`}
                          >
                            Choisir {plan.name}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#0052A3]" aria-hidden="true" />
                  <span>
                    Moyens simulés : M-Pesa · Orange Money · Airtel Money · Afrimoney · Visa / Mastercard
                  </span>
                </span>
                <span>Reçu de test instantané en USD et FC</span>
              </div>
            </div>
          )}

          {step === 'checkout' && (
            <form onSubmit={handleProceedToConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0B1526]">
                    1. Choisissez votre moyen de paiement (RDC)
                  </h3>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {PAYMENT_METHODS.map((method) => {
                      const active = selectedMethod === method.id;
                      const Icon = method.kind === 'card' ? CreditCard : Smartphone;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          onClick={() => handleSelectMethod(method.id)}
                          className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0052A3] bg-[#EEF5FC]/70'
                              : 'border-[#E2E8F0] bg-white hover:border-[#0052A3]/40'
                          }`}
                        >
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: method.accentHex }}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0B1526]">
                              {method.label}
                            </p>
                            <p className="text-xs text-[#64748B] truncate">
                              {method.provider}
                            </p>
                            {method.prefixes && (
                              <p className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                                Préfixes : {method.prefixes}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-display text-base font-semibold text-[#0B1526]">
                    2. Informations de démonstration ({methodSpec.label})
                  </h3>

                  <div className="flex items-center gap-2 text-xs text-[#42526B]">
                    <span>Devise :</span>
                    {[CurrencyCode.USD, CurrencyCode.CDF].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onChangeCurrency(c)}
                        className={`rounded-md px-2.5 py-1 font-mono font-medium cursor-pointer border ${
                          currency === c
                            ? 'border-[#0052A3] bg-[#EEF5FC] text-[#0052A3]'
                            : 'border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        {c === CurrencyCode.USD ? 'USD ($)' : 'CDF (FC)'}
                      </button>
                    ))}
                  </div>

                  {methodSpec.kind === 'mobile' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-[#42526B] mb-1">
                          Numéro {methodSpec.label} (format RD Congo +243)
                        </label>
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder={methodSpec.placeholder}
                          className="h-11 w-full rounded-lg border border-[#E2E8F0] px-3.5 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none tabular-nums"
                        />
                        {methodSpec.sampleNumber && (
                          <button
                            type="button"
                            onClick={() => setPhoneInput(methodSpec.sampleNumber || '')}
                            className="mt-1.5 text-[11px] font-medium text-[#0052A3] hover:underline cursor-pointer"
                          >
                            Utiliser un numéro de test ({methodSpec.sampleNumber})
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B]">
                        Une demande de validation {methodSpec.ussdCode} sera simulée à l’étape suivante.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleFillDemoCard}
                          className="text-[11px] font-medium text-[#0052A3] hover:underline cursor-pointer"
                        >
                          Remplir avec une carte fictive de test
                        </button>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#42526B] mb-1">
                          Nom complet (fictif)
                        </label>
                        <input
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#42526B] mb-1">
                          Numéro de carte de test (n’utilisez pas une vraie carte)
                        </label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          placeholder="4242 4242 4242 4242"
                          className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none tabular-nums"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#42526B] mb-1">
                            Expiration (MM/AA)
                          </label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder="12/29"
                            className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#42526B] mb-1">
                            Code CVV fictif
                          </label>
                          <input
                            type="text"
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                            placeholder="123"
                            className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {error && <p className="text-xs font-medium text-[#CE1021]">{error}</p>}
                </div>
              </div>

              {/* Order Summary */}
              <aside className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-6 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <h3 className="font-display text-base font-semibold text-[#0B1526]">
                    Récapitulatif de commande
                  </h3>
                  <div className="space-y-2.5 border-y border-[#E2E8F0] py-4 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#42526B]">Formule</span>
                      <span className="font-medium text-[#0B1526]">{selectedPlan.name}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#42526B]">Facturation</span>
                      <span className="text-[#0B1526]">
                        {billingCycle === BillingCycle.ANNUAL ? 'Annuelle (−20 %)' : 'Mensuelle'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#42526B]">Moyen</span>
                      <span className="text-[#0B1526]">{methodSpec.label}</span>
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-[#0B1526]">Total indicatif</span>
                    <div className="text-right">
                      <p className="font-mono text-xl font-semibold text-[#0052A3] tabular-nums">
                        {amountLabel}
                      </p>
                      <p className="font-mono text-xs text-[#64748B] tabular-nums">
                        ≈ {secondaryLabel}
                      </p>
                    </div>
                  </div>
                  <p className="rounded-lg border border-[#F7D618]/60 bg-[#FEF9E6] p-3 text-xs text-[#8A6400]">
                    Mode démonstration : aucun débit réel ne sera effectué sur votre compte Mobile Money ou carte bancaire.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0052A3] px-4 py-3 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {methodSpec.kind === 'mobile'
                        ? `Simuler la demande ${methodSpec.label}`
                        : `Valider la démo (${amountLabel})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('plans');
                      setError('');
                    }}
                    className="w-full py-2 text-xs font-medium text-[#64748B] hover:text-[#0B1526] cursor-pointer"
                  >
                    Retour au choix des formules
                  </button>
                </div>
              </aside>
            </form>
          )}

          {step === 'ussd' && (
            <form
              onSubmit={handleConfirmUssd}
              className="mx-auto max-w-md space-y-6 rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-6 text-center"
            >
              <div
                className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white"
                style={{ backgroundColor: methodSpec.accentHex }}
              >
                <Smartphone className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-semibold text-[#0B1526]">
                  Validation {methodSpec.label} (démo)
                </h3>
                <p className="text-sm text-[#42526B]">
                  Une notification <span className="font-mono font-medium">{methodSpec.ussdCode}</span> est simulée vers{' '}
                  <span className="font-mono font-semibold text-[#0B1526] tabular-nums">
                    {phoneInput}
                  </span>{' '}
                  pour{' '}
                  <span className="font-mono font-semibold text-[#0052A3] tabular-nums">
                    {amountLabel}
                  </span>
                  . Aucun argent réel ne sera prélevé.
                </p>
              </div>

              <div className="text-left">
                <label className="block text-xs font-medium text-[#42526B] mb-1">
                  Code fictif à 4 chiffres (exemple : 1234 — n’entrez pas votre vrai code PIN)
                </label>
                <input
                  type="password"
                  maxLength={6}
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-white px-4 text-center font-mono text-lg tracking-widest text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                />
              </div>

              {error && <p className="text-xs font-medium text-[#CE1021]">{error}</p>}

              <div className="space-y-2">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0052A3] py-3 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
                >
                  Confirmer la démonstration
                </button>
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full py-2 text-xs text-[#64748B] hover:text-[#0B1526] cursor-pointer"
                >
                  Modifier le numéro ou l’opérateur
                </button>
              </div>
            </form>
          )}

          {step === 'receipt' && lastTransaction && (
            <div className="mx-auto max-w-lg space-y-6">
              <div className="text-center space-y-2">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0052A3] text-white">
                  <Check className="h-7 w-7" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#0B1526]">
                  Bienvenue dans {lastTransaction.planName}
                </h3>
                <p className="text-sm text-[#42526B]">
                  Mode démonstration : aucun débit réel n’a été effectué. Votre compte est activé localement pour tester toutes les fonctionnalités Premium.
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-5 space-y-3 text-sm">
                <div className="flex justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                  <span className="text-[#64748B]">Référence</span>
                  <span className="font-mono font-semibold text-[#0B1526] tabular-nums">
                    {lastTransaction.reference}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Statut</span>
                  <span className="font-medium text-[#8A6400]">
                    {lastTransaction.status}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Date</span>
                  <span className="text-[#0B1526]">{lastTransaction.createdAt}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Moyen simulé</span>
                  <span className="text-[#0B1526]">{lastTransaction.methodLabel}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Compte</span>
                  <span className="font-mono text-[#0B1526] tabular-nums">
                    {lastTransaction.accountMasked}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-[#E2E8F0] pt-2.5">
                  <span className="font-medium text-[#0B1526]">Montant indicatif</span>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-[#0052A3] tabular-nums">
                      {lastTransaction.currencyPaid === CurrencyCode.CDF
                        ? `${lastTransaction.amountCdf.toLocaleString('fr-FR')} FC`
                        : `${lastTransaction.amountUsd} $`}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      ({lastTransaction.amountUsd} $ /{' '}
                      {lastTransaction.amountCdf.toLocaleString('fr-FR')} FC)
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#0B1526] hover:border-[#0052A3] hover:text-[#0052A3] cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Télécharger le reçu (démo)</span>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 rounded-lg bg-[#0052A3] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
                >
                  Accéder à mon espace
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
