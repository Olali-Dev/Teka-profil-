import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  FileText,
  Lock,
  Paperclip,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ChatAttachment,
  ChatMessage,
  ConnectionRequest,
  ConnectionStatus,
  Conversation,
  TalentProfile,
} from '../types';
import { Avatar } from './Avatar';

interface MessagingViewProps {
  currentUserId: string;
  profiles: TalentProfile[];
  conversations: Conversation[];
  messages: ChatMessage[];
  connections: ConnectionRequest[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onSendMessage: (conversationId: string, text: string, attachment?: ChatAttachment) => void;
  onRespondConnection: (connectionId: string, accept: boolean) => void;
  onArchiveConversation: (conversationId: string) => void;
}

const QUICK_TEMPLATES = [
  'Disponible pour un point visio de 20 min (heure de Kinshasa).',
  'Voici mes tarifs en USD et équivalent FC avec mes disponibilités.',
  'Pouvez-vous me partager la province concernée et le brief complet ?',
];

export const MessagingView: React.FC<MessagingViewProps> = ({
  currentUserId,
  profiles,
  conversations,
  messages,
  connections,
  activeConversationId,
  onSelectConversation,
  onSendMessage,
  onRespondConnection,
  onArchiveConversation,
}) => {
  const [subTab, setSubTab] = useState<'messages' | 'requests'>('messages');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);

  const profileMap = useMemo(() => {
    const map = new Map<string, TalentProfile>();
    profiles.forEach((p) => map.set(p.id, p));
    return map;
  }, [profiles]);

