/**
 * Weather Service for Nichinan Tourism Spots
 * Uses Open-Meteo API for real-time weather, temperature, and precipitation forecasts.
 */

import { Language } from '../i18n/translations';
import { getAppViewT } from '../i18n/appViewTranslations';
import { SPOT_COORDINATES } from './coursePlannerService';

export interface HourlyForecastItem {
  time: string; // e.g. "15:00"
  temp: number; // e.g. 19.5
  pop: number; // e.g. 10%
  weatherCode: number;
}

export interface DailyForecastItem {
  date: string; // e.g. "2026-11-29"
  weatherCode: number;
  weatherText: string;
  weatherCategory: 'clear' | 'partly_cloudy' | 'cloudy' | 'rain' | 'thunder' | 'fog';
  tempMax: number;
  tempMin: number;
  popMax: number;
}

export interface SpotWeatherData {
  spotId: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitation: number;
  precipitationProb: number;
  weatherCode: number;
  weatherText: string;
  weatherCategory: 'clear' | 'partly_cloudy' | 'cloudy' | 'rain' | 'thunder' | 'fog';
  windSpeedKmH: number;
  tourismAdvice: string;
  dailyMax: number;
  dailyMin: number;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
  fetchedAt: string;
}

interface RawSpotWeather {
  spotId: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitation: number;
  precipitationProb: number;
  weatherCode: number;
  windSpeedKmH: number;
  dailyMax: number;
  dailyMin: number;
  hourly: HourlyForecastItem[];
  dailyRaw: {
    date: string;
    weatherCode: number;
    tempMax: number;
    tempMin: number;
    popMax: number;
  }[];
  fetchedAtTimestamp: number;
  isFallback: boolean;
}

// Cache raw meteorological payloads per spotId (expires after 10 minutes) and deduplicate concurrent requests
const rawWeatherCache = new Map<string, RawSpotWeather>();
const inFlightRawRequests = new Map<string, Promise<RawSpotWeather>>();
const CACHE_TTL_MS = 10 * 60 * 1000;

// WMO Weather Code interpreter
export function interpretWeatherCode(
  code: number,
  lang: Language | string = 'ja'
): { text: string; category: SpotWeatherData['weatherCategory'] } {
  const codes = getAppViewT(lang).weather.codes;

  switch (code) {
    case 0:
      return { text: codes.c0, category: 'clear' };
    case 1:
      return { text: codes.c1, category: 'clear' };
    case 2:
      return { text: codes.c2, category: 'partly_cloudy' };
    case 3:
      return { text: codes.c3, category: 'cloudy' };
    case 45:
    case 48:
      return { text: codes.fog, category: 'fog' };
    case 51:
    case 53:
    case 55:
      return { text: codes.drizzle, category: 'rain' };
    case 61:
    case 63:
    case 65:
      return { text: codes.rain, category: 'rain' };
    case 80:
    case 81:
    case 82:
      return { text: codes.showers, category: 'rain' };
    case 95:
    case 96:
    case 99:
      return { text: codes.thunder, category: 'thunder' };
    default:
      if (code < 10) {
        return { text: codes.fine, category: 'clear' };
      }
      return { text: codes.rainy, category: 'rain' };
  }
}

// Generate practical tourism advice based on weather parameters and spot characteristics
export function generateTourismAdvice(
  spotId: string,
  weatherCategory: SpotWeatherData['weatherCategory'],
  precipitationProb: number,
  windSpeedKmH: number,
  temp: number,
  lang: Language | string = 'ja'
): string {
  const isCoastSpot =
    spotId === 'spot-sunmesse' ||
    spotId === 'spot-udo-shrine' ||
    spotId === 'spot-ocean-kayak' ||
    spotId === 'spot-nango-onsen' ||
    spotId === 'spot-michi-nango' ||
    spotId === 'spot-marine-viewer-nango';

  const adv = getAppViewT(lang).weather.advice;

  if (precipitationProb >= 50 || weatherCategory === 'rain' || weatherCategory === 'thunder') {
    return isCoastSpot ? adv.rainCoast : adv.rainOther;
  }

  if (windSpeedKmH >= 25 && isCoastSpot) {
    return adv.windCoast;
  }

  if (weatherCategory === 'clear' || weatherCategory === 'partly_cloudy') {
    if (spotId === 'spot-stargazing-tour' || spotId === 'spot-nango-onsen') {
      return adv.clearStars;
    }
    if (spotId === 'spot-ocean-kayak' || spotId === 'spot-marine-viewer-nango') {
      return adv.clearMarine;
    }
    if (temp >= 25) {
      return adv.clearWarm;
    }
    return adv.clearDefault;
  }

  return adv.mildDefault;
}

