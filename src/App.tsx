/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { TimeTheme, OperationInfo, Reservation, NichinanSpot, GoogleUser } from './types';
import { storageService } from './services/storageService';
import {
  auth,
  db,
  checkIsBootstrappedAdmin,
  checkIsFirebaseAdmin,
  signInWithRealGoogle,
  signOutRealGoogle,
} from './lib/firebase';
import {
  upsertUserProfile,
  subscribeMyReservations,
  subscribeAllReservationsForAdmin,
  fetchMyReservationsFromServer,
  fetchAllReservationsForAdminFromServer,
  upsertLegacyReservationToFirestoreDetailed,
  FirestoreReservation,
} from './services/firestoreReservationService';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { BookingView } from './components/BookingView';
import { TicketView } from './components/TicketView';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminDashboard } from './components/AdminDashboard';
import { QrScannerModal } from './components/QrScannerModal';
import { HelpGuideModal } from './components/HelpGuideModal';
import { CoursePlanView } from './components/CoursePlanView';
import { UserLoginScreen } from './components/UserLoginScreen';
import { Language, isSupportedLanguage, UI_TRANSLATIONS } from './i18n/translations';
import { getAppViewT } from './i18n/appViewTranslations';
import { sanitizeUserAvatar } from './utils/accountAvatar';
import { Palmtree, MapPin, HelpCircle } from 'lucide-react';
import nichinanMascotIcon from './assets/images/nichinan_yuruchara_icon_1794187068875.jpg';

type ActiveView = 'home' | 'booking' | 'tickets' | 'admin' | 'course';

