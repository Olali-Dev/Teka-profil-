import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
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

interface PaymentConfigResponse {
  mode: 'live' | 'unconfigured';
  providers: {
    cinetpay: boolean;
    flutterwave: boolean;
    stripe: boolean;
  };
  exchangeRateCdf: number;
  webhookBaseUrl: string;
}

interface InitiatePaymentResponse {
  ok: boolean;
  code?: string;
  provider?: string;
  reference?: string;
  amountUsd?: number;
  amountCdf?: number;
  paymentUrl?: string;
  message?: string;
  requiredEnvVars?: string[];
}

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
    reference?: string;
    isSimulation?: boolean;
    provider?: string;
  }) => PaymentTransaction | null;
}

const PROVIDER_LABELS: Record<string, string> = {
  cinetpay: 'CinetPay RDC',
  flutterwave: 'Flutterwave',
  stripe: 'Stripe',
};

function isSafeHttpsUrl(raw?: string): raw is string {
  if (!raw) return false;
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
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
  const [step, setStep] = useState<
    'plans' | 'checkout' | 'redirect' | 'gateway_setup' | 'receipt'
  >('plans');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(BillingCycle.MONTHLY);
  const [selectedPlanId, setSelectedPlanId] = useState<PremiumPlanId>(
    PremiumPlanId.TALENT_PRO
  );
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(PaymentMethod.MPESA);
  const [phoneInput, setPhoneInput] = useState('+243 81 ');
  const [emailInput, setEmailInput] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [config, setConfig] = useState<PaymentConfigResponse | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [pendingSession, setPendingSession] = useState<{
    reference: string;
    provider: string;
    paymentUrl: string;
    statusMessage?: string;
  } | null>(null);
  const [lastTransaction, setLastTransaction] = useState<PaymentTransaction | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setConfigLoading(true);
    fetch('/api/payments/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: PaymentConfigResponse | null) => {
        if (active && data) setConfig(data);
      })
      .catch(() => {
        if (active) setConfig(null);
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const selectedPlan = useMemo(
    () => PREMIUM_PLANS.find((p) => p.id === selectedPlanId) ?? PREMIUM_PLANS[1],
    [selectedPlanId]
  );

  const methodSpec = useMemo(
    () => PAYMENT_METHODS.find((m) => m.id === selectedMethod) ?? PAYMENT_METHODS[0],
    [selectedMethod]
  );

  const activeProvidersList = useMemo(() => {
    if (!config) return [];
    const list: string[] = [];
    if (config.providers.cinetpay) list.push('CinetPay');
    if (config.providers.flutterwave) list.push('Flutterwave');
    if (config.providers.stripe) list.push('Stripe');
    return list;
  }, [config]);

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
    setPendingSession(null);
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

  const handleInitiatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (methodSpec.kind === 'mobile') {
      const digits = phoneInput.replace(/\D/g, '');
      if (digits.length < 10) {
        setError('Veuillez saisir un numéro Mobile Money congolais valide (+243 XX XXX XXXX).');
        return;
      }
    }

    if (emailInput.trim() && !emailInput.includes('@')) {
      setError('Veuillez saisir une adresse e-mail valide pour le reçu.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlanId,
          billingCycle,
          method: selectedMethod,
          currency,
          customerPhone: methodSpec.kind === 'mobile' ? phoneInput : '',
          customerName: userName,
          customerEmail: emailInput.trim() || undefined,
        }),
      });

      const data = (await response.json()) as InitiatePaymentResponse;

      if (response.status === 503 && data.code === 'GATEWAY_NOT_CONFIGURED') {
        setStep('gateway_setup');
        return;
      }

      if (!response.ok || !data.ok || !data.reference) {
        setError(data.message || 'Impossible d’initialiser le paiement auprès du serveur.');
        return;
      }

      if (!isSafeHttpsUrl(data.paymentUrl)) {
        setError('La passerelle a renvoyé un lien de paiement invalide ou non sécurisé.');
        return;
      }

      setPendingSession({
        reference: data.reference,
        provider: data.provider || 'cinetpay',
        paymentUrl: data.paymentUrl,
      });
      setStep('redirect');
    } catch {
      setError(
        'Le serveur de paiement est momentanément indisponible. Vérifiez que l’application est bien démarrée.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckPaymentStatus = async () => {
    if (!pendingSession) return;
    setCheckingStatus(true);
    setError('');
    try {
      const response = await fetch(
        `/api/payments/status/${encodeURIComponent(pendingSession.reference)}`
      );
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        transaction?: {
          reference: string;
          status: 'pending' | 'confirmed' | 'failed';
          provider: string;
        };
      };

      if (!response.ok || !data.ok || !data.transaction) {
        setError(data.message || 'Impossible de vérifier le statut pour le moment.');
        return;
      }

      if (data.transaction.status === 'confirmed') {
        const tx = onConfirmPayment({
          planId: selectedPlanId,
          billingCycle,
          method: selectedMethod,
          accountRaw: methodSpec.kind === 'mobile' ? phoneInput : '••••',
          currencyPaid: currency,
          reference: data.transaction.reference,
          provider: data.transaction.provider,
          isSimulation: false,
        });
        if (tx) {
          setLastTransaction(tx);
          setStep('receipt');
        }
        return;
      }

      if (data.transaction.status === 'failed') {
        setError('Le paiement a été refusé ou annulé par l’opérateur.');
        return;
      }

      setPendingSession((prev) =>
        prev
          ? {
              ...prev,
              statusMessage:
                'Paiement toujours en attente de confirmation par la passerelle. Validez sur la page sécurisée puis revérifiez.',
            }
          : null
      );
    } catch {
      setError('Erreur réseau lors de la vérification du paiement.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleRunLocalSimulation = () => {
    const tx = onConfirmPayment({
      planId: selectedPlanId,
      billingCycle,
      method: selectedMethod,
      accountRaw: methodSpec.kind === 'mobile' ? phoneInput : '0000',
      currencyPaid: currency,
      isSimulation: true,
    });
    if (tx) {
      setLastTransaction(tx);
      setStep('receipt');
    }
  };

  const handleCopyWebhook = () => {
    if (!config?.webhookBaseUrl) return;
    navigator.clipboard?.writeText(config.webhookBaseUrl).catch(() => {});
    setCopiedWebhook(true);
    window.setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const handleDownloadReceipt = () => {
    if (!lastTransaction) return;
    const text = [
      'TEKA PROFIL — REÇU DE TRANSACTION (RDC)',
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
      `Statut    : ${lastTransaction.status}`,
      lastTransaction.provider ? `Passerelle : ${lastTransaction.provider}` : '',
      '----------------------------------------------',
      lastTransaction.isSimulation
        ? 'NOTE : Test local d’interface uniquement — aucun débit réel effectué.'
        : 'Merci de votre confiance — TEKA PROFIL RDC',
    ]
      .filter(Boolean)
      .join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recu-${lastTransaction.reference}.txt`;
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
      aria-label="Abonnement Premium et paiement RDC"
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
              {step === 'checkout' && `Paiement sécurisé · ${selectedPlan.name}`}
              {step === 'redirect' && 'Finalisez votre paiement sécurisé'}
              {step === 'gateway_setup' && 'Connexion passerelle marchande requise'}
              {step === 'receipt' &&
                (lastTransaction?.isSimulation
                  ? 'Simulation locale terminée (sans débit)'
                  : 'Paiement confirmé · Compte activé')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {configLoading
                ? 'Vérification du serveur de paiement…'
                : config?.mode === 'live'
                  ? `Passerelle marchande active : ${activeProvidersList.join(', ')} · 1 $ ≈ ${exchangeRateCdf.toLocaleString('fr-FR')} FC`
                  : `Passerelle marchande non configurée sur le serveur · 1 $ ≈ ${exchangeRateCdf.toLocaleString('fr-FR')} FC`}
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
                  Développez votre visibilité sur les 26 provinces de la République démocratique du Congo et réglez en dollars américains (USD) ou en francs congolais (FC).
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
                    Passerelles prises en charge : CinetPay · Flutterwave · Stripe (Mobile Money RDC & Cartes)
                  </span>
                </span>
                <span>Reçu en USD et FC</span>
              </div>
            </div>
          )}

          {step === 'checkout' && (
            <form onSubmit={handleInitiatePayment} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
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
                    2. Coordonnées de facturation ({methodSpec.label})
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
                    <div>
                      <label className="block text-xs font-medium text-[#42526B] mb-1">
                        Numéro {methodSpec.label} (RD Congo +243)
                      </label>
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder={methodSpec.placeholder}
                        required
                        className="h-11 w-full rounded-lg border border-[#E2E8F0] px-3.5 font-mono text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none tabular-nums"
                      />
                      <p className="mt-1.5 text-xs text-[#64748B]">
                        La validation {methodSpec.ussdCode} s’effectue directement sur la page sécurisée de l’opérateur marchand (CinetPay ou Flutterwave).
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4 text-xs text-[#42526B] space-y-1.5">
                      <p className="font-semibold text-[#0B1526]">
                        Saisie de carte protégée sur page hébergée
                      </p>
                      <p>
                        Pour votre sécurité, aucun numéro de carte bancaire ni code CVV n’est saisi ici. Vous serez redirigé vers la page chiffrée de CinetPay, Flutterwave ou Stripe pour régler en Visa / Mastercard.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#42526B] mb-1">
                      Adresse e-mail pour le reçu (optionnel)
                    </label>
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="nom@exemple.cd"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                    />
                  </div>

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
                    <span className="text-sm font-medium text-[#0B1526]">Total (calculé serveur)</span>
                    <div className="text-right">
                      <p className="font-mono text-xl font-semibold text-[#0052A3] tabular-nums">
                        {amountLabel}
                      </p>
                      <p className="font-mono text-xs text-[#64748B] tabular-nums">
                        ≈ {secondaryLabel}
                      </p>
                    </div>
                  </div>
                  {config?.mode === 'live' ? (
                    <p className="rounded-lg border border-[#0052A3]/25 bg-[#EEF5FC] p-3 text-xs text-[#0052A3]">
                      Passerelle réelle active ({activeProvidersList.join(', ')}). Le montant exact est recalculé et vérifié par le serveur avant tout débit.
                    </p>
                  ) : (
                    <p className="rounded-lg border border-[#F7D618]/60 bg-[#FEF9E6] p-3 text-xs text-[#8A6400]">
                      Aucune passerelle réelle n’est encore connectée : en poursuivant, le serveur vous affichera les variables d’environnement à ajouter. Aucun débit réel ne sera effectué.
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0052A3] px-4 py-3 text-sm font-medium text-white hover:bg-[#003E7E] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {submitting
                        ? 'Initialisation serveur…'
                        : `Continuer vers le paiement (${amountLabel})`}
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

          {step === 'redirect' && pendingSession && (
            <div className="mx-auto max-w-lg space-y-6 rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-6 sm:p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0052A3] text-white">
                <Lock className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-[#0B1526]">
                  Session prête sur {PROVIDER_LABELS[pendingSession.provider] || pendingSession.provider}
                </h3>
                <p className="text-sm text-[#42526B]">
                  Ouvrez la page sécurisée ci-dessous pour régler{' '}
                  <span className="font-mono font-semibold text-[#0052A3] tabular-nums">
                    {amountLabel}
                  </span>{' '}
                  (référence{' '}
                  <span className="font-mono font-medium text-[#0B1526]">
                    {pendingSession.reference}
                  </span>
                  ). Une fois le paiement validé, revenez vérifier son statut.
                </p>
              </div>

              {pendingSession.statusMessage && (
                <p className="rounded-lg border border-[#F7D618]/60 bg-[#FEF9E6] p-3 text-xs text-[#8A6400]">
                  {pendingSession.statusMessage}
                </p>
              )}
              {error && <p className="text-xs font-medium text-[#CE1021]">{error}</p>}

              <div className="space-y-2.5">
                <a
                  href={pendingSession.paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0052A3] px-4 py-3 text-sm font-medium text-white hover:bg-[#003E7E]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span>Payer en toute sécurité</span>
                </a>
                <button
                  type="button"
                  disabled={checkingStatus}
                  onClick={handleCheckPaymentStatus}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#0B1526] hover:border-[#0052A3] hover:text-[#0052A3] cursor-pointer disabled:opacity-60"
                >
                  {checkingStatus ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Vérifier le statut du paiement</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('checkout');
                    setError('');
                  }}
                  className="w-full py-2 text-xs text-[#64748B] hover:text-[#0B1526] cursor-pointer"
                >
                  Revenir au choix du moyen de paiement
                </button>
              </div>
            </div>
          )}

          {step === 'gateway_setup' && (
            <div className="mx-auto max-w-2xl space-y-6">
              <div className="flex items-start gap-4 rounded-xl border border-[#F7D618]/70 bg-[#FEF9E6] p-5">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#8A6400]" aria-hidden="true" />
                <div className="space-y-1.5 text-sm">
                  <h3 className="font-display font-semibold text-[#0B1526]">
                    Paiement réel en attente des clés marchandes serveur
                  </h3>
                  <p className="text-[#42526B]">
                    Le serveur refuse volontairement de simuler un vrai débit tant qu’aucune passerelle officielle n’est configurée. Ajoutez l’un des jeux de variables ci-dessous dans les <strong>Secrets</strong> de la plateforme (jamais dans le navigateur).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4 space-y-2">
                  <p className="font-display text-sm font-semibold text-[#0B1526]">
                    CinetPay (RDC)
                  </p>
                  <p className="text-[#64748B]">
                    M-Pesa, Orange Money, Airtel Money, Afrimoney & cartes.
                  </p>
                  <ul className="font-mono text-[11px] text-[#0052A3] space-y-1 pt-1">
                    <li>CINETPAY_API_KEY</li>
                    <li>CINETPAY_SITE_ID</li>
                    <li>CINETPAY_SECRET_KEY</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4 space-y-2">
                  <p className="font-display text-sm font-semibold text-[#0B1526]">
                    Flutterwave
                  </p>
                  <p className="text-[#64748B]">
                    Mobile Money francophone & Visa / Mastercard.
                  </p>
                  <ul className="font-mono text-[11px] text-[#0052A3] space-y-1 pt-1">
                    <li>FLUTTERWAVE_SECRET_KEY</li>
                    <li>FLUTTERWAVE_WEBHOOK_HASH</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4 space-y-2">
                  <p className="font-display text-sm font-semibold text-[#0B1526]">
                    Stripe
                  </p>
                  <p className="text-[#64748B]">
                    Cartes bancaires internationales (Visa, Mastercard).
                  </p>
                  <ul className="font-mono text-[11px] text-[#0052A3] space-y-1 pt-1">
                    <li>STRIPE_SECRET_KEY</li>
                    <li>STRIPE_WEBHOOK_SECRET</li>
                  </ul>
                </div>
              </div>

              {config?.webhookBaseUrl && (
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2">
                  <p className="text-xs font-medium text-[#42526B]">
                    Base d’URL de webhook à déclarer chez votre opérateur :
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded-lg bg-[#F6F8FB] px-3 py-2 font-mono text-[11px] text-[#0B1526]">
                      {config.webhookBaseUrl}/[cinetpay|flutterwave|stripe]
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyWebhook}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs font-medium text-[#0B1526] hover:border-[#0052A3] hover:text-[#0052A3] cursor-pointer shrink-0"
                    >
                      {copiedWebhook ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedWebhook ? 'Copié' : 'Copier'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="flex-1 rounded-lg bg-[#0052A3] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer"
                >
                  Retour au paiement
                </button>
                <button
                  type="button"
                  onClick={handleRunLocalSimulation}
                  className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#42526B] hover:border-[#0B1526] hover:text-[#0B1526] cursor-pointer"
                >
                  Tester l’interface (sans débit réel)
                </button>
              </div>
              <p className="text-center text-[11px] text-[#64748B]">
                Le bouton de test active les fonctionnalités Premium uniquement dans votre navigateur local et indique clairement « Simulation locale (sans débit) » sur le reçu.
              </p>
            </div>
          )}

          {step === 'receipt' && lastTransaction && (
            <div className="mx-auto max-w-lg space-y-6">
              <div className="text-center space-y-2">
                <div
                  className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-white ${
                    lastTransaction.isSimulation ? 'bg-[#8A6400]' : 'bg-[#0052A3]'
                  }`}
                >
                  <Check className="h-7 w-7" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#0B1526]">
                  {lastTransaction.isSimulation
                    ? 'Aperçu Premium activé (simulation)'
                    : `Bienvenue dans ${lastTransaction.planName}`}
                </h3>
                <p className="text-sm text-[#42526B]">
                  {lastTransaction.isSimulation
                    ? 'Aucun débit réel n’a été effectué. Cette activation sert uniquement à tester l’expérience en attendant la connexion de vos clés marchandes.'
                    : 'Votre paiement a été vérifié par le serveur. Votre compte dispose désormais du statut Premium sur les 26 provinces de la RDC.'}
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
                  <span
                    className={`font-medium ${
                      lastTransaction.isSimulation ? 'text-[#8A6400]' : 'text-[#0052A3]'
                    }`}
                  >
                    {lastTransaction.status}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Date</span>
                  <span className="text-[#0B1526]">{lastTransaction.createdAt}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Moyen</span>
                  <span className="text-[#0B1526]">{lastTransaction.methodLabel}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Compte</span>
                  <span className="font-mono text-[#0B1526] tabular-nums">
                    {lastTransaction.accountMasked}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-[#E2E8F0] pt-2.5">
                  <span className="font-medium text-[#0B1526]">
                    {lastTransaction.isSimulation ? 'Montant indicatif' : 'Montant validé'}
                  </span>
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
                  <span>Télécharger le reçu</span>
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
