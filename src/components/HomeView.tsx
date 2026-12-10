import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  NichinanSpot,
  OperationInfo,
  TimeTheme,
  SpotTimeFilter,
  SpotCategory,
  CongestionLevel,
  LiveCongestionInfo,
  SpotOperatingStatus,
} from '../types';
import { NichinanScenicVisual } from './NichinanScenicVisual';
import { SpotCard } from './SpotCard';
import { calculateLiveCongestion, getSpotDistanceInfo, getNichinanTrafficOverview } from '../services/congestionService';
import { fetchSpotOperatingStatus } from '../services/operatingStatusService';
import { storageService } from '../services/storageService';
import {
  Sun,
  Sunset,
  Moon,
  Sparkles,
  CalendarCheck,
  Compass,
  MapPin,
  Filter,
  CheckCircle2,
  ChevronRight,
  Info,
  Navigation,
  RotateCw,
  RotateCcw,
  Search,
  Locate,
  AlertCircle,
  Activity,
  ArrowUpDown,
  X,
  Car,
  ExternalLink,
  Heart,
} from 'lucide-react';
import { Language, UI_TRANSLATIONS, getLocalizedSpot } from '../i18n/translations';
import { getAppViewT, fmt, AppViewTranslation } from '../i18n/appViewTranslations';

interface HomeViewProps {
  operationInfo: OperationInfo;
  spots: NichinanSpot[];
  currentTheme: TimeTheme;
  onGoToBooking: (spot?: NichinanSpot) => void;
  onOpenMyTickets: () => void;
  onOpenHelp?: () => void;
  onOpenCourse: () => void;
  hasMyTickets: boolean;
  currentLanguage?: Language;
}

type PresetLocId = keyof AppViewTranslation['homeExtra']['presetLocations'];

// Preset departure locations for easy one-click testing or when browser GPS permission is denied
const PRESET_LOCATIONS: { id: PresetLocId; lat: number; lng: number }[] = [
  { id: 'nichinan-stn', lat: 31.6028, lng: 131.3812 },
  { id: 'miyazaki-apt', lat: 31.8772, lng: 131.4486 },
  { id: 'obi-castle', lat: 31.6292, lng: 131.3503 },
  { id: 'udo-shrine', lat: 31.6505, lng: 131.4667 },
];

type LocationNoticeState =
  | { type: 'error'; kind: 'gpsNotSupported' | 'gpsFailed' | 'gpsDenied' }
  | { type: 'success'; kind: 'gpsLocated' }
  | { type: 'success'; kind: 'preset'; presetId: PresetLocId };

