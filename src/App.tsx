import { useState, useCallback, useEffect } from 'react';
import { Briefcase, Compass, MessageSquare, Newspaper, User } from 'lucide-react';
import {
  BillingCycle,
  NavTab,
  Opportunity,
  PaymentMethod,
  PremiumPlanId,
  TalentProfile,
} from './types';
import { useTekaStore } from './store/useTekaStore';
import { Header } from './components/Header';
import { FeedView } from './components/FeedView';
import { ExplorerView } from './components/ExplorerView';
import { OpportunitiesView } from './components/OpportunitiesView';
import { MessagingView } from './components/MessagingView';
import { AnalyticsView } from './components/AnalyticsView';
import { ProfileEditorView } from './components/ProfileEditorView';
import { ProfileDetailModal } from './components/ProfileDetailModal';
import { PublishOpportunityModal } from './components/PublishOpportunityModal';
import { PremiumModal } from './components/PremiumModal';

const MOBILE_NAV: { id: NavTab; label: string; icon: typeof Compass }[] = [
  { id: NavTab.FEED, label: 'Fil', icon: Newspaper },
  { id: NavTab.EXPLORER, label: 'Talents', icon: Compass },
  { id: NavTab.OPPORTUNITIES, label: 'Offres', icon: Briefcase },
  { id: NavTab.MESSAGING, label: 'Messages', icon: MessageSquare },
  { id: NavTab.PROFILE, label: 'Profil', icon: User },
];

