import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, X, KeyRound, Settings2 } from 'lucide-react';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setError('');
    setPassword('');
    setConfirmPassword('');
    setIsConfigured(null);

    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (active) {
          setIsConfigured(Boolean(data.configured));
        }
      })
      .catch(() => {
        if (active) {
          setIsConfigured(true);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('パスワードを入力してください。');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        if (res.status === 409) {
          setIsConfigured(false);
        }
        setError(data.error || 'ログインに失敗しました。');
        return;
      }
      setPassword('');
      onSuccess(data.token);
    } catch {
      setError('通信エラーが発生しました。再度お試しください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 4 || password.length > 64) {
      setError('パスワードは4文字以上64文字以内で設定してください。');
      return;
    }
    if (password !== confirmPassword) {
      setError('確認用パスワードが一致しません。');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        if (res.status === 409) {
          setIsConfigured(true);
        }
        setError(data.error || 'パスワード設定に失敗しました。');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSuccess(data.token);
    } catch {
      setError('通信エラーが発生しました。再度お試しください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-admin-login"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div className="bg-white text-slate-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 relative space-y-5">
        <button
          id="btn-close-admin-modal"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {isConfigured === null ? (
          <div className="py-10 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-medium">認証状態を確認しています...</p>
          </div>
        ) : isConfigured ? (
          <>
            <div className="text-center space-y-2 pt-2">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">現場スタッフ専用ログイン</h3>
              <p className="text-xs text-slate-500">
                運行状況・待ち時間更新および乗車QRコードスキャンを行います。
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  スタッフパスワード
                </label>
                <input
                  id="input-admin-pin"
                  type="password"
                  maxLength={64}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="••••••••"
                  className="w-full text-center text-xl tracking-widest font-mono font-bold py-3 px-4 rounded-2xl border border-slate-300 bg-white text-black focus:outline-none focus:ring-2 focus:ring-sky-500"
                  autoFocus
                />
                {error && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 text-center">{error}</p>
                )}
              </div>

              <button
                id="btn-submit-admin-login"
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isSubmitting ? '認証中...' : 'ダッシュボードへログイン'}</span>
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="text-center space-y-2 pt-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <Settings2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">初回スタッフパスワード設定</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                この施設で使用する受付管理用のパスワードを設定してください（設定後はログイン画面から変更できます）。
              </p>
            </div>

            <form onSubmit={handleSetup} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  設定するパスワード（4文字以上）
                </label>
                <input
                  id="input-admin-setup-password"
                  type="password"
                  maxLength={64}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="4文字以上で入力"
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-black text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  パスワード（確認用）
                </label>
                <input
                  id="input-admin-setup-confirm"
                  type="password"
                  maxLength={64}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="もう一度入力"
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-black text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {error && <p className="text-xs text-red-500 font-bold text-center">{error}</p>}

              <button
                id="btn-submit-admin-setup"
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isSubmitting ? '設定中...' : 'パスワードを設定してログイン'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
