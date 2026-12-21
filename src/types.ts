export enum NavTab {
  FEED = 'feed',
  EXPLORER = 'explorer',
  OPPORTUNITIES = 'opportunities',
  MESSAGING = 'messaging',
  ANALYTICS = 'analytics',
  PROFILE = 'profile',
}

export enum CurrencyCode {
  USD = 'USD',
  CDF = 'CDF',
}

export enum PremiumPlanId {
  FREE = 'free',
  TALENT_PRO = 'talent_pro',
  ENTERPRISE = 'enterprise',
}

export enum BillingCycle {
  MONTHLY = 'monthly',
  ANNUAL = 'annual',
}

export enum PaymentMethod {
  MPESA = 'mpesa',
  ORANGE_MONEY = 'orange_money',
  AIRTEL_MONEY = 'airtel_money',
  AFRIMONEY = 'afrimoney',
  CARD = 'card',
}

export enum TalentCategory {
  ALL = 'Toutes les catégories',
  JOB_SEEKER = 'Chercheurs d’emploi',
  INFLUENCER = 'Influenceurs',
  COMEDIAN = 'Humoristes',
  YOUTH_TALENT = 'Jeunesse talent',
  ACTOR = 'Acteurs & Comédiens',
  COMPANY = 'Entreprises',
  ENTREPRENEUR = 'Entrepreneurs',
  COACH = 'Coachs',
  MUSICIAN = 'Musiciens',
  DESIGN_TECH = 'Design & Tech',
}

export enum AvailabilityStatus {
  AVAILABLE = 'Disponible',
  OPEN_TO_PROJECTS = 'Sur projet',
  ON_MISSION = 'En mission',
  HIRING = 'Recrute',
}

export enum WorkMode {
  REMOTE = 'À distance',
  HYBRID = 'Hybride',
  ONSITE = 'Présentiel',
}

export enum SkillLevel {
  EXPERT = 'Expert',
  ADVANCED = 'Avancé',
  INTERMEDIATE = 'Intermédiaire',
}

export enum OpportunityType {
  JOB = 'Emploi / CDI',
  FREELANCE = 'Mission / Freelance',
  CASTING = 'Casting',
  SPONSORSHIP = 'Partenariat / Sponsoring',
  BOOKING = 'Concert / Spectacle',
  COACHING = 'Mentorat / Coaching',
}

export enum ApplicationStatus {
  SENT = 'Envoyée',
  REVIEWED = 'Vue',
  INTERVIEW = 'Entretien',
  ACCEPTED = 'Acceptée',
  WITHDRAWN = 'Retirée',
}

export enum ConnectionStatus {
  PENDING = 'En attente',
  ACCEPTED = 'Acceptée',
  DECLINED = 'Refusée',
}

export enum AnalyticsRange {
  D7 = '7 jours',
  D30 = '30 jours',
  D90 = '90 jours',
  M12 = '12 mois',
}

export interface SkillItem {
  id: string;
  name: string;
  level: SkillLevel;
}

export interface ExperienceItem {
  id: string;
  role: string;
  organization: string;
  period: string;
  description: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  client: string;
  year: string;
  impact: string;
  summary: string;
}

export interface SocialMetric {
  platform: string;
  handle: string;
  audience: string;
  engagement?: string;
}

export interface TalentProfile {
  id: string;
  name: string;
  headline: string;
  category: TalentCategory;
  province: string;
  location: string;
  commune?: string;
  country: string;
  avatarUrl?: string;
  avatarMediaKey?: string;
  coverUrl?: string;
  coverMediaKey?: string;
  initials: string;
  monogramTone: string;
  availability: AvailabilityStatus;
  workModes: WorkMode[];
  rateLabel: string;
  rateUnit?: string;
  rateNumericUsd?: number;
  responseTime: string;
  yearsExperience: number;
  verified: boolean;
  isPremium?: boolean;
  bio: string;
  skills: SkillItem[];
  languages: string[];
  experiences: ExperienceItem[];
  portfolio: PortfolioItem[];
  socials: SocialMetric[];
  views: number;
  completedProjects: number;
  satisfactionLabel: string;
  isCurrentUser?: boolean;
}

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  authorId: string;
  category: TalentCategory;
  type: OpportunityType;
  province: string;
  location: string;
  workMode: WorkMode;
  budgetLabel: string;
  budgetMinUsd?: number;
  budgetMaxUsd?: number;
  budgetUnit?: string;
  deadline: string;
  postedAt: string;
  description: string;
  requirements: string[];
  applicantsCount: number;
  featured?: boolean;
}

export interface Application {
  id: string;
  opportunityId: string;
  applicantId: string;
  message: string;
  proposedRate: string;
  createdAt: string;
  status: ApplicationStatus;
}

export interface ConnectionRequest {
  id: string;
  fromId: string;
  toId: string;
  subject: string;
  reason: string;
  budgetLabel: string;
  budgetUsd?: number;
  message: string;
  createdAt: string;
  status: ConnectionStatus;
  direction: 'incoming' | 'outgoing';
}

export interface ChatAttachment {
  name: string;
  size: string;
  kind: 'pdf' | 'deck' | 'brief';
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  timestamp: string;
  attachment?: ChatAttachment;
}

export interface Conversation {
  id: string;
  participantId: string;
  subject: string;
  unreadCount: number;
  lastMessageAt: string;
  archived?: boolean;
  verifiedChannel: boolean;
}

export interface ActivityLogItem {
  id: string;
  date: string;
  actor: string;
  action: string;
  category: TalentCategory;
  province: string;
  status: 'Actif' | 'En attente' | 'Validé';
  impactValue: string;
  amountUsd?: number;
}

export interface PaymentTransaction {
  id: string;
  reference: string;
  planId: PremiumPlanId;
  planName: string;
  billingCycle: BillingCycle;
  method: PaymentMethod;
  methodLabel: string;
  accountMasked: string;
  amountUsd: number;
  amountCdf: number;
  currencyPaid: CurrencyCode;
  status: 'Confirmé' | 'En cours' | 'Simulation locale (sans débit)';
  isSimulation?: boolean;
  provider?: string;
  createdAt: string;
}

export interface SubscriptionState {
  planId: PremiumPlanId;
  billingCycle: BillingCycle;
  activeSince?: string;
  renewsAt?: string;
  lastMethod?: PaymentMethod;
}

export interface FeedMediaItem {
  id: string;
  kind: 'image' | 'video' | 'document';
  name: string;
  mimeType: string;
  sizeLabel: string;
  url?: string;
  mediaKey?: string;
}

export interface FeedComment {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface FeedPost {
  id: string;
  authorId: string;
  category: TalentCategory;
  province: string;
  location: string;
  text: string;
  media: FeedMediaItem[];
  createdAt: string;
  likes: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  comments: FeedComment[];
}

export interface TekaState {
  currentUserId: string;
  currency: CurrencyCode;
  exchangeRateCdf: number;
  subscription: SubscriptionState;
  transactions: PaymentTransaction[];
  feedPosts: FeedPost[];
  profiles: TalentProfile[];
  opportunities: Opportunity[];
  savedOpportunityIds: string[];
  applications: Application[];
  connections: ConnectionRequest[];
  conversations: Conversation[];
  messages: ChatMessage[];
  activityLog: ActivityLogItem[];
  profileViewsHistory: { label: string; views: number; contacts: number; matches: number }[];
  totalProfileViews: number;
}