export default function App() {
  const [currentView, setCurrentView] = useState<ActiveView>('home');
  const [currentLanguage, setCurrentLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('nichinan_lang');
      if (isSupportedLanguage(saved)) return saved;
    } catch {}
    return 'ja';
  });

  const handleSetLanguage = (lang: Language) => {
    setCurrentLanguage(lang);
    try {
      localStorage.setItem('nichinan_lang', lang);
    } catch {}
  };

  const [manualThemeOverride, setManualThemeOverride] = useState<TimeTheme | null>(null);
  const [operationInfo, setOperationInfo] = useState<OperationInfo>(storageService.getOperationInfo());
  const [spots, setSpots] = useState<NichinanSpot[]>(storageService.getSpots());
  const [reservations, setReservations] = useState<Reservation[]>(storageService.getAllReservations());
  const [myReservationIds, setMyReservationIds] = useState<string[]>(storageService.getMyReservationIds());
  const [selectedBookingSpot, setSelectedBookingSpot] = useState<NichinanSpot | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState<boolean>(false);
  const [firestoreReservations, setFirestoreReservations] = useState<FirestoreReservation[] | null>(
    null
  );
  const [firestoreSyncError, setFirestoreSyncError] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<GoogleUser | null>(null);
  const isStaffSessionRef = useRef<boolean>(false);
  const legacyMigratedUidRef = useRef<string | null>(null);

  const buildGoogleUserFromFirebase = (fbUser: User): GoogleUser => ({
    uid: fbUser.uid,
    email: fbUser.email || '',
    name: fbUser.displayName || fbUser.email?.split('@')[0] || 'ゲスト',
    photoURL: fbUser.photoURL || '',
    isStaff: false,
  });

  // Listen to real Firebase Google Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        isStaffSessionRef.current = false;
        const mapped = buildGoogleUserFromFirebase(fbUser);
        setCurrentUser(mapped);
        try {
          localStorage.setItem('nichinan_google_user', JSON.stringify(mapped));
        } catch {}
        void upsertUserProfile(fbUser).catch(() => {});
        const adminFlag = await checkIsFirebaseAdmin(fbUser);
        setIsFirebaseAdmin(adminFlag);
      } else {
        setIsFirebaseAdmin(false);
        setFirestoreReservations(null);
        legacyMigratedUidRef.current = null;
        if (!isStaffSessionRef.current) {
          setCurrentUser(null);
          try {
            localStorage.removeItem('nichinan_google_user');
          } catch {}
        }
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Watch /admins/{uid} live so approval by the owner unlocks staff access immediately without reload
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    if (checkIsBootstrappedAdmin(firebaseUser)) {
      setIsFirebaseAdmin(true);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'admins', firebaseUser.uid),
      (snap) => {
        setIsFirebaseAdmin(snap.exists());
      },
      () => {
        setIsFirebaseAdmin(false);
      }
    );
    return () => unsub();
  }, [firebaseUser]);

  const handleLoginSuccess = (user: GoogleUser) => {
    if (user.isStaff) {
      isStaffSessionRef.current = true;
    } else {
      isStaffSessionRef.current = false;
    }
    const cleaned = sanitizeUserAvatar(user);
    setCurrentUser(cleaned);
    try {
      localStorage.setItem('nichinan_google_user', JSON.stringify(cleaned));
    } catch {}
  };

  const handleUpdateUser = (user: GoogleUser) => {
    const cleaned = sanitizeUserAvatar(user);
    setCurrentUser(cleaned);
    try {
      localStorage.setItem('nichinan_google_user', JSON.stringify(cleaned));
    } catch {}
  };

  const handleLogout = async () => {
    isStaffSessionRef.current = false;
    setStaffToken(null);
    setCurrentUser(null);
    setIsFirebaseAdmin(false);
    setFirestoreReservations(null);
    setCurrentView('home');
    try {
      localStorage.removeItem('nichinan_google_user');
    } catch {}
    if (auth.currentUser) {
      try {
        await signOutRealGoogle();
      } catch {}
    }
  };

  // Help guide modal state
  const [isHelpModalOpen, setIsHelpModalOpen] = useState<boolean>(false);

  // Staff authentication modals (in-memory Bearer token only)
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState<boolean>(false);
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const isAdminLoggedIn = Boolean(staffToken) || isFirebaseAdmin;
  const [isQrScannerOpen, setIsQrScannerOpen] = useState<boolean>(false);
  const [assignedSpotId, setAssignedSpotId] = useState<string | null>(() =>
    storageService.getStaffAssignedSpotId()
  );

  // Auto theme detection according to time
  const getAutoTheme = useCallback((): TimeTheme => {
    const currentHour = new Date().getHours();
    // 06:00 ~ 15:59 -> day
    // 16:00 ~ 17:59 -> sunset
    // 18:00 ~ 05:59 -> night
    if (currentHour >= 6 && currentHour < 16) {
      return 'day';
    } else if (currentHour >= 16 && currentHour < 18) {
      return 'sunset';
    } else {
      return 'night';
    }
  }, []);

  const [activeTheme, setActiveTheme] = useState<TimeTheme>(getAutoTheme());

  // Keep theme updated
  useEffect(() => {
    if (manualThemeOverride) {
      setActiveTheme(manualThemeOverride);
    } else {
      setActiveTheme(getAutoTheme());
    }

    const interval = setInterval(() => {
      if (!manualThemeOverride) {
        setActiveTheme(getAutoTheme());
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [manualThemeOverride, getAutoTheme]);

  // Sync state across local changes and cross-tabs
  const reloadData = useCallback(() => {
    setOperationInfo(storageService.getOperationInfo());
    setSpots(storageService.getSpots());
    setReservations(storageService.getAllReservations());
    setMyReservationIds(storageService.getMyReservationIds());
    setAssignedSpotId(storageService.getStaffAssignedSpotId());
  }, []);

  const syncWithServer = useCallback(async () => {
    const merged = await storageService.fetchAllReservationsFromServer(staffToken);
    setReservations(merged);
    setOperationInfo(storageService.getOperationInfo());
    setSpots(storageService.getSpots());
    setMyReservationIds(storageService.getMyReservationIds());
    setAssignedSpotId(storageService.getStaffAssignedSpotId());
  }, [staffToken]);

  useEffect(() => {
    const handleUpdate = () => {
      reloadData();
    };

    window.addEventListener('nichinan_data_update', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener('nichinan_data_update', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [reloadData]);

  // Trigger server sync on view / auth changes and window focus
  useEffect(() => {
    void syncWithServer();

    const handleFocus = () => {
      void syncWithServer();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncWithServer();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const pollInterval = setInterval(() => {
      void syncWithServer();
    }, 3000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(pollInterval);
    };
  }, [syncWithServer, currentView]);

  // Real-time SSE stream for cross-device reservation updates
  useEffect(() => {
    if (typeof EventSource === 'undefined') {
      return;
    }
    const es = new EventSource('/api/reservations/stream');
    const onChanged = () => {
      void syncWithServer();
    };
    es.addEventListener('reservations_changed', onChanged);

    return () => {
      es.removeEventListener('reservations_changed', onChanged);
      es.close();
    };
  }, [syncWithServer]);

  // Real-time Firestore subscription: admins receive ALL reservations across all devices/accounts; users receive their own
  useEffect(() => {
    if (!firebaseUser) {
      setFirestoreReservations(null);
      setFirestoreSyncError('');
      return;
    }

    if (isFirebaseAdmin) {
      const unsub = subscribeAllReservationsForAdmin(
        (items) => {
          setFirestoreSyncError('');
          setFirestoreReservations(items);
          setReservations(items);
        },
        (err) => {
          const msg = err instanceof Error ? err.message : String(err);
          setFirestoreSyncError(`クラウド予約の読み込みに失敗しました (${msg})`);
        }
      );

      // Immediate direct server fetch so UI never waits on a stalled stream
      void fetchAllReservationsForAdminFromServer()
        .then((items) => {
          setFirestoreSyncError('');
          setFirestoreReservations(items);
          setReservations(items);
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          setFirestoreSyncError(`クラウド予約の読み込みに失敗しました (${msg})`);
        });

      // One-time silent migration of legacy local/Express reservations (e.g. NCN-6517) into Firestore
      if (legacyMigratedUidRef.current !== firebaseUser.uid) {
        legacyMigratedUidRef.current = firebaseUser.uid;
        void (async () => {
          try {
            const legacy = await storageService.fetchAllReservationsFromServer(staffToken);
            for (const r of legacy) {
              if (r?.id) {
                const res = await upsertLegacyReservationToFirestoreDetailed(r, firebaseUser);
                if (!res.ok && res.error) {
                  setFirestoreSyncError(`旧予約のクラウド移行に失敗しました: ${r.ticketNumber} (${res.error})`);
                }
              }
            }
          } catch {
            // best-effort migration
          }
        })();
      }

      return () => unsub();
    }

    const unsub = subscribeMyReservations(
      firebaseUser.uid,
      (items) => {
        setFirestoreSyncError('');
        setFirestoreReservations(items);
        setReservations((prev) => {
          const byId = new Map<string, Reservation>();
          prev.forEach((r) => byId.set(r.id, r));
          items.forEach((r) => byId.set(r.id, r));
          return Array.from(byId.values());
        });
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        setFirestoreSyncError(`自分の予約の読み込みに失敗しました (${msg})`);
      }
    );

    return () => unsub();
  }, [firebaseUser, isFirebaseAdmin, staffToken]);

  const refreshFirestoreReservations = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      if (isFirebaseAdmin) {
        const items = await fetchAllReservationsForAdminFromServer();
        setFirestoreSyncError('');
        setFirestoreReservations(items);
        setReservations(items);
      } else {
        const items = await fetchMyReservationsFromServer(firebaseUser.uid);
        setFirestoreSyncError('');
        setFirestoreReservations(items);
        setReservations((prev) => {
          const byId = new Map<string, Reservation>();
          prev.forEach((r) => byId.set(r.id, r));
          items.forEach((r) => byId.set(r.id, r));
          return Array.from(byId.values());
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFirestoreSyncError(`クラウド予約の再取得に失敗しました (${msg})`);
    }
  }, [firebaseUser, isFirebaseAdmin]);

  // Ensure Admin view always opens at the very top and fetch fresh Firestore server data on view switch/focus
  useEffect(() => {
    if (currentView === 'admin') {
      window.scrollTo(0, 0);
    }
    if ((currentView === 'admin' || currentView === 'tickets') && firebaseUser) {
      void refreshFirestoreReservations();
    }
  }, [currentView, firebaseUser, refreshFirestoreReservations]);

  useEffect(() => {
    if (!firebaseUser) return;
    const handleFocus = () => {
      void refreshFirestoreReservations();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshFirestoreReservations();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [firebaseUser, refreshFirestoreReservations]);

  // Authoritative reservations passed to views (Firestore real-time wins when signed in)
  const effectiveReservations: Reservation[] = (() => {
    if (isFirebaseAdmin && firestoreReservations !== null) {
      return firestoreReservations;
    }
    if (firestoreReservations !== null) {
      const byId = new Map<string, Reservation>();
      reservations.forEach((r) => {
        if (r?.id) byId.set(r.id, r);
      });
      firestoreReservations.forEach((r) => {
        if (r?.id) byId.set(r.id, r);
      });
      return Array.from(byId.values());
    }
    return reservations;
  })();

  // Filter user's own active (unredeemed) tickets so QR-scanned / checked-in tickets are hidden from My Tickets
  const myReservations = effectiveReservations.filter(
    (r) =>
      r.status === 'valid' &&
      (myReservationIds.includes(r.id) ||
        (firebaseUser && r.ownerUid === firebaseUser.uid))
  );

  // Handler for booking navigation
  const handleGoToBooking = (spot?: NichinanSpot) => {
    if (spot) {
      setSelectedBookingSpot(spot);
    }
    setCurrentView('booking');
    window.scrollTo(0, 0);
  };

  // Handler for booking completed
  const handleBookingCompleted = (newRes: Reservation) => {
    setFirestoreReservations((prev) => {
      if (!prev) return [newRes];
      const exists = prev.some((r) => r.id === newRes.id);
      return exists ? prev.map((r) => (r.id === newRes.id ? newRes : r)) : [newRes, ...prev];
    });
    setReservations((prev) => {
      const exists = prev.some((r) => r.id === newRes.id);
      return exists ? prev.map((r) => (r.id === newRes.id ? newRes : r)) : [newRes, ...prev];
    });
    reloadData();
    setCurrentView('tickets');
    void refreshFirestoreReservations();
  };

  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-100 via-yellow-50 to-orange-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-amber-950">
          <div className="w-10 h-10 rounded-full border-4 border-amber-300 border-t-orange-500 animate-spin" />
          <p className="text-xs font-bold">ログイン状態を確認しています…</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <UserLoginScreen
          onLoginSuccess={handleLoginSuccess}
          onOpenAdminModal={() => setIsAdminLoginOpen(true)}
          currentLanguage={currentLanguage}
        />
        <AdminLoginModal
          isOpen={isAdminLoginOpen}
          onClose={() => setIsAdminLoginOpen(false)}
          spots={spots}
          onSuccess={(token, loggedInSpotId) => {
            setIsAdminLoginOpen(false);
            setStaffToken(token);
            storageService.setStaffAssignedSpotId(loggedInSpotId);
            setAssignedSpotId(loggedInSpotId);
            const staffUser: GoogleUser = {
              uid: `staff_${loggedInSpotId}`,
              email: `staff_${loggedInSpotId}@nichinan.staff`,
              name: `施設スタッフ (${spots.find((s) => s.id === loggedInSpotId)?.name || 'スタッフ'})`,
              photoURL: '',
              isStaff: true,
            };
            handleLoginSuccess(staffUser);
            void syncWithServer();
            setCurrentView('admin');
            window.scrollTo(0, 0);
          }}
          currentLanguage={currentLanguage}
        />
      </>
    );
  }

  return (
    <div
      className={`min-h-screen transition-colors duration-700 font-sans ${
        activeTheme === 'night'
          ? 'bg-slate-950 text-slate-100'
          : activeTheme === 'sunset'
          ? 'bg-gradient-to-b from-orange-200/80 via-rose-100/75 to-amber-100/80 text-slate-900'
          : 'bg-gradient-to-b from-sky-50/90 via-cyan-50/35 to-amber-50/30 text-slate-800'
      }`}
    >
      {/* Header */}
      <Header
        currentTheme={activeTheme}
        manualOverride={manualThemeOverride}
        onSetOverride={(theme) => setManualThemeOverride(theme)}
        onOpenAdmin={() => {
          if (isAdminLoggedIn) {
            setCurrentView('admin');
            window.scrollTo(0, 0);
          } else {
            setIsAdminLoginOpen(true);
          }
        }}
        onOpenMyTickets={() => {
          setCurrentView('tickets');
          window.scrollTo(0, 0);
        }}
        onOpenHelp={() => setIsHelpModalOpen(true)}
        onOpenCourse={() => {
          setCurrentView('course');
          window.scrollTo(0, 0);
        }}
        myTicketCount={myReservations.length}
        onGoHome={() => {
          setCurrentView('home');
          window.scrollTo(0, 0);
        }}
        onGoToBooking={() => handleGoToBooking()}
        currentLanguage={currentLanguage}
        onSetLanguage={handleSetLanguage}
        currentUser={currentUser}
        onLogout={handleLogout}
        onUpdateUser={handleUpdateUser}
      />

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5">
        {/* VIEW 1: Home & Day/Night Spot Catalog */}
        {currentView === 'home' && (
          <HomeView
            operationInfo={operationInfo}
            spots={spots}
            currentTheme={activeTheme}
            onGoToBooking={handleGoToBooking}
            onOpenMyTickets={() => {
              setCurrentView('tickets');
              window.scrollTo(0, 0);
            }}
            onOpenHelp={() => setIsHelpModalOpen(true)}
            onOpenCourse={() => {
              setCurrentView('course');
              window.scrollTo(0, 0);
            }}
            hasMyTickets={myReservations.length > 0}
            currentLanguage={currentLanguage}
          />
        )}

        {/* VIEW 2: Pre-booking Screen */}
        {currentView === 'booking' && (
          <BookingView
            initialSpot={selectedBookingSpot}
            spots={spots}
            onBack={() => setCurrentView('home')}
            onBookingCompleted={handleBookingCompleted}
            currentLanguage={currentLanguage}
            currentTheme={activeTheme}
          />
        )}

        {/* VIEW 3: Digital Ticket (QR Code) Screen */}
        {currentView === 'tickets' && (
          <TicketView
            reservations={myReservations}
            onBack={() => setCurrentView('home')}
            onBookMore={() => handleGoToBooking()}
            onRefresh={() => {
              void refreshFirestoreReservations();
              void syncWithServer();
            }}
            currentLanguage={currentLanguage}
          />
        )}

        {/* VIEW 4: Admin / Staff Dashboard */}
        {currentView === 'admin' && (
          <AdminDashboard
            reservations={effectiveReservations}
            spots={spots}
            staffToken={staffToken}
            assignedSpotId={assignedSpotId}
            onAssignSpot={(id) => setAssignedSpotId(id)}
            onTokenUpdated={(newToken) => setStaffToken(newToken)}
            onOpenScanner={() => setIsQrScannerOpen(true)}
            onLogout={() => {
              setStaffToken(null);
              isStaffSessionRef.current = false;
              setCurrentView('home');
            }}
            onRefresh={() => {
              void refreshFirestoreReservations();
              void syncWithServer();
            }}
            currentLanguage={currentLanguage}
            firebaseUser={firebaseUser}
            isFirebaseAdmin={isFirebaseAdmin}
            firestoreSyncError={firestoreSyncError}
            onGoogleSignInRequest={async () => {
              await signInWithRealGoogle();
            }}
          />
        )}

        {/* VIEW 5: Model Course Auto-Suggestion Planner */}
        {currentView === 'course' && (
          <CoursePlanView
            spots={spots}
            onBack={() => setCurrentView('home')}
            onGoToBooking={handleGoToBooking}
            currentLanguage={currentLanguage}
            currentTheme={activeTheme}
            onSelectSpotDetail={(spotId) => {
              setCurrentView('home');
              setTimeout(() => {
                const el = document.getElementById(`spot-card-${spotId}`);
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  el.classList.add('ring-4', 'ring-amber-400');
                  setTimeout(() => el.classList.remove('ring-4', 'ring-amber-400'), 2000);
                }
              }, 150);
            }}
          />
        )}
      </main>

      {/* Floating Help Button for Quick Access */}
      <button
        id="btn-floating-help"
        onClick={() => setIsHelpModalOpen(true)}
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-300 hover:from-amber-400 hover:via-yellow-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs shadow-xl hover:shadow-2xl border-2 border-white ring-2 ring-amber-300/70 transition-all group hover:scale-105 cursor-pointer"
        title={av.footer.helpTitle}
        aria-label={av.footer.helpTitle}
      >
        <HelpCircle className="w-4 h-4 text-orange-700 group-hover:rotate-12 transition-transform" />
        <span className="hidden sm:inline">{av.footer.helpFull}</span>
        <span className="sm:hidden">{av.footer.helpShort}</span>
      </button>

      {/* Help Guide Modal */}
      <HelpGuideModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        onNavigateToBooking={() => handleGoToBooking()}
        onNavigateToTickets={() => setCurrentView('tickets')}
        currentLanguage={currentLanguage}
      />

      {/* Admin Login Modal */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        spots={spots}
        onSuccess={(token, loggedInSpotId) => {
          setIsAdminLoginOpen(false);
          setStaffToken(token);
          storageService.setStaffAssignedSpotId(loggedInSpotId);
          setAssignedSpotId(loggedInSpotId);
          void syncWithServer();
          setCurrentView('admin');
          window.scrollTo(0, 0);
        }}
        currentLanguage={currentLanguage}
      />

      {/* QR Code Scanner / Verification Modal */}
      <QrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        onScanSuccess={() => {
          void syncWithServer();
        }}
        reservations={effectiveReservations}
        spots={spots}
        staffToken={staffToken}
        assignedSpotId={assignedSpotId}
        currentLanguage={currentLanguage}
      />

      {/* Footer */}
      <footer
        className={`mt-16 py-8 border-t transition-colors ${
          activeTheme === 'night'
            ? 'border-slate-800 bg-slate-900/60 text-slate-400'
            : 'border-slate-200 bg-white/70 text-slate-500'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <img
              src={nichinanMascotIcon}
              alt={av.headerExtras.mascotAlt}
              className="w-7 h-7 rounded-lg object-cover border border-amber-300 shadow-2xs"
            />
            <span className={`font-bold ${activeTheme === 'night' ? 'text-slate-200' : 'text-slate-800'}`}>
              {t.appTitle}
            </span>
            <span className="font-bold text-amber-600 bg-amber-100/90 dark:bg-amber-950/60 dark:text-amber-300 px-2 py-0.5 rounded-md text-[11px] border border-amber-300/60 shadow-2xs">
              DAY＆NIGHT
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-2">
            <button
              onClick={() => setIsHelpModalOpen(true)}
              className={`hover:underline font-bold flex items-center gap-1 ${
                activeTheme === 'night' ? 'text-sky-400' : 'text-sky-700'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{av.footer.helpFull}</span>
            </button>
            <button
              onClick={() => setCurrentView('home')}
              className="hover:underline"
            >
              {av.footer.spots}
            </button>
            <button
              onClick={() => handleGoToBooking()}
              className="hover:underline"
            >
              {av.footer.booking}
            </button>
            <button
              onClick={() => setCurrentView('tickets')}
              className="hover:underline"
            >
              {av.footer.myTickets}
            </button>
            <button
              onClick={() => {
                if (isAdminLoggedIn) {
                  setCurrentView('admin');
                  window.scrollTo(0, 0);
                } else {
                  setIsAdminLoginOpen(true);
                }
              }}
              className={`font-bold hover:underline ${
                activeTheme === 'night' ? 'text-amber-300' : 'text-sky-600'
              }`}
            >
              {av.footer.admin}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