function buildSpotWeatherData(raw: RawSpotWeather, lang: Language | string): SpotWeatherData {
  const { text: weatherText, category: weatherCategory } = interpretWeatherCode(raw.weatherCode, lang);
  const advice = generateTourismAdvice(
    raw.spotId,
    weatherCategory,
    raw.precipitationProb,
    raw.windSpeedKmH,
    raw.temperature,
    lang
  );

  let fetchedAt = '';
  if (raw.isFallback) {
    fetchedAt = getAppViewT(lang).weather.realtimeEst;
  } else {
    try {
      fetchedAt = new Date(raw.fetchedAtTimestamp).toLocaleTimeString(lang || 'ja-JP', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      fetchedAt = new Date(raw.fetchedAtTimestamp).toLocaleTimeString('ja-JP', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }

  const daily: DailyForecastItem[] = raw.dailyRaw.map((item) => {
    const dInterp = interpretWeatherCode(item.weatherCode, lang);
    return {
      date: item.date,
      weatherCode: item.weatherCode,
      weatherText: dInterp.text,
      weatherCategory: dInterp.category,
      tempMax: item.tempMax,
      tempMin: item.tempMin,
      popMax: item.popMax,
    };
  });

  return {
    spotId: raw.spotId,
    temperature: raw.temperature,
    apparentTemperature: raw.apparentTemperature,
    humidity: raw.humidity,
    precipitation: raw.precipitation,
    precipitationProb: raw.precipitationProb,
    weatherCode: raw.weatherCode,
    weatherText,
    weatherCategory,
    windSpeedKmH: raw.windSpeedKmH,
    tourismAdvice: advice,
    dailyMax: raw.dailyMax,
    dailyMin: raw.dailyMin,
    hourly: raw.hourly,
    daily,
    fetchedAt,
  };
}

/**
 * Synchronously get cached weather for a spot if already fetched and fresh.
 */
export function getCachedSpotWeather(
  spotId: string,
  lang: Language | string = 'ja'
): SpotWeatherData | null {
  const cached = rawWeatherCache.get(spotId);
  if (cached && Date.now() - cached.fetchedAtTimestamp < CACHE_TTL_MS) {
    return buildSpotWeatherData(cached, lang);
  }
  return null;
}

async function fetchRawSpotWeather(spotId: string, forceRefresh = false): Promise<RawSpotWeather> {
  const now = Date.now();
  const cached = rawWeatherCache.get(spotId);
  if (!forceRefresh && cached && now - cached.fetchedAtTimestamp < CACHE_TTL_MS) {
    return cached;
  }

  if (!forceRefresh) {
    const existing = inFlightRawRequests.get(spotId);
    if (existing) {
      return existing;
    }
  }

  const coords = SPOT_COORDINATES[spotId] || { lat: 31.62, lng: 131.4 };

  const promise = (async (): Promise<RawSpotWeather> => {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&hourly=precipitation_probability,temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=3`;

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Open-Meteo returned HTTP ${res.status}`);
      }

      const json = await res.json();
      const current = json.current;
      const hourly = json.hourly;
      const daily = json.daily;

      const weatherCode = current?.weather_code ?? 0;

      // Current hour index in hourly array
      const currentIsoTime = current?.time || '';
      let currentHourIndex = 0;
      if (hourly?.time && Array.isArray(hourly.time)) {
        const idx = hourly.time.findIndex((t: string) => t.startsWith(currentIsoTime.slice(0, 13)));
        currentHourIndex = idx >= 0 ? idx : 0;
      }

      const currentPop =
        hourly?.precipitation_probability?.[currentHourIndex] ??
        daily?.precipitation_probability_max?.[0] ??
        0;

      const hourlyItems: HourlyForecastItem[] = [];
      if (hourly?.time && Array.isArray(hourly.time)) {
        for (let i = currentHourIndex; i < currentHourIndex + 6 && i < hourly.time.length; i++) {
          const rawTime = hourly.time[i];
          const hourStr = rawTime.includes('T') ? rawTime.split('T')[1].slice(0, 5) : `${i}:00`;
          hourlyItems.push({
            time: hourStr,
            temp: Math.round((hourly.temperature_2m?.[i] ?? 18) * 10) / 10,
            pop: hourly.precipitation_probability?.[i] ?? 0,
            weatherCode: hourly.weather_code?.[i] ?? 0,
          });
        }
      }

      const temp = Math.round((current?.temperature_2m ?? 18) * 10) / 10;
      const apparent = Math.round((current?.apparent_temperature ?? temp) * 10) / 10;
      const humidity = Math.round(current?.relative_humidity_2m ?? 60);
      const windSpeed = Math.round(current?.wind_speed_10m ?? 10);
      const precipMm = Math.round((current?.precipitation ?? 0) * 10) / 10;
      const dailyMax = Math.round((daily?.temperature_2m_max?.[0] ?? temp + 3) * 10) / 10;
      const dailyMin = Math.round((daily?.temperature_2m_min?.[0] ?? temp - 4) * 10) / 10;

      const dailyRaw: RawSpotWeather['dailyRaw'] = [];
      if (daily?.time && Array.isArray(daily.time)) {
        for (let d = 0; d < Math.min(3, daily.time.length); d++) {
          dailyRaw.push({
            date: daily.time[d],
            weatherCode: daily.weather_code?.[d] ?? weatherCode,
            tempMax: Math.round((daily.temperature_2m_max?.[d] ?? temp + 3) * 10) / 10,
            tempMin: Math.round((daily.temperature_2m_min?.[d] ?? temp - 4) * 10) / 10,
            popMax: daily.precipitation_probability_max?.[d] ?? currentPop,
          });
        }
      }

      const rawResult: RawSpotWeather = {
        spotId,
        temperature: temp,
        apparentTemperature: apparent,
        humidity,
        precipitation: precipMm,
        precipitationProb: currentPop,
        weatherCode,
        windSpeedKmH: windSpeed,
        dailyMax,
        dailyMin,
        hourly: hourlyItems,
        dailyRaw,
        fetchedAtTimestamp: Date.now(),
        isFallback: false,
      };

      rawWeatherCache.set(spotId, rawResult);
      return rawResult;
    } catch (error) {
      console.warn(`[WeatherService] API error for spot ${spotId}, using local fallback:`, error);
      const fb = buildRawFallbackWeather(spotId);
      rawWeatherCache.set(spotId, fb);
      return fb;
    } finally {
      inFlightRawRequests.delete(spotId);
    }
  })();

  inFlightRawRequests.set(spotId, promise);
  return promise;
}

