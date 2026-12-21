import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Application,
  ApplicationStatus,
  BillingCycle,
  ChatAttachment,
  ConnectionStatus,
  CurrencyCode,
  FeedMediaItem,
  FeedPost,
  Opportunity,
  PaymentMethod,
  PaymentTransaction,
  PremiumPlanId,
  TalentCategory,
  TalentProfile,
  TekaState,
} from '../types';
import { INITIAL_STATE } from '../data/seedData';
import {
  DEFAULT_USD_TO_CDF,
  PAYMENT_METHODS,
  PREMIUM_PLANS,
  getPlanPriceUsd,
} from '../data/rdcData';

const STORAGE_KEY = 'teka_profil_rdc_v2';

function loadInitialState(): TekaState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as TekaState;
    if (!parsed || !Array.isArray(parsed.profiles) || !Array.isArray(parsed.opportunities)) {
      return INITIAL_STATE;
    }
    return {
      ...INITIAL_STATE,
      ...parsed,
      exchangeRateCdf: parsed.exchangeRateCdf || DEFAULT_USD_TO_CDF,
      currency: parsed.currency || CurrencyCode.USD,
      subscription: parsed.subscription || INITIAL_STATE.subscription,
      feedPosts: Array.isArray(parsed.feedPosts)
        ? parsed.feedPosts
        : INITIAL_STATE.feedPosts,
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : INITIAL_STATE.transactions,
    };
  } catch {
    return INITIAL_STATE;
  }
}

