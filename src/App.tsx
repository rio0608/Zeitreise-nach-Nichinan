/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { TimeTheme, OperationInfo, Reservation, NichinanSpot, GoogleUser } from './types';
import { storageService } from './services/storageService';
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

  const [currentUser, setCurrentUser] = useState<GoogleUser | null>(() => {
    try {
      const saved = localStorage.getItem('nichinan_google_user');
      if (saved) {
        const parsed = JSON.parse(saved) as GoogleUser;
        const cleaned = sanitizeUserAvatar(parsed);
        if (cleaned.photoURL !== parsed.photoURL) {
          localStorage.setItem('nichinan_google_user', JSON.stringify(cleaned));
        }
        return cleaned;
      }
    } catch {}
    return null;
  });

  const handleLoginSuccess = (user: GoogleUser) => {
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

  const handleLogout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem('nichinan_google_user');
    } catch {}
  };

  // Help guide modal state
  const [isHelpModalOpen, setIsHelpModalOpen] = useState<boolean>(false);

  // Staff authentication modals (in-memory Bearer token only)
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState<boolean>(false);
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const isAdminLoggedIn = Boolean(staffToken);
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
    try {
      const res = await fetch('/api/reservations');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.reservations)) {
          setReservations(data.reservations);
          try {
            localStorage.setItem('nichinan_trip_reservations_v3', JSON.stringify(data.reservations));
          } catch {}
        }
      }
    } catch {}

    if (staffToken) {
      const res = await storageService.fetchStaffReservationsFromServer(staffToken);
      if (res.unauthorized) {
        setStaffToken(null);
        setCurrentView((prev) => (prev === 'admin' ? 'home' : prev));
        return;
      }
      if (res.ok && Array.isArray(res.reservations) && res.reservations.length > 0) {
        setReservations(res.reservations);
      }
    }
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

  // Ensure Admin view always opens at the very top of the page
  useEffect(() => {
    if (currentView === 'admin') {
      window.scrollTo(0, 0);
    }
  }, [currentView]);

  // Filter user's own active (unredeemed) tickets so QR-scanned / checked-in tickets are hidden from My Tickets
  const myReservations = reservations.filter(
    (r) => myReservationIds.includes(r.id) && r.status === 'valid'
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
    reloadData();
    setCurrentView('tickets');
  };

  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);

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
              void syncWithServer();
            }}
            currentLanguage={currentLanguage}
          />
        )}

        {/* VIEW 4: Admin / Staff Dashboard */}
        {currentView === 'admin' && (
          <AdminDashboard
            reservations={reservations}
            spots={spots}
            staffToken={staffToken}
            assignedSpotId={assignedSpotId}
            onAssignSpot={(id) => setAssignedSpotId(id)}
            onTokenUpdated={(newToken) => setStaffToken(newToken)}
            onOpenScanner={() => setIsQrScannerOpen(true)}
            onLogout={() => {
              setStaffToken(null);
              setCurrentView('home');
            }}
            onRefresh={() => {
              void syncWithServer();
            }}
            currentLanguage={currentLanguage}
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
        reservations={reservations}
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