function buildRawFallbackWeather(spotId: string): RawSpotWeather {
  const hour = new Date().getHours();
  const baseTemp = hour >= 10 && hour <= 15 ? 20.4 : hour >= 16 && hour <= 18 ? 18.2 : 15.6;
  const windSpeed = spotId === 'spot-udo-shrine' || spotId === 'spot-sunmesse' ? 14 : 9;

  const hourlyItems: HourlyForecastItem[] = [];
  for (let i = 0; i < 6; i++) {
    const h = (hour + i) % 24;
    hourlyItems.push({
      time: `${h < 10 ? '0' : ''}${h}:00`,
      temp: Math.round((baseTemp - i * 0.4) * 10) / 10,
      pop: 10,
      weatherCode: 1,
    });
  }

  const today = new Date();
  const dailyRaw: RawSpotWeather['dailyRaw'] = [0, 1, 2].map((offset) => {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    return {
      date: d.toISOString().split('T')[0],
      weatherCode: offset === 2 ? 2 : 1,
      tempMax: offset === 1 ? 21.5 : offset === 2 ? 20.0 : 22.0,
      tempMin: offset === 1 ? 13.8 : offset === 2 ? 14.2 : 14.5,
      popMax: offset === 0 ? 10 : offset === 1 ? 20 : 30,
    };
  });

  return {
    spotId,
    temperature: baseTemp,
    apparentTemperature: baseTemp + 0.5,
    humidity: 58,
    precipitation: 0,
    precipitationProb: 10,
    weatherCode: 1,
    windSpeedKmH: windSpeed,
    dailyMax: 22.0,
    dailyMin: 14.5,
    hourly: hourlyItems,
    dailyRaw,
    fetchedAtTimestamp: Date.now(),
    isFallback: true,
  };
}

