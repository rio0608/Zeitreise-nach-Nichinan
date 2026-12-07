import React, { useState, useEffect, useCallback } from 'react';
import {
  Reservation,
  NichinanSpot,
  CongestionLevel,
  ManualOperatingOverride,
  SpotOperatingStatus,
} from '../types';
import { storageService } from '../services/storageService';
import { fetchSpotOperatingStatus } from '../services/operatingStatusService';
import {
  ShieldCheck,
  Camera,
  CheckCircle2,
  Users,
  LogOut,
  RefreshCw,
  Layers,
  KeyRound,
  Lock,
  CloudSun,
} from 'lucide-react';
import { Language, getLocalizedSpot, getSpotTranslation } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';

interface AdminDashboardProps {
  reservations: Reservation[];
  spots: NichinanSpot[];
  staffToken: string | null;
  onTokenUpdated: (newToken: string) => void;
  onOpenScanner: () => void;
  onLogout: () => void;
  onRefresh: () => void;
  currentLanguage?: Language;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  reservations,
  spots,
  staffToken,
  onTokenUpdated,
  onOpenScanner,
  onLogout,
  onRefresh,
  currentLanguage = 'ja',
}) => {
  const [saveToast, setSaveToast] = useState<string>('');
  const [selectedSpotFilter, setSelectedSpotFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [pwError, setPwError] = useState<string>('');
  const [isChangingPw, setIsChangingPw] = useState<boolean>(false);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, ManualOperatingOverride>>(() =>
    storageService.getSpotStatusOverrides()
  );
  const [liveStatusMap, setLiveStatusMap] = useState<Map<string, SpotOperatingStatus>>(
    () => new Map()
  );

  const av = getAppViewT(currentLanguage);
  const a = av.adminAndScanner;

  const refreshLiveStatuses = useCallback(async () => {
    const entries = await Promise.all(
      spots.map(async (spot) => {
        const st = await fetchSpotOperatingStatus(spot.id, currentLanguage);
        return [spot.id, st] as const;
      })
    );
    setLiveStatusMap(new Map(entries));
  }, [spots, currentLanguage]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    setPwError('');
  }, [currentLanguage]);

  useEffect(() => {
    refreshLiveStatuses();
  }, [refreshLiveStatuses, statusOverrides]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');

    if (!staffToken) {
      setPwError(a.dashPwErrSession);
      return;
    }
    if (!currentPassword) {
      setPwError(a.dashPwErrCurrentEmpty);
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 64) {
      setPwError(a.dashPwErrLength);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError(a.dashPwErrMismatch);
      return;
    }

    setIsChangingPw(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok) {
        if (res.status === 401) {
          onLogout();
          return;
        }
        setPwError(currentLanguage === 'ja' ? data.error || a.dashPwErrFailed : a.dashPwErrFailed);
        return;
      }

      if (data.token) {
        onTokenUpdated(data.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSaveToast(a.dashPwToastChanged);
      setTimeout(() => setSaveToast(''), 3000);
    } catch {
      setPwError(a.loginErrNetwork);
    } finally {
      setIsChangingPw(false);
    }
  };

  const handleUpdateCongestion = (spotId: string, level: CongestionLevel) => {
    storageService.updateSpotCongestion(spotId, level);
    onRefresh();
  };

  const handleUpdateOperatingOverride = (
    spotId: string,
    override: ManualOperatingOverride
  ) => {
    storageService.updateSpotStatusOverride(spotId, override);
    setStatusOverrides(storageService.getSpotStatusOverrides());
    onRefresh();
  };

  const handleMarkAsUsed = (reservationId: string) => {
    storageService.updateReservationStatus(reservationId, 'used');
    onRefresh();
    setSaveToast(a.dashToastMarkedUsed);
    setTimeout(() => setSaveToast(''), 2500);
  };

  // Filter reservations
  const filteredReservations = reservations.filter((res) => {
    if (selectedSpotFilter !== 'all' && res.spotId !== selectedSpotFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = res.customerName.toLowerCase().includes(q);
      const matchTicket = res.ticketNumber.toLowerCase().includes(q);
      const matchPhone = res.phone.includes(q);
      if (!matchName && !matchTicket && !matchPhone) {
        return false;
      }
    }
    return true;
  });

  const validCount = reservations.filter((r) => r.status === 'valid').length;
  const usedCount = reservations.filter((r) => r.status === 'used').length;

  return (
    <div className="space-y-6 pb-20">
      {/* Admin Header */}
      <div className="bg-slate-900 text-white p-5 sm:p-6 rounded-3xl shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h1 className="text-lg sm:text-xl font-bold">{a.dashTitle}</h1>
              <span className="text-[10px] bg-sky-900 text-sky-300 px-2 py-0.5 rounded font-mono border border-sky-700">
                {a.dashStaffBadge}
              </span>
            </div>
            <p className="text-xs text-slate-400">{a.dashSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 self-end sm:self-auto w-full sm:w-auto">
          {/* Quick QR Scanner Button */}
          <button
            id="btn-admin-open-qr-scanner"
            type="button"
            onClick={onOpenScanner}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold text-xs shadow-lg transition-all cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>{a.dashOpenScanner}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1 px-3 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{a.dashLogout}</span>
          </button>
        </div>
      </div>

      {saveToast && (
        <div className="p-3 bg-emerald-100 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-bold text-center animate-bounce">
          {saveToast}
        </div>
      )}

      {/* Spot Congestion Quick Update Panel */}
      <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-600" />
            <h2 className="text-sm sm:text-base font-bold text-slate-800">
              {a.dashCongestionTitle}
            </h2>
          </div>
          <span className="text-xs text-slate-500">{a.dashCongestionHint}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {spots.slice(0, 6).map((spot) => {
            const loc = getLocalizedSpot(spot, currentLanguage);
            return (
              <div
                key={spot.id}
                className="p-3 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-2xl p-1 bg-white rounded-lg shrink-0">{spot.imageEmoji}</span>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 truncate">{loc.name}</h4>
                    <span className="text-[10px] text-slate-500 truncate block">{loc.area}</span>
                  </div>
                </div>

                {/* 3 State Toggle Buttons */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => handleUpdateCongestion(spot.id, 'smooth')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      spot.currentCongestion === 'smooth'
                        ? 'bg-emerald-500 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {a.dashLevelSmooth}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateCongestion(spot.id, 'moderate')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      spot.currentCongestion === 'moderate'
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {a.dashLevelModerate}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateCongestion(spot.id, 'busy')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      spot.currentCongestion === 'busy'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {a.dashLevelBusy}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Spot Operating Status Override Panel */}
      <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <CloudSun className="w-5 h-5 text-emerald-600" />
            <h2 className="text-sm sm:text-base font-bold text-slate-800">
              {av.operatingStatus.adminSectionTitle}
            </h2>
          </div>
          <span className="text-xs text-slate-500">{av.operatingStatus.adminSectionHint}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {spots.map((spot) => {
            const loc = getLocalizedSpot(spot, currentLanguage);
            const activeMode: ManualOperatingOverride = statusOverrides[spot.id] || 'auto';
            const liveStatus = liveStatusMap.get(spot.id);
            const modes: { id: ManualOperatingOverride; label: string; activeCls: string }[] = [
              {
                id: 'auto',
                label: av.operatingStatus.adminModes.auto,
                activeCls: 'bg-sky-600 text-white shadow-xs',
              },
              {
                id: 'force_open',
                label: av.operatingStatus.adminModes.force_open,
                activeCls: 'bg-emerald-600 text-white shadow-xs',
              },
              {
                id: 'force_closed_weather',
                label: av.operatingStatus.adminModes.force_closed_weather,
                activeCls: 'bg-amber-600 text-white shadow-xs',
              },
              {
                id: 'force_closed_temp',
                label: av.operatingStatus.adminModes.force_closed_temp,
                activeCls: 'bg-rose-600 text-white shadow-xs',
              },
            ];

            return (
              <div
                key={spot.id}
                className="p-3 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl p-1 bg-white rounded-lg shrink-0">
                      {spot.imageEmoji}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 truncate">{loc.name}</h4>
                      <span className="text-[11px] text-slate-500 truncate block">{loc.area}</span>
                    </div>
                  </div>
                  {liveStatus && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                        liveStatus.code === 'open'
                          ? 'bg-emerald-100 text-emerald-800'
                          : liveStatus.code === 'caution'
                          ? 'bg-amber-100 text-amber-900'
                          : liveStatus.code === 'closed_hours'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {liveStatus.badgeLabel}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-white p-1 rounded-xl border border-slate-200">
                  {modes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleUpdateOperatingOverride(spot.id, m.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer truncate ${
                        activeMode === m.id
                          ? m.activeCls
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                      title={m.label}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reservation Management Table */}
      <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <h2 className="text-sm sm:text-base font-bold text-slate-800">{a.dashResTitle}</h2>
            </div>
            <p className="text-xs text-slate-500">
              {fmt(a.dashResCounts, { valid: validCount, used: usedCount })}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              placeholder={a.dashSearchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
            />

            <button
              onClick={onRefresh}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors shrink-0 cursor-pointer"
              title={a.dashRefreshTitle}
              aria-label={a.dashRefreshTitle}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Spot Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pb-1 text-xs">
          <button
            onClick={() => setSelectedSpotFilter('all')}
            className={`px-3 py-1 rounded-lg font-medium transition-colors shrink-0 cursor-pointer ${
              selectedSpotFilter === 'all'
                ? 'bg-sky-600 text-white font-bold'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {av.common.all}
          </button>
          {spots
            .filter((s) => s.requiresReservation)
            .map((spot) => {
              const loc = getLocalizedSpot(spot, currentLanguage);
              return (
                <button
                  key={spot.id}
                  onClick={() => setSelectedSpotFilter(spot.id)}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors shrink-0 max-w-[180px] truncate cursor-pointer ${
                    selectedSpotFilter === spot.id
                      ? 'bg-sky-600 text-white font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {loc.name}
                </button>
              );
            })}
        </div>

        {/* Reservation Cards List */}
        <div className="space-y-2.5">
          {filteredReservations.map((res) => {
            const displaySpotName =
              getSpotTranslation(res.spotId, currentLanguage)?.name || res.spotName;
            const formattedRep = av.common.honorific
              ? `${res.customerName} ${av.common.honorific}`
              : res.customerName;
            const guestText = fmt(av.ticket.guestsSummary, {
              adults: res.adultCount,
              childrenPart:
                res.childCount > 0 ? fmt(av.ticket.guestsChildPart, { count: res.childCount }) : '',
              total: res.adultCount + res.childCount,
            });
            return (
              <div
                key={res.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  res.status === 'valid'
                    ? 'bg-white border-slate-200 hover:border-sky-300'
                    : 'bg-emerald-50/40 border-emerald-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-sky-800 bg-sky-50 px-2 py-0.5 rounded">
                      {res.ticketNumber}
                    </span>
                    <span className="font-bold text-xs sm:text-sm text-slate-900">
                      {displaySpotName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        res.status === 'valid'
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-emerald-600 text-white shadow-2xs'
                      }`}
                    >
                      {res.status === 'valid' ? (
                        a.dashStatusValid
                      ) : (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{a.dashStatusUsed}</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap">
                    <span>
                      {a.dashRepPrefix}{' '}
                      <strong className="text-slate-800">{formattedRep}</strong> ({res.phone})
                    </span>
                    <span>
                      {a.dashSlotPrefix}{' '}
                      <strong className="text-slate-800">
                        {res.date} {res.timeRange}
                      </strong>
                    </span>
                    <span>
                      {a.dashGuestsPrefix} {guestText}
                    </span>
                    <span className="font-bold text-slate-800">
                      ¥{res.totalAmount.toLocaleString()}
                    </span>
                    {res.selectedOption && (
                      <span className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded text-[11px]">
                        {res.selectedOption}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
                  {res.status === 'valid' ? (
                    <button
                      onClick={() => handleMarkAsUsed(res.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{a.dashManualCheckIn}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>
                        {fmt(a.dashCheckedInWithTime, {
                          time: res.usedAt?.split(' ')[1] || a.dashDoneWord,
                        })}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Staff Password Change Panel */}
      <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-sky-600" />
            <h2 className="text-sm sm:text-base font-bold text-slate-800">{a.dashPwTitle}</h2>
          </div>
          <span className="text-xs text-slate-500">{a.dashPwHint}</span>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-slate-600 font-semibold block mb-1 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>{a.dashPwCurrentLabel}</span>
              </label>
              <input
                type="password"
                maxLength={64}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPwError('');
                }}
                placeholder={a.dashPwCurrentPh}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="text-xs text-slate-600 font-semibold block mb-1 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>{a.dashPwNewLabel}</span>
              </label>
              <input
                type="password"
                maxLength={64}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPwError('');
                }}
                placeholder={a.dashPwNewPh}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="text-xs text-slate-600 font-semibold block mb-1 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>{a.dashPwConfirmLabel}</span>
              </label>
              <input
                type="password"
                maxLength={64}
                value={confirmNewPassword}
                onChange={(e) => {
                  setConfirmNewPassword(e.target.value);
                  setPwError('');
                }}
                placeholder={a.dashPwConfirmPh}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {pwError && <p className="text-xs text-red-600 font-bold">{pwError}</p>}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isChangingPw}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isChangingPw ? a.dashPwSubmitLoading : a.dashPwSubmitIdle}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

