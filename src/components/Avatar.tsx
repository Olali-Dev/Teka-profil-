import React, { useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { useResolvedMediaUrl } from './MediaDisplay';

interface AvatarProps {
  src?: string;
  mediaKey?: string;
  alt: string;
  initials: string;
  tone?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  verified?: boolean;
  isPremium?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  mediaKey,
  alt,
  initials,
  tone = 'bg-[#0B1526] text-white',
  size = 'md',
  verified = false,
  isPremium = false,
}) => {
  const [failed, setFailed] = useState(false);
  const resolved = useResolvedMediaUrl(src, mediaKey);

  return (
    <div className={`relative shrink-0 ${SIZE_CLASSES[size]}`}>
      {resolved && !failed ? (
        <img
          src={resolved}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-full w-full rounded-xl object-cover ${
            isPremium
              ? 'ring-2 ring-[#F7D618] border border-[#0052A3]/40'
              : 'border border-[#E2E8F0]'
          }`}
        />
      ) : (
        <div
          aria-label={alt}
          className={`flex h-full w-full items-center justify-center rounded-xl font-display font-semibold tracking-tight ${tone} ${
            isPremium ? 'ring-2 ring-[#F7D618]' : ''
          }`}
        >
          {initials}
        </div>
      )}
      {verified && (
        <span
          title={
            isPremium
              ? 'Compte Premium vérifié · TEKA PROFIL RDC'
              : 'Profil vérifié TEKA PROFIL RDC'
          }
          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#0052A3] border border-[#E2E8F0]"
        >
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      )}
    </div>
  );
};
