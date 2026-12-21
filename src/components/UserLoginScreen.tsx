import React, { useState, useRef } from 'react';
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Ticket,
  MapPin,
  Heart,
  Sun,
  Camera,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { Language, UI_TRANSLATIONS } from '../i18n/translations';
import { GoogleUser } from '../types';
import { AccountAvatar } from './AccountAvatar';
import {
  readLastSavedProfile,
  readSavedProfileForEmail,
  saveAccountProfile,
  getStableAccountUid,
  resizeImageFileToAvatarDataUrl,
} from '../utils/accountAvatar';
import nichinanMascotIcon from '../assets/images/nichinan_yuruchara_icon_1794187068875.jpg';

interface UserLoginScreenProps {
  onLoginSuccess: (user: GoogleUser) => void;
  onOpenAdminModal: () => void;
  currentLanguage?: Language;
}

export const UserLoginScreen: React.FC<UserLoginScreenProps> = ({
  onLoginSuccess,
  onOpenAdminModal,
  currentLanguage = 'ja',
}) => {
  const initialSaved = readLastSavedProfile();
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [accountEmail, setAccountEmail] = useState<string>(initialSaved?.email || '');
  const [accountName, setAccountName] = useState<string>(initialSaved?.name || '');
  const [avatarUrl, setAvatarUrl] = useState<string>(initialSaved?.photoURL || '');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;

  const handleEmailChange = (nextEmail: string) => {
    setAccountEmail(nextEmail);
    setErrorMessage('');
    const matched = readSavedProfileForEmail(nextEmail);
    if (matched) {
      if (!accountName.trim() || accountName === initialSaved?.name) {
        setAccountName(matched.name);
      }
      setAvatarUrl(matched.photoURL || '');
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage(
        currentLanguage === 'ja'
          ? '画像ファイル（PNG / JPG など）を選択してください。'
          : 'Please choose an image file (PNG, JPG, etc.).'
      );
      return;
    }
    try {
      const dataUrl = await resizeImageFileToAvatarDataUrl(file, 128);
      setAvatarUrl(dataUrl);
      setErrorMessage('');
    } catch {
      setErrorMessage(
        currentLanguage === 'ja'
          ? '画像の読み込みに失敗しました。別の画像でお試しください。'
          : 'Failed to load image. Please try another file.'
      );
    }
  };

  const handleGoogleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const emailTrimmed = accountEmail.trim();
    const nameTrimmed = accountName.trim();

    if (!nameTrimmed || !emailTrimmed) {
      setErrorMessage(
        currentLanguage === 'ja'
          ? 'お名前とメールアドレスを入力してください。'
          : 'Please enter your name and email address.'
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(emailTrimmed) || emailTrimmed.length < 6) {
      setErrorMessage(
        currentLanguage === 'ja'
          ? '有効なメールアドレス（例: user@gmail.com）を入力してください。'
          : 'Please enter a valid email address (e.g. user@gmail.com).'
      );
      return;
    }

    setIsSigningIn(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailTrimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setErrorMessage(
          data?.error ||
            (currentLanguage === 'ja'
              ? 'このメールアドレスは確認できませんでした。実在するアカウントを入力してください。'
              : 'Could not verify this email address. Please enter an existing account.')
        );
        setIsSigningIn(false);
        return;
      }
    } catch {
      setErrorMessage(
        currentLanguage === 'ja'
          ? 'メールアドレスの実在確認に失敗しました。通信環境を確認のうえ再度お試しください。'
          : 'Failed to verify email address. Please check your connection and try again.'
      );
      setIsSigningIn(false);
      return;
    }

    saveAccountProfile({
      name: nameTrimmed,
      email: emailTrimmed,
      photoURL: avatarUrl,
    });

    const newUser: GoogleUser = {
      uid: getStableAccountUid(emailTrimmed),
      email: emailTrimmed,
      name: nameTrimmed,
      photoURL: avatarUrl,
    };
    setIsSigningIn(false);
    onLoginSuccess(newUser);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-100 via-yellow-100 to-orange-100 text-slate-800 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Decorative bright sunshine and bubbly blurred blobs */}
      <div className="absolute top-10 -left-20 w-80 h-80 bg-yellow-300/50 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 -right-20 w-96 h-96 bg-orange-300/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/3 w-72 h-72 bg-amber-200/50 rounded-full blur-3xl pointer-events-none" />

      {/* Floating cute sparkle accents */}
      <div className="absolute top-8 left-12 text-amber-400 animate-bounce duration-1000 hidden sm:block">
        <Sparkles className="w-8 h-8 drop-shadow" />
      </div>
      <div className="absolute bottom-12 left-16 text-orange-400 animate-pulse hidden sm:block">
        <Sun className="w-10 h-10 drop-shadow" />
      </div>
      <div className="absolute top-14 right-16 text-yellow-500 animate-pulse hidden sm:block">
        <Heart className="w-7 h-7 fill-amber-300 text-amber-400 drop-shadow" />
      </div>

      <div className="max-w-md w-full bg-white/95 backdrop-blur-xl rounded-[32px] p-6 sm:p-8 border-2 border-amber-200/90 shadow-2xl shadow-amber-500/15 relative z-10 space-y-5 animate-fade-in text-center">
        {/* Mascot & Brand Header */}
        <div className="space-y-3">
          <div className="relative inline-block">
            <div className="w-22 h-22 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-amber-300 to-yellow-300 p-1.5 shadow-xl mx-auto border-3 border-white ring-4 ring-amber-300/60 overflow-hidden transform hover:scale-105 transition-transform duration-300">
              <img
                src={nichinanMascotIcon}
                alt="Nichinan Mascot"
                className="w-full h-full object-cover rounded-2xl bg-white"
              />
            </div>
            <span className="absolute -bottom-2 -right-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-md border-2 border-white flex items-center gap-0.5">
              <Sparkles className="w-2.5 h-2.5" /> にちなん
            </span>
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-800 bg-amber-100/90 px-3.5 py-1 rounded-full border border-amber-300/80 shadow-xs mb-1.5">
              <span>🌻</span>
              <span>日南市観光ポータル DAY＆NIGHT</span>
              <span>✨</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 font-['M_PLUS_Rounded_1c']">
              {t.brandTitle}
            </h1>
            <p className="text-xs text-amber-900/80 font-bold mt-1.5 leading-relaxed">
              {currentLanguage === 'ja'
                ? 'はじめての方もお気軽に！お名前とメールアドレスで\n事前予約やモデルコースをいつでも楽しめます♪'
                : 'Welcome to Nichinan! Sign in with your name & email to start your journey.'}
            </p>
          </div>
        </div>

        {/* Features preview (Cute rounded cards) */}
        <div className="grid grid-cols-3 gap-2 py-1 text-center">
          <div className="p-2.5 rounded-2xl bg-gradient-to-b from-amber-50 to-yellow-50/60 border border-amber-200/90 space-y-1 shadow-2xs hover:bg-amber-100/50 transition-colors">
            <div className="w-7 h-7 mx-auto rounded-full bg-amber-400/20 flex items-center justify-center text-amber-600">
              <Ticket className="w-4 h-4" />
            </div>
            <div className="font-extrabold text-xs text-slate-900">かんたん予約</div>
            <div className="text-amber-800 text-[10px] font-medium">スマホで事前予約</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-gradient-to-b from-amber-50 to-yellow-50/60 border border-amber-200/90 space-y-1 shadow-2xs hover:bg-amber-100/50 transition-colors">
            <div className="w-7 h-7 mx-auto rounded-full bg-emerald-400/20 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="font-extrabold text-xs text-slate-900">過去の履歴</div>
            <div className="text-amber-800 text-[10px] font-medium">いつでも確認OK</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-gradient-to-b from-amber-50 to-yellow-50/60 border border-amber-200/90 space-y-1 shadow-2xs hover:bg-amber-100/50 transition-colors">
            <div className="w-7 h-7 mx-auto rounded-full bg-orange-400/20 flex items-center justify-center text-orange-600">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="font-extrabold text-xs text-slate-900">モデルコース</div>
            <div className="text-amber-800 text-[10px] font-medium">天気・時間で提案</div>
          </div>
        </div>

        {/* Account Preview + Input Form */}
        <form onSubmit={handleGoogleSignIn} className="space-y-3.5 text-left pt-1">
          {/* Live account icon preview & custom upload */}
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-amber-50/80 border border-amber-200">
            <div className="relative shrink-0">
              <AccountAvatar
                name={accountName}
                email={accountEmail}
                photoURL={avatarUrl}
                className="w-12 h-12 shadow-sm ring-2 ring-amber-200"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-500 hover:bg-amber-600 text-white border-2 border-white flex items-center justify-center shadow-xs cursor-pointer transition-colors"
                title="アイコン画像を選択"
                aria-label="アイコン画像を選択"
              >
                <Camera className="w-3 h-3" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileChange}
                className="hidden"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-black text-slate-900 truncate">
                {accountName.trim() || 'お名前を入力してください'}
              </div>
              <div className="text-[11px] font-medium text-amber-900/75 truncate">
                {accountEmail.trim() || 'ログイン後に表示されるアカウント'}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[10px] font-bold text-orange-700 hover:underline cursor-pointer"
                >
                  アイコン画像を設定
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="text-[10px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-0.5 cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>イニシャルに戻す</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1">
              <span>お名前（表示名）</span>
              <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded font-bold">必須</span>
            </label>
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => {
                setAccountName(e.target.value);
                setErrorMessage('');
              }}
              className="w-full px-4 py-2.5 rounded-2xl bg-amber-50/60 border-2 border-amber-200 text-sm font-bold text-slate-900 placeholder:text-amber-800/40 focus:outline-none focus:ring-3 focus:ring-amber-400/40 focus:bg-white focus:border-amber-400 transition-all shadow-inner"
              placeholder={currentLanguage === 'ja' ? '例：日南 太郎' : 'e.g. Taro Nichinan'}
            />
          </div>

          <div>
            <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1">
              <span>メールアドレス</span>
              <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded font-bold">必須</span>
            </label>
            <input
              type="email"
              required
              value={accountEmail}
              onChange={(e) => handleEmailChange(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-amber-50/60 border-2 border-amber-200 text-sm font-bold text-slate-900 placeholder:text-amber-800/40 focus:outline-none focus:ring-3 focus:ring-amber-400/40 focus:bg-white focus:border-amber-400 transition-all shadow-inner"
              placeholder={currentLanguage === 'ja' ? '例：user@gmail.com' : 'e.g. user@gmail.com'}
            />
          </div>

          <button
            id="btn-google-signin"
            type="submit"
            disabled={isSigningIn}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:from-amber-500 hover:via-yellow-500 hover:to-orange-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-400/30 transition-all flex items-center justify-center gap-3 cursor-pointer group active:scale-95 disabled:opacity-70 mt-2 border-2 border-white ring-2 ring-amber-300/80"
          >
            <AccountAvatar
              name={accountName}
              email={accountEmail}
              photoURL={avatarUrl}
              className="w-7 h-7"
            />
            <span className="text-base font-extrabold tracking-wide">
              {isSigningIn ? 'メールアドレスを確認中...' : 'このアカウントでログイン ✨'}
            </span>
          </button>
        </form>

        {/* Footer Admin Link */}
        <div className="pt-3 border-t border-amber-200/80 flex items-center justify-between text-xs text-amber-900/80">
          <span className="font-bold">施設スタッフの方はこちら</span>
          <button
            id="btn-footer-staff-login"
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onOpenAdminModal();
            }}
            className="px-3.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200/90 border border-amber-300 text-amber-950 font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95"
          >
            <ShieldCheck className="w-4 h-4 text-orange-600" />
            <span>スタッフ専用ログイン</span>
          </button>
        </div>
      </div>
    </div>
  );
};
