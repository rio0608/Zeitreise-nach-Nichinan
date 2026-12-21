import React, { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  getAccountAvatarColor,
  getAccountInitial,
  isLegacyPlaceholderAvatar,
} from '../utils/accountAvatar';

interface AccountAvatarProps {
  name?: string;
  email?: string;
  photoURL?: string;
  isStaff?: boolean;
  className?: string;
  alt?: string;
}

export const AccountAvatar: React.FC<AccountAvatarProps> = ({
  name,
  email,
  photoURL,
  isStaff = false,
  className = 'w-6 h-6',
  alt,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoURL]);

  if (isStaff && (!photoURL || isLegacyPlaceholderAvatar(photoURL) || imgFailed)) {
    return (
      <div
        className={`${className} rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center border border-amber-300 shrink-0`}
        aria-label={alt || name || 'スタッフ'}
      >
        <ShieldCheck className="w-[62%] h-[62%]" />
      </div>
    );
  }

  const validPhoto = photoURL && !isLegacyPlaceholderAvatar(photoURL) && !imgFailed ? photoURL : '';

  if (validPhoto) {
    return (
      <img
        src={validPhoto}
        alt={alt || name || email || 'アカウントアイコン'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} rounded-full object-cover border border-amber-300 shrink-0 bg-white`}
      />
    );
  }

  const initial = getAccountInitial(name, email);
  const { bg, text } = getAccountAvatarColor(email, name);

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${className} rounded-full border border-white shadow-2xs shrink-0`}
      role="img"
      aria-label={alt || name || email || 'アカウントアイコン'}
    >
      <circle cx="32" cy="32" r="32" fill={bg} />
      <text
        x="32"
        y="32"
        textAnchor="middle"
        dominantBaseline="central"
        fill={text}
        fontSize="30"
        fontWeight="700"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Hiragino Sans', sans-serif"
      >
        {initial}
      </text>
    </svg>
  );
};
