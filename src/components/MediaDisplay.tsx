import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { getMediaBlob } from '../store/mediaStore';
import { FeedMediaItem } from '../types';

export function useResolvedMediaUrl(url?: string, mediaKey?: string): string | null {
  const [resolved, setResolved] = useState<string | null>(url ?? null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if (mediaKey) {
      getMediaBlob(mediaKey)
        .then((blob) => {
          if (!active) return;
          if (blob) {
            objectUrl = URL.createObjectURL(blob);
            setResolved(objectUrl);
          } else {
            setResolved(url ?? null);
          }
        })
        .catch(() => {
          if (active) setResolved(url ?? null);
        });
    } else {
      setResolved(url ?? null);
    }

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [url, mediaKey]);

  return resolved;
}

interface CoverBannerProps {
  coverUrl?: string;
  coverMediaKey?: string;
  alt: string;
  className?: string;
  children?: React.ReactNode;
}

export const CoverBanner: React.FC<CoverBannerProps> = ({
  coverUrl,
  coverMediaKey,
  alt,
  className = 'h-48 sm:h-56',
  children,
}) => {
  const resolved = useResolvedMediaUrl(coverUrl, coverMediaKey);
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-br from-[#0052A3] via-[#0B2D5C] to-[#0B1526] ${className}`}
    >
      {resolved && !failed ? (
        <img
          src={resolved}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[3px] rdc-tricolor-bar"
        />
      )}
      {children}
    </div>
  );
};

interface FeedMediaRendererProps {
  item: FeedMediaItem;
  onOpenImage?: (src: string, alt: string) => void;
}

export const FeedMediaRenderer: React.FC<FeedMediaRendererProps> = ({
  item,
  onOpenImage,
}) => {
  const resolved = useResolvedMediaUrl(item.url, item.mediaKey);

  if (item.kind === 'image') {
    if (!resolved) {
      return (
        <div className="flex h-52 w-full items-center justify-center rounded-xl bg-[#F1F5F9] text-xs text-[#64748B]">
          Chargement de l’image…
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={() => onOpenImage?.(resolved, item.name)}
        className="group relative block w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] cursor-pointer"
      >
        <img
          src={resolved}
          alt={item.name}
          referrerPolicy="no-referrer"
          className="max-h-[420px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
        />
      </button>
    );
  }

  if (item.kind === 'video') {
    if (!resolved) {
      return (
        <div className="flex h-56 w-full items-center justify-center rounded-xl bg-[#0B1526]/90 text-xs text-white/80">
          Chargement de la vidéo…
        </div>
      );
    }
    return (
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0B1526]">
        <video
          src={resolved}
          controls
          playsInline
          preload="metadata"
          className="max-h-[440px] w-full bg-black"
        />
        <div className="flex items-center justify-between px-4 py-2 text-xs text-white/80">
          <span className="truncate font-medium">{item.name}</span>
          <span className="font-mono shrink-0 tabular-nums">{item.sizeLabel}</span>
        </div>
      </div>
    );
  }

  const handleDownloadDocument = async () => {
    if (item.mediaKey) {
      const blob = await getMediaBlob(item.mediaKey);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
    }
    if (resolved) {
      const a = document.createElement('a');
      a.href = resolved;
      a.download = item.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    // Seed sample document fallback generates a real readable summary file
    const sample = `TEKA PROFIL RDC — Document partagé\nNom : ${item.name}\nTaille : ${item.sizeLabel}\nFormat : ${item.mimeType}\n\n(Pièce jointe de démonstration publiée sur le fil d’actualité.)`;
    const blob = new Blob([sample], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.name.replace(/\.[^.]+$/, '')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0052A3] text-white">
          <FileText className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#0B1526] truncate">{item.name}</p>
          <p className="font-mono text-xs text-[#64748B] tabular-nums">
            Document · {item.sizeLabel}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleDownloadDocument}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#0B1526] hover:border-[#0052A3] hover:text-[#0052A3] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Télécharger</span>
      </button>
    </div>
  );
};
