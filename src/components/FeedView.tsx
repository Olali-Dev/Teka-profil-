import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  FileText,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Send,
  Share2,
  Trash2,
  Video,
  X,
  ArrowUpRight,
} from 'lucide-react';
import {
  FeedMediaItem,
  FeedPost,
  Opportunity,
  PremiumPlanId,
  TalentCategory,
  TalentProfile,
} from '../types';
import { CATEGORY_OPTIONS } from '../data/seedData';
import { ALL_PROVINCES_OPTION, RDC_PROVINCE_NAMES } from '../data/rdcData';
import {
  compressImageToDataUrl,
  formatFileSize,
  saveMediaBlob,
  validateUploadFile,
} from '../store/mediaStore';
import { Avatar } from './Avatar';
import { CoverBanner, FeedMediaRenderer } from './MediaDisplay';

interface FeedViewProps {
  currentUser: TalentProfile;
  profiles: TalentProfile[];
  posts: FeedPost[];
  opportunities: Opportunity[];
  currentPlanId: PremiumPlanId;
  onAddPost: (payload: {
    text: string;
    media: FeedMediaItem[];
    category: TalentCategory;
    province: string;
    location: string;
  }) => void;
  onDeletePost: (postId: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onViewProfile: (profile: TalentProfile) => void;
  onGoToProfileEditor: () => void;
  onGoToOpportunities: () => void;
  onGoToExplorer: () => void;
  onOpenPremium: () => void;
  onNotify: (msg: string) => void;
}

interface PendingUpload {
  id: string;
  kind: 'image' | 'video' | 'document';
  file: File;
  previewUrl?: string;
}

export const FeedView: React.FC<FeedViewProps> = ({
  currentUser,
  profiles,
  posts,
  opportunities,
  currentPlanId,
  onAddPost,
  onDeletePost,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onViewProfile,
  onGoToProfileEditor,
  onGoToOpportunities,
  onGoToExplorer,
  onOpenPremium,
  onNotify,
}) => {
  const [postText, setPostText] = useState('');
  const [postCategory, setPostCategory] = useState<TalentCategory>(currentUser.category);
  const [postProvince, setPostProvince] = useState(currentUser.province);
  const [pendingFiles, setPendingFiles] = useState<PendingUpload[]>([]);
  const [composerError, setComposerError] = useState('');
  const [publishing, setPublishing] = useState(false);

  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video' | 'document' | 'saved'>('all');
  const [provinceFilter, setProvinceFilter] = useState<string>(ALL_PROVINCES_OPTION);
  const [openCommentsIds, setOpenCommentsIds] = useState<string[]>(['post-1']);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

  const imgInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const profileMap = useMemo(() => {
    const map = new Map<string, TalentProfile>();
    profiles.forEach((p) => map.set(p.id, p));
    return map;
  }, [profiles]);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (provinceFilter !== ALL_PROVINCES_OPTION && post.province !== provinceFilter) {
        return false;
      }
      if (mediaFilter === 'saved') return Boolean(post.savedByMe);
      if (mediaFilter !== 'all') {
        return post.media.some((m) => m.kind === mediaFilter);
      }
      return true;
    });
  }, [posts, mediaFilter, provinceFilter]);

  const suggestions = useMemo(
    () => profiles.filter((p) => !p.isCurrentUser).slice(0, 4),
    [profiles]
  );

  const handleSelectFiles = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'video' | 'document'
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const nextItems: PendingUpload[] = [];
    for (const file of Array.from(fileList)) {
      const validationError = validateUploadFile(file, kind);
      if (validationError) {
        setComposerError(validationError);
        e.target.value = '';
        return;
      }
      nextItems.push({
        id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        file,
        previewUrl:
          kind === 'image' || kind === 'video' ? URL.createObjectURL(file) : undefined,
      });
    }

    setComposerError('');
    setPendingFiles((prev) => [...prev, ...nextItems].slice(0, 6));
    e.target.value = '';
  };

  const handleRemovePending = (id: string) => {
    setPendingFiles((prev) => {
      const found = prev.find((p) => p.id === id);
      if (found?.previewUrl) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() && pendingFiles.length === 0) {
      setComposerError('Écrivez un message ou ajoutez une photo, vidéo ou document avant de publier.');
      return;
    }

    setPublishing(true);
    setComposerError('');
    try {
      const uploadedMedia: FeedMediaItem[] = [];
      for (const item of pendingFiles) {
        const key = `feed-${item.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        if (item.kind === 'image') {
          const dataUrl = await compressImageToDataUrl(item.file, 1400, 0.84);
          await saveMediaBlob(key, item.file);
          uploadedMedia.push({
            id: item.id,
            kind: 'image',
            name: item.file.name,
            mimeType: item.file.type,
            sizeLabel: formatFileSize(item.file.size),
            url: dataUrl,
            mediaKey: key,
          });
        } else {
          await saveMediaBlob(key, item.file);
          uploadedMedia.push({
            id: item.id,
            kind: item.kind,
            name: item.file.name,
            mimeType: item.file.type || 'application/octet-stream',
            sizeLabel: formatFileSize(item.file.size),
            mediaKey: key,
          });
        }
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }

      onAddPost({
        text: postText,
        media: uploadedMedia,
        category: postCategory,
        province: postProvince,
        location:
          postProvince === currentUser.province
            ? `${currentUser.location}${currentUser.commune ? ` (${currentUser.commune})` : ''}`
            : postProvince,
      });

      setPostText('');
      setPendingFiles([]);
      onNotify('Publication ajoutée au fil d’actualité TEKA PROFIL.');
    } catch {
      setComposerError('Une erreur est survenue lors de l’enregistrement local du fichier.');
    } finally {
      setPublishing(false);
    }
  };

  const toggleCommentsOpen = (postId: string) => {
    setOpenCommentsIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const handleSubmitComment = (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    onAddComment(postId, text);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    if (!openCommentsIds.includes(postId)) {
      setOpenCommentsIds((prev) => [...prev, postId]);
    }
  };

  const handleShare = (post: FeedPost) => {
    const shareText = `${profileMap.get(post.authorId)?.name || 'Membre'} sur TEKA PROFIL RDC : "${post.text.slice(0, 100)}"`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    onNotify('Extrait de la publication copié pour partage.');
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 pb-20 pt-6 sm:pt-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sticky Rail: Profile Card + Feed Filters */}
        <aside className="lg:col-span-3 space-y-5 lg:sticky lg:top-20">
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <CoverBanner
              coverUrl={currentUser.coverUrl}
              coverMediaKey={currentUser.coverMediaKey}
              alt={`Couverture de ${currentUser.name}`}
              className="h-24"
            />
            <div className="px-5 pb-5">
              <div className="-mt-9 flex items-end justify-between">
                <Avatar
                  src={currentUser.avatarUrl}
                  mediaKey={currentUser.avatarMediaKey}
                  alt={currentUser.name}
                  initials={currentUser.initials}
                  tone={currentUser.monogramTone}
                  size="lg"
                  verified={currentUser.verified}
                  isPremium={currentUser.isPremium}
                />
                {currentPlanId !== PremiumPlanId.FREE && (
                  <span className="text-[11px] font-semibold text-[#8A6400]">Premium</span>
                )}
              </div>

              <div className="mt-3">
                <h2 className="font-display text-lg font-semibold text-[#0B1526] truncate">
                  {currentUser.name}
                </h2>
                <p className="text-xs text-[#42526B] line-clamp-2 mt-0.5">
                  {currentUser.headline}
                </p>
                <p className="mt-2 text-xs text-[#64748B]">
                  {currentUser.location} · {currentUser.province}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-y border-[#E2E8F0] py-3 text-xs">
                <div>
                  <span className="text-[#64748B]">Vues profil</span>
                  <p className="font-mono font-semibold text-[#0B1526] tabular-nums">
                    {currentUser.views.toLocaleString('fr-FR')}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[#64748B]">Publications</span>
                  <p className="font-mono font-semibold text-[#0B1526] tabular-nums">
                    {posts.filter((p) => p.authorId === currentUser.id).length}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={onGoToProfileEditor}
                  className="w-full rounded-lg bg-[#0B1526] py-2 text-xs font-medium text-white hover:bg-[#0052A3] transition-colors cursor-pointer"
                >
                  Modifier mon profil & photos
                </button>
                <button
                  type="button"
                  onClick={onOpenPremium}
                  className="w-full rounded-lg border border-[#E2E8F0] py-2 text-xs font-medium text-[#0052A3] hover:bg-[#EEF5FC] transition-colors cursor-pointer"
                >
                  {currentPlanId === PremiumPlanId.FREE
                    ? 'Passer au compte Premium'
                    : 'Gérer mon abonnement'}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#0B1526]">Filtrer le fil d’actualité</h3>
            <div className="flex flex-col gap-1">
              {[
                { id: 'all', label: 'Toutes les publications' },
                { id: 'image', label: 'Photos & visuels' },
                { id: 'video', label: 'Vidéos & extraits' },
                { id: 'document', label: 'Documents & PDF' },
                { id: 'saved', label: 'Enregistrées' },
              ].map((item) => {
                const active = mediaFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMediaFilter(item.id as typeof mediaFilter)}
                    className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF5FC] text-[#0052A3]'
                        : 'text-[#42526B] hover:bg-[#F6F8FB]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[#E2E8F0] pt-3">
              <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                Province (RDC)
              </label>
              <select
                value={provinceFilter}
                onChange={(e) => setProvinceFilter(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0B1526] focus:border-[#0052A3] focus:outline-none cursor-pointer"
              >
                <option value={ALL_PROVINCES_OPTION}>Toute la RDC</option>
                {RDC_PROVINCE_NAMES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </aside>

        {/* Center Column: Facebook-style Composer & Feed */}
        <section className="lg:col-span-6 space-y-6">
          {/* Rich Post Composer */}
          <form
            onSubmit={handlePublishPost}
            className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <Avatar
                src={currentUser.avatarUrl}
                mediaKey={currentUser.avatarMediaKey}
                alt={currentUser.name}
                initials={currentUser.initials}
                tone={currentUser.monogramTone}
                size="md"
                verified={currentUser.verified}
                isPremium={currentUser.isPremium}
              />
              <textarea
                rows={3}
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                placeholder={`Partagez une actualité, un projet, une photo, une vidéo ou un document, ${currentUser.name.split(' ')[0]}…`}
                className="flex-1 resize-none rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-3.5 text-sm text-[#0B1526] placeholder:text-[#64748B] focus:border-[#0052A3] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Category & Province tags */}
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Catégorie de la publication"
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value as TalentCategory)}
                className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              >
                {CATEGORY_OPTIONS.filter((c) => c !== TalentCategory.ALL).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Province de la publication"
                value={postProvince}
                onChange={(e) => setPostProvince(e.target.value)}
                className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0B1526] focus:border-[#0052A3] focus:outline-none"
              >
                {RDC_PROVINCE_NAMES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

            {/* Pending Media Previews */}
            {pendingFiles.length > 0 && (
              <div className="space-y-3 border-t border-[#E2E8F0] pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {pendingFiles.map((item) => (
                    <div
                      key={item.id}
                      className="relative overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F6F8FB]"
                    >
                      <button
                        type="button"
                        onClick={() => handleRemovePending(item.id)}
                        aria-label={`Retirer ${item.file.name}`}
                        className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-[#0B1526]/80 text-white hover:bg-[#CE1021] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>

                      {item.kind === 'image' && item.previewUrl && (
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="h-36 w-full object-cover"
                        />
                      )}
                      {item.kind === 'video' && item.previewUrl && (
                        <video
                          src={item.previewUrl}
                          controls
                          className="h-36 w-full bg-black object-contain"
                        />
                      )}
                      {item.kind === 'document' && (
                        <div className="flex items-center gap-3 p-4 pr-10">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0052A3] text-white">
                            <FileText className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#0B1526]">
                              {item.file.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
                              {formatFileSize(item.file.size)}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {composerError && <p className="text-xs font-medium text-[#CE1021]">{composerError}</p>}

            {/* Hidden real file inputs */}
            <input
              ref={imgInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => handleSelectFiles(e, 'image')}
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/ogg"
              className="hidden"
              onChange={(e) => handleSelectFiles(e, 'video')}
            />
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
              multiple
              className="hidden"
              onChange={(e) => handleSelectFiles(e, 'document')}
            />

            {/* Composer Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#42526B] hover:bg-[#EEF5FC] hover:text-[#0052A3] cursor-pointer"
                >
                  <ImageIcon className="h-4 w-4 text-[#0052A3]" aria-hidden="true" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#42526B] hover:bg-[#EEF5FC] hover:text-[#0052A3] cursor-pointer"
                >
                  <Video className="h-4 w-4 text-[#CE1021]" aria-hidden="true" />
                  <span>Vidéo</span>
                </button>
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#42526B] hover:bg-[#EEF5FC] hover:text-[#0052A3] cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#8A6400]" aria-hidden="true" />
                  <span>Document</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={publishing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052A3] px-5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#003E7E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{publishing ? 'Publication…' : 'Publier'}</span>
              </button>
            </div>
          </form>

          {/* Feed Posts */}
          {filteredPosts.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
              <p className="font-display text-lg font-semibold text-[#0B1526]">
                Aucune publication pour ces filtres
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Changez de filtre ou partagez la première publication dans cette catégorie.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredPosts.map((post) => {
                const author = profileMap.get(post.authorId) ?? currentUser;
                const isMine = post.authorId === currentUser.id;
                const commentsOpen = openCommentsIds.includes(post.id);
                const images = post.media.filter((m) => m.kind === 'image');
                const otherMedia = post.media.filter((m) => m.kind !== 'image');

                return (
                  <article
                    key={post.id}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4"
                  >
                    {/* Author Header */}
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onViewProfile(author)}
                        className="flex items-start gap-3 text-left min-w-0 cursor-pointer group"
                      >
                        <Avatar
                          src={author.avatarUrl}
                          mediaKey={author.avatarMediaKey}
                          alt={author.name}
                          initials={author.initials}
                          tone={author.monogramTone}
                          size="md"
                          verified={author.verified}
                          isPremium={author.isPremium}
                        />
                        <div className="min-w-0">
                          <p className="font-display text-base font-semibold text-[#0B1526] group-hover:text-[#0052A3] truncate">
                            {author.name}
                          </p>
                          <p className="text-xs text-[#64748B] truncate">
                            {post.category} · {post.location} · {post.createdAt}
                          </p>
                        </div>
                      </button>

                      {isMine && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePost(post.id);
                            onNotify('Publication supprimée.');
                          }}
                          aria-label="Supprimer la publication"
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#CE1021] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Text Body */}
                    {post.text && (
                      <p className="whitespace-pre-line text-sm sm:text-[15px] leading-relaxed text-[#0B1526]">
                        {post.text}
                      </p>
                    )}

                    {/* Images Grid */}
                    {images.length > 0 && (
                      <div
                        className={`grid gap-2 ${
                          images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {images.map((img) => (
                          <FeedMediaRenderer
                            key={img.id}
                            item={img}
                            onOpenImage={(src, alt) => setLightbox({ src, alt })}
                          />
                        ))}
                      </div>
                    )}

                    {/* Videos & Documents */}
                    {otherMedia.length > 0 && (
                      <div className="space-y-3">
                        {otherMedia.map((mediaItem) => (
                          <FeedMediaRenderer key={mediaItem.id} item={mediaItem} />
                        ))}
                      </div>
                    )}

                    {/* Engagement Summary */}
                    <div className="flex items-center justify-between text-xs text-[#64748B] pt-1">
                      <span className="font-mono tabular-nums">
                        {post.likes} j’aime
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCommentsOpen(post.id)}
                        className="font-mono tabular-nums hover:text-[#0052A3] cursor-pointer"
                      >
                        {post.comments.length} commentaire{post.comments.length > 1 ? 's' : ''}
                      </button>
                    </div>

                    {/* Action Bar */}
                    <div className="grid grid-cols-4 gap-1 border-y border-[#E2E8F0] py-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleLike(post.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
                          post.likedByMe
                            ? 'text-[#0052A3] bg-[#EEF5FC]'
                            : 'text-[#42526B] hover:bg-[#F6F8FB]'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${post.likedByMe ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span className="hidden sm:inline">J’aime</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCommentsOpen(post.id)}
                        className="flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-[#42526B] hover:bg-[#F6F8FB] cursor-pointer"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Commenter</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShare(post)}
                        className="flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-[#42526B] hover:bg-[#F6F8FB] cursor-pointer"
                      >
                        <Share2 className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Partager</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSave(post.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
                          post.savedByMe
                            ? 'text-[#8A6400] bg-[#FEF9E6]'
                            : 'text-[#42526B] hover:bg-[#F6F8FB]'
                        }`}
                      >
                        <Bookmark
                          className={`h-4 w-4 ${post.savedByMe ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span className="hidden sm:inline">Sauver</span>
                      </button>
                    </div>

                    {/* Comments Section */}
                    {commentsOpen && (
                      <div className="space-y-3 pt-1">
                        {post.comments.map((cmt) => {
                          const cmtAuthor = profileMap.get(cmt.authorId) ?? currentUser;
                          return (
                            <div key={cmt.id} className="flex items-start gap-2.5">
                              <Avatar
                                src={cmtAuthor.avatarUrl}
                                mediaKey={cmtAuthor.avatarMediaKey}
                                alt={cmtAuthor.name}
                                initials={cmtAuthor.initials}
                                tone={cmtAuthor.monogramTone}
                                size="sm"
                              />
                              <div className="flex-1 rounded-xl bg-[#F6F8FB] px-3.5 py-2.5">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#0B1526]">
                                    {cmtAuthor.name}
                                  </span>
                                  <span className="text-[10px] text-[#64748B]">
                                    {cmt.createdAt}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs sm:text-sm text-[#42526B]">
                                  {cmt.text}
                                </p>
                              </div>
                            </div>
                          );
                        })}

                        <form
                          onSubmit={(e) => handleSubmitComment(e, post.id)}
                          className="flex items-center gap-2 pt-1"
                        >
                          <Avatar
                            src={currentUser.avatarUrl}
                            mediaKey={currentUser.avatarMediaKey}
                            alt={currentUser.name}
                            initials={currentUser.initials}
                            tone={currentUser.monogramTone}
                            size="sm"
                          />
                          <input
                            type="text"
                            value={commentDrafts[post.id] || ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder="Écrire un commentaire…"
                            className="h-9 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] px-3 text-xs text-[#0B1526] focus:border-[#0052A3] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-[#0B1526] px-3 py-2 text-xs font-medium text-white hover:bg-[#0052A3] cursor-pointer"
                          >
                            Envoyer
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Sticky Rail: Talents & Featured Opportunities */}
        <aside className="lg:col-span-3 space-y-5 lg:sticky lg:top-20">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-base font-semibold text-[#0B1526]">
                Talents à suivre en RDC
              </h3>
              <button
                type="button"
                onClick={onGoToExplorer}
                className="text-xs font-medium text-[#0052A3] hover:underline cursor-pointer"
              >
                Tout voir
              </button>
            </div>
            <div className="space-y-3">
              {suggestions.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => onViewProfile(person)}
                  className="flex w-full items-center gap-3 text-left rounded-lg p-1.5 -mx-1.5 hover:bg-[#F6F8FB] cursor-pointer"
                >
                  <Avatar
                    src={person.avatarUrl}
                    mediaKey={person.avatarMediaKey}
                    alt={person.name}
                    initials={person.initials}
                    tone={person.monogramTone}
                    size="sm"
                    verified={person.verified}
                    isPremium={person.isPremium}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0B1526] truncate">
                      {person.name}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {person.category} · {person.location}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-base font-semibold text-[#0B1526]">
                Opportunités récentes
              </h3>
              <button
                type="button"
                onClick={onGoToOpportunities}
                className="text-xs font-medium text-[#0052A3] hover:underline cursor-pointer"
              >
                Parcourir
              </button>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {opportunities.slice(0, 3).map((opp) => (
                <button
                  key={opp.id}
                  type="button"
                  onClick={onGoToOpportunities}
                  className="block w-full py-3 first:pt-0 last:pb-0 text-left group cursor-pointer"
                >
                  <p className="text-xs font-medium text-[#0052A3]">{opp.category}</p>
                  <p className="mt-0.5 text-sm font-medium text-[#0B1526] group-hover:text-[#0052A3] line-clamp-2">
                    {opp.title}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                    <span>{opp.province}</span>
                    <span>·</span>
                    <span>{opp.budgetLabel}</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </p>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Image Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1526]/85 p-4"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Fermer l’image"
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightbox.src}
            alt={lightbox.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
