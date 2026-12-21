import { BillingCycle, CurrencyCode, PaymentMethod, PremiumPlanId } from '../types';

export const DEFAULT_USD_TO_CDF = 2850;

export interface RdcProvince {
  name: string;
  capital: string;
  cities: string[];
}

/**
 * Les 26 provinces officielles de la République démocratique du Congo
 */
export const RDC_PROVINCES: RdcProvince[] = [
  { name: 'Kinshasa', capital: 'Kinshasa', cities: ['Kinshasa (Gombe)', 'Kinshasa (Ngaliema)', 'Kinshasa (Limete)', 'Kinshasa (Lingwala)', 'Kinshasa (Kintambo)', 'Kinshasa (Bandalungwa)'] },
  { name: 'Haut-Katanga', capital: 'Lubumbashi', cities: ['Lubumbashi', 'Likasi', 'Kipushi', 'Kasumbalesa'] },
  { name: 'Nord-Kivu', capital: 'Goma', cities: ['Goma', 'Butembo', 'Beni'] },
  { name: 'Sud-Kivu', capital: 'Bukavu', cities: ['Bukavu', 'Uvira', 'Baraka'] },
  { name: 'Lualaba', capital: 'Kolwezi', cities: ['Kolwezi', 'Fungurume'] },
  { name: 'Kongo-Central', capital: 'Matadi', cities: ['Matadi', 'Boma', 'Moanda', 'Mbanza-Ngungu'] },
  { name: 'Tshopo', capital: 'Kisangani', cities: ['Kisangani', 'Isangi'] },
  { name: 'Kasaï-Oriental', capital: 'Mbuji-Mayi', cities: ['Mbuji-Mayi'] },
  { name: 'Kasaï-Central', capital: 'Kananga', cities: ['Kananga'] },
  { name: 'Kasaï', capital: 'Tshikapa', cities: ['Tshikapa', 'Ilebo'] },
  { name: 'Équateur', capital: 'Mbandaka', cities: ['Mbandaka'] },
  { name: 'Ituri', capital: 'Bunia', cities: ['Bunia', 'Mahagi'] },
  { name: 'Tanganyika', capital: 'Kalemie', cities: ['Kalemie', 'Kongolo'] },
  { name: 'Maniema', capital: 'Kindu', cities: ['Kindu', 'Kasongo'] },
  { name: 'Kwilu', capital: 'Bandundu', cities: ['Bandundu', 'Kikwit'] },
  { name: 'Kwango', capital: 'Kenge', cities: ['Kenge'] },
  { name: 'Mai-Ndombe', capital: 'Inongo', cities: ['Inongo', 'Nioki'] },
  { name: 'Haut-Lomami', capital: 'Kamina', cities: ['Kamina'] },
  { name: 'Lomami', capital: 'Kabinda', cities: ['Kabinda', 'Mwene-Ditu'] },
  { name: 'Sankuru', capital: 'Lusambo', cities: ['Lusambo', 'Lodja'] },
  { name: 'Haut-Uélé', capital: 'Isiro', cities: ['Isiro', 'Watsa'] },
  { name: 'Bas-Uélé', capital: 'Buta', cities: ['Buta'] },
  { name: 'Mongala', capital: 'Lisala', cities: ['Lisala', 'Bumba'] },
  { name: 'Nord-Ubangi', capital: 'Gbadolite', cities: ['Gbadolite'] },
  { name: 'Sud-Ubangi', capital: 'Gemena', cities: ['Gemena', 'Zongo'] },
  { name: 'Tshuapa', capital: 'Boende', cities: ['Boende'] },
];

export const ALL_PROVINCES_OPTION = 'Toutes les provinces (RDC)';

export const RDC_PROVINCE_NAMES = RDC_PROVINCES.map((p) => p.name);

export const RDC_LANGUAGES = [
  'Français',
  'Lingala',
  'Swahili',
  'Tshiluba',
  'Kikongo',
  'Anglais',
];