export default function App() {
  const store = useTekaStore();
  const [activeTab, setActiveTab] = useState<NavTab>(NavTab.FEED);
  const [selectedProfile, setSelectedProfile] = useState<TalentProfile | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    store.state.conversations[0]?.id ?? null
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3600);
  }, []);

  // Verify returning payment redirects (?payment_ref=...) against the server
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('payment_ref');
    if (!ref || !/^[A-Za-z0-9\-]{6,64}$/.test(ref)) return;

    fetch(`/api/payments/status/${encodeURIComponent(ref)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const tx = data?.transaction;
        if (!tx) return;
        if (tx.status === 'confirmed') {
          store.activatePremium({
            planId:
              tx.planId === PremiumPlanId.ENTERPRISE
                ? PremiumPlanId.ENTERPRISE
                : PremiumPlanId.TALENT_PRO,
            billingCycle:
              tx.billingCycle === BillingCycle.ANNUAL
                ? BillingCycle.ANNUAL
                : BillingCycle.MONTHLY,
            method: (Object.values(PaymentMethod).includes(tx.method)
              ? tx.method
              : PaymentMethod.MPESA) as PaymentMethod,
            accountRaw: '••••',
            currencyPaid: store.state.currency,
            reference: tx.reference,
            provider: tx.provider,
            isSimulation: false,
          });
          showToast(`Paiement vérifié (${tx.reference}) : compte Premium activé.`);
        } else if (tx.status === 'failed') {
          showToast('Le paiement n’a pas abouti ou a été annulé.');
        } else {
          showToast(`Paiement ${tx.reference} en attente de confirmation.`);
        }
      })
      .catch(() => {})
      .finally(() => {
        params.delete('payment_ref');
        params.delete('status');
        const nextUrl =
          window.location.pathname +
          (params.toString() ? `?${params.toString()}` : '') +
          window.location.hash;
        window.history.replaceState({}, '', nextUrl);
      });
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewProfile = (profile: TalentProfile) => {
    setSelectedProfile(profile);
    if (!profile.isCurrentUser) {
      store.recordProfileView(profile.id);
    }
  };

  const handleDirectMessage = (profile: TalentProfile) => {
    const convId = store.openOrCreateConversation(
      profile.id,
      `Échange direct — ${profile.category}`
    );
    setActiveConversationId(convId);
    setActiveTab(NavTab.MESSAGING);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectConversation = (convId: string) => {
    setActiveConversationId(convId);
    store.markConversationRead(convId);
  };

  const handlePublish = (
    payload: Omit<Opportunity, 'id' | 'authorId' | 'postedAt' | 'applicantsCount'>
  ) => {
    store.publishOpportunity(payload);
    setActiveTab(NavTab.OPPORTUNITIES);
    showToast('Votre opportunité est publiée sur TEKA PROFIL RDC.');
  };

  const handleSendConnection = (payload: {
    toId: string;
    subject: string;
    reason: string;
    budgetLabel: string;
    message: string;
  }) => {
    store.sendConnectionRequest(payload);
    showToast('Demande de mise en relation envoyée.');
  };

  const handleRespondConnection = (connectionId: string, accept: boolean) => {
    store.respondConnectionRequest(connectionId, accept);
    showToast(
      accept
        ? 'Mise en relation acceptée : fil sécurisé créé.'
        : 'Demande déclinée.'
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0B1526]">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenPublish={() => setPublishOpen(true)}
        unreadCount={store.unreadMessagesCount}
        pendingConnections={store.pendingConnectionsCount}
      />

      <main className="flex-1 pb-16 md:pb-0">
        {activeTab === NavTab.FEED && (
          <FeedView
            currentUser={store.currentUser}
            profiles={store.state.profiles}
            posts={store.state.feedPosts}
            opportunities={store.state.opportunities}
            currentPlanId={store.state.subscription.planId}
            onAddPost={store.addFeedPost}
            onDeletePost={store.deleteFeedPost}
            onToggleLike={store.toggleLikePost}
            onToggleSave={store.toggleSavePost}
            onAddComment={store.addPostComment}
            onViewProfile={handleViewProfile}
            onGoToProfileEditor={() => handleSelectTab(NavTab.PROFILE)}
            onGoToOpportunities={() => handleSelectTab(NavTab.OPPORTUNITIES)}
            onGoToExplorer={() => handleSelectTab(NavTab.EXPLORER)}
            onOpenPremium={() => setPremiumOpen(true)}
            onNotify={showToast}
          />
        )}

        {activeTab === NavTab.EXPLORER && (
          <ExplorerView
            profiles={store.state.profiles}
            opportunitiesCount={store.state.opportunities.length}
            connectionsCount={store.state.connections.length}
            totalViews={store.state.totalProfileViews}
            currency={store.state.currency}
            exchangeRateCdf={store.state.exchangeRateCdf}
            currentPlanId={store.state.subscription.planId}
            onChangeCurrency={store.setCurrency}
            onViewProfile={handleViewProfile}
            onGoToOpportunities={() => handleSelectTab(NavTab.OPPORTUNITIES)}
            onGoToProfileEditor={() => handleSelectTab(NavTab.PROFILE)}
            onOpenPremium={() => setPremiumOpen(true)}
          />
        )}

        {activeTab === NavTab.OPPORTUNITIES && (
          <OpportunitiesView
            opportunities={store.state.opportunities}
            savedIds={store.state.savedOpportunityIds}
            applications={store.state.applications}
            currentUserId={store.state.currentUserId}
            currency={store.state.currency}
            exchangeRateCdf={store.state.exchangeRateCdf}
            onChangeCurrency={store.setCurrency}
            onToggleSave={store.toggleSaveOpportunity}
            onApply={(oppId, msg, rate) => {
              store.applyToOpportunity(oppId, msg, rate);
              showToast('Candidature enregistrée et transmise.');
            }}
            onWithdraw={(appId) => {
              store.withdrawApplication(appId);
              showToast('Candidature retirée.');
            }}
            onOpenPublish={() => setPublishOpen(true)}
          />
        )}

        {activeTab === NavTab.MESSAGING && (
          <MessagingView
            currentUserId={store.state.currentUserId}
            profiles={store.state.profiles}
            conversations={store.state.conversations}
            messages={store.state.messages}
            connections={store.state.connections}
            activeConversationId={activeConversationId}
            onSelectConversation={handleSelectConversation}
            onSendMessage={store.sendMessage}
            onRespondConnection={handleRespondConnection}
            onArchiveConversation={(id) => {
              store.toggleArchiveConversation(id);
              showToast('Statut de la conversation mis à jour.');
            }}
          />
        )}

        {activeTab === NavTab.ANALYTICS && (
          <AnalyticsView
            totalViews={store.state.totalProfileViews}
            profileViewsHistory={store.state.profileViewsHistory}
            categoryBreakdown={store.categoryBreakdown}
            provinceBreakdown={store.provinceBreakdown}
            connections={store.state.connections}
            applicationsCount={store.state.applications.length}
            opportunitiesCount={store.state.opportunities.length}
            activityLog={store.state.activityLog}
            currency={store.state.currency}
            exchangeRateCdf={store.state.exchangeRateCdf}
            onChangeCurrency={store.setCurrency}
            onExportCsv={() => {
              store.exportAnalyticsCsv();
              showToast('Export CSV RDC téléchargé.');
            }}
            onOpenPremium={() => setPremiumOpen(true)}
          />
        )}

        {activeTab === NavTab.PROFILE && (
          <ProfileEditorView
            profile={store.currentUser}
            currency={store.state.currency}
            exchangeRateCdf={store.state.exchangeRateCdf}
            subscription={store.state.subscription}
            transactions={store.state.transactions}
            onSave={(updated) => {
              store.updateCurrentUserProfile(updated);
              showToast('Votre profil a été mis à jour.');
            }}
            onPreview={(previewProfile) => setSelectedProfile(previewProfile)}
            onOpenPremium={() => setPremiumOpen(true)}
            onCancelPremium={() => {
              store.cancelPremium();
              showToast('Abonnement repassé en formule Découverte.');
            }}
          />
        )}
      </main>

      {/* Quiet Footer with RDC Identity */}
      <footer className="hidden md:block border-t border-[#E2E8F0] bg-white">
        <div aria-hidden="true" className="h-[2px] w-full rdc-tricolor-bar" />
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-8 py-6 text-xs text-[#64748B]">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-[#0B1526]">TEKA PROFIL</span>
            <span aria-hidden="true">·</span>
            <span>République démocratique du Congo · 26 provinces</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">USD ($) / CDF (FC)</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleSelectTab(NavTab.FEED)}
              className="hover:text-[#0052A3] cursor-pointer"
            >
              Actualités
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab(NavTab.EXPLORER)}
              className="hover:text-[#0052A3] cursor-pointer"
            >
              Annuaire
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab(NavTab.OPPORTUNITIES)}
              className="hover:text-[#0052A3] cursor-pointer"
            >
              Opportunités
            </button>
            <button
              type="button"
              onClick={() => setPremiumOpen(true)}
              className="font-medium text-[#0052A3] hover:underline cursor-pointer"
            >
              Compte Premium
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab(NavTab.ANALYTICS)}
              className="hover:text-[#0052A3] cursor-pointer"
            >
              Analytique
            </button>
            <span>© 2026 TEKA PROFIL RDC</span>
          </div>
        </div>
      </footer>

      {/* Mobile bottom thumb nav */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-[#E2E8F0] bg-white md:hidden"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#0052A3]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <ProfileDetailModal
        key={selectedProfile?.id ?? 'none'}
        profile={selectedProfile}
        isCurrentUser={selectedProfile?.id === store.state.currentUserId}
        currency={store.state.currency}
        exchangeRateCdf={store.state.exchangeRateCdf}
        onClose={() => setSelectedProfile(null)}
        onEditOwnProfile={() => handleSelectTab(NavTab.PROFILE)}
        onSendConnection={handleSendConnection}
        onDirectMessage={handleDirectMessage}
      />

      <PublishOpportunityModal
        open={publishOpen}
        defaultOrganization={store.currentUser.name}
        currency={store.state.currency}
        exchangeRateCdf={store.state.exchangeRateCdf}
        onClose={() => setPublishOpen(false)}
        onPublish={handlePublish}
      />

      <PremiumModal
        open={premiumOpen}
        currency={store.state.currency}
        exchangeRateCdf={store.state.exchangeRateCdf}
        subscription={store.state.subscription}
        userName={store.currentUser.name}
        onChangeCurrency={store.setCurrency}
        onClose={() => setPremiumOpen(false)}
        onConfirmPayment={(payload) => {
          const tx = store.activatePremium(payload);
          if (tx) {
            showToast(
              tx.isSimulation
                ? `Simulation locale activée : ${tx.planName} (aucun débit réel).`
                : `Paiement confirmé : ${tx.planName} activé.`
            );
          }
          return tx;
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 rounded-lg border border-[#E2E8F0] bg-[#0B1526] px-4 py-2.5 text-xs font-medium text-white shadow-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
