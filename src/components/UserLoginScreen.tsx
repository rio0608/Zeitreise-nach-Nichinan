import React, { useState } from 'react';
import { ShieldCheck, Sparkles, User, LogIn, Lock, CheckCircle2, Ticket, MapPin } from 'lucide-react';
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
  const [mockEmail, setMockEmail] = useState<string>('tourist.nichinan@gmail.com');
  const [mockName, setMockName] = useState<string>('日南 太郎');
  const [customLoginMode, setCustomLoginMode] = useState<boolean>(false);

  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);

  const handleGoogleSignIn = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSigningIn(true);
    setTimeout(() => {
      const newUser: GoogleUser = {
        uid: `google_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        email: mockEmail.trim() || 'tourist.nichinan@gmail.com',
        name: mockName.trim() || '日南 太郎',
        photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
      };
      setIsSigningIn(false);
      onLoginSuccess(newUser);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-900 via-indigo-950 to-slate-950 text-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative background glow blobs */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-sky-500/25 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-md w-full bg-white/10 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-white/20 shadow-2xl relative z-10 space-y-6 animate-fade-in text-center">
        {/* Mascot & Brand Header */}
        <div className="space-y-3">
          <div className="w-20 h-20 rounded-3xl bg-white p-1.5 shadow-xl mx-auto border-2 border-amber-300 ring-4 ring-orange-500/30 overflow-hidden">
            <img
              src={nichinanMascotIcon}
              alt="Nichinan Mascot"
              className="w-full h-full object-cover rounded-2xl"
            />
          </div>
          <div>
            <span className="text-[11px] font-black uppercase tracking-widest text-amber-300 bg-amber-500/20 px-3 py-1 rounded-full border border-amber-400/40">
              Google アカウント認証
            </span>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-2 text-white">
              {t.brandTitle}
            </h1>
            <p className="text-xs text-sky-200 mt-1">
              {currentLanguage === 'ja'
                ? '観光モデルコース・事前予約・過去のご利用履歴をGoogleアカウントで安全に同期します。'
                : 'Sign in with Google to sync your tourist model courses, advance reservations & past history.'}
            </p>
          </div>
        </div>

        {/* Features preview */}
        <div className="grid grid-cols-3 gap-2 py-2 text-left">
          <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 text-[11px] space-y-1">
            <Ticket className="w-4 h-4 text-amber-400" />
            <div className="font-bold text-white">デジタル予約</div>
            <div className="text-slate-300 text-[10px]">かんたん事前予約</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 text-[11px] space-y-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <div className="font-bold text-white">過去の履歴</div>
            <div className="text-slate-300 text-[10px]">利用済み・予約履歴</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 text-[11px] space-y-1">
            <MapPin className="w-4 h-4 text-sky-400" />
            <div className="font-bold text-white">モデルコース</div>
            <div className="text-slate-300 text-[10px]">天気・時間配慮</div>
          </div>
        </div>

        {/* Google Sign In Button */}
        <div className="space-y-3 pt-2">
          <button
            id="btn-google-signin"
            type="button"
            onClick={() => handleGoogleSignIn()}
            disabled={isSigningIn}
            className="w-full py-4 px-6 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm shadow-xl transition-all flex items-center justify-center gap-3 cursor-pointer group active:scale-95 disabled:opacity-70"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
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
            <span>{isSigningIn ? 'ログインしています...' : 'Googleアカウントでログイン'}</span>
          </button>

          {!customLoginMode ? (
            <button
              type="button"
              onClick={() => setCustomLoginMode(true)}
              className="text-xs text-sky-300 hover:text-white underline font-semibold cursor-pointer"
            >
              アカウント名やメールアドレスを変更してログイン
            </button>
          ) : (
            <form onSubmit={handleGoogleSignIn} className="p-3.5 bg-white/5 rounded-2xl border border-white/10 space-y-3 text-left">
              <div className="text-xs font-bold text-amber-300">カスタムアカウント設定</div>
              <div>
                <label className="text-[11px] text-slate-300 block mb-1">お名前（表示名）</label>
                <input
                  type="text"
                  value={mockName}
                  onChange={(e) => setMockName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white"
                  placeholder="例：日南 花子"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-300 block mb-1">メールアドレス</label>
                <input
                  type="email"
                  value={mockEmail}
                  onChange={(e) => setMockEmail(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white"
                  placeholder="例：user@gmail.com"
                />
              </div>
              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold transition-all cursor-pointer"
              >
                この設定でログイン
              </button>
            </form>
          )}
        </div>

        {/* Footer Admin Link */}
        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <span>施設スタッフの方はこちら</span>
          <button
            type="button"
            onClick={onOpenAdminModal}
            className="text-amber-300 hover:text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>スタッフ専用ログイン</span>
          </button>
        </div>
      </div>
    </div>
  );
};
