import React, { useState, useEffect } from 'react';
import {
  fetchSpotWeather,
  SpotWeatherData,
  HourlyForecastItem,
} from '../services/weatherService';
import { Language, UI_TRANSLATIONS } from '../i18n/translations';
import { getAppViewT } from '../i18n/appViewTranslations';
import {
  Sun,
  CloudSun,
  Cloud,
  CloudRain,
  CloudLightning,
  Wind,
  Droplets,
  Umbrella,
  Thermometer,
  Sparkles,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';

interface SpotWeatherWidgetProps {
  spotId: string;
  currentLanguage?: Language;
  defaultExpanded?: boolean;
  compact?: boolean;
}

export const SpotWeatherWidget: React.FC<SpotWeatherWidgetProps> = ({
  spotId,
  currentLanguage = 'ja',
  defaultExpanded = false,
  compact = false,
}) => {
  const [weather, setWeather] = useState<SpotWeatherData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isHourlyOpen, setIsHourlyOpen] = useState<boolean>(defaultExpanded || !compact);

  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.ja;
  const av = getAppViewT(currentLanguage);

  const loadWeather = async (force = false) => {
    if (force) {
      setIsRefreshing(true);
    }
    try {
      const data = await fetchSpotWeather(spotId, currentLanguage);
      setWeather(data);
    } catch (e) {
      console.error('Weather load error:', e);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadWeather();
  }, [spotId, currentLanguage]);

  // Weather Icon Component
  const renderWeatherIcon = (
    category: SpotWeatherData['weatherCategory'],
    className = 'w-5 h-5'
  ) => {
    switch (category) {
      case 'clear':
        return <Sun className={`${className} text-amber-500`} />;
      case 'partly_cloudy':
        return <CloudSun className={`${className} text-amber-600`} />;
      case 'cloudy':
        return <Cloud className={`${className} text-slate-500`} />;
      case 'rain':
        return <CloudRain className={`${className} text-sky-600`} />;
      case 'thunder':
        return <CloudLightning className={`${className} text-indigo-600`} />;
      case 'fog':
        return <Wind className={`${className} text-slate-400`} />;
      default:
        return <Sun className={`${className} text-amber-500`} />;
    }
  };

  // Mini hourly code to icon
  const renderHourlyIcon = (code: number) => {
    if (code === 0 || code === 1) {
      return <Sun className="w-3.5 h-3.5 text-amber-500 mx-auto" />;
    } else if (code === 2) {
      return <CloudSun className="w-3.5 h-3.5 text-amber-600 mx-auto" />;
    } else if (code === 3) {
      return <Cloud className="w-3.5 h-3.5 text-slate-400 mx-auto" />;
    } else if (code >= 51 && code <= 82) {
      return <CloudRain className="w-3.5 h-3.5 text-sky-500 mx-auto" />;
    } else if (code >= 95) {
      return <CloudLightning className="w-3.5 h-3.5 text-indigo-500 mx-auto" />;
    }
    return <Sun className="w-3.5 h-3.5 text-amber-500 mx-auto" />;
  };

  if (isLoading) {
    return compact ? (
      <div className="rounded-xl border border-sky-200 bg-white overflow-hidden shadow-2xs">
        <div className="bg-sky-600 px-2.5 py-1 text-white text-xs font-black flex items-center gap-1.5">
          <Sun className="w-3 h-3 text-amber-200 animate-spin" />
          <span>{t.weatherShortLabel || av.weather.spotWeatherTitle}</span>
        </div>
        <div className="p-2.5 text-xs text-slate-400 animate-pulse">
          {t.weatherTitle}...
        </div>
      </div>
    ) : (
      <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 flex items-center justify-between text-xs text-slate-500 animate-pulse">
        <div className="flex items-center gap-2">
          <Sun className="w-4 h-4 text-amber-400 animate-spin" />
          <span>{t.weatherTitle}...</span>
        </div>
        <span className="text-xs text-slate-400">Loading</span>
      </div>
    );
  }

  if (!weather) return null;

  // POP badge style based on rain probability
  const pop = weather.precipitationProb;
  const popBadgeClass =
    pop >= 50
      ? 'bg-rose-50 text-rose-800 border-rose-300 font-bold'
      : pop >= 25
      ? 'bg-amber-50 text-amber-800 border-amber-300 font-bold'
      : 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold';

  if (compact) {
    return (
      <div className="rounded-xl border border-sky-200 bg-white overflow-hidden shadow-2xs tabular-nums">
        {/* Classic Weather Forecast Top Bar */}
        <div className="bg-gradient-to-r from-sky-600 to-blue-600 px-2.5 py-1 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-black">
            <span>🌤️</span>
            <span>{av.weather.spotWeatherTitle}</span>
          </div>
          <div className="text-[11px] font-bold text-sky-100 flex items-center gap-1">
            <Umbrella className="w-3 h-3 text-sky-200" />
            <span>
              {t.weatherPop} {pop}%
            </span>
          </div>
        </div>

        {/* Main Weather Forecast Row */}
        <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-gradient-to-b from-sky-50/40 to-white">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
              {renderWeatherIcon(weather.weatherCategory, 'w-5 h-5')}
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm sm:text-base font-black text-slate-900">
                  {Math.round(weather.temperature)}°C
                </span>
                <span className="text-xs font-extrabold text-sky-950 truncate">
                  {weather.weatherText}
                </span>
              </div>
              <div className="text-[11px] font-bold flex items-center gap-1">
                <span className="text-rose-600">
                  {av.weather.highShort} {Math.round(weather.dailyMax)}°
                </span>
                <span className="text-slate-300">/</span>
                <span className="text-sky-600">
                  {av.weather.lowShort} {Math.round(weather.dailyMin)}°
                </span>
              </div>
            </div>
          </div>

          {/* 4-Slot Mini Hourly Forecast Strip */}
          {weather.hourly && weather.hourly.length > 0 && (
            <div className="flex items-center gap-1 shrink-0">
              {weather.hourly.slice(0, 4).map((h: HourlyForecastItem, idx: number) => (
                <div
                  key={idx}
                  className="px-1.5 py-1 rounded-md bg-slate-50 border border-slate-200/70 text-center min-w-[36px]"
                >
                  <p className="text-[11px] font-bold text-slate-500 leading-none">
                    {idx === 0 ? av.weather.nowLabel : `${h.time.split(':')[0]}${av.weather.hourSuffix}`}
                  </p>
                  <div className="my-0.5">{renderHourlyIcon(h.weatherCode)}</div>
                  <p className="text-[11px] font-black text-slate-800 leading-none">
                    {Math.round(h.temp)}°
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-sky-200 bg-white overflow-hidden text-xs shadow-xs transition-all">
      {/* Classic Weather Broadcast Header Bar */}
      <div className="bg-gradient-to-r from-sky-600 to-blue-600 px-3 py-2 text-white flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="text-sm">🌤️</span>
          <span className="font-black text-xs">
            {t.weatherTitle}
          </span>
          <span className="text-xs text-sky-100 font-medium hidden sm:inline">
            ({weather.fetchedAt})
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Refresh button */}
          <button
            type="button"
            onClick={() => loadWeather(true)}
            disabled={isRefreshing}
            className="p-1 rounded-md text-sky-100 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
            title={t.weatherRefresh}
            aria-label={t.weatherRefresh}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-white' : ''}`}
            />
          </button>

          {/* Toggle hourly detail */}
          <button
            type="button"
            onClick={() => setIsHourlyOpen(!isHourlyOpen)}
            className="inline-flex items-center gap-0.5 text-xs font-bold text-white bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
          >
            <span>{t.weatherDetailsToggle}</span>
            {isHourlyOpen ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>

      <div className="p-3 bg-gradient-to-b from-sky-50/40 to-white">
      {/* Main Meteorological Metrics Grid */}
      <div className="pb-2 flex items-center justify-between gap-3 flex-wrap">
        {/* Left: Weather condition & Temperature */}
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-xl bg-sky-50 border border-sky-200/80 shadow-inner shrink-0">
            {renderWeatherIcon(weather.weatherCategory, 'w-7 h-7')}
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                {weather.temperature}°C
              </span>
              <span className="text-xs font-extrabold text-sky-950">
                {weather.weatherText}
              </span>
            </div>
            <div className="text-[11px] font-bold flex items-center gap-1.5 flex-wrap">
              <span className="text-slate-600 font-medium">
                {t.weatherApparent} {weather.apparentTemperature}°C
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-rose-600">
                {av.weather.highShort} {Math.round(weather.dailyMax)}°
              </span>
              <span className="text-slate-300">/</span>
              <span className="text-sky-600">
                {av.weather.lowShort} {Math.round(weather.dailyMin)}°
              </span>
            </div>
          </div>
        </div>

        {/* Right: Chance of Precipitation & Wind/Humidity */}
        <div className="flex items-center gap-2">
          {/* Precipitation Chance Badge */}
          <div
            className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 text-xs shadow-2xs ${popBadgeClass}`}
            title={`${t.weatherPop}: ${pop}%`}
          >
            <Umbrella className="w-3.5 h-3.5 shrink-0" />
            <div>
              <span className="text-[11px] block opacity-80 leading-none">
                {t.weatherPop}
              </span>
              <span className="font-black text-xs leading-none">
                {pop}%
              </span>
            </div>
          </div>

          {/* Wind & Humidity Mini Block */}
          <div className="p-1.5 rounded-xl bg-white/90 border border-slate-200/80 text-[11px] text-slate-600 space-y-0.5 min-w-[84px]">
            <div className="flex items-center gap-1">
              <Wind className="w-3 h-3 text-sky-500 shrink-0" />
              <span className="font-semibold">
                {t.weatherWind} {weather.windSpeedKmH} km/h
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Droplets className="w-3 h-3 text-teal-500 shrink-0" />
              <span className="font-semibold">
                {t.weatherHumidity} {weather.humidity}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tourism Planning Advice Box */}
      {weather.tourismAdvice && (
        <div className="mt-1.5 p-2 rounded-lg bg-sky-100/50 border border-sky-200/60 text-xs text-slate-700 leading-relaxed flex items-start gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-sky-900 font-bold mr-1">
              {t.weatherAdviceTitle}:
            </strong>
            <span>{weather.tourismAdvice}</span>
          </div>
        </div>
      )}

      {/* Expandable Upcoming Hourly Forecast Strip */}
      {isHourlyOpen && weather.hourly && weather.hourly.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-sky-100 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 px-0.5">
            <span>{t.weatherHourly}</span>
            <span className="text-[11px] text-slate-500 font-normal">
              {t.weatherHourlyLegend}
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1 text-center">
            {weather.hourly.slice(0, 5).map((hour: HourlyForecastItem, idx: number) => (
              <div
                key={idx}
                className="p-1.5 rounded-lg bg-white border border-slate-200/90 shadow-2xs space-y-1"
              >
                <p className="text-[11px] font-bold text-slate-500">{hour.time}</p>
                <div className="py-0.5">{renderHourlyIcon(hour.weatherCode)}</div>
                <p className="text-xs font-black text-slate-800">{hour.temp}°</p>
                <p
                  className={`text-[11px] font-bold rounded px-0.5 ${
                    hour.pop >= 40
                      ? 'text-rose-700 bg-rose-50'
                      : hour.pop >= 20
                      ? 'text-amber-700 bg-amber-50'
                      : 'text-sky-700 bg-sky-50'
                  }`}
                >
                  {hour.pop}%
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
