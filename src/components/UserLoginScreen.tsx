import React, { useState } from 'react';
import { ShieldCheck, Sparkles, User, LogIn, Lock, CheckCircle2, Ticket, MapPin, Heart, Sun } from 'lucide-react';
import { Language, UI_TRANSLATIONS } from '../i18n/translations';
import { getAppViewT } from '../i18n/appViewTranslations';
import { GoogleUser } from '../types';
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
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  // Remembered profile from localStorage if available (2nd time onwards), otherwise empty for first time
  const [mockEmail, setMockEmail] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('nichinan_saved_login_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.email) return parsed.email;
      }
    } catch {}
    return '';
  });

  const [mockName, setMockName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('nichinan_saved_login_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.name) return parsed.name;
      }
    } catch {}
    return '';
  });

  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);

  const handleGoogleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const emailTrimmed = mockEmail.trim();
    const nameTrimmed = mockName.trim();

    if (!nameTrimmed || !emailTrimmed) {
      alert(
        currentLanguage === 'ja'
          ? 'お名前とGoogleメールアドレスを入力してください。'
          : 'Please enter your name and Google email address.'
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrimmed)) {
      alert(
        currentLanguage === 'ja'
          ? '有効なGoogleアカウントのメールアドレス（例: user@gmail.com）を入力してください。'
          : 'Please enter a valid Google email address (e.g. user@gmail.com).'
      );
      return;
    }

    const lowerEmail = emailTrimmed.toLowerCase();
    if (
      lowerEmail === 'test' ||
      lowerEmail === 'abc' ||
      lowerEmail === '123' ||
      lowerEmail.length < 5 ||
      !lowerEmail.includes('.')
    ) {
      alert(
        currentLanguage === 'ja'
          ? '実際に存在している有効なGoogleアカウント（@gmail.com等）のメールアドレスを入力してください。'
          : 'Please enter a valid existing Google account email address.'
      );
      return;
    }

    setIsSigningIn(true);
    try {
      localStorage.setItem(
        'nichinan_saved_login_profile',
        JSON.stringify({ name: mockName.trim(), email: mockEmail.trim() })
      );
    } catch {}

    setTimeout(() => {
      const newUser: GoogleUser = {
        uid: `google_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        email: mockEmail.trim(),
        name: mockName.trim(),
        photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
      };
      setIsSigningIn(false);
      onLoginSuccess(newUser);
    }, 600);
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
                : 'Welcome to Nichinan! Sign in with your name & Google email to start your journey.'}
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

        {/* Google Sign In / Input Form */}
        <form onSubmit={handleGoogleSignIn} className="space-y-3.5 text-left pt-1">
          <div>
            <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1">
              <span>お名前（表示名）</span>
              <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded font-bold">必須</span>
            </label>
            <input
              type="text"
              required
              value={mockName}
              onChange={(e) => setMockName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-amber-50/60 border-2 border-amber-200 text-sm font-bold text-slate-900 placeholder:text-amber-800/40 focus:outline-none focus:ring-3 focus:ring-amber-400/40 focus:bg-white focus:border-amber-400 transition-all shadow-inner"
              placeholder={currentLanguage === 'ja' ? '例：日南 太郎' : 'e.g. Taro Nichinan'}
            />
          </div>

          <div>
            <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1">
              <span>Googleメールアドレス</span>
              <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded font-bold">必須</span>
            </label>
            <input
              type="email"
              required
              value={mockEmail}
              onChange={(e) => setMockEmail(e.target.value)}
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
            <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.19v3.15C3.17 21.36 7.23 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.25c-.25-.72-.38-1.5-.38-2.25s.13-1.53.38-2.25V6.6H1.19C.43 8.13 0 9.87 0 12s.43 3.87 1.19 5.4l4.09-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.23 0 3.17 2.64 1.19 6.6l4.09 3.15c.95-2.84 3.6-4.95 6.72-4.95z"
                />
              </svg>
            </div>
            <span className="text-base font-extrabold tracking-wide">
              {isSigningIn ? 'ログインしています...' : 'Googleアカウントでログイン ✨'}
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
