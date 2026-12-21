import React, { useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Ticket,
  MapPin,
  Heart,
  Sun,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { Language, UI_TRANSLATIONS } from '../i18n/translations';
import { GoogleUser } from '../types';
import {
  signInWithRealGoogle,
  detectInAppBrowser,
  formatGoogleAuthError,
  GoogleAuthErrorDetail,
  FIREBASE_AUTH_SETTINGS_URL,
} from '../lib/firebase';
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
  const [authError, setAuthError] = useState<GoogleAuthErrorDetail | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<'url' | 'domain' | null>(null);
  const isInApp = detectInAppBrowser();

  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;

  const handleCopyText = async (text: string, target: 'url' | 'domain') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 2500);
    } catch {
      try {
        const input = document.createElement('input');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        setCopiedTarget(target);
        setTimeout(() => setCopiedTarget(null), 2500);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const fbUser = await signInWithRealGoogle();
      const realUser: GoogleUser = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        name: fbUser.displayName || fbUser.email?.split('@')[0] || 'ゲスト',
        photoURL: fbUser.photoURL || '',
      };
      onLoginSuccess(realUser);
    } catch (err: unknown) {
      setAuthError(formatGoogleAuthError(err, currentLanguage));
    } finally {
      setIsSigningIn(false);
    }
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

      <div className="max-w-md w-full bg-white/95 backdrop-blur-xl rounded-[32px] p-6 sm:p-8 border-2 border-amber-200/90 shadow-2xl shadow-amber-500/15 relative z-10 space-y-6 animate-fade-in text-center">
        {/* Mascot & Brand Header */}
        <div className="space-y-3">
          <div className="relative inline-block">
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-300 to-yellow-300 p-1.5 shadow-xl mx-auto border-3 border-white ring-4 ring-amber-300/60 overflow-hidden transform hover:scale-105 transition-transform duration-300">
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
            <p className="text-xs text-amber-900/80 font-bold mt-1.5 leading-relaxed whitespace-pre-line">
              {currentLanguage === 'ja'
                ? 'Googleアカウントで安全にログイン！\n事前予約・QRチケット・履歴をどの端末でも確認できます♪'
                : 'Sign in securely with Google to manage bookings, QR tickets, and model courses across all devices.'}
            </p>
          </div>
        </div>

        {/* Features preview */}
        <div className="grid grid-cols-3 gap-2 py-1 text-center">
          <div className="p-2.5 rounded-2xl bg-gradient-to-b from-amber-50 to-yellow-50/60 border border-amber-200/90 space-y-1 shadow-2xs">
            <div className="w-7 h-7 mx-auto rounded-full bg-amber-400/20 flex items-center justify-center text-amber-600">
              <Ticket className="w-4 h-4" />
            </div>
            <div className="font-extrabold text-xs text-slate-900">かんたん予約</div>
            <div className="text-amber-800 text-[10px] font-medium">リアルタイム同期</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-gradient-to-b from-amber-50 to-yellow-50/60 border border-amber-200/90 space-y-1 shadow-2xs">
            <div className="w-7 h-7 mx-auto rounded-full bg-emerald-400/20 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="font-extrabold text-xs text-slate-900">本人確認OK</div>
            <div className="text-amber-800 text-[10px] font-medium">実在アカウントのみ</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-gradient-to-b from-amber-50 to-yellow-50/60 border border-amber-200/90 space-y-1 shadow-2xs">
            <div className="w-7 h-7 mx-auto rounded-full bg-orange-400/20 flex items-center justify-center text-orange-600">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="font-extrabold text-xs text-slate-900">モデルコース</div>
            <div className="text-amber-800 text-[10px] font-medium">天気・時間で提案</div>
          </div>
        </div>

        {/* In-App Browser Notice */}
        {isInApp && !authError && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs text-left space-y-2">
            <div className="flex items-start gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                {currentLanguage === 'ja'
                  ? 'アプリ内ブラウザ（QR・LINE等）ではGoogleログインが拒否されることがあります。URLをコピーしてSafari / Chromeで開いてください。'
                  : 'Google Sign-In may be blocked in in-app browsers. Please copy this URL and open it in Safari or Chrome.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyText(window.location.href, 'url')}
              className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedTarget === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedTarget === 'url' ? 'URLをコピーしました' : 'URLをコピー（Safari/Chrome用）'}</span>
            </button>
          </div>
        )}

        {/* Error Alert with Actionable Published-Domain Diagnostics */}
        {authError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs text-left space-y-2.5">
            <div className="flex items-start gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="space-y-1 min-w-0">
                <p className="leading-relaxed">{authError.message}</p>
                {authError.code && !authError.isCancelled && (
                  <p className="text-[10px] font-mono text-rose-600 break-all">
                    エラーコード: {authError.code}
                  </p>
                )}
              </div>
            </div>

            {authError.needsDomainAuth && authError.hostname && (
              <div className="p-2.5 rounded-xl bg-white border border-rose-200 space-y-2 text-[11px] text-slate-700">
                <p className="font-bold text-slate-900">
                  管理者の方の修正手順（1回のみ）:
                </p>
                <p className="leading-relaxed">
                  下のドメインをコピーし、Firebase Consoleの「Authentication → Settings → 承認済みドメイン」に追加してください。
                </p>
                <div className="flex items-center gap-1.5">
                  <code className="flex-1 px-2 py-1.5 rounded-lg bg-slate-100 text-[10px] font-mono text-slate-800 break-all">
                    {authError.hostname}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(authError.hostname, 'domain')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold shrink-0 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedTarget === 'domain' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTarget === 'domain' ? '済' : 'コピー'}</span>
                  </button>
                </div>
                <a
                  href={FIREBASE_AUTH_SETTINGS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Firebase認証設定を開く</span>
                </a>
              </div>
            )}

            {authError.needsExternalBrowser && (
              <button
                type="button"
                onClick={() => void handleCopyText(window.location.href, 'url')}
                className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedTarget === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTarget === 'url' ? 'URLをコピーしました' : 'URLをコピーしてSafari / Chromeで開く'}</span>
              </button>
            )}
          </div>
        )}

        {/* Official Google Sign-In Button */}
        <div className="space-y-2.5 pt-1">
          <button
            id="btn-google-signin"
            type="button"
            disabled={isSigningIn}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-4 px-6 rounded-2xl bg-white hover:bg-amber-50 text-slate-900 font-black text-sm shadow-xl shadow-amber-400/25 transition-all flex items-center justify-center gap-3 cursor-pointer active:scale-95 disabled:opacity-70 border-2 border-amber-300 ring-2 ring-yellow-200/70"
          >
            {isSigningIn ? (
              <Loader2 className="w-5 h-5 animate-spin text-amber-600 shrink-0" />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            )}
            <span className="text-base font-extrabold tracking-wide">
              {isSigningIn ? 'Googleアカウントを確認中...' : 'Googleでログイン'}
            </span>
          </button>

          <p className="text-[11px] font-bold text-amber-900/70">
            実在するGoogleアカウントの名前とアイコンが自動で反映されます
          </p>
        </div>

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
