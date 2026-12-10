import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  NichinanSpot,
  ModelCourse,
  StartLocationId,
  TransportMode,
  TripDuration,
  TripPreference,
  TimeTheme,
  SpotOperatingStatus,
} from '../types';
import {
  getLocalizedPresets,
  getLocalizedCuratedCourses,
  generateSmartCourse,
  generateGoogleMapsRouteUrl,
  findNearestPreset,
  evaluateCourseWeatherSafety,
  WeatherConditionChoice,
} from '../services/coursePlannerService';
import { fetchSpotWeather, SpotWeatherData } from '../services/weatherService';
import { evaluateSpotOperatingStatus } from '../services/operatingStatusService';
import {
  MapPin,
  Navigation,
  Compass,
  Clock,
  Car,
  Bus,
  Bike,
  Sparkles,
  CalendarCheck,
  ExternalLink,
  ChevronRight,
  Copy,
  Check,
  Sun,
  CloudRain,
  Umbrella,
  AlertTriangle,
  ChevronLeft,
  Info,
} from 'lucide-react';

import { Language, getLocalizedSpot } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';
import { SpotWeatherWidget } from './SpotWeatherWidget';

interface CoursePlanViewProps {
  spots: NichinanSpot[];
  onBack: () => void;
  onGoToBooking: (spot?: NichinanSpot) => void;
  onSelectSpotDetail?: (spotId: string) => void;
  currentLanguage?: Language;
  currentTheme?: TimeTheme;
}