export const HomeView: React.FC<HomeViewProps> = ({
  operationInfo,
  spots,
  currentTheme,
  onGoToBooking,
  onOpenMyTickets,
  onOpenHelp,
  onOpenCourse,
  hasMyTickets,
  currentLanguage = 'ja',
}) => {
  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);
  // Tab filter: 'all' | 'day' | 'sunset' | 'night'
  const [timeFilter, setTimeFilter] = useState<SpotTimeFilter>('all');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [favoriteSpotIds, setFavoriteSpotIds] = useState<string[]>(() =>
    storageService.getFavoriteSpotIds()
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyReservationRequired, setOnlyReservationRequired] = useState<boolean>(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [operatingStatusMap, setOperatingStatusMap] = useState<Map<string, SpotOperatingStatus>>(
    () => new Map()
  );
  const spotResultsRef = React.useRef<HTMLDivElement | null>(null);

  const scrollToSpotResults = useCallback(() => {
    window.setTimeout(() => {
      spotResultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleResetFilters = useCallback(() => {
    setOnlyFavorites(false);
    setTimeFilter('all');
    setSelectedCategory('all');
    setOnlyReservationRequired(false);
    setOnlyOpenNow(false);
    setCongestionFilter('all');
    setSearchQuery('');
    setSortBy('default');
  }, []);

  // Keep favorites synced across tabs/updates
  React.useEffect(() => {
    const syncFavorites = () => {
      setFavoriteSpotIds(storageService.getFavoriteSpotIds());
    };
    window.addEventListener('nichinan_data_update', syncFavorites);
    window.addEventListener('storage', syncFavorites);
    return () => {
      window.removeEventListener('nichinan_data_update', syncFavorites);
      window.removeEventListener('storage', syncFavorites);
    };
  }, []);

  const handleToggleFavorite = useCallback((spotId: string) => {
    const updated = storageService.toggleFavoriteSpot(spotId);
    setFavoriteSpotIds(updated);
  }, []);

  // Real-time congestion & location states
  const [congestionFilter, setCongestionFilter] = useState<'all' | CongestionLevel>('all');
  const [sortBy, setSortBy] = useState<'default' | 'nearest' | 'least_crowded'>('default');
  const [congestionRefreshVersion, setCongestionRefreshVersion] = useState<number>(0);
  const [isRefreshingCongestion, setIsRefreshingCongestion] = useState<boolean>(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  // User location state
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
    labelType: 'gps' | 'preset';
    presetId?: PresetLocId;
  } | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<LocationNoticeState | null>(null);

  // Request user GPS location
  const handleRequestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationNotice({
        type: 'error',
        kind: 'gpsNotSupported',
      });
      return;
    }

    setIsLocating(true);
    setLocationNotice(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          labelType: 'gps',
        });
        setIsLocating(false);
        setLocationNotice({
          type: 'success',
          kind: 'gpsLocated',
        });
      },
      (err) => {
        setIsLocating(false);
        setLocationNotice({
          type: 'error',
          kind: err.code === err.PERMISSION_DENIED ? 'gpsDenied' : 'gpsFailed',
        });
      },
      { timeout: 10000, enableHighAccuracy: true, maximumAge: 60000 }
    );
  }, []);

  // Preset location handler
  const handleSelectPresetLocation = (preset: (typeof PRESET_LOCATIONS)[number]) => {
    setUserLocation({
      latitude: preset.lat,
      longitude: preset.lng,
      labelType: 'preset',
      presetId: preset.id,
    });
    setLocationNotice({
      type: 'success',
      kind: 'preset',
      presetId: preset.id,
    });
    setSortBy('nearest');
    scrollToSpotResults();
  };

  // Clear location
  const handleClearLocation = () => {
    setUserLocation(null);
    setLocationNotice(null);
    if (sortBy === 'nearest') {
      setSortBy('default');
    }
  };

  // Load & auto-sync live operating status for all spots
  const loadOperatingStatuses = useCallback(
    async (forceRefresh = false) => {
      const results = await Promise.all(
        spots.map(async (spot) => {
          const st = await fetchSpotOperatingStatus(spot.id, currentLanguage, forceRefresh);
          return [spot.id, st] as const;
        })
      );
      setOperatingStatusMap(new Map(results));
    },
    [spots, currentLanguage]
  );

  useEffect(() => {
    loadOperatingStatuses(false);
    const onDataUpdate = () => {
      loadOperatingStatuses(false);
    };
    window.addEventListener('nichinan_data_update', onDataUpdate);
    window.addEventListener('storage', onDataUpdate);
    return () => {
      window.removeEventListener('nichinan_data_update', onDataUpdate);
      window.removeEventListener('storage', onDataUpdate);
    };
  }, [loadOperatingStatuses]);

  // Manual refresh of live congestion & weather/operating status
  const handleRefreshCongestion = () => {
    setIsRefreshingCongestion(true);
    loadOperatingStatuses(true);
    setTimeout(() => {
      setCongestionRefreshVersion((v) => v + 1);
      const d = new Date();
      setLastRefreshedAt(
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
      );
      setIsRefreshingCongestion(false);
    }, 400);
  };

  // Auto-refresh timer to keep telemetry freshly synced
  React.useEffect(() => {
    const timer = setInterval(() => {
      setCongestionRefreshVersion((v) => v + 1);
      loadOperatingStatuses(false);
      const d = new Date();
      setLastRefreshedAt(
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
      );
    }, 45000);
    return () => clearInterval(timer);
  }, [loadOperatingStatuses]);

  // Congestion mapping for all spots with real-time location, seed & operating status
  const congestionMap = useMemo(() => {
    const map = new Map<string, LiveCongestionInfo>();
    spots.forEach((spot) => {
      map.set(
        spot.id,
        calculateLiveCongestion(spot.id, {
          userCoords: userLocation
            ? { latitude: userLocation.latitude, longitude: userLocation.longitude }
            : null,
          refreshSeed: congestionRefreshVersion,
          lang: currentLanguage,
          operatingStatus: operatingStatusMap.get(spot.id),
        })
      );
    });
    return map;
  }, [spots, congestionRefreshVersion, userLocation, currentLanguage, operatingStatusMap]);

  // Congestion & operating summary counts (only open spots are counted in congestion levels)
  const congestionCounts = useMemo(() => {
    let smooth = 0;
    let moderate = 0;
    let busy = 0;
    spots.forEach((s) => {
      const op = operatingStatusMap.get(s.id);
      if (op && !op.isOpen) return;
      const cong = congestionMap.get(s.id);
      if (cong?.level === 'smooth') smooth++;
      else if (cong?.level === 'moderate') moderate++;
      else if (cong?.level === 'busy') busy++;
    });
    return { smooth, moderate, busy };
  }, [spots, congestionMap, operatingStatusMap]);

  const operatingCounts = useMemo(() => {
    let open = 0;
    let closed = 0;
    spots.forEach((s) => {
      const st = operatingStatusMap.get(s.id);
      if (!st) return;
      if (st.isOpen) open++;
      else closed++;
    });
    return { open, closed };
  }, [spots, operatingStatusMap]);

  // Filter spots & sort
  const filteredSpots = useMemo(() => {
    const list = spots.filter((spot) => {
      // Bookmarked Favorites filter
      if (onlyFavorites && !favoriteSpotIds.includes(spot.id)) {
        return false;
      }

      // Time suitability filter
      if (timeFilter !== 'all') {
        if (!spot.timeSuitability.includes(timeFilter)) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory !== 'all') {
        if (spot.category !== selectedCategory) {
          return false;
        }
      }

      // Reservation required filter
      if (onlyReservationRequired) {
        if (!spot.requiresReservation) {
          return false;
        }
      }

      // Open Now filter
      if (onlyOpenNow) {
        const op = operatingStatusMap.get(spot.id);
        if (op && !op.isOpen) {
          return false;
        }
      }

      // Live Congestion Filter (exclude closed spots since they are not open)
      if (congestionFilter !== 'all') {
        const op = operatingStatusMap.get(spot.id);
        if (op && !op.isOpen) {
          return false;
        }
        const cong = congestionMap.get(spot.id);
        if (cong?.level !== congestionFilter) {
          return false;
        }
      }

      // Search query (matches both localized active language and original Japanese fields)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const loc = getLocalizedSpot(spot, currentLanguage);
        const matchName =
          spot.name.toLowerCase().includes(q) || loc.name.toLowerCase().includes(q);
        const matchKana = spot.kana.toLowerCase().includes(q);
        const matchArea =
          spot.area.toLowerCase().includes(q) || loc.area.toLowerCase().includes(q);
        const matchTag =
          spot.tags.some((tag) => tag.toLowerCase().includes(q)) ||
          loc.tags.some((tag: string) => tag.toLowerCase().includes(q));
        if (!matchName && !matchKana && !matchArea && !matchTag) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    if (sortBy === 'nearest' && userLocation) {
      return [...list].sort((a, b) => {
        const distA = getSpotDistanceInfo(a.id, userLocation)?.distanceKm ?? 9999;
        const distB = getSpotDistanceInfo(b.id, userLocation)?.distanceKm ?? 9999;
        return distA - distB;
      });
    } else if (sortBy === 'least_crowded') {
      const orderWeight: Record<CongestionLevel, number> = {
        smooth: 1,
        moderate: 2,
        busy: 3,
      };
      return [...list].sort((a, b) => {
        const cA = congestionMap.get(a.id)?.level || 'smooth';
        const cB = congestionMap.get(b.id)?.level || 'smooth';
        return orderWeight[cA] - orderWeight[cB];
      });
    }

    return list;
  }, [
    spots,
    onlyFavorites,
    favoriteSpotIds,
    timeFilter,
    selectedCategory,
    onlyReservationRequired,
    onlyOpenNow,
    operatingStatusMap,
    congestionFilter,
    searchQuery,
    sortBy,
    userLocation,
    congestionMap,
    currentLanguage,
  ]);

  // Spots requiring reservation for quick-booking highlight
  const reservationSpots = spots.filter((s) => s.requiresReservation);

  // Scroll to spot card handler
  const handleSelectSpotFromSlide = (spotId: string) => {
    const el = document.getElementById(`spot-card-${spotId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-4', 'ring-amber-400', 'transition-all');
      setTimeout(() => {
        el.classList.remove('ring-4', 'ring-amber-400');
      }, 2000);
    }
  };

  const handleBookSpotFromSlide = (spotId: string) => {
    const target = spots.find((s) => s.id === spotId);
    if (target) {
      onGoToBooking(target);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* 1. Dynamic Scenic Day & Night Visual with Daytime Real Photo Slide */}
      <section className="relative">
        <NichinanScenicVisual
          theme={currentTheme}
          weatherCondition={operationInfo.weatherCondition}
          sunsetTime={operationInfo.sunsetTime}
          onSelectSpot={handleSelectSpotFromSlide}
          onBookSpot={handleBookSpotFromSlide}
          currentLanguage={currentLanguage}
        />
      </section>

      {/* 2.5 Model Course Auto-Suggestion Banner */}
      <section className="bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-200 border border-amber-300/80 rounded-3xl p-5 sm:p-6 text-slate-900 shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/35 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/85 backdrop-blur-xs text-amber-900 border border-amber-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-orange-500" />
              <span>{t.courseBadge}</span>
            </div>
            <h3 className="text-base sm:text-lg font-black tracking-tight leading-snug text-slate-950">
              {t.courseTitle}
            </h3>
            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
              {t.courseDesc}
            </p>
          </div>

          <button
            id="btn-home-open-course"
            onClick={onOpenCourse}
            className="shrink-0 px-4 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-black shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 group cursor-pointer hover:scale-105 active:scale-95"
          >
            <Compass className="w-4 h-4 text-amber-300" />
            <span>{t.courseCreateBtn}</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </section>

      {/* 3. Pre-booking Highlights Carousel / Quick Section */}
      <section
        className={`rounded-3xl p-5 border ${
          currentTheme === 'night'
            ? 'bg-slate-900/90 border-amber-400/35 text-slate-100'
            : 'bg-gradient-to-r from-amber-500/10 via-sky-500/10 to-teal-500/10 border-amber-200/50'
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <CalendarCheck
              className={`w-4 h-4 ${currentTheme === 'night' ? 'text-amber-400' : 'text-amber-600'}`}
            />
            <h3
              className={`text-sm sm:text-base font-black ${
                currentTheme === 'night' ? 'text-white' : 'text-slate-900'
              }`}
            >
              {t.prebookingTitle}
            </h3>
          </div>
          <span
            className={`text-xs font-bold px-2 py-0.5 rounded-full ${
              currentTheme === 'night'
                ? 'text-amber-200 bg-amber-900/70 border border-amber-500/40'
                : 'text-amber-800 bg-amber-100/80'
            }`}
          >
            {t.prebookingBadge}
          </span>
        </div>
        <p className={`text-xs mb-3 ${currentTheme === 'night' ? 'text-slate-300' : 'text-slate-600'}`}>
          {t.prebookingDesc}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {reservationSpots.slice(0, 3).map((spot) => {
            const locSpot = getLocalizedSpot(spot, currentLanguage);
            const quickStatus = operatingStatusMap.get(spot.id);
            return (
              <div
                key={spot.id}
                className="bg-white text-slate-900 rounded-xl p-3.5 border border-slate-200/80 flex items-start justify-between gap-3 shadow-xs hover:border-amber-400 transition-colors"
              >
                <div className="flex items-start gap-2.5">
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    {spot.imageUrl ? (
                      <img
                        src={spot.imageUrl}
                        alt={locSpot.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="w-full h-full flex items-center justify-center text-xl bg-amber-50">
                        {spot.imageEmoji}
                      </span>
                    )}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{locSpot.name}</h4>
                    <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{locSpot.area}</p>
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      {quickStatus && (
                        <span
                          className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            quickStatus.code === 'open'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : quickStatus.code === 'caution'
                              ? 'bg-amber-50 text-amber-900 border-amber-300'
                              : quickStatus.code === 'closed_hours'
                              ? 'bg-slate-100 text-slate-700 border-slate-300'
                              : 'bg-rose-50 text-rose-800 border-rose-200'
                          }`}
                        >
                          {quickStatus.badgeLabel}
                        </span>
                      )}
                      {spot.reservationType === 'group_only' && (
                        <span className="inline-block text-[10px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                          {t.groupBookingTag}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-extrabold text-amber-700 mt-1">
                      ¥{spot.reservationPriceAdult?.toLocaleString()}{' '}
                      <span className="text-[10px] font-normal text-slate-500">
                        {spot.reservationType === 'group_only'
                          ? currentLanguage === 'ja'
                            ? '（団体15名〜 / 通常¥1,000）'
                            : '(Group 15+ / Reg ¥1,000)'
                          : t.adultUnit}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => onGoToBooking(locSpot)}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {spot.reservationType === 'group_only'
                    ? t.bookGroupShort
                    : t.bookNowBtn}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Day & Night Tourism Spots Showcase & Interactive Filter */}
      <section className="space-y-4">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg">🗺️</span>
              <h2
                className={`text-lg sm:text-xl font-black tracking-tight ${
                  currentTheme === 'night' ? 'text-white' : 'text-slate-900'
                }`}
              >
                {t.spotsTitle}
              </h2>
            </div>
            <p
              className={`text-xs mt-0.5 ${
                currentTheme === 'night' ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {t.spotsSubtitle}
            </p>
          </div>

          {/* Result Count */}
          <span
            className={`text-xs font-semibold ${
              currentTheme === 'night' ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {t.matchingCount}{' '}
            <strong
              className={`font-bold text-sm ${
                currentTheme === 'night' ? 'text-sky-300' : 'text-sky-700'
              }`}
            >
              {filteredSpots.length}
            </strong>{' '}
            {t.itemsCount}
          </span>
        </div>

        {/* Primary Filter Tabs: All / Day / Sunset / Night / Favorites */}
        <div
          className={`p-1.5 rounded-2xl flex flex-wrap sm:flex-nowrap items-center gap-1.5 shadow-inner ${
            currentTheme === 'night'
              ? 'bg-slate-900 border border-slate-700'
              : 'bg-slate-200/60'
          }`}
        >
          <button
            onClick={() => {
              setOnlyFavorites(false);
              setTimeFilter('all');
              scrollToSpotResults();
            }}
            className={`flex-1 min-w-[calc(33%-6px)] sm:min-w-0 py-2 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
              !onlyFavorites && timeFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : currentTheme === 'night'
                ? 'text-slate-200 hover:text-white hover:bg-slate-800'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <span>{t.tabAll}</span>
          </button>

          <button
            onClick={() => {
              setOnlyFavorites(false);
              setTimeFilter('day');
              scrollToSpotResults();
            }}
            className={`flex-1 min-w-[calc(33%-6px)] sm:min-w-0 py-2 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
              !onlyFavorites && timeFilter === 'day'
                ? 'bg-sky-600 text-white shadow-sm'
                : currentTheme === 'night'
                ? 'text-slate-200 hover:text-sky-300 hover:bg-slate-800'
                : 'text-slate-700 hover:text-sky-800 hover:bg-white/60'
            }`}
          >
            <Sun
              className={`w-3.5 h-3.5 shrink-0 ${
                !onlyFavorites && timeFilter === 'day' ? 'text-yellow-200' : 'text-sky-400'
              }`}
            />
            <span>{t.tabDay}</span>
          </button>

          <button
            onClick={() => {
              setOnlyFavorites(false);
              setTimeFilter('sunset');
              scrollToSpotResults();
            }}
            className={`flex-1 min-w-[calc(33%-6px)] sm:min-w-0 py-2 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
              !onlyFavorites && timeFilter === 'sunset'
                ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                : currentTheme === 'night'
                ? 'text-slate-200 hover:text-orange-300 hover:bg-slate-800'
                : 'text-slate-700 hover:text-orange-700 hover:bg-white/60'
            }`}
          >
            <Sunset
              className={`w-3.5 h-3.5 shrink-0 ${
                !onlyFavorites && timeFilter === 'sunset' ? 'text-amber-100' : 'text-orange-400'
              }`}
            />
            <span>{t.tabSunset}</span>
          </button>

          <button
            onClick={() => {
              setOnlyFavorites(false);
              setTimeFilter('night');
              scrollToSpotResults();
            }}
            className={`flex-1 min-w-[calc(45%-6px)] sm:min-w-0 py-2 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
              !onlyFavorites && timeFilter === 'night'
                ? 'bg-indigo-600 text-white shadow-sm'
                : currentTheme === 'night'
                ? 'text-slate-200 hover:text-indigo-300 hover:bg-slate-800'
                : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Moon className="w-3.5 h-3.5 shrink-0 text-indigo-300" />
            <span>{t.tabNight}</span>
          </button>

          <button
            id="tab-filter-favorites"
            onClick={() => {
              setOnlyFavorites(true);
              setTimeFilter('all');
              scrollToSpotResults();
            }}
            className={`flex-1 min-w-[calc(45%-6px)] sm:min-w-0 py-2 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
              onlyFavorites
                ? 'bg-rose-600 text-white shadow-sm'
                : currentTheme === 'night'
                ? 'text-slate-200 hover:text-rose-300 hover:bg-slate-800'
                : 'text-slate-700 hover:text-rose-700 hover:bg-white/60'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 shrink-0 ${
                onlyFavorites ? 'fill-white text-white' : 'fill-rose-100 text-rose-500'
              }`}
            />
            <span>{t.tabFavorites}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                onlyFavorites
                  ? 'bg-white/25 text-white'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {favoriteSpotIds.length}
            </span>
          </button>
        </div>

        {/* Sub-Filters: Category & Reservation Only & Search */}
        <div className="bg-white text-slate-900 p-3.5 rounded-2xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Categories */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 font-semibold text-xs shrink-0">{t.categoryLabel}</span>
            {[
              { id: 'all', label: t.catAll },
              { id: 'sightseeing', label: t.catSightseeing },
              { id: 'experience', label: t.catExperience },
              { id: 'historic', label: t.catHistoric },
              { id: 'gourmet', label: t.catGourmet },
              { id: 'onsen', label: t.catOnsen },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  scrollToSpotResults();
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-sky-600 text-white font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Open Now, Reservation Toggle & Search & Reset */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto sm:justify-end">
            <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
              <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700 font-bold shrink-0">
                <input
                  id="chk-only-open-now"
                  type="checkbox"
                  checked={onlyOpenNow}
                  onChange={(e) => {
                    setOnlyOpenNow(e.target.checked);
                    if (e.target.checked) scrollToSpotResults();
                  }}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-emerald-800">{av.operatingStatus.filterOpenOnly}</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700 font-bold shrink-0">
                <input
                  type="checkbox"
                  checked={onlyReservationRequired}
                  onChange={(e) => {
                    setOnlyReservationRequired(e.target.checked);
                    if (e.target.checked) scrollToSpotResults();
                  }}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-amber-800">{t.reservationOnly}</span>
              </label>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 min-w-[140px] sm:flex-initial sm:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="input-spot-search"
                  type="text"
                  placeholder={t.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      scrollToSpotResults();
                    }
                  }}
                  className="block w-full min-w-0 pl-8 pr-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 box-border"
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  id="btn-spot-search-go"
                  type="button"
                  onClick={scrollToSpotResults}
                  className="shrink-0 inline-flex items-center gap-1 px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                  title={av.homeExtra.searchBtnTitle}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{av.common.searchBtn}</span>
                </button>

                <button
                  id="btn-spot-search-reset"
                  type="button"
                  onClick={handleResetFilters}
                  className={`shrink-0 inline-flex items-center gap-1 px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    searchQuery.trim() !== '' ||
                    selectedCategory !== 'all' ||
                    timeFilter !== 'all' ||
                    onlyFavorites ||
                    onlyReservationRequired ||
                    onlyOpenNow ||
                    congestionFilter !== 'all' ||
                    sortBy !== 'default'
                      ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300 shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                  title={t.resetFilters}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{av.common.resetBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Congestion & Location Live Console */}
        <div className="bg-gradient-to-br from-amber-200/90 via-yellow-100 to-orange-100 text-slate-900 p-4 sm:p-5 rounded-2xl shadow-sm border border-amber-300/90 space-y-3.5">
          {/* Header Row: Title & Congestion Refresh Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-white/85 text-orange-600 border border-amber-300 shadow-2xs">
                <Activity className="w-4 h-4 animate-pulse" />
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-extrabold text-slate-950 tracking-tight">
                    {t.consoleTitle}
                  </h3>
                  <span className="text-[10px] bg-white/85 text-amber-950 px-2 py-0.5 rounded-md font-mono border border-amber-300">
                    {lastRefreshedAt} {t.infoUpdate}
                  </span>
                </div>
                <p className="text-[11px] text-slate-700 font-medium">
                  {t.consoleDesc}
                </p>
              </div>
            </div>

            {/* Manual Refresh Button */}
            <button
              type="button"
              onClick={handleRefreshCongestion}
              disabled={isRefreshingCongestion}
              className="shrink-0 self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-slate-900 text-xs font-bold border border-amber-300 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
              title={t.refreshBtn}
            >
              <RotateCw className={`w-3.5 h-3.5 text-orange-600 ${isRefreshingCongestion ? 'animate-spin' : ''}`} />
              <span>{isRefreshingCongestion ? t.refreshing : t.refreshBtn}</span>
            </button>
          </div>

          {/* Row 1: Congestion Level Quick Filter Chips */}
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-700 font-semibold flex items-center gap-1 shrink-0">
              <Filter className="w-3.5 h-3.5 text-orange-600" />
              <span>{t.filterLabel}</span>
            </span>

            <button
              type="button"
              onClick={() => {
                setCongestionFilter('all');
                scrollToSpotResults();
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                congestionFilter === 'all'
                  ? 'bg-slate-900 text-amber-300 shadow-sm'
                  : 'bg-white/85 text-slate-700 hover:bg-white border border-amber-300'
              }`}
            >
              {t.filterAll} ({spots.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setCongestionFilter(congestionFilter === 'smooth' ? 'all' : 'smooth');
                scrollToSpotResults();
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                congestionFilter === 'smooth'
                  ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300'
                  : 'bg-white/90 text-emerald-800 hover:bg-emerald-50 border border-emerald-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{t.filterSmooth} ({congestionCounts.smooth})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCongestionFilter(congestionFilter === 'moderate' ? 'all' : 'moderate');
                scrollToSpotResults();
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                congestionFilter === 'moderate'
                  ? 'bg-amber-500 text-slate-950 shadow-sm ring-2 ring-amber-300'
                  : 'bg-white/90 text-amber-900 hover:bg-amber-50 border border-amber-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>{t.filterModerate} ({congestionCounts.moderate})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCongestionFilter(congestionFilter === 'busy' ? 'all' : 'busy');
                scrollToSpotResults();
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                congestionFilter === 'busy'
                  ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-300'
                  : 'bg-white/90 text-rose-800 hover:bg-rose-50 border border-rose-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>{t.filterBusy} ({congestionCounts.busy})</span>
            </button>
          </div>

          {/* Row 2: Location Status & Preset Departure Selector */}
          <div className="pt-2.5 border-t border-amber-300/70">
            {userLocation ? (
              <div className="bg-white/90 border border-amber-300 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shadow-2xs">
                <div className="flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-orange-600 shrink-0" />
                  <div>
                    <span className="font-bold text-slate-900">
                      {t.locationActive}{' '}
                      {userLocation.labelType === 'gps'
                        ? av.homeExtra.gpsLabel
                        : userLocation.presetId
                        ? av.homeExtra.presetLocations[userLocation.presetId]
                        : av.homeExtra.gpsLabel}
                    </span>
                    <span className="text-xs text-slate-600 block sm:inline sm:ml-2">
                      {t.locationCalculating}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleRequestLocation}
                    disabled={isLocating}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold border border-amber-500/40 transition-colors cursor-pointer"
                  >
                    {isLocating ? t.locationLocating : t.locationReacquire}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearLocation}
                    className="p-1 rounded-lg hover:bg-amber-100 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                    title={av.homeExtra.clearLocationTitle}
                    aria-label={av.homeExtra.clearLocationTitle}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                {/* GPS Get Button */}
                <button
                  type="button"
                  onClick={handleRequestLocation}
                  disabled={isLocating}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:from-amber-500 hover:via-yellow-500 hover:to-orange-500 text-slate-950 font-extrabold text-xs shadow-sm hover:shadow border border-amber-500/40 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <Locate className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
                  <span>{isLocating ? t.locationLocating : t.locationGetBtn}</span>
                </button>

                {/* Preset Options for quick test */}
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="text-slate-700 font-medium text-xs shrink-0">{t.presetLabel}</span>
                  {PRESET_LOCATIONS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPresetLocation(preset)}
                      className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-amber-100 text-slate-800 hover:text-slate-950 border border-amber-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {av.homeExtra.presetLocations[preset.id]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Location Notice/Alert */}
            {locationNotice && (
              <div
                className={`mt-2 p-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                  locationNotice.type === 'error'
                    ? 'bg-rose-50 text-rose-900 border border-rose-300'
                    : 'bg-emerald-50 text-emerald-900 border border-emerald-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {locationNotice.kind === 'gpsNotSupported'
                      ? av.homeExtra.gpsNotSupported
                      : locationNotice.kind === 'gpsLocated'
                      ? av.homeExtra.gpsLocatedNotice
                      : locationNotice.kind === 'gpsDenied'
                      ? av.homeExtra.gpsDeniedNotice
                      : locationNotice.kind === 'gpsFailed'
                      ? av.homeExtra.gpsFailedNotice
                      : fmt(av.homeExtra.presetNotice, {
                          name: av.homeExtra.presetLocations[locationNotice.presetId],
                        })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLocationNotice(null)}
                  className="text-slate-500 hover:text-slate-900"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Row: Google Maps Real-Time Highway Traffic & Coastal Arteries */}
          <div className="pt-2.5 border-t border-amber-300/70 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Car className="w-4 h-4 text-orange-600" />
                <span>{av.homeExtra.highwayTitle}</span>
              </span>

              {/* Direct Link to Google Maps Live Traffic */}
              <a
                href={
                  userLocation
                    ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.latitude},${userLocation.longitude}&destination=31.62,131.40&travelmode=driving`
                    : 'https://www.google.com/maps/@31.62,131.40,12z/data=!5m1!1e1'
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-950 hover:text-slate-900 bg-amber-300 hover:bg-amber-400 px-2.5 py-1 rounded-lg border border-amber-500/50 shadow-2xs transition-colors"
                title={av.homeExtra.openTrafficMapTitle}
              >
                <span>{av.homeExtra.openTrafficMap}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {getNichinanTrafficOverview(congestionRefreshVersion, currentLanguage).map((highway, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-white/90 border border-amber-200 flex flex-col justify-between text-xs space-y-1 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-extrabold text-slate-900 truncate">{highway.name}</span>
                    <span
                      className={`text-xs font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        highway.status === 'congested'
                          ? 'bg-rose-100 text-rose-800'
                          : highway.status === 'moderate'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {highway.speedKmH}km/h
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-snug">{highway.statusText}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Row 3: Sort Selector Bar */}
          <div className="pt-2.5 border-t border-amber-300/70 flex items-center justify-between gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <ArrowUpDown className="w-3.5 h-3.5 text-orange-600" />
              <span className="text-slate-700 text-xs font-semibold">{t.sortLabel}</span>
              <div className="inline-flex rounded-lg bg-white/90 p-0.5 border border-amber-300">
                <button
                  type="button"
                  onClick={() => {
                    setSortBy('default');
                    scrollToSpotResults();
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'default'
                      ? 'bg-amber-400 text-slate-950 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.sortDefault}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!userLocation) {
                      handleRequestLocation();
                    } else {
                      setSortBy('nearest');
                    }
                    scrollToSpotResults();
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'nearest'
                      ? 'bg-amber-400 text-slate-950 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title={userLocation ? t.sortNearest : t.sortNearestNeedsGps}
                >
                  {t.sortNearest} {userLocation ? '' : t.sortNearestNeedsGps}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortBy('least_crowded');
                    scrollToSpotResults();
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'least_crowded'
                      ? 'bg-amber-400 text-slate-950 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.sortLeastCrowded}
                </button>
              </div>
            </div>

            {/* Active filtered count */}
            <span className="text-xs text-slate-700 font-medium">
              {t.displayCount} <strong className="text-slate-950 font-extrabold">{filteredSpots.length}</strong> / {spots.length} {t.itemsCount}
            </span>
          </div>
        </div>

        {/* Anchor Target for Smooth Scroll to Filtered Spot Results */}
        <div
          id="spot-results-anchor"
          ref={spotResultsRef}
          className="scroll-mt-28 sm:scroll-mt-24 pt-1 flex items-center justify-between gap-2 flex-wrap text-xs"
        >
          <span
            className={`font-bold flex items-center gap-1.5 ${
              currentTheme === 'night' ? 'text-slate-200' : 'text-slate-700'
            }`}
          >
            <MapPin
              className={`w-3.5 h-3.5 ${
                currentTheme === 'night' ? 'text-sky-400' : 'text-sky-600'
              }`}
            />
            <span>
              {t.matchingCount}{' '}
              <strong
                className={`font-extrabold text-sm ${
                  currentTheme === 'night' ? 'text-sky-300' : 'text-sky-700'
                }`}
              >
                {filteredSpots.length}
              </strong>{' '}
              {t.itemsCount}
            </span>
          </span>

          {operatingStatusMap.size > 0 && (
            <span
              className={`font-semibold px-2.5 py-1 rounded-lg border ${
                currentTheme === 'night'
                  ? 'bg-slate-900/90 border-slate-700 text-slate-200'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {fmt(av.operatingStatus.summaryOpenCount, {
                open: operatingCounts.open,
                closed: operatingCounts.closed,
              })}
            </span>
          )}
        </div>

        {/* Active Bookmarked Spots Filtered View Banner */}
        {onlyFavorites && (
          <div className="bg-gradient-to-r from-rose-50 via-white to-amber-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200">
                <Heart className="w-5 h-5 fill-rose-500 text-rose-500" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-slate-900">
                    {t.favoritesBannerTitle}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                    {favoriteSpotIds.length} {t.itemsCount}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{t.favoritesBannerDesc}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOnlyFavorites(false)}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold border border-slate-200 shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              {t.showAllSpotsBtn}
            </button>
          </div>
        )}

        {/* Spot Cards Grid */}
        {filteredSpots.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {filteredSpots.map((spot) => (
              <SpotCard
                key={spot.id}
                spot={spot}
                currentTheme={currentTheme}
                onBookSpot={(s) => onGoToBooking(s)}
                liveCongestion={congestionMap.get(spot.id)}
                operatingStatus={operatingStatusMap.get(spot.id)}
                userLocation={userLocation}
                onRequestLocation={handleRequestLocation}
                currentLanguage={currentLanguage}
                isFavorite={favoriteSpotIds.includes(spot.id)}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="py-12 px-4 text-center bg-white text-slate-900 rounded-2xl border border-dashed border-slate-300 space-y-2">
            {onlyFavorites && favoriteSpotIds.length === 0 ? (
              <>
                <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-400 flex items-center justify-center mx-auto mb-2">
                  <Heart className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  {t.noFavoritesFound}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {t.noFavoritesHint}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyFavorites(false);
                    setTimeFilter('all');
                  }}
                  className="mt-3 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors cursor-pointer shadow-xs"
                >
                  {t.showAllSpotsBtn}
                </button>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-slate-600">
                  {t.noSpotsFound}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {t.noSpotsHint}
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-sky-100 text-sky-700 text-xs font-bold hover:bg-sky-200 cursor-pointer"
                >
                  {t.resetFilters}
                </button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