export function formatMoney(
  amountUsd: number,
  currency: CurrencyCode,
  exchangeRate = DEFAULT_USD_TO_CDF
): string {
  if (currency === CurrencyCode.CDF) {
    const cdf = Math.round((amountUsd * exchangeRate) / 100) * 100;
    return `${cdf.toLocaleString('fr-FR')} FC`;
  }
  const formatted = Number.isInteger(amountUsd)
    ? amountUsd.toLocaleString('fr-FR')
    : amountUsd.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${formatted} $`;
}

export function formatMoneyRange(
  minUsd: number | undefined,
  maxUsd: number | undefined,
  fallback: string,
  currency: CurrencyCode,
  unit?: string,
  exchangeRate = DEFAULT_USD_TO_CDF
): string {
  if (minUsd === undefined) return fallback;
  const suffix = unit ? ` ${unit}` : '';
  if (maxUsd !== undefined && maxUsd > minUsd) {
    if (currency === CurrencyCode.CDF) {
      const minCdf = Math.round((minUsd * exchangeRate) / 100) * 100;
      const maxCdf = Math.round((maxUsd * exchangeRate) / 100) * 100;
      return `${minCdf.toLocaleString('fr-FR')} – ${maxCdf.toLocaleString('fr-FR')} FC${suffix}`;
    }
    return `${minUsd.toLocaleString('fr-FR')} – ${maxUsd.toLocaleString('fr-FR')} $${suffix}`;
  }
  return `${formatMoney(minUsd, currency, exchangeRate)}${suffix}`;
}

export interface PaymentMethodSpec {
  id: PaymentMethod;
  label: string;
  provider: string;
  kind: 'mobile' | 'card';
  prefixes?: string;
  ussdCode?: string;
  placeholder: string;
  accentHex: string;
  sampleNumber?: string;
}

export const PAYMENT_METHODS: PaymentMethodSpec[] = [
  {
    id: PaymentMethod.MPESA,
    label: 'M-Pesa',
    provider: 'Vodacom RDC',
    kind: 'mobile',
    prefixes: '081, 082, 083',
    ussdCode: '*1122#',
    placeholder: '+243 81 234 5678',
    accentHex: '#CE1021',
    sampleNumber: '+243 81 450 2290',
  },
  {
    id: PaymentMethod.ORANGE_MONEY,
    label: 'Orange Money',
    provider: 'Orange RDC',
    kind: 'mobile',
    prefixes: '084, 085, 089',
    ussdCode: '*144#',
    placeholder: '+243 84 234 5678',
    accentHex: '#D97706',
    sampleNumber: '+243 85 612 3400',
  },
  {
    id: PaymentMethod.AIRTEL_MONEY,
    label: 'Airtel Money',
    provider: 'Airtel RDC',
    kind: 'mobile',
    prefixes: '097, 098, 099',
    ussdCode: '*501#',
    placeholder: '+243 97 234 5678',
    accentHex: '#B91C1C',
    sampleNumber: '+243 97 801 4421',
  },
  {
    id: PaymentMethod.AFRIMONEY,
    label: 'Afrimoney',
    provider: 'Africell RDC',
    kind: 'mobile',
    prefixes: '090',
    ussdCode: '*100#',
    placeholder: '+243 90 234 5678',
    accentHex: '#0052A3',
    sampleNumber: '+243 90 318 7760',
  },
  {
    id: PaymentMethod.CARD,
    label: 'Carte bancaire',
    provider: 'Visa / Mastercard (Rawbank, EquityBCDC, TMB…)',
    kind: 'card',
    placeholder: '4532 •••• •••• 8910',
    accentHex: '#0B1526',
  },
];

export interface PremiumPlanSpec {
  id: PremiumPlanId;
  name: string;
  tagline: string;
  monthlyUsd: number;
  annualUsd: number;
  highlighted?: boolean;
  features: string[];
  limitsSummary: string;
}

export const PREMIUM_PLANS: PremiumPlanSpec[] = [
  {
    id: PremiumPlanId.FREE,
    name: 'Découverte',
    tagline: 'Pour démarrer et présenter votre parcours en RDC',
    monthlyUsd: 0,
    annualUsd: 0,
    limitsSummary: '3 candidatures / mois · 1 catégorie',
    features: [
      'Profil professionnel détaillé et portfolio de base',
      'Accès à l’annuaire des 26 provinces de la RDC',
      'Jusqu’à 3 candidatures actives par mois',
      'Messagerie directe standard',
    ],
  },
  {
    id: PremiumPlanId.TALENT_PRO,
    name: 'Talent Pro',
    tagline: 'Pour les créateurs, artistes, coachs et candidats actifs',
    monthlyUsd: 12,
    annualUsd: 115,
    highlighted: true,
    limitsSummary: 'Candidatures illimitées · Visibilité prioritaire',
    features: [
      'Badge vérifié Bleu Congo & classement prioritaire RDC',
      'Candidatures illimitées sur toutes les catégories',
      'Statistiques complètes par province et export CSV',
      'Pièces jointes PDF illimitées dans la messagerie sécurisée',
      'Accès direct aux demandes urgentes des entreprises',
    ],
  },
  {
    id: PremiumPlanId.ENTERPRISE,
    name: 'Entreprise & Agence',
    tagline: 'Pour les recruteurs, labels, médias et institutions',
    monthlyUsd: 39,
    annualUsd: 375,
    limitsSummary: 'Offres illimitées · Jusqu’à 5 membres',
    features: [
      'Publication illimitée d’offres, castings et campagnes',
      'Mise en avant « Sélection RDC » dans l’accueil',
      'Accès prioritaire aux talents vérifiés dans les 26 provinces',
      'Tableau de bord analytique équipe et reçus fiscaux USD / FC',
      'Support dédié à Kinshasa & Lubumbashi',
    ],
  },
];

export function getPlanPriceUsd(plan: PremiumPlanSpec, cycle: BillingCycle): number {
  return cycle === BillingCycle.ANNUAL ? plan.annualUsd : plan.monthlyUsd;
}
