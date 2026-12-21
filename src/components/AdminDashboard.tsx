import React, { useState, useEffect, useCallback } from 'react';
import type { User } from 'firebase/auth';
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
  BOOTSTRAPPED_ADMIN_EMAIL,
  signInWithRealGoogle,
} from '../lib/firebase';
import {
  updateReservationStatusInFirestore,
  submitStaffRequest,
  subscribeMyStaffRequest,
  subscribePendingStaffRequests,
  subscribeAdminMembers,
  approveStaffRequest,
  rejectStaffRequest,
  removeAdminMember,
  upsertLegacyReservationToFirestoreDetailed,
  StaffRequestRecord,
  AdminMemberRecord,
} from '../services/firestoreReservationService';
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
  Store,
  Ban,
  Check,
  Cloud,
  UserPlus,
  UserCheck,
  UserX,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Language, getLocalizedSpot, getSpotTranslation } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';

interface AdminDashboardProps {
  reservations: Reservation[];
  spots: NichinanSpot[];
  staffToken: string | null;
  assignedSpotId?: string | null;
  onAssignSpot?: (spotId: string | null) => void;
  onTokenUpdated: (newToken: string) => void;
  onOpenScanner: () => void;
  onLogout: () => void;
  onRefresh: () => void;
  currentLanguage?: Language;
  firebaseUser?: User | null;
  isFirebaseAdmin?: boolean;
  firestoreSyncError?: string;
  onGoogleSignInRequest?: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  reservations,
  spots,
  staffToken,
  assignedSpotId: propAssignedSpotId,
  onAssignSpot,
  onTokenUpdated,
  onOpenScanner,
  onLogout,
  onRefresh,
  currentLanguage = 'ja',
  firebaseUser = null,
  isFirebaseAdmin = false,
  firestoreSyncError = '',
  onGoogleSignInRequest,
}) => {
  const [assignedSpotId, setAssignedSpotId] = useState<string | null>(() =>
    propAssignedSpotId !== undefined ? propAssignedSpotId : storageService.getStaffAssignedSpotId()
  );
  const [isChangingAssignedSpot, setIsChangingAssignedSpot] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<'assigned_only' | 'all'>('all');
  const [saveToast, setSaveToast] = useState<string>('');
  const [selectedSpotFilter, setSelectedSpotFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Firebase cloud sync & staff permission states
  const [myStaffRequest, setMyStaffRequest] = useState<StaffRequestRecord | null>(null);
  const [pendingRequests, setPendingRequests] = useState<StaffRequestRecord[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMemberRecord[]>([]);
  const [isStaffPanelExpanded, setIsStaffPanelExpanded] = useState<boolean>(false);
  const [isSubmittingStaffReq, setIsSubmittingStaffReq] = useState<boolean>(false);
  const [isGoogleConnecting, setIsGoogleConnecting] = useState<boolean>(false);
  const [isMigratingLegacy, setIsMigratingLegacy] = useState<boolean>(false);
  const [staffSyncError, setStaffSyncError] = useState<string>('');

  useEffect(() => {
    if (propAssignedSpotId !== undefined) {
      setAssignedSpotId(propAssignedSpotId);
    }
  }, [propAssignedSpotId]);

  const [liveReservations, setLiveReservations] = useState<Reservation[]>(() => {
    return reservations.length > 0 ? reservations : storageService.getAllReservations();
  });

  useEffect(() => {
    if (isFirebaseAdmin) {
      setLiveReservations(reservations);
      return;
    }
    if (reservations.length > 0) {
      setLiveReservations((prev) => {
        const byId = new Map<string, Reservation>();
        prev.forEach((r) => byId.set(r.id, r));
        reservations.forEach((r) => byId.set(r.id, r));
        return Array.from(byId.values());
      });
    }
  }, [reservations, isFirebaseAdmin]);

  useEffect(() => {
    if (!firebaseUser) {
      setMyStaffRequest(null);
      setPendingRequests([]);
      setAdminMembers([]);
      return;
    }

    if (isFirebaseAdmin) {
      const unsubPending = subscribePendingStaffRequests((reqs) => setPendingRequests(reqs));
      const unsubAdmins = subscribeAdminMembers((members) => setAdminMembers(members));
      return () => {
        unsubPending();
        unsubAdmins();
      };
    } else {
      const unsubMine = subscribeMyStaffRequest(firebaseUser.uid, (req) => setMyStaffRequest(req));
      return () => unsubMine();
    }
  }, [firebaseUser, isFirebaseAdmin]);

  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [pwError, setPwError] = useState<string>('');
  const [isChangingPw, setIsChangingPw] = useState<boolean>(false);
  const [pendingSpotAuthId, setPendingSpotAuthId] = useState<string | null>(null);
  const [pendingSpotPassword, setPendingSpotPassword] = useState<string>('');
  const [pendingSpotError, setPendingSpotError] = useState<string>('');
  const [isAuthorizingSpot, setIsAuthorizingSpot] = useState<boolean>(false);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, ManualOperatingOverride>>(() =>
    storageService.getSpotStatusOverrides()
  );
  const [liveStatusMap, setLiveStatusMap] = useState<Map<string, SpotOperatingStatus>>(
    () => new Map()
  );

  const av = getAppViewT(currentLanguage);
  const a = av.adminAndScanner;

  const assignedSpot = spots.find((s) => s.id === assignedSpotId);

  const refreshLiveStatuses = useCallback(async () => {
    if (!assignedSpot) {
      setLiveStatusMap(new Map());
      return;
    }
    const st = await fetchSpotOperatingStatus(assignedSpot.id, currentLanguage);
    setLiveStatusMap(new Map([[assignedSpot.id, st]]));
  }, [assignedSpot, currentLanguage]);

  useEffect(() => {
    window.scrollTo(0, 0);
    onRefresh();

    if (isFirebaseAdmin) {
      return;
    }

    const syncAll = async () => {
      const merged = await storageService.fetchAllReservationsFromServer(staffToken);
      setLiveReservations(merged);
    };
    void syncAll();

    // Auto-poll server reservations every 3 seconds when not using real-time Firestore
    const pollInterval = setInterval(() => {
      void syncAll();
    }, 3000);

    return () => clearInterval(pollInterval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffToken, isFirebaseAdmin]);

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
      const targetSpotId = assignedSpotId || null;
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
          spotId: targetSpotId,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        spotId?: string | null;
        error?: string;
      };
      if (!res.ok) {
        if (res.status === 401 && (!data.error || !data.error.includes('現在のパスワード'))) {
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
      setSaveToast(
        assignedSpot
          ? `「${assignedSpotName}」の受付管理パスワードを変更しました`
          : a.dashPwToastChanged
      );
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

  const handleSelectAssignedSpot = async (spotId: string | null, spotPassword?: string) => {
    if (!staffToken) {
      onLogout();
      return;
    }

    setIsAuthorizingSpot(true);
    setPendingSpotError('');
    try {
      const res = await fetch('/api/admin/select-spot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ spotId, password: spotPassword }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        requiresPassword?: boolean;
        error?: string;
      };

      if (!res.ok) {
        if (res.status === 401 && data.requiresPassword && spotId) {
          setPendingSpotAuthId(spotId);
          if (spotPassword !== undefined) {
            setPendingSpotError(data.error || 'パスワードが正しくありません。');
          } else {
            setPendingSpotPassword('');
          }
          return;
        }
        if (res.status === 401) {
          onLogout();
          return;
        }
        setSaveToast(`⚠️ ${data.error || 'スポットの切り替えに失敗しました'}`);
        setTimeout(() => setSaveToast(''), 3000);
        return;
      }

      if (data.token) {
        onTokenUpdated(data.token);
      }
      setPendingSpotAuthId(null);
      setPendingSpotPassword('');
      setPendingSpotError('');
      storageService.setStaffAssignedSpotId(spotId);
      setAssignedSpotId(spotId);
      if (onAssignSpot) {
        onAssignSpot(spotId);
      }
      setIsChangingAssignedSpot(false);
      if (spotId) {
        setFilterMode('all');
        const spotObj = spots.find((s) => s.id === spotId);
        const spotName = spotObj
          ? getSpotTranslation(spotId, currentLanguage)?.name || spotObj.name
          : spotId;
        setSaveToast(`担当観光スポットを「${spotName}」に登録しました`);
      } else {
        setSaveToast('担当スポットを解除しました');
      }
      setTimeout(() => setSaveToast(''), 3000);
      onRefresh();
    } catch {
      setSaveToast(`⚠️ ${a.loginErrNetwork}`);
      setTimeout(() => setSaveToast(''), 3000);
    } finally {
      setIsAuthorizingSpot(false);
    }
  };

  const assignedSpotName = assignedSpot
    ? getSpotTranslation(assignedSpot.id, currentLanguage)?.name || assignedSpot.name
    : '';
  const managedSpots = assignedSpot ? [assignedSpot] : [];

  const handleMarkAsUsed = async (reservationId: string) => {
    const usedAtStr = new Date().toLocaleString('ja-JP');
    let firestoreOk = false;

    if (firebaseUser && isFirebaseAdmin) {
      try {
        await updateReservationStatusInFirestore(reservationId, 'used', undefined, usedAtStr);
        firestoreOk = true;
      } catch (err) {
        console.error('Firestore status update failed:', err);
      }
    }

    const result = await storageService.updateReservationStatusOnServer(
      reservationId,
      'used',
      staffToken,
      assignedSpotId,
      undefined,
      true
    );
    if (result.unauthorized && !firestoreOk) {
      onLogout();
      return;
    }
    if (!result.ok && !firestoreOk) {
      setSaveToast(`⚠️ ${result.error || '受付処理に失敗しました'}`);
      setTimeout(() => setSaveToast(''), 3500);
      return;
    }
    setLiveReservations((prev) =>
      prev.map((r) =>
        r.id === reservationId
          ? { ...r, status: 'used', usedAt: usedAtStr }
          : r
      )
    );
    onRefresh();
    setSaveToast(a.dashToastMarkedUsed);
    setTimeout(() => setSaveToast(''), 2500);
  };

  const handleConnectGoogle = async () => {
    setStaffSyncError('');
    setIsGoogleConnecting(true);
    try {
      if (onGoogleSignInRequest) {
        await onGoogleSignInRequest();
      } else {
        await signInWithRealGoogle();
      }
      setSaveToast('Googleアカウントと連携しました。最新予約を同期中です…');
      setTimeout(() => setSaveToast(''), 3000);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setStaffSyncError(
          code === 'auth/popup-blocked'
            ? 'ポップアップがブロックされました。ブラウザのポップアップ許可をオンにして再度お試しください。'
            : 'Googleログインに失敗しました。もう一度お試しください。'
        );
      }
    } finally {
      setIsGoogleConnecting(false);
    }
  };

  const handleSubmitStaffRequest = async () => {
    if (!firebaseUser) return;
    setStaffSyncError('');
    setIsSubmittingStaffReq(true);
    try {
      await submitStaffRequest(firebaseUser);
      setSaveToast('スタッフ権限の申請を送信しました。管理者の承認をお待ちください。');
      setTimeout(() => setSaveToast(''), 3500);
    } catch {
      setStaffSyncError('申請の送信に失敗しました。しばらくしてから再度お試しください。');
    } finally {
      setIsSubmittingStaffReq(false);
    }
  };

  const handleMigrateLegacyReservations = async () => {
    if (!firebaseUser || !isFirebaseAdmin) return;
    setIsMigratingLegacy(true);
    setStaffSyncError('');
    try {
      const legacyList = await storageService.fetchAllReservationsFromServer(staffToken);
      let importedCount = 0;
      const failedTickets: string[] = [];
      for (const r of legacyList) {
        const res = await upsertLegacyReservationToFirestoreDetailed(r, firebaseUser);
        if (res.created) importedCount += 1;
        else if (!res.ok) failedTickets.push(`${r.ticketNumber}: ${res.error || '不明'}`);
      }
      onRefresh();
      if (failedTickets.length > 0) {
        setStaffSyncError(`一部の旧予約を移行できませんでした (${failedTickets.join(' / ')})`);
        if (importedCount > 0) {
          setSaveToast(`旧サーバーの予約 ${importedCount}件 を取り込みました（一部エラーあり）`);
          setTimeout(() => setSaveToast(''), 3500);
        }
      } else {
        setSaveToast(
          importedCount > 0
            ? `端末・旧サーバーの予約 ${importedCount}件 をクラウドへ取り込み、最新同期しました！`
            : `クラウドから最新データを再取得しました`
        );
        setTimeout(() => setSaveToast(''), 3500);
      }
    } catch {
      setStaffSyncError('クラウド同期または旧データの取り込みに失敗しました。');
    } finally {
      setIsMigratingLegacy(false);
    }
  };

  // Merge reservations so Firestore real-time state (passed via props when admin) is authoritative
  const effectiveReservations = (() => {
    const byId = new Map<string, Reservation>();
    if (isFirebaseAdmin) {
      // Authoritative real-time Firestore list
      for (const r of reservations) {
        if (r?.id) byId.set(r.id, r);
      }
      return Array.from(byId.values());
    }
    for (const r of storageService.getAllReservations()) {
      if (r?.id) byId.set(r.id, r);
    }
    for (const r of liveReservations) {
      if (r?.id) byId.set(r.id, r);
    }
    for (const r of reservations) {
      if (r?.id) byId.set(r.id, r);
    }
    return Array.from(byId.values());
  })();

  // Filter reservations
  const filteredReservations = effectiveReservations.filter((res) => {
    if (assignedSpotId && filterMode === 'assigned_only') {
      if (res.spotId !== assignedSpotId) {
        return false;
      }
    } else if (selectedSpotFilter !== 'all' && res.spotId !== selectedSpotFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (res.customerName || '').toLowerCase().includes(q);
      const matchTicket = (res.ticketNumber || '').toLowerCase().includes(q);
      const matchPhone = (res.phone || '').includes(q);
      const matchEmail = (res.ownerEmail || '').toLowerCase().includes(q);
      if (!matchName && !matchTicket && !matchPhone && !matchEmail) {
        return false;
      }
    }
    return true;
  });

  const validCount = effectiveReservations.filter((r) => r.status === 'valid').length;
  const usedCount = effectiveReservations.filter((r) => r.status === 'used').length;

  const assignedReservations = assignedSpotId
    ? effectiveReservations.filter((r) => r.spotId === assignedSpotId)
    : [];
  const assignedValidCount = assignedReservations.filter((r) => r.status === 'valid').length;
  const assignedUsedCount = assignedReservations.filter((r) => r.status === 'used').length;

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
              {assignedSpot && (
                <span className="text-[10px] bg-emerald-900 text-emerald-300 px-2 py-0.5 rounded font-bold border border-emerald-600 flex items-center gap-1">
                  <Store className="w-3 h-3" />
                  <span>{assignedSpotName} 受付中</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">{a.dashSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 self-end sm:self-auto w-full sm:w-auto">
          {/* Sync Reservations Button */}
          <button
            type="button"
            onClick={async () => {
              if (isFirebaseAdmin) {
                await handleMigrateLegacyReservations();
                return;
              }
              const merged = await storageService.fetchAllReservationsFromServer(staffToken);
              setLiveReservations(merged);
              onRefresh();
              setSaveToast(`すべての予約データを同期しました（計 ${merged.length}件）`);
              setTimeout(() => setSaveToast(''), 2500);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
            title="他アカウントの予約も含めて最新の予約を同期します"
          >
            <RefreshCw className="w-4 h-4" />
            <span>予約同期</span>
          </button>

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

      {firestoreSyncError && (
        <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-bold">
          ⚠️ {firestoreSyncError}
        </div>
      )}

      {/* Real-Time Cloud Sync & Staff Access Card */}
      {!firebaseUser ? (
        <section className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-xs sm:text-sm font-extrabold text-amber-950">
                全端末・他アカウントの事前予約を表示するにはGoogleログインが必要です
              </h2>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                パソコンとスマホ（QRコード）間で予約をリアルタイム共有するため、管理者または承認済みスタッフのGoogleアカウントでログインしてください。
              </p>
              {staffSyncError && (
                <p className="text-[11px] text-rose-700 font-bold pt-1">{staffSyncError}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isGoogleConnecting}
            onClick={() => void handleConnectGoogle()}
            className="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold shadow-md transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-2"
          >
            <Cloud className="w-4 h-4 text-amber-300" />
            <span>{isGoogleConnecting ? '接続中...' : 'Googleでログインして全端末同期'}</span>
          </button>
        </section>
      ) : !isFirebaseAdmin ? (
        <section className="bg-sky-50 border-2 border-sky-300 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xs sm:text-sm font-extrabold text-sky-950">
                スタッフ閲覧権限がまだ付与されていません
              </h2>
              <p className="text-[11px] text-sky-900 leading-relaxed">
                ログイン中: <strong>{firebaseUser.email}</strong>
                <br />
                他アカウントのお客様の予約を表示するには、管理者（{BOOTSTRAPPED_ADMIN_EMAIL}）からの承認が必要です。
              </p>
              {myStaffRequest?.status === 'pending' && (
                <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
                  承認待ちです（管理者が「承認」を押すと自動で全予約が表示されます）
                </p>
              )}
              {myStaffRequest?.status === 'rejected' && (
                <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[11px] font-bold">
                  前回の申請は見送られました（必要な場合は再度申請できます）
                </p>
              )}
              {staffSyncError && (
                <p className="text-[11px] text-rose-700 font-bold">{staffSyncError}</p>
              )}
            </div>
          </div>
          {myStaffRequest?.status !== 'pending' && (
            <button
              type="button"
              disabled={isSubmittingStaffReq}
              onClick={() => void handleSubmitStaffRequest()}
              className="px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold shadow-md transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSubmittingStaffReq ? '送信中...' : 'スタッフ権限を申請する'}</span>
            </button>
          )}
        </section>
      ) : (
        <section className="bg-emerald-50/90 border border-emerald-300 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xs sm:text-sm font-extrabold text-emerald-950">
                    全端末リアルタイムクラウド同期中
                  </h2>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    Firestore接続済（計 {effectiveReservations.length}件）
                  </span>
                  {pendingRequests.length > 0 && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 animate-pulse">
                      承認待ち {pendingRequests.length}件
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-emerald-900">
                  別アカウント・PC・スマホ（QRコード）の事前予約が即座に反映されます（{firebaseUser.email}）
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isMigratingLegacy}
                onClick={() => void handleMigrateLegacyReservations()}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-60"
                title="移行前の旧サーバーに保存されている予約があればクラウドへ取り込みます"
              >
                {isMigratingLegacy ? '取込中...' : '旧予約を同期取込'}
              </button>
              <button
                type="button"
                onClick={() => setIsStaffPanelExpanded((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1"
              >
                <Users className="w-3.5 h-3.5" />
                <span>スタッフ権限 ({adminMembers.length + 1}名)</span>
                {isStaffPanelExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {staffSyncError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-[11px] font-bold">
              ⚠️ {staffSyncError}
            </div>
          )}

          {pendingRequests.length > 0 && (
            <div className="bg-white rounded-2xl border border-amber-300 p-3 space-y-2">
              <p className="text-[11px] font-extrabold text-amber-950">
                スタッフ権限の承認待ちリクエスト
              </p>
              {pendingRequests.map((req) => (
                <div
                  key={req.uid}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{req.name}</p>
                    <p className="text-[11px] text-slate-600 truncate">{req.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await approveStaffRequest(req, firebaseUser.uid);
                        setSaveToast(`${req.name} さんをスタッフとして承認しました`);
                        setTimeout(() => setSaveToast(''), 3000);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>承認</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await rejectStaffRequest(req.uid);
                        setSaveToast(`${req.name} さんの申請を見送りました`);
                        setTimeout(() => setSaveToast(''), 2500);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-rose-100 hover:text-rose-800 text-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>却下</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {isStaffPanelExpanded && (
            <div className="bg-white rounded-2xl border border-emerald-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">オーナー管理者</p>
                  <p className="text-[11px] text-slate-600 truncate">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white shrink-0">
                  固定管理者
                </span>
              </div>
              {adminMembers.length === 0 ? (
                <p className="text-[11px] text-slate-500 text-center py-1">
                  追加承認されたスタッフアカウントはまだありません。別のGoogleアカウントから受付管理画面を開いて申請すると、ここでワンタップ承認できます。
                </p>
              ) : (
                adminMembers.map((m) => (
                  <div
                    key={m.uid}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{m.name}</p>
                      <p className="text-[11px] text-slate-600 truncate">{m.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeAdminMember(m.uid);
                        setSaveToast(`${m.name} さんのスタッフ権限を解除しました`);
                        setTimeout(() => setSaveToast(''), 2500);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-rose-700 text-[11px] font-bold cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>解除</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {/* Spot Registration & Assignment Section (自観光スポット登録・受付管理) */}
      {!assignedSpotId || isChangingAssignedSpot ? (
        <section className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-300 rounded-3xl p-5 sm:p-6 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-amber-950">
                  受付を行う観光スポットを登録・選択してください
                </h2>
                <p className="text-xs text-amber-800">
                  全18観光スポットから自施設を登録すると、該当スポットの混雑状況・営業状況管理と事前予約チケットのみが表示され、他施設の誤操作・誤受付を防止します。
                </p>
              </div>
            </div>
            {assignedSpotId && (
              <button
                type="button"
                onClick={() => setIsChangingAssignedSpot(false)}
                className="text-xs text-slate-600 hover:text-slate-800 underline font-semibold self-end sm:self-auto cursor-pointer"
              >
                キャンセル
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {spots.map((spot) => {
              const loc = getLocalizedSpot(spot, currentLanguage);
              const isSelected = assignedSpotId === spot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  disabled={isAuthorizingSpot}
                  onClick={() => void handleSelectAssignedSpot(spot.id)}
                  className={`p-3 rounded-2xl border-2 transition-all text-left flex flex-col justify-between gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-sky-600 text-white border-sky-600 shadow-md scale-[1.02]'
                      : 'bg-white hover:bg-amber-100/60 border-amber-200 text-slate-800 hover:border-amber-400 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-2xl">{spot.imageEmoji}</span>
                    {isSelected ? (
                      <span className="text-[10px] bg-white text-sky-700 px-1.5 py-0.5 rounded font-extrabold">
                        担当中
                      </span>
                    ) : (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          spot.requiresReservation
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {spot.requiresReservation ? '事前予約対応' : '通常見学'}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className={`text-xs font-bold truncate ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                      {loc.name}
                    </p>
                    <p className={`text-[10px] truncate ${isSelected ? 'text-sky-100' : 'text-slate-500'}`}>
                      {loc.area}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {pendingSpotAuthId && (() => {
            const pendingSpot = spots.find((sp) => sp.id === pendingSpotAuthId);
            const pendingSpotName = pendingSpot
              ? getSpotTranslation(pendingSpot.id, currentLanguage)?.name || pendingSpot.name
              : pendingSpotAuthId;
            return (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSelectAssignedSpot(pendingSpotAuthId, pendingSpotPassword);
                }}
                className="p-4 rounded-2xl bg-white border-2 border-sky-400 shadow-md space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                    <Lock className="w-4 h-4 text-sky-600" />
                    <span>「{pendingSpotName}」の専用パスワードを入力してください</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingSpotAuthId(null);
                      setPendingSpotPassword('');
                      setPendingSpotError('');
                    }}
                    className="text-xs text-slate-500 hover:text-slate-700 underline cursor-pointer"
                  >
                    キャンセル
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    maxLength={64}
                    value={pendingSpotPassword}
                    onChange={(e) => {
                      setPendingSpotPassword(e.target.value);
                      setPendingSpotError('');
                    }}
                    placeholder="設定済みの施設パスワード"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={isAuthorizingSpot || !pendingSpotPassword}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {isAuthorizingSpot ? '確認中...' : '認証して登録'}
                  </button>
                </div>
                {pendingSpotError && (
                  <p className="text-xs text-red-600 font-bold">{pendingSpotError}</p>
                )}
              </form>
            );
          })()}
        </section>
      ) : (
        <section className="bg-gradient-to-r from-sky-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-6 rounded-3xl border-2 border-sky-400/80 shadow-xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="text-3xl sm:text-4xl p-2.5 bg-white/10 rounded-2xl border border-white/20 shrink-0">
                {assignedSpot.imageEmoji}
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-sky-300 bg-sky-950 px-2.5 py-0.5 rounded-full border border-sky-500/50">
                    担当観光スポット登録済み
                  </span>
                  <span className="text-[11px] bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 border border-emerald-500/40">
                    <ShieldCheck className="w-3.5 h-3.5" /> 自施設専任モード
                  </span>
                </div>
                <h2 className="text-base sm:text-xl font-extrabold text-white mt-1">
                  {assignedSpotName} 受付管理窓口
                </h2>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  ※ 当施設への事前予約チケットのみが表示・受付可能です。他施設チケットの誤受付を防止しています。
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setIsChangingAssignedSpot(true)}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Store className="w-4 h-4 text-sky-300" />
                <span>担当施設を変更</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectAssignedSpot(null)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 text-xs font-semibold transition-all cursor-pointer"
                title="全施設管理モードに切り替え"
              >
                解除
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Registered Spot Congestion & Operating Status Management (ONLY for registered spot) */}
      {assignedSpot ? (
        <>
          {/* Spot Congestion Quick Update Panel */}
          <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-sky-600" />
                <h2 className="text-sm sm:text-base font-bold text-slate-800">
                  {assignedSpotName}：{a.dashCongestionTitle}
                </h2>
              </div>
              <span className="text-xs text-slate-500">{a.dashCongestionHint}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1">
              {managedSpots.map((spot) => {
                const loc = getLocalizedSpot(spot, currentLanguage);
                return (
                  <div
                    key={spot.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl p-1.5 bg-white rounded-xl shrink-0">
                        {spot.imageEmoji}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {loc.name}
                        </h4>
                        <span className="text-[11px] text-slate-500 truncate block">
                          {loc.area}
                        </span>
                      </div>
                    </div>

                    {/* 3 State Toggle Buttons */}
                    <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shrink-0 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => handleUpdateCongestion(spot.id, 'smooth')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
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
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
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
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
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
                  {assignedSpotName}：{av.operatingStatus.adminSectionTitle}
                </h2>
              </div>
              <span className="text-xs text-slate-500">{av.operatingStatus.adminSectionHint}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1">
              {managedSpots.map((spot) => {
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
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl p-1.5 bg-white rounded-xl shrink-0">
                          {spot.imageEmoji}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {loc.name}
                          </h4>
                          <span className="text-[11px] text-slate-500 truncate block">
                            {loc.area}
                          </span>
                        </div>
                      </div>
                      {liveStatus && (
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md shrink-0 ${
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

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
                      {modes.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleUpdateOperatingOverride(spot.id, m.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer truncate ${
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
        </>
      ) : (
        <section className="bg-slate-50 text-slate-700 rounded-3xl p-5 border border-dashed border-slate-300 text-center space-y-1.5">
          <p className="text-xs sm:text-sm font-bold text-slate-800">
            混雑状況管理・営業状況管理を表示するには、上の「受付を行う観光スポットを登録・選択」から自施設を登録してください。
          </p>
          <p className="text-[11px] text-slate-500">
            登録した観光スポットのみの混雑状況・営業状況・チケット管理が表示されます。
          </p>
        </section>
      )}

      {/* Reservation Management Table */}
      <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <h2 className="text-sm sm:text-base font-bold text-slate-800">
                {assignedSpot ? `${assignedSpotName} ${a.dashResTitle}` : a.dashResTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              {assignedSpot ? (
                <>
                  <strong className="text-sky-800">当施設:</strong> 未受付 {assignedValidCount}件 / 受付済 {assignedUsedCount}件
                  <span className="text-slate-400 ml-2">（全体: {validCount}件 / {usedCount}件）</span>
                </>
              ) : (
                fmt(a.dashResCounts, { valid: validCount, used: usedCount })
              )}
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

        {/* Spot Filter Pills & Venue Mode Toggle */}
        {assignedSpot ? (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50/70 p-2.5 rounded-2xl border border-sky-200">
            <div className="flex items-center gap-2 text-xs">
              <Store className="w-4 h-4 text-sky-700" />
              <span className="font-bold text-sky-950">受付表示モード:</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs flex-wrap">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  filterMode === 'all'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-sky-100 border border-slate-200'
                }`}
              >
                {filterMode === 'all' && <Check className="w-3.5 h-3.5" />}
                <span>すべての事前予約を表示 ({effectiveReservations.length}件)</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('assigned_only')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  filterMode === 'assigned_only'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-sky-100 border border-slate-200'
                }`}
              >
                {filterMode === 'assigned_only' && <Check className="w-3.5 h-3.5" />}
                <span>当施設（{assignedSpotName}）のみ ({assignedReservations.length}件)</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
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
            <p className="text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
              💡 自施設のチケットのみを表示・受付するには、上部の「受付を行う観光スポットを登録・選択」から自施設を登録してください。
            </p>
          </div>
        )}

        {/* Reservation Cards List */}
        <div className="space-y-2.5">
          {filteredReservations.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-500 space-y-3">
              <p className="font-bold text-sm text-slate-700">
                {assignedSpot && filterMode === 'assigned_only'
                  ? `「${assignedSpotName}」の事前予約は現在ありません`
                  : '該当する事前予約チケットは見つかりませんでした'}
              </p>
              {effectiveReservations.length > 0 ? (
                <div className="p-4 bg-amber-50 rounded-2xl border-2 border-amber-300 text-xs text-amber-950 font-bold space-y-2 max-w-md mx-auto">
                  <p className="text-amber-900 leading-relaxed">
                    💡 他の観光スポットを含めると、システム内に現在 <strong>{effectiveReservations.length}件</strong> の事前予約チケットが存在しています！
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMode('all');
                      setSelectedSpotFilter('all');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white rounded-xl font-black text-xs shadow-md transition-all cursor-pointer"
                  >
                    すべての事前予約を表示する（{effectiveReservations.length}件）
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  お客様がアプリ上で事前予約を完了すると、リアルタイムでここにチケットが表示されます。
                </p>
              )}
            </div>
          ) : (
            filteredReservations.map((res) => {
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
              const isPermitted = !assignedSpotId || res.spotId === assignedSpotId;

              return (
                <div
                  key={res.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    res.status === 'valid'
                      ? isPermitted
                        ? 'bg-white border-slate-200 hover:border-sky-300'
                        : 'bg-slate-50/70 border-slate-300 opacity-90'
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
                      {!isPermitted && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                          <Ban className="w-3 h-3 text-rose-500" />
                          <span>他施設チケット</span>
                        </span>
                      )}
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
                      {res.ownerEmail && (
                        <span className="text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded text-[10px] font-mono">
                          {res.ownerEmail}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
                    {res.status === 'valid' ? (
                      <button
                        onClick={() => handleMarkAsUsed(res.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-white text-xs font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer ${
                          isPermitted
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-amber-600 hover:bg-amber-700'
                        }`}
                        title={isPermitted ? undefined : `このチケットは「${displaySpotName}」の予約です`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isPermitted ? a.dashManualCheckIn : '受付する（代行受付）'}</span>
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
            })
          )}
        </div>
      </section>

      {/* Staff Password Change Panel */}
      <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-sky-600" />
            <h2 className="text-sm sm:text-base font-bold text-slate-800">
              {assignedSpot ? `${assignedSpotName}：${a.dashPwTitle}` : a.dashPwTitle}
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            {assignedSpot
              ? `「${assignedSpotName}」のパスワードのみ変更されます`
              : a.dashPwHint}
          </span>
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

