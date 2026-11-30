import React, { useState, useRef, useEffect } from 'react';
import { TimeTheme } from '../types';
import { Language, UI_TRANSLATIONS, SUPPORTED_LANGUAGES } from '../i18n/translations';
import {
  Sun,
  Sunset,
  Moon,
  ShieldCheck,
  Ticket,
  Sparkles,
  Compass,
  Globe,
  Search,
  ChevronDown,
  Check,
  X,
} from 'lucide-react';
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
}) => {
  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const [isLangMenuOpen, setIsLangMenuOpen] = useState<boolean>(false);
  const [langSearchQuery, setLangSearchQuery] = useState<string>('');
  const langMenuRef = useRef<HTMLDivElement>(null);
  const langInputRef = useRef<HTMLInputElement>(null);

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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5">
        <div className="flex items-center justify-between gap-2">
          {/* Logo & Brand */}
          <button
            id="btn-nav-home"
            onClick={onGoHome}
            className="flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer"
          >
            <div className="w-11 h-11 rounded-2xl bg-white p-0.5 border-2 border-amber-300 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0 overflow-hidden ring-2 ring-orange-200/70">
              <img
                src={nichinanMascotIcon}
                alt="日南観光 ゆるキャラ にちなんちゃん"
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-base sm:text-lg font-black tracking-tight font-['M_PLUS_Rounded_1c'] ${
                    currentTheme === 'night' ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {t.brandTitle}
                </span>
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-black bg-gradient-to-r from-orange-500 to-amber-500 text-white tracking-wider shadow-2xs">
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

          {/* Right Action buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Language Switcher: Quick Buttons (ja/en/zh) + Searchable Other Languages */}
            <div ref={langMenuRef} className="relative">
              <div
                className="flex items-center gap-0.5 bg-white/90 backdrop-blur-xs p-1 rounded-full border border-amber-200 text-xs shadow-2xs"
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
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentLanguage === 'ja'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title="日本語に切り替え"
                >
                  日
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetLanguage('en');
                    setIsLangMenuOpen(false);
                  }}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentLanguage === 'en'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title="Switch to English"
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetLanguage('zh');
                    setIsLangMenuOpen(false);
                  }}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentLanguage === 'zh'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title="切换为中文"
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
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    activeExtraLang
                      ? 'bg-orange-500 text-white shadow-xs'
                      : isLangMenuOpen
                      ? 'bg-amber-100 text-amber-950'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                  title={t.langMoreBtn || '他言語を検索'}
                >
                  {activeExtraLang ? (
                    <>
                      <span>{activeExtraLang.flag}</span>
                      <span className="max-w-[68px] truncate">{activeExtraLang.shortLabel}</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-3 h-3 shrink-0" />
                      <span className="hidden sm:inline">{t.langMoreBtn || '他言語'}</span>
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
                  className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-amber-200 shadow-2xl z-50 overflow-hidden text-slate-900"
                  role="dialog"
                  aria-label="言語検索メニュー"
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
                        placeholder={t.langSearchPlaceholder || '言語を検索 (例: 韓国語, French...)'}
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
                          aria-label="検索をクリア"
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

            {/* Model Course Suggestion button */}
            <button
              id="btn-header-course"
              onClick={onOpenCourse}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-white hover:bg-amber-50 text-slate-800 text-xs font-bold border border-amber-200 transition-all shadow-2xs cursor-pointer"
              title={t.courseBadge}
            >
              <Compass className="w-3.5 h-3.5 text-orange-500" />
              <span className="hidden sm:inline">{t.navCourse}</span>
            </button>

            {/* Direct Booking button */}
            <button
              id="btn-header-booking"
              onClick={onGoToBooking}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-slate-950 text-xs font-black shadow-sm transition-all cursor-pointer"
            >
              <span>{t.navBooking}</span>
            </button>

            {/* My Ticket button if user has reservations */}
            <button
              id="btn-header-my-tickets"
              onClick={onOpenMyTickets}
              className="relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white hover:bg-amber-50 text-slate-800 text-xs font-bold border border-amber-200 transition-all shadow-2xs cursor-pointer"
              title={t.ticketSavedNotice}
            >
              <Ticket className="w-3.5 h-3.5 text-orange-500" />
              <span className="hidden md:inline">{t.navMyTickets}</span>
              {myTicketCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-orange-500 text-white font-bold text-[10px] flex items-center justify-center">
                  {myTicketCount}
                </span>
              )}
            </button>

            {/* Staff / Admin Login Button */}
            <button
              id="btn-header-admin-login"
              onClick={onOpenAdmin}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full bg-slate-800 hover:bg-slate-900 text-amber-200 text-xs font-semibold border border-slate-700 transition-all cursor-pointer"
              title={t.navAdmin}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden lg:inline">{t.navAdmin}</span>
            </button>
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

          <div className="flex items-center gap-1 bg-white/90 p-1 rounded-full border border-slate-200/90 text-[11px] shadow-2xs">
            <button
              onClick={() => onSetOverride(null)}
              className={`px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
                manualOverride === null
                  ? 'bg-slate-800 text-white font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.themeAuto}
            </button>

            <button
              onClick={() => onSetOverride('day')}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
                currentTheme === 'day' && manualOverride === 'day'
                  ? 'bg-sky-500 text-white font-bold shadow-xs'
                  : 'text-slate-600 hover:text-sky-800 hover:bg-sky-50'
              }`}
            >
              <Sun
                className={`w-3 h-3 ${
                  currentTheme === 'day' && manualOverride === 'day'
                    ? 'text-yellow-200'
                    : 'text-sky-500'
                }`}
              />
              <span>{t.themeDay}</span>
            </button>

            <button
              onClick={() => onSetOverride('sunset')}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
                currentTheme === 'sunset' && manualOverride === 'sunset'
                  ? 'bg-gradient-to-r from-orange-500 to-rose-600 text-white font-bold shadow-xs'
                  : 'text-slate-600 hover:text-orange-800 hover:bg-orange-50'
              }`}
            >
              <Sunset
                className={`w-3 h-3 ${
                  currentTheme === 'sunset' && manualOverride === 'sunset'
                    ? 'text-amber-100'
                    : 'text-orange-500'
                }`}
              />
              <span>{t.themeSunset}</span>
            </button>

            <button
              onClick={() => onSetOverride('night')}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
                currentTheme === 'night' && manualOverride === 'night'
                  ? 'bg-indigo-700 text-white font-bold shadow-xs'
                  : 'text-slate-600 hover:text-indigo-800 hover:bg-indigo-50'
              }`}
            >
              <Moon
                className={`w-3 h-3 ${
                  currentTheme === 'night' && manualOverride === 'night'
                    ? 'text-indigo-200'
                    : 'text-indigo-500'
                }`}
              />
              <span>{t.themeNight}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
