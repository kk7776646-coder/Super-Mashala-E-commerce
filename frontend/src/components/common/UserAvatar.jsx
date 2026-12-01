import React, { useState } from 'react';
import { User } from 'lucide-react';

const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

const ICON_SIZES = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

function getSafeImageUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

function getFallbackInitial(user, preferShop) {
  const raw = preferShop
    ? (user?.shopName || user?.fullName || user?.name || '')
    : (user?.fullName || user?.name || user?.shopName || user?.email || '');
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed ? trimmed.charAt(0).toUpperCase() : '';
}

export const UserAvatar = ({
  user,
  size = 'sm',
  preferShopInitial = false,
  className = '',
  fallbackClassName = 'bg-brand-primary text-brand-cream',
}) => {
  const [failedUrl, setFailedUrl] = useState(null);

  const safeSrc = getSafeImageUrl(user?.avatarUrl || user?.picture);
  const showImage = Boolean(safeSrc && failedUrl !== safeSrc);
  const initial = getFallbackInitial(user, preferShopInitial);
  const altText = user?.fullName || user?.name || user?.shopName || 'Account avatar';
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const iconClass = ICON_SIZES[size] || ICON_SIZES.sm;

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center font-bold select-none ${
        showImage ? 'bg-brand-surface border border-brand-border' : fallbackClassName
      } ${className}`}
    >
      {showImage ? (
        <img
          src={safeSrc}
          alt={altText}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailedUrl(safeSrc)}
          className="w-full h-full object-cover object-center block"
        />
      ) : initial ? (
        <span aria-hidden="true">{initial}</span>
      ) : (
        <User className={iconClass} aria-hidden="true" />
      )}
    </div>
  );
};

export default UserAvatar;
