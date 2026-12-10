import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, X, KeyRound, Settings2, Store } from 'lucide-react';
import { Language, getLocalizedSpot } from '../i18n/translations';
import { getAppViewT } from '../i18n/appViewTranslations';
import { NichinanSpot } from '../types';
import { nichinanSpotsData } from '../data/initialData';
import { storageService } from '../services/storageService';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string, assignedSpotId: string | null) => void;
  spots?: NichinanSpot[];
  currentLanguage?: Language;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  spots = nichinanSpotsData,
  currentLanguage = 'ja',
}) => {
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [selectedSpotId, setSelectedSpotId] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const av = getAppViewT(currentLanguage);
  const a = av.adminAndScanner;

  useEffect(() => {
    setError('');
  }, [currentLanguage]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setError('');
    setPassword('');
    setConfirmPassword('');
    setSelectedSpotId(storageService.getStaffAssignedSpotId() || '');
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
      setError(a.loginErrEmpty);
      return;
    }

    setIsSubmitting(true);
    setError('');
    const targetSpotId = selectedSpotId.trim() || null;
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, spotId: targetSpotId }),
      });
      const data = (await res.json()) as {
        token?: string;
        spotId?: string | null;
        error?: string;
      };
      if (!res.ok || !data.token) {
        if (res.status === 409) {
          setIsConfigured(false);
        }
        setError(currentLanguage === 'ja' ? data.error || a.loginErrFailed : a.loginErrFailed);
        return;
      }
      setPassword('');
      onSuccess(data.token, data.spotId ?? targetSpotId);
    } catch {
      setError(a.loginErrNetwork);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 4 || password.length > 64) {
      setError(a.setupErrLength);
      return;
    }
    if (password !== confirmPassword) {
      setError(a.setupErrMismatch);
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
        setError(currentLanguage === 'ja' ? data.error || a.setupErrFailed : a.setupErrFailed);
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSuccess(data.token, null);
    } catch {
      setError(a.loginErrNetwork);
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
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors cursor-pointer"
          aria-label={av.common.close}
        >
          <X className="w-5 h-5" />
        </button>

        {isConfigured === null ? (
          <div className="py-10 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-medium">{a.loginChecking}</p>
          </div>
        ) : isConfigured ? (
          <>
            <div className="text-center space-y-2 pt-2">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">{a.loginTitle}</h3>
              <p className="text-xs text-slate-500">{a.loginDesc}</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Store className="w-3.5 h-3.5 text-sky-600" />
                  <span>
                    {currentLanguage === 'ja'
                      ? '観光スポット（登録済みの場合）'
                      : 'Tourist Spot (Optional)'}
                  </span>
                </label>
                <select
                  id="select-admin-login-spot"
                  value={selectedSpotId}
                  onChange={(e) => {
                    setSelectedSpotId(e.target.value);
                    setError('');
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">
                    {currentLanguage === 'ja'
                      ? '指定なし（共通管理・あとからスポット登録）'
                      : 'None (Select spot after login)'}
                  </option>
                  {spots.map((spot) => {
                    const loc = getLocalizedSpot(spot, currentLanguage);
                    return (
                      <option key={spot.id} value={spot.id}>
                        {spot.imageEmoji} {loc.name}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  {a.loginPasswordLabel}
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
                className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isSubmitting ? a.loginBtnLoading : a.loginBtnIdle}</span>
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="text-center space-y-2 pt-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <Settings2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">{a.setupTitle}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{a.setupDesc}</p>
            </div>

            <form onSubmit={handleSetup} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  {a.setupPasswordLabel}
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
                  placeholder={a.setupPasswordPlaceholder}
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-black text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  {a.setupConfirmLabel}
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
                  placeholder={a.setupConfirmPlaceholder}
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-black text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {error && <p className="text-xs text-red-500 font-bold text-center">{error}</p>}

              <button
                id="btn-submit-admin-setup"
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isSubmitting ? a.setupBtnLoading : a.setupBtnIdle}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