function getTimeLabel(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function formatDateFr(date: Date): string {
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function maskAccount(account: string, method: PaymentMethod): string {
  const clean = account.replace(/\s+/g, '');
  if (method === PaymentMethod.CARD) {
    const last4 = clean.slice(-4) || '0000';
    return `•••• •••• •••• ${last4}`;
  }
  if (clean.length >= 6) {
    return `${clean.slice(0, 6)} ••• ${clean.slice(-3)}`;
  }
  return account;
}

export function useTekaStore() {
  const [state, setState] = useState<TekaState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota fallback silently ignored
    }
  }, [state]);

  const currentUser = useMemo(
    () => state.profiles.find((p) => p.id === state.currentUserId) ?? state.profiles[0],
    [state.profiles, state.currentUserId]
  );

  const unreadMessagesCount = useMemo(
    () =>
      state.conversations
        .filter((c) => !c.archived)
        .reduce((sum, c) => sum + c.unreadCount, 0),
    [state.conversations]
  );

  const pendingConnectionsCount = useMemo(
    () =>
      state.connections.filter(
        (c) => c.direction === 'incoming' && c.status === ConnectionStatus.PENDING
      ).length,
    [state.connections]
  );

  const setCurrency = useCallback((currency: CurrencyCode) => {
    setState((prev) => ({ ...prev, currency }));
  }, []);

  const activatePremium = useCallback(
    (payload: {
      planId: PremiumPlanId;
      billingCycle: BillingCycle;
      method: PaymentMethod;
      accountRaw: string;
      currencyPaid: CurrencyCode;
      reference?: string;
      isSimulation?: boolean;
      provider?: string;
    }): PaymentTransaction | null => {
      const plan = PREMIUM_PLANS.find((p) => p.id === payload.planId);
      const methodSpec = PAYMENT_METHODS.find((m) => m.id === payload.method);
      if (!plan || !methodSpec) return null;

      const amountUsd = getPlanPriceUsd(plan, payload.billingCycle);
      const amountCdf = Math.round((amountUsd * state.exchangeRateCdf) / 100) * 100;
      const now = new Date();
      const renewDate = new Date(now);
      if (payload.billingCycle === BillingCycle.ANNUAL) {
        renewDate.setFullYear(renewDate.getFullYear() + 1);
      } else {
        renewDate.setMonth(renewDate.getMonth() + 1);
      }

      const refNumber = String(Math.floor(1000 + Math.random() * 8999));
      const isSim = Boolean(payload.isSimulation);
      const tx: PaymentTransaction = {
        id: `tx-${Date.now()}`,
        reference: payload.reference || `TP-RDC-2026-${refNumber}`,
        planId: plan.id,
        planName: `TEKA PROFIL ${plan.name}`,
        billingCycle: payload.billingCycle,
        method: payload.method,
        methodLabel: `${methodSpec.label} (${methodSpec.provider})`,
        accountMasked: maskAccount(payload.accountRaw, payload.method),
        amountUsd,
        amountCdf,
        currencyPaid: payload.currencyPaid,
        status: isSim ? 'Simulation locale (sans débit)' : 'Confirmé',
        isSimulation: isSim,
        provider: payload.provider,
        createdAt: formatDateFr(now),
      };

      setState((prev) => ({
        ...prev,
        subscription: {
          planId: plan.id,
          billingCycle: payload.billingCycle,
          activeSince: formatDateFr(now),
          renewsAt: formatDateFr(renewDate),
          lastMethod: payload.method,
        },
        transactions: [tx, ...prev.transactions],
        profiles: prev.profiles.map((p) =>
          p.id === prev.currentUserId ? { ...p, isPremium: true, verified: true } : p
        ),
        activityLog: [
          {
            id: `act-${Date.now()}`,
            date: 'Aujourd’hui',
            actor: currentUser.name,
            action: isSim
              ? `Test local Premium (sans débit) : ${plan.name}`
              : `Abonnement activé : ${plan.name} (${methodSpec.label})`,
            category: currentUser.category,
            province: currentUser.province,
            status: 'Validé',
            impactValue: isSim
              ? 'Simulation'
              : payload.currencyPaid === CurrencyCode.CDF
                ? `${amountCdf.toLocaleString('fr-FR')} FC`
                : `${amountUsd} $`,
            amountUsd: isSim ? 0 : amountUsd,
          },
          ...prev.activityLog,
        ],
      }));

      return tx;
    },
    [currentUser.category, currentUser.name, currentUser.province, state.exchangeRateCdf]
  );

  const cancelPremium = useCallback(() => {
    setState((prev) => ({
      ...prev,
      subscription: {
        planId: PremiumPlanId.FREE,
        billingCycle: BillingCycle.MONTHLY,
      },
      profiles: prev.profiles.map((p) =>
        p.id === prev.currentUserId ? { ...p, isPremium: false } : p
      ),
    }));
  }, []);

  const updateCurrentUserProfile = useCallback((updated: Partial<TalentProfile>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.currentUserId ? { ...p, ...updated } : p
      ),
    }));
  }, []);

  const addFeedPost = useCallback(
    (payload: { text: string; media: FeedMediaItem[]; category: TalentCategory; province: string; location: string }) => {
      const newPost: FeedPost = {
        id: `post-${Date.now()}`,
        authorId: state.currentUserId,
        category: payload.category,
        province: payload.province,
        location: payload.location,
        text: payload.text.trim(),
        media: payload.media,
        createdAt: `À l’instant · ${getTimeLabel()}`,
        likes: 0,
        likedByMe: false,
        savedByMe: false,
        comments: [],
      };
      setState((prev) => ({
        ...prev,
        feedPosts: [newPost, ...prev.feedPosts],
        activityLog: [
          {
            id: `act-${Date.now()}`,
            date: 'Aujourd’hui',
            actor: currentUser.name,
            action:
              payload.media.length > 0
                ? `Publication partagée (${payload.media.length} média${payload.media.length > 1 ? 's' : ''})`
                : 'Publication publiée sur le fil',
            category: payload.category,
            province: payload.province,
            status: 'Actif',
            impactValue: 'Fil RDC',
          },
          ...prev.activityLog,
        ],
      }));
      return newPost;
    },
    [currentUser.name, state.currentUserId]
  );

  const deleteFeedPost = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.filter((p) => p.id !== postId),
    }));
  }, []);

  const toggleLikePost = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByMe;
        return {
          ...p,
          likedByMe: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
      }),
    }));
  }, []);

  const toggleSavePost = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.map((p) =>
        p.id === postId ? { ...p, savedByMe: !p.savedByMe } : p
      ),
    }));
  }, []);

  const addPostComment = useCallback(
    (postId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        feedPosts: prev.feedPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: `cmt-${Date.now()}`,
                    authorId: prev.currentUserId,
                    text: trimmed,
                    createdAt: `À l’instant · ${getTimeLabel()}`,
                  },
                ],
              }
            : p
        ),
      }));
    },
    []
  );

  const recordProfileView = useCallback((profileId: string) => {
    setState((prev) => {
      const target = prev.profiles.find((p) => p.id === profileId);
      if (!target) return prev;
      const nextHistory = [...prev.profileViewsHistory];
      if (nextHistory.length > 0) {
        const last = nextHistory[nextHistory.length - 1];
        nextHistory[nextHistory.length - 1] = { ...last, views: last.views + 1 };
      }
      return {
        ...prev,
        totalProfileViews: prev.totalProfileViews + 1,
        profileViewsHistory: nextHistory,
        profiles: prev.profiles.map((p) =>
          p.id === profileId ? { ...p, views: p.views + 1 } : p
        ),
      };
    });
  }, []);

  const toggleSaveOpportunity = useCallback((oppId: string) => {
    setState((prev) => {
      const exists = prev.savedOpportunityIds.includes(oppId);
      return {
        ...prev,
        savedOpportunityIds: exists
          ? prev.savedOpportunityIds.filter((id) => id !== oppId)
          : [...prev.savedOpportunityIds, oppId],
      };
    });
  }, []);

  const publishOpportunity = useCallback(
    (payload: Omit<Opportunity, 'id' | 'authorId' | 'postedAt' | 'applicantsCount'>) => {
      const newOpp: Opportunity = {
        ...payload,
        id: `opp-${Date.now()}`,
        authorId: state.currentUserId,
        postedAt: 'À l’instant',
        applicantsCount: 0,
      };
      setState((prev) => ({
        ...prev,
        opportunities: [newOpp, ...prev.opportunities],
        activityLog: [
          {
            id: `act-${Date.now()}`,
            date: 'Aujourd’hui',
            actor: currentUser.name,
            action: `Offre publiée : « ${newOpp.title.slice(0, 32)} »`,
            category: newOpp.category,
            province: newOpp.province,
            status: 'Actif',
            impactValue: newOpp.budgetLabel,
            amountUsd: newOpp.budgetMinUsd,
          },
          ...prev.activityLog,
        ],
      }));
      return newOpp;
    },
    [currentUser.name, state.currentUserId]
  );

  const applyToOpportunity = useCallback(
    (opportunityId: string, message: string, proposedRate: string) => {
      setState((prev) => {
        const already = prev.applications.some(
          (a) => a.opportunityId === opportunityId && a.applicantId === prev.currentUserId
        );
        if (already) return prev;
        const opp = prev.opportunities.find((o) => o.id === opportunityId);
        const app: Application = {
          id: `app-${Date.now()}`,
          opportunityId,
          applicantId: prev.currentUserId,
          message,
          proposedRate,
          createdAt: 'À l’instant',
          status: ApplicationStatus.SENT,
        };
        const nextHistory = [...prev.profileViewsHistory];
        if (nextHistory.length > 0) {
          const last = nextHistory[nextHistory.length - 1];
          nextHistory[nextHistory.length - 1] = { ...last, matches: last.matches + 1 };
        }
        return {
          ...prev,
          applications: [app, ...prev.applications],
          opportunities: prev.opportunities.map((o) =>
            o.id === opportunityId ? { ...o, applicantsCount: o.applicantsCount + 1 } : o
          ),
          profileViewsHistory: nextHistory,
          activityLog: opp
            ? [
                {
                  id: `act-${Date.now()}`,
                  date: 'Aujourd’hui',
                  actor: currentUser.name,
                  action: `Candidature envoyée : « ${opp.organization} »`,
                  category: opp.category,
                  province: opp.province,
                  status: 'En attente',
                  impactValue: proposedRate || opp.budgetLabel,
                  amountUsd: opp.budgetMinUsd,
                },
                ...prev.activityLog,
              ]
            : prev.activityLog,
        };
      });
    },
    [currentUser.name]
  );

  const withdrawApplication = useCallback((applicationId: string) => {
    setState((prev) => ({
      ...prev,
      applications: prev.applications.map((a) =>
        a.id === applicationId ? { ...a, status: ApplicationStatus.WITHDRAWN } : a
      ),
    }));
  }, []);

  const sendConnectionRequest = useCallback(
    (payload: {
      toId: string;
      subject: string;
      reason: string;
      budgetLabel: string;
      message: string;
    }) => {
      setState((prev) => {
        const target = prev.profiles.find((p) => p.id === payload.toId);
        const newReq = {
          id: `conn-${Date.now()}`,
          fromId: prev.currentUserId,
          toId: payload.toId,
          subject: payload.subject,
          reason: payload.reason,
          budgetLabel: payload.budgetLabel,
          message: payload.message,
          createdAt: `Aujourd’hui · ${getTimeLabel()}`,
          status: ConnectionStatus.PENDING,
          direction: 'outgoing' as const,
        };
        const nextHistory = [...prev.profileViewsHistory];
        if (nextHistory.length > 0) {
          const last = nextHistory[nextHistory.length - 1];
          nextHistory[nextHistory.length - 1] = { ...last, contacts: last.contacts + 1 };
        }
        return {
          ...prev,
          connections: [newReq, ...prev.connections],
          profileViewsHistory: nextHistory,
          activityLog: target
            ? [
                {
                  id: `act-${Date.now()}`,
                  date: 'Aujourd’hui',
                  actor: target.name,
                  action: 'Demande de mise en relation envoyée',
                  category: target.category,
                  province: target.province,
                  status: 'En attente',
                  impactValue: payload.budgetLabel || 'À définir',
                },
                ...prev.activityLog,
              ]
            : prev.activityLog,
        };
      });
    },
    []
  );

  const respondConnectionRequest = useCallback(
    (connectionId: string, accept: boolean) => {
      setState((prev) => {
        const targetReq = prev.connections.find((c) => c.id === connectionId);
        if (!targetReq) return prev;
        const otherId =
          targetReq.direction === 'incoming' ? targetReq.fromId : targetReq.toId;
        const otherProfile = prev.profiles.find((p) => p.id === otherId);

        let nextConversations = prev.conversations;
        let nextMessages = prev.messages;

        if (accept && !prev.conversations.some((c) => c.participantId === otherId)) {
          const newConvId = `conv-${Date.now()}`;
          nextConversations = [
            {
              id: newConvId,
              participantId: otherId,
              subject: targetReq.subject,
              unreadCount: 0,
              lastMessageAt: getTimeLabel(),
              verifiedChannel: true,
            },
            ...prev.conversations,
          ];
          nextMessages = [
            ...prev.messages,
            {
              id: `msg-${Date.now()}`,
              conversationId: newConvId,
              senderId: otherId,
              text: targetReq.message,
              timestamp: getTimeLabel(),
            },
          ];
        }

        return {
          ...prev,
          connections: prev.connections.map((c) =>
            c.id === connectionId
              ? {
                  ...c,
                  status: accept ? ConnectionStatus.ACCEPTED : ConnectionStatus.DECLINED,
                }
              : c
          ),
          conversations: nextConversations,
          messages: nextMessages,
          activityLog: otherProfile
            ? [
                {
                  id: `act-${Date.now()}`,
                  date: 'Aujourd’hui',
                  actor: otherProfile.name,
                  action: accept
                    ? 'Mise en relation acceptée'
                    : 'Mise en relation déclinée',
                  category: otherProfile.category,
                  province: otherProfile.province,
                  status: accept ? 'Validé' : 'En attente',
                  impactValue: targetReq.budgetLabel || 'Échange direct',
                  amountUsd: targetReq.budgetUsd,
                },
                ...prev.activityLog,
              ]
            : prev.activityLog,
        };
      });
    },
    []
  );

  const openOrCreateConversation = useCallback(
    (participantId: string, subject: string) => {
      const existing = state.conversations.find((c) => c.participantId === participantId);
      const targetConvId = existing ? existing.id : `conv-${Date.now()}`;
      setState((prev) => {
        const found = prev.conversations.find((c) => c.participantId === participantId);
        if (found) {
          return {
            ...prev,
            conversations: prev.conversations.map((c) =>
              c.id === found.id ? { ...c, archived: false, unreadCount: 0 } : c
            ),
          };
        }
        return {
          ...prev,
          conversations: [
            {
              id: targetConvId,
              participantId,
              subject,
              unreadCount: 0,
              lastMessageAt: getTimeLabel(),
              verifiedChannel: true,
            },
            ...prev.conversations,
          ],
        };
      });
      return targetConvId;
    },
    [state.conversations]
  );

  const markConversationRead = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    }));
  }, []);

  const sendMessage = useCallback(
    (conversationId: string, text: string, attachment?: ChatAttachment) => {
      const trimmed = text.trim();
      if (!trimmed && !attachment) return;
      const time = getTimeLabel();
      setState((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: `msg-${Date.now()}`,
            conversationId,
            senderId: prev.currentUserId,
            text: trimmed,
            timestamp: time,
            attachment,
          },
        ],
        conversations: prev.conversations.map((c) =>
          c.id === conversationId ? { ...c, lastMessageAt: time, unreadCount: 0 } : c
        ),
      }));
    },
    []
  );

  const toggleArchiveConversation = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId ? { ...c, archived: !c.archived } : c
      ),
    }));
  }, []);

  const exportAnalyticsCsv = useCallback(() => {
    const headers = ['Date', 'Interlocuteur', 'Action', 'Categorie', 'Province', 'Statut', 'Valeur'];
    const rows = state.activityLog.map((item) => [
      item.date,
      item.actor,
      item.action,
      item.category,
      item.province,
      item.status,
      item.impactValue,
    ]);
    const csvContent =
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teka-profil-rdc-analytique-${state.currency.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [state.activityLog, state.currency]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<TalentCategory, number>();
    state.profiles.forEach((p) => {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    });
    state.opportunities.forEach((o) => {
      counts.set(o.category, (counts.get(o.category) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([category, total]) => ({
        name: category,
        talents: state.profiles.filter((p) => p.category === category).length,
        opportunites: state.opportunities.filter((o) => o.category === category).length,
        total,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);
  }, [state.profiles, state.opportunities]);

  const provinceBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    state.profiles.forEach((p) => counts.set(p.province, (counts.get(p.province) ?? 0) + 1));
    state.opportunities.forEach((o) => counts.set(o.province, (counts.get(o.province) ?? 0) + 1));
    return Array.from(counts.entries())
      .map(([province, total]) => ({ province, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [state.profiles, state.opportunities]);

  return {
    state,
    currentUser,
    unreadMessagesCount,
    pendingConnectionsCount,
    categoryBreakdown,
    provinceBreakdown,
    setCurrency,
    activatePremium,
    cancelPremium,
    updateCurrentUserProfile,
    addFeedPost,
    deleteFeedPost,
    toggleLikePost,
    toggleSavePost,
    addPostComment,
    recordProfileView,
    toggleSaveOpportunity,
    publishOpportunity,
    applyToOpportunity,
    withdrawApplication,
    sendConnectionRequest,
    respondConnectionRequest,
    openOrCreateConversation,
    markConversationRead,
    sendMessage,
    toggleArchiveConversation,
    exportAnalyticsCsv,
  };
}