export const CoursePlanView: React.FC<CoursePlanViewProps> = ({
  spots,
  onBack,
  onGoToBooking,
  currentLanguage = 'ja',
  currentTheme = 'day',
}) => {
  const isNight = currentTheme === 'night';
  const av = getAppViewT(currentLanguage);
  const localizedPresets = getLocalizedPresets(currentLanguage);
  const localizedCuratedCourses = getLocalizedCuratedCourses(currentLanguage);

  // Generator Inputs
  const [startLocationId, setStartLocationId] = useState<StartLocationId>('miyazaki_airport');
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [gpsNotice, setGpsNotice] = useState<
    | { kind: 'notSupported' | 'acquiring' | 'denied' | 'failed' }
    | { kind: 'found'; presetId: StartLocationId; distanceKm: number }
    | null
  >(null);
  const [isGettingGps, setIsGettingGps] = useState<boolean>(false);

  const [duration, setDuration] = useState<TripDuration>('full_day');
  const [transport, setTransport] = useState<TransportMode>('car');
  const [preferences, setPreferences] = useState<TripPreference[]>(['scenic', 'gourmet']);
  const [weatherCondition, setWeatherCondition] = useState<WeatherConditionChoice>('auto');

  // Live weather & operating status state across spots
  const [weatherBySpot, setWeatherBySpot] = useState<Record<string, SpotWeatherData>>({});
  const [operatingStatusBySpot, setOperatingStatusBySpot] = useState<
    Record<string, SpotOperatingStatus>
  >({});
  const hasManualCourseSelectRef = useRef<boolean>(false);

  // Track which preset or custom config is active so switching language translates live
  const [selectedCuratedId, setSelectedCuratedId] = useState<string>(
    localizedCuratedCourses[0]?.id || 'course-nichinan-classic-1day'
  );
  const [generatedParams, setGeneratedParams] = useState<{
    startLocationId: StartLocationId;
    gpsCoords?: { latitude: number; longitude: number };
    duration: TripDuration;
    transport: TransportMode;
    preferences: TripPreference[];
    weatherCondition: WeatherConditionChoice;
  } | null>(null);

  // Fetch live weather & compute operating status for all spots
  useEffect(() => {
    let cancelled = false;
    const loadConditions = async () => {
      const entries = await Promise.all(
        spots.map(async (sp) => {
          const w = await fetchSpotWeather(sp.id, currentLanguage);
          const op = evaluateSpotOperatingStatus(sp.id, w, currentLanguage);
          return { id: sp.id, w, op };
        })
      );
      if (cancelled) return;
      const wMap: Record<string, SpotWeatherData> = {};
      const opMap: Record<string, SpotOperatingStatus> = {};
      for (const item of entries) {
        wMap[item.id] = item.w;
        opMap[item.id] = item.op;
      }
      setWeatherBySpot(wMap);
      setOperatingStatusBySpot(opMap);

      // If live weather in Nichinan is rainy/stormy and user hasn't picked a course yet, auto-prioritize rainy indoor course
      if (!hasManualCourseSelectRef.current) {
        const classicCourse = localizedCuratedCourses[0];
        if (classicCourse) {
          const safety = evaluateCourseWeatherSafety(
            classicCourse,
            wMap,
            opMap,
            'auto',
            currentLanguage,
            spots
          );
          if (safety.overallBadWeather) {
            setSelectedCuratedId('course-rainy-day-indoor');
          }
        }
      }
    };

    void loadConditions();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLanguage, spots]);

  const activeCourse: ModelCourse = useMemo(() => {
    if (selectedCuratedId) {
      return (
        localizedCuratedCourses.find((c) => c.id === selectedCuratedId) || localizedCuratedCourses[0]
      );
    }
    return generateSmartCourse({
      ...(generatedParams || {
        startLocationId,
        gpsCoords: startLocationId === 'current_gps' && gpsCoords ? gpsCoords : undefined,
        duration,
        transport,
        preferences,
        weatherCondition,
      }),
      lang: currentLanguage,
      weatherBySpot,
      operatingStatusBySpot,
      spots,
    });
  }, [
    selectedCuratedId,
    localizedCuratedCourses,
    generatedParams,
    startLocationId,
    gpsCoords,
    duration,
    transport,
    preferences,
    weatherCondition,
    currentLanguage,
    weatherBySpot,
    operatingStatusBySpot,
    spots,
  ]);

  const activeSafety = useMemo(
    () =>
      evaluateCourseWeatherSafety(
        activeCourse,
        weatherBySpot,
        operatingStatusBySpot,
        generatedParams?.weatherCondition ?? weatherCondition,
        currentLanguage,
        spots
      ),
    [
      activeCourse,
      weatherBySpot,
      operatingStatusBySpot,
      generatedParams?.weatherCondition,
      weatherCondition,
      currentLanguage,
      spots,
    ]
  );

  // Representative weather pill for quick status indicator
  const sampleCoastWeather =
    weatherBySpot['spot-sunmesse'] ||
    weatherBySpot['spot-udo-shrine'] ||
    Object.values(weatherBySpot)[0];

  // Copy notification state
  const [isCopied, setIsCopied] = useState<boolean>(false);

  // Ensure model course screen always opens at the very top
  useEffect(() => {
    window.scrollTo(0, 0);
    const rafId = requestAnimationFrame(() => {
      window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Toggle preference helper
  const handleTogglePreference = (pref: TripPreference) => {
    if (preferences.includes(pref)) {
      if (preferences.length > 1) {
        setPreferences(preferences.filter((p) => p !== pref));
      }
    } else {
      setPreferences([...preferences, pref]);
    }
  };

  // GPS Geolocation Handler
  const handleGetGpsLocation = () => {
    if (!navigator.geolocation) {
      setGpsNotice({ kind: 'notSupported' });
      return;
    }

    setIsGettingGps(true);
    setGpsNotice({ kind: 'acquiring' });

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setGpsCoords(coords);
        setStartLocationId('current_gps');

        const { preset, distanceKm } = findNearestPreset(
          coords.latitude,
          coords.longitude,
          currentLanguage
        );
        setGpsNotice({ kind: 'found', presetId: preset.id, distanceKm });
        setIsGettingGps(false);

        hasManualCourseSelectRef.current = true;
        setGeneratedParams({
          startLocationId: 'current_gps',
          gpsCoords: coords,
          duration,
          transport,
          preferences,
          weatherCondition,
        });
        setSelectedCuratedId('');
      },
      (err) => {
        setIsGettingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsNotice({ kind: 'denied' });
        } else {
          setGpsNotice({ kind: 'failed' });
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Generate Smart Course Button Handler
  const handleGenerateCourse = (overrideWeather?: WeatherConditionChoice) => {
    hasManualCourseSelectRef.current = true;
    const effectiveWeather = overrideWeather ?? weatherCondition;
    if (overrideWeather) {
      setWeatherCondition(overrideWeather);
    }
    setGeneratedParams({
      startLocationId,
      gpsCoords: startLocationId === 'current_gps' && gpsCoords ? gpsCoords : undefined,
      duration,
      transport,
      preferences,
      weatherCondition: effectiveWeather,
    });
    setSelectedCuratedId('');

    // Smooth scroll down to course result
    setTimeout(() => {
      document.getElementById('course-result-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSelectWeatherCondition = (nextWeather: WeatherConditionChoice) => {
    setWeatherCondition(nextWeather);
    setGeneratedParams((prev) =>
      prev ? { ...prev, weatherCondition: nextWeather } : prev
    );
  };

  // Select Curated Preset
  const handleSelectCuratedPreset = (course: ModelCourse) => {
    hasManualCourseSelectRef.current = true;
    setSelectedCuratedId(course.id);
    setGeneratedParams(null);
  };

  // Copy Itinerary Text
  const handleCopyItinerary = () => {
    const lines = [
      fmt(av.course.copyTemplate.header, { title: activeCourse.title }),
      fmt(av.course.copyTemplate.summary, {
        hours: activeCourse.estimatedTotalHours,
        km: activeCourse.totalDistanceKm,
        transport: activeCourse.recommendedTransport,
      }),
      fmt(av.course.copyTemplate.overview, { catchphrase: activeCourse.catchphrase }),
      '',
      av.course.copyTemplate.scheduleTitle,
      ...activeCourse.steps.map((step, idx) => {
        const rawSpot = spots.find((spot) => spot.id === step.spotId);
        const s = rawSpot ? getLocalizedSpot(rawSpot, currentLanguage) : null;
        return `${idx + 1}. [${step.timeSlot}] ${s?.name || step.spotId} (${s?.area || ''})\n   - ${step.activityNote}\n   - ${step.transferNoteBefore || ''}`;
      }),
      '',
      `${av.course.copyTemplate.mapUrlLabel} ${generateGoogleMapsRouteUrl(
        activeCourse.startLocationName,
        activeCourse.steps.map((s) => s.spotId)
      )}`,
      av.course.copyTemplate.hashtags,
    ];

    navigator.clipboard.writeText(lines.join('\n'));
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  // Spot lookup helper
  const getSpot = (spotId: string) => spots.find((s) => s.id === spotId);

  const gpsStatusText = !gpsNotice
    ? ''
    : gpsNotice.kind === 'notSupported'
    ? av.course.gpsNotSupported
    : gpsNotice.kind === 'acquiring'
    ? av.course.gpsAcquiring
    : gpsNotice.kind === 'denied'
    ? av.course.gpsDenied
    : gpsNotice.kind === 'failed'
    ? av.course.gpsFailed
    : fmt(av.course.gpsFound, {
        label:
          localizedPresets.find((p) => p.id === gpsNotice.presetId)?.shortLabel ||
          localizedPresets[0].shortLabel,
        dist: gpsNotice.distanceKm,
      });

  return (
    <div className="space-y-6 pb-20">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          id="btn-course-back-to-list"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900 bg-white hover:bg-sky-50 px-4 py-2 rounded-full border-2 border-sky-500 shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
        >
          <span className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
            <ChevronLeft className="w-3.5 h-3.5 stroke-[2.75]" />
          </span>
          <span>{av.common.backToList}</span>
        </button>

        <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300 shadow-xs">
          {av.course.badge}
        </span>
      </div>

      {/* Hero Header */}
      <div className="bg-gradient-to-br from-amber-300 via-yellow-200 to-orange-200 border border-amber-300/80 rounded-3xl p-6 sm:p-8 text-slate-900 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/35 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 backdrop-blur-md text-amber-900 text-xs font-bold border border-amber-300">
            <Sparkles className="w-3.5 h-3.5 text-orange-500" />
            <span>{av.course.heroPill}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight text-slate-950">
            {av.course.heroTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
            {av.course.heroSubtitle}
          </p>
        </div>
      </div>

      {/* =========================================================================
          SECTION 1: COURSE GENERATION FORM
         ========================================================================= */}
      <section className="bg-white text-slate-900 rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-6">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <Compass className="w-5 h-5 text-sky-600" />
            <span>{av.course.formTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {av.course.formSubtitle}
          </p>
        </div>

        {/* 1. STARTING LOCATION */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black flex items-center justify-center">
                1
              </span>
              <span>{av.course.step1Departure}</span>
            </label>

            {/* GPS Button */}
            <button
              type="button"
              onClick={handleGetGpsLocation}
              disabled={isGettingGps}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold border border-sky-200 transition-colors shadow-xs disabled:opacity-50"
            >
              <Navigation className={`w-3.5 h-3.5 text-sky-600 ${isGettingGps ? 'animate-spin' : ''}`} />
              <span>{isGettingGps ? av.course.gpsBtnLoading : av.course.gpsBtnIdle}</span>
            </button>
          </div>

          {gpsStatusText && (
            <p className="text-xs text-sky-700 bg-sky-50/80 p-2 rounded-xl border border-sky-100 font-medium">
              {gpsStatusText}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {localizedPresets.map((preset) => {
              const isSelected = startLocationId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setStartLocationId(preset.id);
                  }}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    isSelected
                      ? 'border-sky-500 bg-sky-50/80 ring-2 ring-sky-500/20 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>{preset.shortLabel}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 line-clamp-1 mt-1">{preset.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. DURATION & TRANSPORT */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Duration */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black flex items-center justify-center">
                2
              </span>
              <span>{av.course.step2Duration}</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'half_day', ...av.course.durations.half_day },
                  { id: 'full_day', ...av.course.durations.full_day },
                  { id: 'night_stay', ...av.course.durations.night_stay },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDuration(item.id as TripDuration)}
                  className={`p-2.5 rounded-2xl border text-center transition-all ${
                    duration === item.id
                      ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <p className="text-xs sm:text-sm text-slate-900 font-bold">{item.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Transport */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black flex items-center justify-center">
                3
              </span>
              <span>{av.course.step3Transport}</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'car', label: av.course.transports.car, icon: Car },
                { id: 'bus', label: av.course.transports.bus, icon: Bus },
                { id: 'bicycle', label: av.course.transports.bicycle, icon: Bike },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = transport === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTransport(item.id as TransportMode)}
                    className={`p-2.5 rounded-2xl border text-center flex flex-col items-center justify-center gap-1 transition-all ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50/80 ring-2 ring-sky-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-sky-600' : 'text-slate-400'}`} />
                    <p className="text-xs font-bold text-slate-900">{item.label}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. TRAVEL PREFERENCES / THEMES */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black flex items-center justify-center">
              4
            </span>
            <span>{av.course.step4Preferences}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'scenic', label: av.course.preferences.scenic },
                { id: 'historic', label: av.course.preferences.historic },
                { id: 'gourmet', label: av.course.preferences.gourmet },
                { id: 'night_stars', label: av.course.preferences.night_stars },
                { id: 'activity', label: av.course.preferences.activity },
                { id: 'family', label: av.course.preferences.family },
              ] as const
            ).map((theme) => {
              const isSelected = preferences.includes(theme.id as TripPreference);
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleTogglePreference(theme.id as TripPreference)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                    isSelected
                      ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {theme.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. WEATHER CONDITION CONSIDERATION */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black flex items-center justify-center">
                5
              </span>
              <span>
                {currentLanguage === 'ja'
                  ? '当日の天気・天候への配慮（雨天時は海・屋外スポットを自動除外）'
                  : 'Weather Consideration (Auto-excludes marine & exposed outdoor spots on rainy days)'}
              </span>
            </label>
            {sampleCoastWeather && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                {currentLanguage === 'ja'
                  ? `現在の日南海岸：${sampleCoastWeather.weatherText}・${Math.round(sampleCoastWeather.temperature)}℃（降水確率 ${sampleCoastWeather.precipitationProb}%）`
                  : `Live Coast: ${sampleCoastWeather.weatherText} · ${Math.round(sampleCoastWeather.temperature)}°C (${sampleCoastWeather.precipitationProb}% precip.)`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleSelectWeatherCondition('auto')}
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                weatherCondition === 'auto'
                  ? 'border-sky-500 bg-sky-50 text-sky-900 ring-2 ring-sky-500/20 shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>
                {currentLanguage === 'ja'
                  ? `自動 (${activeSafety.overallBadWeather ? '雨・荒天判定' : '晴・曇判定'})`
                  : `Auto (${activeSafety.overallBadWeather ? 'Rainy' : 'Clear'})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectWeatherCondition('sunny')}
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                weatherCondition === 'sunny'
                  ? 'border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20 shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{currentLanguage === 'ja' ? '晴れ（絶景・海OK）' : 'Sunny / Clear'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectWeatherCondition('rainy')}
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                weatherCondition === 'rainy'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-500/20 shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>{currentLanguage === 'ja' ? '雨・強風（屋内・温泉優先）' : 'Rainy / Indoor Only'}</span>
            </button>
          </div>
        </div>

        {/* Generate Action Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => handleGenerateCourse()}
            className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-sky-600 via-teal-600 to-amber-500 hover:from-sky-700 hover:to-amber-600 text-white font-extrabold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 group cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-200 animate-pulse" />
            <span>{av.course.generateBtn}</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </section>

      {/* =========================================================================
          SECTION 2: POPULAR CURATED PRESET COURSES QUICK PICK
         ========================================================================= */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            className={`text-base sm:text-lg font-black flex items-center gap-2 ${
              isNight ? 'text-white' : 'text-slate-900'
            }`}
          >
            <span>{av.course.curatedHeading}</span>
          </h2>
          <span
            className={`text-xs font-medium ${isNight ? 'text-slate-300' : 'text-slate-500'}`}
          >
            {av.course.curatedCount}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {localizedCuratedCourses.map((course) => {
            const isSelected = selectedCuratedId === course.id;
            return (
              <button
                key={course.id}
                type="button"
                onClick={() => handleSelectCuratedPreset(course)}
                className={`p-4 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  isSelected
                    ? course.isRainyAdapted
                      ? 'border-indigo-500 bg-indigo-50/60 shadow-md ring-2 ring-indigo-500/30'
                      : 'border-amber-400 bg-amber-50/50 shadow-md ring-2 ring-amber-400/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 shadow-xs'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-xs font-bold">
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        course.isRainyAdapted
                          ? 'text-indigo-900 bg-indigo-100'
                          : 'text-amber-800 bg-amber-100/80'
                      }`}
                    >
                      {course.durationLabel}
                    </span>
                    <span className="text-slate-500 font-medium">
                      {course.estimatedTotalHours} · ¥{course.estimatedBudgetAdult.toLocaleString()}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                    {course.title}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {course.catchphrase}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 font-medium">
                  <span>{course.recommendedTransport}</span>
                  <span className="text-sky-700 font-bold flex items-center gap-0.5">
                    {av.course.curatedViewBtn} <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 3: ACTIVE MODEL COURSE RESULT DETAILS
         ========================================================================= */}
      <section
        id="course-result-section"
        className="bg-white text-slate-900 rounded-3xl border border-slate-200/90 shadow-lg p-5 sm:p-7 space-y-6"
      >
        {/* Course Banner Header */}
        <div className="space-y-3 border-b border-slate-100 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-white bg-sky-700 px-3 py-1 rounded-full">
                {activeCourse.durationLabel}
              </span>
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-sky-600" />
                {av.course.departurePrefix} {activeCourse.startLocationName}
              </span>
            </div>

            {/* Quick Actions: Google Maps & Copy */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyItinerary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                title={av.course.copyTitle}
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
                <span>{isCopied ? av.course.copiedBtn : av.course.copyBtn}</span>
              </button>

              <a
                href={generateGoogleMapsRouteUrl(
                  activeCourse.startLocationName,
                  activeCourse.steps.map((s) => s.spotId)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{av.course.openGoogleMapsRoute}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
            {activeCourse.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
            {activeCourse.catchphrase}
          </p>

          {/* Rain-Safe Course Confirmation Banner */}
          {activeCourse.isRainyAdapted && activeCourse.weatherAdaptedNote && (
            <div className="p-3.5 rounded-2xl bg-indigo-50/90 border border-indigo-200 flex items-start gap-2.5 text-xs text-indigo-950">
              <Umbrella className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">
                  {currentLanguage === 'ja' ? '☔ 雨天・強風対応ルート' : '☔ Weather-Adapted Indoor Route'}
                </p>
                <p className="text-indigo-800 mt-0.5 leading-relaxed">{activeCourse.weatherAdaptedNote}</p>
              </div>
            </div>
          )}

          {/* Weather Conflict Alert (when rainy weather detects marine/outdoor stops in current course) */}
          {activeSafety.hasRainyOutdoorConflict && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 text-rose-950">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    {currentLanguage === 'ja'
                      ? '☔ 雨天・強風の予報のため、海・屋外中心のスポットはおすすめできません'
                      : '☔ Rain/wind alert: Marine or exposed outdoor spots are not recommended'}
                  </p>
                  <p className="text-rose-800 mt-0.5 leading-relaxed">
                    {currentLanguage === 'ja'
                      ? `対象スポット：${activeSafety.conflictedSpotNames.join('・')}。屋内・温泉中心コースへの切り替えをおすすめします。`
                      : `Affected stops: ${activeSafety.conflictedSpotNames.join(', ')}. Consider switching to an indoor & hot spring route.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleGenerateCourse('rainy')}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
              >
                {currentLanguage === 'ja' ? '☔ 雨天・屋内コースに変更' : 'Switch to Rain-Safe Route'}
              </button>
            </div>
          )}

          {/* Closed / Holiday / Off-Season Spot Alert */}
          {activeSafety.closedSpotNames.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    {currentLanguage === 'ja'
                      ? '本日は定休日・期間外休業中のスポットが含まれています'
                      : 'This route includes spots that are closed today'}
                  </p>
                  <p className="text-amber-900 mt-0.5 leading-relaxed">
                    {activeSafety.closedSpotNames.join(' / ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleGenerateCourse()}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
              >
                {currentLanguage === 'ja' ? '営業中スポットで自動再編成' : 'Rebuild With Open Spots'}
              </button>
            </div>
          )}

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-sky-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-500 font-semibold block">{av.course.metricDuration}</span>
                <span className="text-xs sm:text-sm font-black text-slate-900">{activeCourse.estimatedTotalHours}</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
              <Navigation className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-500 font-semibold block">{av.course.metricDistance}</span>
                <span className="text-xs sm:text-sm font-black text-slate-900">
                  {fmt(av.course.approxDistanceKm, { km: activeCourse.totalDistanceKm })}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
              <Car className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-500 font-semibold block">{av.course.metricTransport}</span>
                <span className="text-xs sm:text-sm font-black text-slate-900 truncate block max-w-[110px]">
                  {activeCourse.recommendedTransport}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
              <CalendarCheck className="w-4 h-4 text-teal-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-500 font-semibold block">{av.course.metricBudget}</span>
                <span className="text-xs sm:text-sm font-black text-slate-900">
                  {activeCourse.estimatedBudgetAdult === 0
                    ? currentLanguage === 'ja'
                      ? '¥0（入場無料）'
                      : '¥0 (Free)'
                    : `¥${activeCourse.estimatedBudgetAdult.toLocaleString()}`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* STEP-BY-STEP INTERACTIVE TIMELINE */}
        <div className="space-y-4">
          <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
            <span>{av.course.timelineHeading}</span>
          </h3>

          <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
            {activeCourse.steps.map((step, idx) => {
              const rawSpot = getSpot(step.spotId);
              if (!rawSpot) return null;
              const spot = getLocalizedSpot(rawSpot, currentLanguage);

              return (
                <div key={idx} className="relative space-y-3 group">
                  {/* Step Number Dot */}
                  <div className="absolute -left-6 sm:-left-8 top-1.5 w-6 h-6 rounded-full bg-sky-600 text-white font-black text-xs flex items-center justify-center shadow-xs border-2 border-white ring-2 ring-sky-100">
                    {idx + 1}
                  </div>

                  {/* Transfer Note Before */}
                  {step.transferNoteBefore && (
                    <div className="text-xs font-medium text-slate-600 bg-slate-50 px-3 py-1 rounded-lg border border-slate-100 inline-flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5 text-slate-400" />
                      <span>{step.transferNoteBefore}</span>
                    </div>
                  )}

                  {/* Spot Card in Timeline */}
                  <div className="bg-white text-slate-900 rounded-2xl border border-slate-200/90 shadow-xs hover:border-sky-300 transition-all overflow-hidden">
                    <div className="flex flex-col md:flex-row">
                      {/* Photo Thumbnail */}
                      <div className="md:w-56 h-40 md:h-auto relative bg-slate-900 shrink-0">
                        {spot.imageUrl ? (
                          <img
                            src={spot.imageUrl}
                            alt={spot.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-3xl">
                            {spot.imageEmoji}
                          </div>
                        )}
                        <div className="absolute top-2 left-2">
                          <span className="text-xs font-bold text-white bg-black/60 px-2 py-0.5 rounded backdrop-blur-xs">
                            {spot.categoryLabel}
                          </span>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-black text-sky-800 bg-sky-50 px-2.5 py-0.5 rounded-md border border-sky-200">
                              {fmt(av.course.stayEstPrefix, {
                                slot: step.timeSlot,
                                mins: step.durationMinutes,
                              })}
                            </span>
                            <span className="text-xs text-slate-500 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {spot.area}
                            </span>
                          </div>

                          <h4 className="text-base sm:text-lg font-bold text-slate-900 mt-1">{spot.name}</h4>
                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                            {step.activityNote}
                          </p>
                        </div>

                        {/* Real-time Weather info for the itinerary stop */}
                        <div className="pt-1">
                          <SpotWeatherWidget spotId={spot.id} currentLanguage={currentLanguage} />
                        </div>

                        {/* Actions */}
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.googleMapQuery)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-slate-500 hover:text-sky-700 font-medium flex items-center gap-1"
                          >
                            <span>{av.common.openInMap}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>

                          <div className="flex items-center gap-2">
                            {spot.requiresReservation && (
                              <button
                                type="button"
                                onClick={() => onGoToBooking(spot)}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-colors"
                              >
                                <CalendarCheck className="w-3.5 h-3.5" />
                                <span>
                                  {spot.reservationType === 'group_only'
                                    ? av.course.groupBookBtn
                                    : av.course.bookProceedBtn}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Highlights & Tips Box */}
        <div className="bg-sky-50/60 rounded-2xl p-4 sm:p-5 border border-sky-100 space-y-2">
          <h4 className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-sky-600" />
            <span>{av.course.tipsTitle}</span>
          </h4>
          <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside leading-relaxed">
            {av.course.tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
