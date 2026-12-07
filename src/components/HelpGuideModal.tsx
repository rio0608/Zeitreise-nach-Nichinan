import React, { useState } from 'react';
import {
  HelpCircle,
  X,
  Sun,
  Moon,
  Sunset,
  Ticket,
  CalendarCheck,
  Compass,
  Sparkles,
} from 'lucide-react';
import { Language } from '../i18n/translations';
import { getAppViewT } from '../i18n/appViewTranslations';

interface HelpGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToBooking?: () => void;
  onNavigateToTickets?: () => void;
  currentLanguage?: Language;
}

const CARD_THEMES = [
  { bg: 'bg-sky-50/60 border-sky-100', badge: 'bg-sky-500' },
  { bg: 'bg-emerald-50/60 border-emerald-100', badge: 'bg-emerald-500' },
  { bg: 'bg-amber-50/60 border-amber-100', badge: 'bg-amber-500' },
  { bg: 'bg-indigo-50/60 border-indigo-100', badge: 'bg-indigo-500' },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({
  isOpen,
  onClose,
  onNavigateToBooking,
  onNavigateToTickets,
  currentLanguage = 'ja',
}) => {
  const [activeTab, setActiveTab] = useState<'basics' | 'booking' | 'daynight' | 'faq'>('basics');

  if (!isOpen) return null;

  const av = getAppViewT(currentLanguage);
  const h = av.help;

  return (
    <div
      id="modal-help-guide"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white text-slate-900 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-sky-600 via-teal-600 to-emerald-600 text-white p-5 sm:p-6 shrink-0 relative">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-inner text-amber-300">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded text-white">
                  {h.badge}
                </span>
                <h3 className="text-lg sm:text-xl font-black mt-0.5 tracking-tight font-['M_PLUS_Rounded_1c']">
                  {h.title}
                </h3>
              </div>
            </div>
            <button
              id="btn-close-help-modal"
              onClick={onClose}
              className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
              aria-label={av.common.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-sky-100 mt-2 font-medium">{h.subtitle}</p>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 mt-4">
            <button
              onClick={() => setActiveTab('basics')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'basics'
                  ? 'bg-white text-sky-800 shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>{h.tabBasics}</span>
            </button>

            <button
              onClick={() => setActiveTab('daynight')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'daynight'
                  ? 'bg-white text-sky-800 shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{h.tabDayNight}</span>
            </button>

            <button
              onClick={() => setActiveTab('booking')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'booking'
                  ? 'bg-white text-sky-800 shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Ticket className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{h.tabBooking}</span>
            </button>

            <button
              onClick={() => setActiveTab('faq')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'faq'
                  ? 'bg-white text-sky-800 shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <span>{h.tabFaq}</span>
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 min-h-0 p-5 sm:p-6 overflow-y-auto space-y-6 text-slate-700 text-sm">
          {/* TAB 1: Basics */}
          {activeTab === 'basics' && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-sky-500 pl-3">
                <h4 className="font-bold text-slate-900 text-base">{h.basicsHeading}</h4>
                <p className="text-xs text-slate-500 mt-0.5">{h.basicsSub}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {h.basicsCards.map((card, idx) => {
                  const style = CARD_THEMES[idx % CARD_THEMES.length];
                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border flex items-start gap-3 ${style.bg}`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl ${style.badge} text-white flex items-center justify-center shrink-0 text-xs font-black`}
                      >
                        {idx + 1}
                      </div>
                      <div>
                        <h5 className="font-bold text-slate-800 text-xs sm:text-sm">
                          {card.title}
                        </h5>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{card.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: Day/Sunset/Night */}
          {activeTab === 'daynight' && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-amber-500 pl-3">
                <h4 className="font-bold text-slate-900 text-base">{h.dayNightHeading}</h4>
                <p className="text-xs text-slate-500 mt-0.5">{h.dayNightSub}</p>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50 border border-sky-200 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Sun className="w-6 h-6 text-amber-200" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <h5 className="font-bold text-slate-900 text-sm">{h.modeDayTitle}</h5>
                      <span className="text-[10px] bg-sky-100 text-sky-800 px-2 py-0.5 rounded font-bold">
                        {h.modeDayTime}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{h.modeDayDesc}</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Sunset className="w-6 h-6 text-amber-200" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <h5 className="font-bold text-slate-900 text-sm">{h.modeSunsetTitle}</h5>
                      <span className="text-[10px] bg-orange-100 text-orange-800 px-2 py-0.5 rounded font-bold">
                        {h.modeSunsetTime}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{h.modeSunsetDesc}</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white border border-indigo-900 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Moon className="w-6 h-6 text-amber-300" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <h5 className="font-bold text-white text-sm">{h.modeNightTitle}</h5>
                      <span className="text-[10px] bg-indigo-800 text-indigo-200 px-2 py-0.5 rounded font-bold">
                        {h.modeNightTime}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5">{h.modeNightDesc}</p>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-100 rounded-xl text-xs text-slate-600">
                💡 <strong>{h.dayNightTipLabel}</strong> {h.dayNightTipBody}
              </div>
            </div>
          )}

          {/* TAB 3: Booking & QR Tickets */}
          {activeTab === 'booking' && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-l-4 border-teal-500 pl-3">
                <h4 className="font-bold text-slate-900 text-base">{h.bookingHeading}</h4>
                <p className="text-xs text-slate-500 mt-0.5">{h.bookingSub}</p>
              </div>

              {/* Step by Step Flow */}
              <div className="space-y-3 relative before:absolute before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 pl-8">
                {h.bookingSteps.map((stepItem, idx) => (
                  <div key={idx} className="relative">
                    <div className="absolute -left-8 top-0.5 w-6 h-6 rounded-full bg-teal-600 text-white font-bold text-xs flex items-center justify-center">
                      {idx + 1}
                    </div>
                    <h5 className="font-bold text-slate-900 text-xs sm:text-sm">
                      {stepItem.title}
                    </h5>
                    <p className="text-xs text-slate-600 mt-0.5">{stepItem.desc}</p>
                  </div>
                ))}
              </div>

              {/* Action shortcuts */}
              <div className="flex flex-wrap gap-2 pt-2">
                {onNavigateToBooking && (
                  <button
                    onClick={() => {
                      onClose();
                      onNavigateToBooking();
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <CalendarCheck className="w-4 h-4" />
                    <span>{h.openBookingBtn}</span>
                  </button>
                )}
                {onNavigateToTickets && (
                  <button
                    onClick={() => {
                      onClose();
                      onNavigateToTickets();
                    }}
                    className="px-4 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Ticket className="w-4 h-4" />
                    <span>{h.openTicketsBtn}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: FAQ */}
          {activeTab === 'faq' && (
            <div className="space-y-3.5 animate-fade-in text-xs">
              <div className="border-l-4 border-indigo-500 pl-3">
                <h4 className="font-bold text-slate-900 text-sm">{h.faqHeading}</h4>
                <p className="text-slate-500 mt-0.5">{h.faqSub}</p>
              </div>

              {h.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1"
                >
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span className="text-sky-600 font-black">Q.</span>
                    <span>{faq.q}</span>
                  </div>
                  <p className="text-slate-600 pl-4 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="py-3 px-5 bg-slate-50 border-t border-slate-100 flex items-center justify-center shrink-0">
          <div className="text-[11px] text-slate-500 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>{h.footerText}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