  const visibleConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (Boolean(c.archived) !== showArchived) return false;
      const participant = profileMap.get(c.participantId);
      if (!q) return true;
      return (
        c.subject.toLowerCase().includes(q) ||
        (participant?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [conversations, showArchived, search, profileMap]);

  const activeConversation = useMemo(
    () =>
      conversations.find((c) => c.id === activeConversationId) ??
      visibleConversations[0] ??
      null,
    [conversations, activeConversationId, visibleConversations]
  );

  const activeMessages = useMemo(
    () =>
      activeConversation
        ? messages.filter((m) => m.conversationId === activeConversation.id)
        : [],
    [messages, activeConversation]
  );

  const pendingIncomingCount = connections.filter(
    (c) => c.direction === 'incoming' && c.status === ConnectionStatus.PENDING
  ).length;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || (!draft.trim() && !pendingAttachment)) return;
    onSendMessage(activeConversation.id, draft, pendingAttachment ?? undefined);
    setDraft('');
    setPendingAttachment(null);
  };

  const handleAttachSample = () => {
    setPendingAttachment({
      name: 'Proposition_TEKA_RDC_2027.pdf',
      size: '840 Ko',
      kind: 'pdf',
    });
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 pb-20 pt-8 sm:pt-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#0B1526]">
            Messagerie sécurisée
          </h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#42526B]">
            <Lock className="h-3.5 w-3.5 text-[#0052A3]" aria-hidden="true" />
            <span>Échanges confidentiels entre profils vérifiés · TEKA PROFIL RDC</span>
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0]/70 p-1 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('messages')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              subTab === 'messages'
                ? 'bg-white text-[#0B1526] shadow-xs'
                : 'text-[#42526B] hover:text-[#0B1526]'
            }`}
          >
            Conversations ({conversations.filter((c) => !c.archived).length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              subTab === 'requests'
                ? 'bg-white text-[#0B1526] shadow-xs'
                : 'text-[#42526B] hover:text-[#0B1526]'
            }`}
          >
            Mises en relation
            {pendingIncomingCount > 0 ? ` (${pendingIncomingCount} nouvelle${pendingIncomingCount > 1 ? 's' : ''})` : ''}
          </button>
        </div>
      </div>

      {subTab === 'requests' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {connections.length === 0 ? (
            <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
              <p className="text-sm text-[#64748B]">Aucune demande de mise en relation pour le moment.</p>
            </div>
          ) : (
            connections.map((req) => {
              const otherId = req.direction === 'incoming' ? req.fromId : req.toId;
              const other = profileMap.get(otherId);
              if (!other) return null;
              return (
                <article
                  key={req.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Avatar
                          src={other.avatarUrl}
                          mediaKey={other.avatarMediaKey}
                          alt={other.name}
                          initials={other.initials}
                          tone={other.monogramTone}
                          size="md"
                          verified={other.verified}
                          isPremium={other.isPremium}
                        />
                        <div className="min-w-0">
                          <p className="font-display text-base font-semibold text-[#0B1526] truncate">
                            {other.name}
                          </p>
                          <p className="text-xs text-[#64748B] truncate">
                            {other.category} · {other.location}, {other.province}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          req.status === ConnectionStatus.ACCEPTED
                            ? 'text-[#0052A3]'
                            : req.status === ConnectionStatus.DECLINED
                              ? 'text-[#CE1021]'
                              : 'text-[#8A6400]'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs text-[#64748B]">
                        {req.direction === 'incoming' ? 'Demande reçue' : 'Demande envoyée'} ·{' '}
                        {req.reason} · <span className="font-mono tabular-nums">{req.budgetLabel}</span>
                      </p>
                      <h3 className="font-medium text-sm text-[#0B1526]">{req.subject}</h3>
                      <p className="text-sm leading-relaxed text-[#42526B]">{req.message}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                    <span className="font-mono text-xs text-[#64748B] tabular-nums">
                      {req.createdAt}
                    </span>
                    {req.direction === 'incoming' && req.status === ConnectionStatus.PENDING ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onRespondConnection(req.id, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-medium text-[#42526B] hover:text-[#CE1021] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Décliner</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRespondConnection(req.id, true);
                            setSubTab('messages');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0052A3] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#003E7E] cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Accepter & discuter</span>
                        </button>
                      </div>
                    ) : req.status === ConnectionStatus.ACCEPTED ? (
                      <button
                        type="button"
                        onClick={() => {
                          const conv = conversations.find((c) => c.participantId === otherId);
                          if (conv) onSelectConversation(conv.id);
                          setSubTab('messages');
                        }}
                        className="text-xs font-medium text-[#0052A3] hover:underline cursor-pointer"
                      >
                        Ouvrir la conversation
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[580px] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E2E8F0] flex flex-col">
            <div className="p-4 space-y-3 border-b border-[#E2E8F0]">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher une conversation…"
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] pl-9 pr-3 text-xs text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#64748B]">
                  {showArchived ? 'Archives' : 'Boîte active'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  className="font-medium text-[#0052A3] hover:underline cursor-pointer"
                >
                  {showArchived ? 'Voir la boîte active' : 'Voir les archives'}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9]">
              {visibleConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">
                  Aucune conversation dans cette vue.
                </div>
              ) : (
                visibleConversations.map((conv) => {
                  const other = profileMap.get(conv.participantId);
                  if (!other) return null;
                  const active = activeConversation?.id === conv.id;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => onSelectConversation(conv.id)}
                      className={`flex w-full items-start gap-3 p-4 text-left transition-colors cursor-pointer ${
                        active ? 'bg-[#EEF5FC]' : 'hover:bg-[#F6F8FB]'
                      }`}
                    >
                      <Avatar
                        src={other.avatarUrl}
                        mediaKey={other.avatarMediaKey}
                        alt={other.name}
                        initials={other.initials}
                        tone={other.monogramTone}
                        size="md"
                        verified={other.verified}
                        isPremium={other.isPremium}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium text-sm text-[#0B1526] truncate">
                            {other.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#64748B] shrink-0 tabular-nums">
                            {conv.lastMessageAt}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#42526B] truncate">
                          {conv.subject}
                        </p>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-[11px] text-[#64748B] truncate">
                            {other.location} · {other.category}
                          </span>
                          {conv.unreadCount > 0 && (
                            <span className="font-mono text-[11px] font-semibold text-[#0052A3] tabular-nums">
                              {conv.unreadCount} non lu{conv.unreadCount > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <div className="lg:col-span-8 flex flex-col">
            {activeConversation ? (
              (() => {
                const other = profileMap.get(activeConversation.participantId);
                return (
                  <>
                    <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {other && (
                          <Avatar
                            src={other.avatarUrl}
                            mediaKey={other.avatarMediaKey}
                            alt={other.name}
                            initials={other.initials}
                            tone={other.monogramTone}
                            size="sm"
                            verified={other.verified}
                            isPremium={other.isPremium}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h2 className="font-display text-base font-semibold text-[#0B1526] truncate">
                              {other?.name || 'Interlocuteur'}
                            </h2>
                            <ShieldCheck
                              className="h-4 w-4 text-[#0052A3] shrink-0"
                              aria-label="Canal vérifié"
                            />
                          </div>
                          <p className="text-xs text-[#64748B] truncate">
                            {activeConversation.subject}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onArchiveConversation(activeConversation.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-medium text-[#42526B] hover:text-[#0B1526] cursor-pointer whitespace-nowrap"
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{activeConversation.archived ? 'Restaurer' : 'Archiver'}</span>
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 bg-[#F6F8FB]/60 max-h-[380px]">
                      {activeMessages.length === 0 ? (
                        <p className="text-center text-xs text-[#64748B] py-12">
                          Canal sécurisé prêt. Envoyez votre premier message pour démarrer la collaboration.
                        </p>
                      ) : (
                        activeMessages.map((msg) => {
                          const isMine = msg.senderId === currentUserId;
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                            >
                              <div
                                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                                  isMine
                                    ? 'bg-[#0052A3] text-white'
                                    : 'border border-[#E2E8F0] bg-white text-[#0B1526]'
                                }`}
                              >
                                <p>{msg.text}</p>
                                {msg.attachment && (
                                  <div
                                    className={`mt-2.5 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                                      isMine
                                        ? 'border-white/25 bg-white/10 text-white'
                                        : 'border-[#E2E8F0] bg-[#F6F8FB] text-[#0B1526]'
                                    }`}
                                  >
                                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span className="truncate font-medium">{msg.attachment.name}</span>
                                    <span className="font-mono opacity-75 shrink-0 tabular-nums">
                                      {msg.attachment.size}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <span className="mt-1 font-mono text-[10px] text-[#64748B] tabular-nums">
                                {msg.timestamp}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="border-t border-[#E2E8F0] bg-white p-4 space-y-3">
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                        {QUICK_TEMPLATES.map((tpl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setDraft(tpl)}
                            className="rounded-md border border-[#E2E8F0] bg-[#F6F8FB] px-2.5 py-1 text-[11px] text-[#42526B] hover:border-[#0052A3]/50 hover:text-[#0B1526] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {tpl.slice(0, 40)}…
                          </button>
                        ))}
                      </div>

                      {pendingAttachment && (
                        <div className="flex items-center justify-between rounded-lg border border-[#0052A3]/30 bg-[#EEF5FC] px-3 py-2 text-xs text-[#0052A3]">
                          <span className="inline-flex items-center gap-2 truncate">
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            <span className="font-medium truncate">{pendingAttachment.name}</span>
                            <span className="font-mono tabular-nums">({pendingAttachment.size})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setPendingAttachment(null)}
                            aria-label="Retirer la pièce jointe"
                            className="cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      <form onSubmit={handleSend} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleAttachSample}
                          title="Joindre une proposition PDF"
                          aria-label="Joindre un document"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#42526B] hover:border-[#0052A3] hover:text-[#0052A3] cursor-pointer"
                        >
                          <Paperclip className="h-4 w-4" />
                        </button>
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="Écrire un message sécurisé…"
                          className="h-10 flex-1 rounded-lg border border-[#E2E8F0] px-3.5 text-sm text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0052A3] px-4 text-sm font-medium text-white hover:bg-[#003E7E] cursor-pointer shrink-0"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          <span className="hidden sm:inline">Envoyer</span>
                        </button>
                      </form>
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="flex flex-1 items-center justify-center p-12 text-center">
                <div className="space-y-2">
                  <h2 className="font-display text-lg font-semibold text-[#0B1526]">
                    Sélectionnez une conversation
                  </h2>
                  <p className="text-sm text-[#64748B]">
                    Ou acceptez une demande de mise en relation pour ouvrir un fil sécurisé.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
