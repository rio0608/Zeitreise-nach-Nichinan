import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { TimeTheme, ScenicSlide } from '../types';
import { nichinanDaytimeSlides } from '../data/initialData';
import { Language, UI_TRANSLATIONS, getSpotTranslation } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';
import {
  Sun,
  Sunset,
  Moon,
  ChevronLeft,
  ChevronRight,
  MapPin,
  CalendarCheck,
  Camera,
} from 'lucide-react';

interface NichinanScenicVisualProps {
  theme: TimeTheme;
  weatherCondition: string;
  sunsetTime: string;
  onSelectSpot?: (spotId: string) => void;
  onBookSpot?: (spotId: string) => void;
  currentLanguage?: Language;
}

export const NichinanScenicVisual: React.FC<NichinanScenicVisualProps> = ({
  theme,
  weatherCondition,
  sunsetTime,
  onSelectSpot,
  onBookSpot,
  currentLanguage = 'ja',
}) => {
  const allSlides = nichinanDaytimeSlides;
  const [slideCategoryFilter, setSlideCategoryFilter] = useState<'all' | 'day' | 'sunset' | 'night'>('all');

  // Filter slides according to category tab
  const slides = useMemo(() => {
    if (slideCategoryFilter === 'day') {
      return allSlides.filter((s) =>
        ['slide-sunmesse', 'slide-udo', 'slide-obi', 'slide-coast', 'slide-michi-nango', 'slide-inohae', 'slide-horikawa', 'slide-carp-road', 'slide-carp-station', 'slide-katsuo', 'slide-hinata-no-yado'].includes(s.id)
      );
    }
    if (slideCategoryFilter === 'sunset') {
      return allSlides.filter((s) =>
        ['slide-sunmesse', 'slide-udo', 'slide-coast', 'slide-michi-nango', 'slide-obi', 'slide-horikawa', 'slide-carp-road', 'slide-carp-station', 'slide-aburatsu-bar', 'slide-nango-onsen', 'slide-hinata-no-yado'].includes(s.id)
      );
    }
    if (slideCategoryFilter === 'night') {
      return allSlides.filter((s) =>
        ['slide-aburatsu-bar', 'slide-nango-onsen', 'slide-stargazing', 'slide-obi', 'slide-horikawa', 'slide-carp-station', 'slide-hinata-no-yado'].includes(s.id)
      );
    }
    return allSlides;
  }, [allSlides, slideCategoryFilter]);

  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);

  // Reset slide index when category filter changes
  useEffect(() => {
    setCurrentSlideIndex(0);
  }, [slideCategoryFilter]);

  // Auto-play interval timer
  useEffect(() => {
    if (isHovered) return;

    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [isHovered, slides.length]);

  // Navigation handlers
  const handlePrevSlide = useCallback(() => {
    setCurrentSlideIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const handleNextSlide = useCallback(() => {
    setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  // Touch swipe support
  const touchStartX = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;

    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        handleNextSlide();
      } else {
        handlePrevSlide();
      }
    }
    touchStartX.current = null;
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      handlePrevSlide();
    } else if (e.key === 'ArrowRight') {
      handleNextSlide();
    }
  };

  const currentSlide: ScenicSlide = slides[currentSlideIndex] || slides[0];
  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);
  const slideTrans =
    currentLanguage !== 'ja' && currentSlide
      ? getSpotTranslation(currentSlide.spotId, currentLanguage)
      : null;
  const slideTitle = slideTrans?.name || currentSlide?.title || '';
  const slideSubTitle = slideTrans?.slideSubTitle || currentSlide?.subTitle || '';
  const slideTag = slideTrans?.slideTag || currentSlide?.tag || '';
  const slideArea = slideTrans?.area || currentSlide?.area || '';
  const slideHighlight = slideTrans?.daytimeHighlight || currentSlide?.highlight || '';

  return (
    <div
      className={`relative w-full rounded-3xl overflow-hidden shadow-2xl transition-all duration-700 select-none bg-slate-900 border-2 ${
        theme === 'sunset'
          ? 'border-orange-400/80 ring-2 ring-orange-400/30'
          : theme === 'night'
          ? 'border-indigo-500/60'
          : 'border-sky-300/70'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      aria-label={av.slider.ariaLabel}
    >
      {/* =========================================================================
          REAL PHOTOGRAPHIC SLIDER
         ========================================================================= */}
      <div
        className="relative w-full overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Photo Stage */}
        <div className="relative h-56 sm:h-96 md:h-[420px] w-full overflow-hidden">
          {/* Photos Slides Stack with Crossfade */}
          {slides.map((slide, idx) => {
            const isActive = idx === currentSlideIndex;
            const itemTrans =
              currentLanguage !== 'ja'
                ? getSpotTranslation(slide.spotId, currentLanguage)
                : null;
            const itemAlt = `${itemTrans?.name || slide.title} - ${itemTrans?.slideSubTitle || slide.subTitle}`;
            return (
              <div
                key={slide.id}
                className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                  isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
                aria-hidden={!isActive}
              >
                <img
                  src={slide.imageUrl}
                  alt={itemAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[center_35%] transition-opacity duration-700 ease-out"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.style.display = 'none';
                    if (target.parentElement) {
                      target.parentElement.classList.add(
                        'bg-gradient-to-br',
                        'from-sky-700',
                        'via-teal-800',
                        'to-slate-900'
                      );
                    }
                  }}
                />

                {/* Bottom scrim for desktop text legibility while keeping the photo bright and clear */}
                <div className="hidden sm:block absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent pointer-events-none" />
              </div>
            );
          })}

          {/* Top Header Bar inside Visual */}
          <div className="absolute top-3 inset-x-3 sm:top-5 sm:inset-x-6 z-20 flex items-center justify-between gap-2 pointer-events-none">
            {/* Mode & Theme Badge + Filter Chips */}
            <div className="flex items-center gap-2 flex-wrap pointer-events-auto">
              <div
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full backdrop-blur-md border text-white text-[10px] sm:text-xs font-bold shadow-lg ${
                  theme === 'day'
                    ? 'bg-sky-900/80 border-sky-300/50'
                    : theme === 'sunset'
                    ? 'bg-gradient-to-r from-orange-700/90 to-rose-700/90 border-orange-300/60'
                    : 'bg-indigo-950/85 border-indigo-400/50'
                }`}
              >
                {theme === 'day' ? (
                  <>
                    <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-yellow-300 shrink-0" />
                    <span>{av.slider.dayBadge}</span>
                  </>
                ) : theme === 'sunset' ? (
                  <>
                    <Sunset className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-200 shrink-0" />
                    <span>{fmt(av.slider.sunsetBadgePrefix, { sunsetTime })}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-300 shrink-0" />
                    <span>{av.slider.nightBadge}</span>
                  </>
                )}
              </div>

              {/* Slide Filter Pills: All | Day | Sunset | Night */}
              <div className="hidden sm:inline-flex items-center p-0.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white">
                <button
                  type="button"
                  onClick={() => setSlideCategoryFilter('all')}
                  className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                    slideCategoryFilter === 'all'
                      ? 'bg-white text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {fmt(av.slider.allCountLabel, { count: allSlides.length })}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideCategoryFilter('day')}
                  className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                    slideCategoryFilter === 'day'
                      ? 'bg-sky-500 text-white font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {av.slider.dayShort}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideCategoryFilter('sunset')}
                  className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                    slideCategoryFilter === 'sunset'
                      ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {av.slider.sunsetShort}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideCategoryFilter('night')}
                  className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                    slideCategoryFilter === 'night'
                      ? 'bg-indigo-600 text-white font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {av.slider.nightShort}
                </button>
              </div>
            </div>
          </div>

          {/* Left / Right Navigation Arrow Buttons (Always z-30, never covered by text!) */}
          <button
            id="btn-slider-prev"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrevSlide();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-md border border-white/30 transition-all hover:scale-105 active:scale-95 shadow-xl cursor-pointer"
            aria-label={av.slider.prevLabel}
            title={av.slider.prevLabel}
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <button
            id="btn-slider-next"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNextSlide();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-md border border-white/30 transition-all hover:scale-105 active:scale-95 shadow-xl cursor-pointer"
            aria-label={av.slider.nextLabel}
            title={av.slider.nextLabel}
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {/* Slide Counter Pill on Mobile Photo */}
          <span className="sm:hidden absolute bottom-2.5 right-3 z-20 text-[10px] font-bold text-white bg-black/60 backdrop-blur-xs px-2 py-0.5 rounded-full border border-white/20">
            {currentSlideIndex + 1} / {slides.length}
          </span>
        </div>

        {/* Spot Details & Quick Actions: clean dark panel below photo on mobile, overlaid bottom bar with side clearance on sm+ */}
        <div className="relative sm:absolute sm:bottom-0 sm:inset-x-0 z-20 bg-slate-950/95 sm:bg-transparent p-4 sm:px-16 sm:pb-4 sm:pt-8 border-t border-white/10 sm:border-t-0 flex flex-col justify-end">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            {/* Spot Information */}
            <div className="space-y-1 max-w-2xl text-left">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-amber-300 bg-amber-950/80 border border-amber-500/40 px-2 py-0.5 rounded-md backdrop-blur-xs">
                  {slideTag}
                </span>
                <span className="text-[11px] text-white/90 font-medium flex items-center gap-1 bg-white/10 sm:bg-black/40 px-2 py-0.5 rounded-md backdrop-blur-xs">
                  <MapPin className="w-3 h-3 text-sky-400" />
                  {slideArea}
                </span>
              </div>

              <h3 className="text-lg sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight drop-shadow-lg flex items-center gap-2" title={slideSubTitle}>
                <span>{slideTitle}</span>
              </h3>

              <p className="text-xs sm:text-sm text-slate-200 line-clamp-2 drop-shadow font-medium leading-relaxed">
                {slideHighlight}
              </p>
            </div>

            {/* Action Buttons for this spot */}
            <div className="flex flex-wrap items-center gap-2 shrink-0 pt-1 md:pt-0">
              {currentSlide.requiresReservation && onBookSpot ? (
                <button
                  type="button"
                  onClick={() => onBookSpot(currentSlide.spotId)}
                  className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-lg hover:shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <CalendarCheck className="w-3.5 h-3.5" />
                  <span>
                    {currentSlide.reservationType === 'group_only'
                      ? t.bookGroupTicket || t.bookTicket
                      : t.bookTicket}
                  </span>
                </button>
              ) : null}

              {onSelectSpot && (
                <button
                  type="button"
                  onClick={() => onSelectSpot(currentSlide.spotId)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold backdrop-blur-md border border-white/30 transition-all hover:scale-105 active:scale-95 shadow-md cursor-pointer"
                >
                  <span>{av.slider.detailsBtn}</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom Controls Row: Slide Pagination Dots */}
          <div className="mt-3 sm:mt-3.5 pt-2 border-t border-white/15 flex items-center justify-end gap-3">
            {/* Slide Thumbnail Dots (Interactive) */}
            <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto max-w-full">
              {slides.map((s, idx) => {
                const dotTrans =
                  currentLanguage !== 'ja'
                    ? getSpotTranslation(s.spotId, currentLanguage)
                    : null;
                const dotTitle = dotTrans?.name || s.title;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setCurrentSlideIndex(idx)}
                    className={`h-2 sm:h-2.5 rounded-full transition-all duration-300 shrink-0 cursor-pointer ${
                      idx === currentSlideIndex
                        ? 'w-6 sm:w-8 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                        : 'w-2 sm:w-2.5 bg-white/40 hover:bg-white/80'
                    }`}
                    title={`${idx + 1}: ${dotTitle}`}
                    aria-label={fmt(av.slider.slideAriaPrefix, { num: idx + 1, title: dotTitle })}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          INTERACTIVE THUMBNAIL BAR (ALL SPOTS QUICK JUMP)
         ========================================================================= */}
      <div className="bg-slate-950/95 border-t border-slate-800 px-4 py-2.5 sm:px-6">
        <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-bold shrink-0">
            <Camera className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{fmt(av.slider.allPhotosHeading, { count: slides.length })}</span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {slides.map((slide, idx) => {
              const isSelected = idx === currentSlideIndex;
              const thumbTrans =
                currentLanguage !== 'ja'
                  ? getSpotTranslation(slide.spotId, currentLanguage)
                  : null;
              const thumbTitle = thumbTrans?.name || slide.title;
              const thumbArea = thumbTrans?.area || slide.area;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => {
                    setCurrentSlideIndex(idx);
                  }}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all text-left shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-400/15 border-amber-400 text-white shadow-sm ring-1 ring-amber-400/50'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <img
                    src={slide.imageUrl}
                    alt={thumbTitle}
                    referrerPolicy="no-referrer"
                    className="w-8 h-6 sm:w-10 sm:h-7 object-cover rounded-md shrink-0 border border-white/10"
                  />
                  <div className="max-w-[120px] sm:max-w-[140px] truncate">
                    <p className="text-[11px] font-bold leading-tight truncate">{thumbTitle}</p>
                    <p className="text-[9px] text-slate-400 truncate">{thumbArea}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
