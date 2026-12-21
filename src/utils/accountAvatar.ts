import { GoogleUser } from '../types';

const LEGACY_PLACEHOLDER_URLS = new Set([
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=120&auto=format&fit=crop&q=80',
]);

const AVATAR_COLORS = [
  '#ea4335', // Google Red
  '#4285f4', // Google Blue
  '#34a853', // Google Green
  '#fbbc04', // Google Yellow (darkened text handled below)
  '#ab47bc', // Purple
  '#00897b', // Teal
  '#ef6c00', // Orange
  '#5c6bc0', // Indigo
  '#d81b60', // Pink
  '#039be5', // Light Blue
];

const SAVED_PROFILES_MAP_KEY = 'nichinan_saved_profiles_by_email';
const SAVED_LAST_PROFILE_KEY = 'nichinan_saved_login_profile';

export interface SavedAccountProfile {
  name: string;
  email: string;
  photoURL?: string;
}

export const isLegacyPlaceholderAvatar = (url?: string): boolean => {
  if (!url) return false;
  return LEGACY_PLACEHOLDER_URLS.has(url.trim());
};

export const sanitizeUserAvatar = (user: GoogleUser): GoogleUser => {
  if (isLegacyPlaceholderAvatar(user.photoURL)) {
    return { ...user, photoURL: '' };
  }
  return user;
};

export const getAccountInitial = (name?: string, email?: string): string => {
  const cleanName = (name || '').trim();
  if (cleanName) {
    return Array.from(cleanName)[0].toUpperCase();
  }
  const cleanEmail = (email || '').trim();
  if (cleanEmail) {
    return Array.from(cleanEmail)[0].toUpperCase();
  }
  return '?';
};

export const getAccountAvatarColor = (email?: string, name?: string): { bg: string; text: string } => {
  const seed = (email || name || 'user').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const bg = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  const text = bg === '#fbbc04' ? '#1e293b' : '#ffffff';
  return { bg, text };
};

export const getStableAccountUid = (email: string): string => {
  const normalized = email.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return `acct_${hash.toString(36)}`;
};

export const readSavedProfilesMap = (): Record<string, SavedAccountProfile> => {
  try {
    const raw = localStorage.getItem(SAVED_PROFILES_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, SavedAccountProfile>;
    }
  } catch {}
  return {};
};

export const readSavedProfileForEmail = (email: string): SavedAccountProfile | null => {
  const key = email.trim().toLowerCase();
  if (!key) return null;
  const map = readSavedProfilesMap();
  const profile = map[key];
  if (!profile) return null;
  return {
    name: profile.name || '',
    email: profile.email || email.trim(),
    photoURL: isLegacyPlaceholderAvatar(profile.photoURL) ? '' : profile.photoURL || '',
  };
};

export const readLastSavedProfile = (): SavedAccountProfile | null => {
  try {
    const raw = localStorage.getItem(SAVED_LAST_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.email) {
      const email = String(parsed.email).trim();
      const mapProfile = readSavedProfileForEmail(email);
      return {
        name: String(parsed.name || mapProfile?.name || '').trim(),
        email,
        photoURL: isLegacyPlaceholderAvatar(parsed.photoURL)
          ? mapProfile?.photoURL || ''
          : parsed.photoURL || mapProfile?.photoURL || '',
      };
    }
  } catch {}
  return null;
};

export const saveAccountProfile = (profile: SavedAccountProfile): void => {
  const cleanEmail = profile.email.trim();
  if (!cleanEmail) return;
  const key = cleanEmail.toLowerCase();
  const cleaned: SavedAccountProfile = {
    name: profile.name.trim(),
    email: cleanEmail,
    photoURL: isLegacyPlaceholderAvatar(profile.photoURL) ? '' : profile.photoURL || '',
  };

  try {
    const map = readSavedProfilesMap();
    map[key] = cleaned;
    localStorage.setItem(SAVED_PROFILES_MAP_KEY, JSON.stringify(map));
    localStorage.setItem(SAVED_LAST_PROFILE_KEY, JSON.stringify(cleaned));
  } catch {}
};

export const resizeImageFileToAvatarDataUrl = (file: File, size: number = 128): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました。'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('画像ファイルを開けませんでした。'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('画像処理に失敗しました。'));
          return;
        }
        // Center-crop to square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
};