/**
 * Fetch real-time weather for a specific spot by ID.
 * Deduplicates in-flight requests and caches raw data for 10 minutes.
 */
export async function fetchSpotWeather(
  spotId: string,
  lang: Language | string = 'ja',
  forceRefresh = false
): Promise<SpotWeatherData> {
  const raw = await fetchRawSpotWeather(spotId, forceRefresh);
  return buildSpotWeatherData(raw, lang);
}

/**
 * High-fidelity fallback based on Nichinan's subtropical climate
 * ensuring the UI always presents useful, sensible planning data even offline.
 */
export function getRealisticFallbackWeather(
  spotId: string,
  lang: Language | string = 'ja'
): SpotWeatherData {
  const hour = new Date().getHours();
  // Daylight curve
  const baseTemp = hour >= 10 && hour <= 15 ? 20.4 : hour >= 16 && hour <= 18 ? 18.2 : 15.6;
  const weatherCode = 1; // Mainly Clear
  const { text: weatherText, category: weatherCategory } = interpretWeatherCode(weatherCode, lang);
  const pop = 10;
  const windSpeed = spotId === 'spot-udo-shrine' || spotId === 'spot-sunmesse' ? 14 : 9;

  const hourlyItems: HourlyForecastItem[] = [];
  for (let i = 0; i < 6; i++) {
    const h = (hour + i) % 24;
    hourlyItems.push({
      time: `${h < 10 ? '0' : ''}${h}:00`,
      temp: Math.round((baseTemp - (i * 0.4)) * 10) / 10,
      pop: 10,
      weatherCode: 1,
    });
  }

  const advice = generateTourismAdvice(
    spotId,
    weatherCategory,
    pop,
    windSpeed,
    baseTemp,
    lang
  );

  const today = new Date();
  const dailyItems: DailyForecastItem[] = [0, 1, 2].map((offset) => {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    const code = offset === 2 ? 2 : 1;
    const interp = interpretWeatherCode(code, lang);
    return {
      date: d.toISOString().split('T')[0],
      weatherCode: code,
      weatherText: interp.text,
      weatherCategory: interp.category,
      tempMax: offset === 1 ? 21.5 : offset === 2 ? 20.0 : 22.0,
      tempMin: offset === 1 ? 13.8 : offset === 2 ? 14.2 : 14.5,
      popMax: offset === 0 ? 10 : offset === 1 ? 20 : 30,
    };
  });

  return {
    spotId,
    temperature: baseTemp,
    apparentTemperature: baseTemp + 0.5,
    humidity: 58,
    precipitation: 0,
    precipitationProb: pop,
    weatherCode,
    weatherText,
    weatherCategory,
    windSpeedKmH: windSpeed,
    tourismAdvice: advice,
    dailyMax: 22.0,
    dailyMin: 14.5,
    hourly: hourlyItems,
    daily: dailyItems,
    fetchedAt: getAppViewT(lang).weather.realtimeEst,
  };
}
