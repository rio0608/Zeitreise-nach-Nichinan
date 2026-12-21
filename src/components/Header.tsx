import React, { useState, useRef, useEffect } from 'react';
import { TimeTheme, GoogleUser } from '../types';
import { Language, UI_TRANSLATIONS, SUPPORTED_LANGUAGES } from '../i18n/translations';
import { getAppViewT } from '../i18n/appViewTranslations';
import {
  ShieldCheck,
  Ticket,
  Sparkles,
  Compass,
  Globe,
  Search,
  ChevronDown,
  Check,
  X,
  LogOut,
  Camera,
  RotateCcw,
} from 'lucide-react';
import { AccountAvatar } from './AccountAvatar';
import { resizeImageFileToAvatarDataUrl, saveAccountProfile } from '../utils/accountAvatar';
import nichinanMascotIcon from '../assets/images/nichinan_yuruchara_icon_1794187068875.jpg';

interface HeaderProps {
  currentTheme: TimeTheme;
  manualOverride: TimeTheme | null;
  onSetOverride: (theme: TimeTheme | null) => void;
  onOpenAdmin: () => void;
  onOpenMyTickets: () => void;
  onOpenHelp?: () => void;
  onOpenCourse: () => void;
  myTicketCount: number;
  onGoHome: () => void;
  onGoToBooking: () => void;
  currentLanguage: Language;
  onSetLanguage: (lang: Language) => void;
  currentUser?: GoogleUser | null;
  onLogout?: () => void;
  onUpdateUser?: (user: GoogleUser) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTheme,
  manualOverride,
  onSetOverride,
  onOpenAdmin,
  onOpenMyTickets,
  onOpenCourse,
  myTicketCount,
  onGoHome,
  onGoToBooking,
  currentLanguage,
  onSetLanguage,
  currentUser,
  onLogout,
  onUpdateUser,
}) => {
  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState<boolean>(false);
  const [langSearchQuery, setLangSearchQuery] = useState<string>('');
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState<boolean>(false);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const langInputRef = useRef<HTMLInputElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountFileInputRef = useRef<HTMLInputElement>(null);

  const isPrimaryLang =
    currentLanguage === 'ja' || currentLanguage === 'en' || currentLanguage === 'zh';
  const activeExtraLang = !isPrimaryLang
    ? SUPPORTED_LANGUAGES.find((l) => l.code === currentLanguage)
    : null;

  // Filter languages by search query (matches native name, Japanese name, English name, code, keywords)
  const filteredLanguages = SUPPORTED_LANGUAGES.filter((lang) => {
    const q = langSearchQuery.trim().toLowerCase();
    if (!q) return !lang.isPrimaryButton;
    return (
      lang.nativeName.toLowerCase().includes(q) ||
      lang.japaneseName.toLowerCase().includes(q) ||
      lang.englishName.toLowerCase().includes(q) ||
      lang.code.toLowerCase().includes(q) ||
      lang.keywords.some((kw) => kw.toLowerCase().includes(q))
    );
  });

  // Close dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!isLangMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLangMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    setTimeout(() => langInputRef.current?.focus(), 20);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLangMenuOpen]);

  useEffect(() => {
    if (!isAccountMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAccountMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen]);

  const handleHeaderAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentUser || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await resizeImageFileToAvatarDataUrl(file, 128);
      const updatedUser: GoogleUser = { ...currentUser, photoURL: dataUrl };
      if (!currentUser.isStaff) {
        saveAccountProfile({
          name: updatedUser.name,
          email: updatedUser.email,
          photoURL: dataUrl,
        });
      }
      onUpdateUser?.(updatedUser);
    } catch {}
  };

  const handleResetAvatar = () => {
    if (!currentUser) return;
    const updatedUser: GoogleUser = { ...currentUser, photoURL: '' };
    if (!currentUser.isStaff) {
      saveAccountProfile({
        name: updatedUser.name,
        email: updatedUser.email,
        photoURL: '',
      });
    }
    onUpdateUser?.(updatedUser);
  };

  return (
    <header
      id="app-header"
      className={`sticky top-0 z-40 w-full border-b shadow-sm transition-colors duration-500 ${
        currentTheme === 'night'
          ? 'bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-indigo-800'
          : currentTheme === 'sunset'
          ? 'bg-gradient-to-r from-orange-300 via-rose-200 to-amber-300 text-slate-950 border-orange-400'
          : 'bg-gradient-to-r from-sky-100 via-cyan-50 to-amber-100 text-slate-900 border-sky-200'
      }`}
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Logo & Brand */}
          <button
            id="btn-nav-home"
            onClick={onGoHome}
            className="flex items-center gap-2 sm:gap-2.5 text-left group focus:outline-none cursor-pointer min-w-0 flex-1 lg:flex-initial"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-white p-0.5 border-2 border-amber-300 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0 overflow-hidden ring-2 ring-orange-200/70">
              <img
                src={nichinanMascotIcon}
                alt={av.headerExtras.mascotAlt}
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                <span
                  className={`text-sm sm:text-lg font-black tracking-tight font-['M_PLUS_Rounded_1c'] ${
                    currentTheme === 'night' ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {t.brandTitle}
                </span>
                <span className="inline-block px-1 sm:px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-black bg-gradient-to-r from-orange-500 to-amber-500 text-white tracking-wider shadow-2xs">
                  {t.brandSub}
                </span>
              </div>
              <p
                className={`text-[10px] font-medium tracking-wider line-clamp-1 ${
                  currentTheme === 'night'
                    ? 'text-indigo-200'
                    : currentTheme === 'sunset'
                    ? 'text-orange-950/85'
                    : 'text-sky-900/80'
                }`}
              >
                {t.brandTagline}
              </p>
            </div>
          </button>

          {/* Right Action Controls: splits cleanly into Top-Right Lang + Full-Width Nav Grid on Mobile */}
          <div className="contents lg:flex lg:items-center lg:gap-2">
            {/* Language Switcher: Quick Buttons (ja/en/zh) + Searchable Other Languages */}
            <div ref={langMenuRef} className="relative shrink-0 ml-auto lg:ml-0">
              <div
                className="flex items-center gap-0.5 bg-white/90 backdrop-blur-xs p-0.5 sm:p-1 rounded-full border border-amber-200 text-xs shadow-2xs"
                role="group"
                aria-label={t.langLabel}
              >
                <Globe className="w-3.5 h-3.5 text-orange-500 ml-1 mr-0.5 shrink-0 hidden sm:inline" />
                <button
                  type="button"
                  onClick={() => {
                    onSetLanguage('ja');
                    setIsLangMenuOpen(false);
                  }}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentLanguage === 'ja'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title={av.headerExtras.langJaTitle}
                >
                  日
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetLanguage('en');
                    setIsLangMenuOpen(false);
                  }}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentLanguage === 'en'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title={av.headerExtras.langEnTitle}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetLanguage('zh');
                    setIsLangMenuOpen(false);
                  }}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentLanguage === 'zh'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title={av.headerExtras.langZhTitle}
                >
                  中文
                </button>

                {/* Divider */}
                <span className="h-3.5 w-px bg-amber-200 mx-0.5" aria-hidden="true" />

                {/* Search Other Languages Button */}
                <button
                  id="btn-lang-search"
                  type="button"
                  onClick={() => setIsLangMenuOpen((prev) => !prev)}
                  aria-expanded={isLangMenuOpen}
                  aria-haspopup="listbox"
                  className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    activeExtraLang
                      ? 'bg-orange-500 text-white shadow-xs'
                      : isLangMenuOpen
                      ? 'bg-amber-100 text-amber-950'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title={av.headerExtras.langSearchTitle}
                >
                  {activeExtraLang ? (
                    <>
                      <span>{activeExtraLang.flag}</span>
                      <span className="max-w-[56px] sm:max-w-[68px] truncate">{activeExtraLang.shortLabel}</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-3 h-3 shrink-0" />
                      <span className="hidden sm:inline">{t.langMoreBtn || av.headerExtras.langSearchTitle}</span>
                    </>
                  )}
                  <ChevronDown
                    className={`w-3 h-3 shrink-0 transition-transform ${
                      isLangMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Searchable Language Dropdown Popover */}
              {isLangMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white border border-amber-200 shadow-2xl z-50 overflow-hidden text-slate-900"
                  role="dialog"
                  aria-label={av.headerExtras.langMenuAria}
                >
                  {/* Search Input Header */}
                  <div className="p-2.5 bg-amber-50/80 border-b border-amber-200/80">
                    <div className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-orange-500 absolute left-2.5 pointer-events-none" />
                      <input
                        ref={langInputRef}
                        id="input-lang-search"
                        type="text"
                        value={langSearchQuery}
                        onChange={(e) => setLangSearchQuery(e.target.value)}
                        placeholder={t.langSearchPlaceholder}
                        className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white border border-amber-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-400"
                      />
                      {langSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setLangSearchQuery('');
                            langInputRef.current?.focus();
                          }}
                          className="absolute right-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          aria-label={av.headerExtras.clearSearchAria}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Filtered Language Options List */}
                  <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5" role="listbox">
                    {filteredLanguages.length > 0 ? (
                      filteredLanguages.map((lang) => {
                        const isSelected = currentLanguage === lang.code;
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              onSetLanguage(lang.code);
                              setIsLangMenuOpen(false);
                              setLangSearchQuery('');
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-100 text-amber-950 font-bold'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-base leading-none shrink-0">{lang.flag}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  {lang.nativeName}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {lang.japaneseName} · {lang.englishName}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-orange-600 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <div className="py-6 px-4 text-center text-xs text-slate-500">
                        {t.langNotFound || '該当する言語が見つかりません'}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Action Navigation Buttons: fully visible on mobile and desktop */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full lg:w-auto">
              {/* Model Course Suggestion button */}
              <button
                id="btn-header-course"
                onClick={onOpenCourse}
                className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white hover:bg-amber-50 text-slate-800 text-xs font-bold border border-amber-200 transition-all shadow-2xs cursor-pointer whitespace-nowrap"
                title={t.courseBadge}
              >
                <Compass className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span className="truncate">{t.navCourse}</span>
              </button>

              {/* Direct Booking button */}
              <button
                id="btn-header-booking"
                onClick={onGoToBooking}
                className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-slate-950 text-xs font-black shadow-sm transition-all cursor-pointer whitespace-nowrap"
              >
                <span className="truncate">{t.navBooking}</span>
              </button>

              {/* My Ticket button if user has reservations */}
              <button
                id="btn-header-my-tickets"
                onClick={onOpenMyTickets}
                className="relative flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white hover:bg-amber-50 text-slate-800 text-xs font-bold border border-amber-200 transition-all shadow-2xs cursor-pointer whitespace-nowrap"
                title={t.ticketSavedNotice}
              >
                <Ticket className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span className="truncate">{t.navMyTickets}</span>
                {myTicketCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-orange-500 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                    {myTicketCount}
                  </span>
                )}
              </button>



              {/* Logged in Account Profile Badge & Popover */}
              {currentUser && (
                <div ref={accountMenuRef} className="relative flex items-center gap-1">
                  <button
                    id="btn-header-account"
                    type="button"
                    onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                    aria-expanded={isAccountMenuOpen}
                    aria-haspopup="menu"
                    className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full bg-white/95 hover:bg-amber-50 border border-amber-300 text-xs text-slate-800 shadow-2xs cursor-pointer transition-colors"
                    title={`${currentUser.name} (${currentUser.email})`}
                  >
                    <AccountAvatar
                      name={currentUser.name}
                      email={currentUser.email}
                      photoURL={currentUser.photoURL}
                      isStaff={currentUser.isStaff}
                      className="w-5 h-5"
                    />
                    <span className="font-bold truncate max-w-[90px] sm:max-w-[120px]">{currentUser.name}</span>
                    <ChevronDown
                      className={`w-3 h-3 text-slate-500 shrink-0 transition-transform ${
                        isAccountMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isAccountMenuOpen && (
                    <div
                      className="absolute right-0 top-full mt-2 w-68 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white border border-amber-200 shadow-2xl z-50 p-3.5 text-slate-900 space-y-3"
                      role="menu"
                    >
                      <div className="flex items-center gap-3 pb-3 border-b border-amber-100">
                        <div className="relative shrink-0">
                          <AccountAvatar
                            name={currentUser.name}
                            email={currentUser.email}
                            photoURL={currentUser.photoURL}
                            isStaff={currentUser.isStaff}
                            className="w-11 h-11 ring-2 ring-amber-200"
                          />
                          {!currentUser.isStaff && !currentUser.photoURL?.startsWith('https://') && (
                            <button
                              type="button"
                              onClick={() => accountFileInputRef.current?.click()}
                              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white border-2 border-white flex items-center justify-center shadow-xs cursor-pointer"
                              title="アイコンを変更"
                              aria-label="アイコンを変更"
                            >
                              <Camera className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-black text-slate-900 truncate">
                            {currentUser.name}
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 truncate">
                            {currentUser.email}
                          </div>
                          {!currentUser.isStaff && (
                            <div className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                              <Check className="w-2.5 h-2.5" />
                              <span>Google認証済み</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {!currentUser.isStaff && !currentUser.photoURL?.startsWith('https://') && (
                        <div className="space-y-1.5">
                          <input
                            ref={accountFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleHeaderAvatarUpload}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => accountFileInputRef.current?.click()}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold cursor-pointer transition-colors"
                          >
                            <Camera className="w-3.5 h-3.5 text-orange-600" />
                            <span>アカウントアイコンを変更</span>
                          </button>
                          {currentUser.photoURL && (
                            <button
                              type="button"
                              onClick={handleResetAvatar}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                              <span>イニシャルアイコンに戻す</span>
                            </button>
                          )}
                        </div>
                      )}

                      {onLogout && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsAccountMenuOpen(false);
                            onLogout();
                          }}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-800 text-xs font-bold cursor-pointer transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>ログアウト</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Time-linked Theme Switcher Bar */}
        <div
          className={`mt-2 pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${
            currentTheme === 'night'
              ? 'border-indigo-800/80'
              : currentTheme === 'sunset'
              ? 'border-orange-400/70'
              : 'border-sky-200/90'
          }`}
        >
          <div
            className={`flex items-center gap-2 text-[11px] ${
              currentTheme === 'night' ? 'text-indigo-200' : 'text-slate-700'
            }`}
          >
            <Sparkles
              className={`w-3 h-3 shrink-0 ${
                currentTheme === 'night'
                  ? 'text-indigo-300'
                  : currentTheme === 'sunset'
                  ? 'text-rose-600'
                  : 'text-sky-600'
              }`}
            />
            <span className="line-clamp-1">
              {t.themeLabel}{' '}
              <strong
                className={`font-bold ${
                  currentTheme === 'night' ? 'text-white' : 'text-slate-950'
                }`}
              >
                {currentTheme === 'day'
                  ? t.themeDayDesc
                  : currentTheme === 'sunset'
                  ? t.themeSunsetDesc
                  : t.themeNightDesc}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
