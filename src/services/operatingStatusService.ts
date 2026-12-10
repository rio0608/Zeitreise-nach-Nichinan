import {
  ManualOperatingOverride,
  SpotOperatingStatus,
} from '../types';
import { Language } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';
import { AppViewTranslation } from '../i18n/appViewTypes';
import {
  fetchSpotWeather,
  getCachedSpotWeather,
  SpotWeatherData,
} from './weatherService';
import { storageService } from './storageService';

type WeatherSensitivity =
  | 'marine'
  | 'coastal'
  | 'beach'
  | 'valley'
  | 'stargazing'
  | 'onsen'
  | 'indoor'
  | 'town_indoor'
  | 'town_outdoor';

type SeasonKey = keyof AppViewTranslation['operatingStatus']['seasons'];

interface TimeWindow {
  startMin: number; // minutes from 00:00
  endMin: number; // minutes from 00:00
}

interface SpotOperatingSchedule {
  sensitivity: WeatherSensitivity;
  closedWeekdays?: number[]; // 0=Sun .. 6=Sat (JST)
  seasonKey?: SeasonKey;
  isInSeason?: (params: { month: number; day: number }) => boolean;
  is24h?: boolean;
  windows?: TimeWindow[];
  getSeasonalWindows?: (month: number) => TimeWindow[];
  getHoursDisplay?: (month: number, openAllDayText: string) => string;
}

const m = (h: number, min: number) => h * 60 + min;

const SPOT_SCHEDULES: Record<string, SpotOperatingSchedule> = {
  'spot-sunmesse': {
    sensitivity: 'coastal',
    closedWeekdays: [3], // Closed on Wednesdays
    windows: [{ startMin: m(9, 30), endMin: m(17, 0) }],
    getHoursDisplay: () => '09:30 - 17:00',
  },
  'spot-udo-shrine': {
    sensitivity: 'coastal',
    getSeasonalWindows: (month) =>
      month >= 4 && month <= 9
        ? [{ startMin: m(6, 0), endMin: m(18, 0) }]
        : [{ startMin: m(7, 0), endMin: m(17, 0) }],
    getHoursDisplay: (month) =>
      month >= 4 && month <= 9 ? '06:00 - 18:00' : '07:00 - 17:00',
  },
  'spot-obi-castle': {
    sensitivity: 'town_indoor',
    windows: [{ startMin: m(9, 30), endMin: m(21, 30) }],
    getHoursDisplay: () => '09:30 - 21:30',
  },
  'spot-ocean-kayak': {
    sensitivity: 'marine',
    seasonKey: 'summerMarine',
    isInSeason: ({ month }) => month >= 7 && month <= 9, // Jul 1 - Sep 30
    windows: [{ startMin: m(9, 0), endMin: m(18, 0) }],
    getHoursDisplay: () => '09:00 - 18:00',
  },
  'spot-aburatsu-bar': {
    sensitivity: 'indoor',
    windows: [{ startMin: m(9, 0), endMin: m(22, 0) }],
    getHoursDisplay: () => '09:00 - 17:00（周辺店舗 ~22:00）',
  },
  'spot-nango-onsen': {
    sensitivity: 'onsen',
    windows: [{ startMin: m(10, 0), endMin: m(21, 30) }],
    getHoursDisplay: () => '10:00 - 21:30',
  },
  'spot-katsuo-aburi': {
    sensitivity: 'indoor',
    closedWeekdays: [1], // Closed on Mondays
    windows: [{ startMin: m(11, 0), endMin: m(15, 0) }],
    getHoursDisplay: () => '11:00 - 15:00（L.O. 14:30）',
  },
  'spot-stargazing-tour': {
    sensitivity: 'stargazing',
    windows: [{ startMin: m(19, 30), endMin: m(21, 15) }],
    getHoursDisplay: () => '19:45 - 21:15',
  },
  'spot-michi-nango': {
    sensitivity: 'coastal',
    getSeasonalWindows: (month) =>
      month >= 4 && month <= 9
        ? [{ startMin: m(8, 30), endMin: m(18, 0) }]
        : [{ startMin: m(8, 30), endMin: m(17, 0) }],
    getHoursDisplay: (month) =>
      month >= 4 && month <= 9 ? '08:30 - 18:00' : '08:30 - 17:00',
  },
  'spot-inohae-valley': {
    sensitivity: 'valley',
    windows: [{ startMin: m(8, 30), endMin: m(16, 30) }],
    getHoursDisplay: () => '08:30 - 16:30',
  },
  'spot-horikawa-canal': {
    sensitivity: 'town_outdoor',
    is24h: true,
    getHoursDisplay: (_, openAllDayText) => openAllDayText,
  },
  'spot-carp-road': {
    sensitivity: 'town_indoor',
    is24h: true,
    getHoursDisplay: (_, openAllDayText) => openAllDayText,
  },
  'spot-carp-station': {
    sensitivity: 'town_indoor',
    is24h: true,
    getHoursDisplay: (_, openAllDayText) => openAllDayText,
  },
  'spot-hotel-kitago': {
    sensitivity: 'onsen',
    windows: [{ startMin: m(6, 0), endMin: m(23, 0) }],
    getHoursDisplay: () => '06:00 - 23:00',
  },
  'spot-minami-strawberry': {
    sensitivity: 'indoor',
    seasonKey: 'strawberry',
    isInSeason: ({ month, day }) => (month === 1 ? day >= 2 : month >= 2 && month <= 5), // Jan 2 - May 31
    closedWeekdays: [1], // Closed on Mondays
    windows: [{ startMin: m(9, 30), endMin: m(16, 0) }],
    getHoursDisplay: () => '09:30 - 16:00',
  },
  'spot-odotsu-beach': {
    sensitivity: 'beach',
    seasonKey: 'summerBeach',
    isInSeason: ({ month }) => month === 7 || month === 8, // Jul 1 - Aug 31 (Swimming beach season)
    windows: [{ startMin: m(9, 0), endMin: m(17, 0) }],
    getHoursDisplay: () => '09:00 - 17:00',
  },
  'spot-marine-viewer-nango': {
    sensitivity: 'marine',
    closedWeekdays: [3], // Closed on Wednesdays
    windows: [{ startMin: m(9, 0), endMin: m(15, 45) }],
    getHoursDisplay: () => '09:00 - 15:45',
  },
  'spot-hinata-no-yado': {
    sensitivity: 'onsen',
    windows: [
      { startMin: m(6, 0), endMin: m(9, 0) },
      { startMin: m(12, 0), endMin: m(22, 0) },
    ],
    getHoursDisplay: () => '06:00 - 09:00 / 12:00 - 22:00',
  },
};

export interface NichinanJstClock {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number; // 0=Sun .. 6=Sat
  minutesSinceMidnight: number;
  timeStr: string;
  dateStr: string;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getWeekdayLabel(
  dayOfWeek: number,
  weekdays: AppViewTranslation['operatingStatus']['weekdays']
): string {
  switch (dayOfWeek) {
    case 0:
      return weekdays.sun;
    case 1:
      return weekdays.mon;
    case 2:
      return weekdays.tue;
    case 3:
      return weekdays.wed;
    case 4:
      return weekdays.thu;
    case 5:
      return weekdays.fri;
    default:
      return weekdays.sat;
  }
}

export function getNichinanJstClock(now: Date = new Date()): NichinanJstClock {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const getVal = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const year = Number(getVal('year')) || now.getFullYear();
    const month = Number(getVal('month')) || now.getMonth() + 1;
    const day = Number(getVal('day')) || now.getDate();
    const weekdayStr = getVal('weekday');
    const dayOfWeek = WEEKDAY_MAP[weekdayStr] ?? now.getDay();
    let hour = Number(getVal('hour'));
    if (hour === 24) hour = 0;
    const minute = Number(getVal('minute')) || 0;
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return {
      year,
      month,
      day,
      dayOfWeek,
      minutesSinceMidnight: hour * 60 + minute,
      timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      dateStr,
    };
  } catch {
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const hour = now.getHours();
    const minute = now.getMinutes();
    return {
      year,
      month,
      day,
      dayOfWeek: now.getDay(),
      minutesSinceMidnight: hour * 60 + minute,
      timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      dateStr: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }
}

export function evaluateSpotOperatingStatus(
  spotId: string,
  weather: SpotWeatherData | null,
  lang: Language | string = 'ja',
  options?: {
    now?: Date;
    manualOverride?: ManualOperatingOverride;
  }
): SpotOperatingStatus {
  const os = getAppViewT(lang).operatingStatus;
  const clock = getNichinanJstClock(options?.now);
  const schedule: SpotOperatingSchedule = SPOT_SCHEDULES[spotId] || {
    sensitivity: 'coastal',
    is24h: true,
    getHoursDisplay: (_, openAllDayText) => openAllDayText,
  };

  const seasonPeriodText = schedule.seasonKey ? os.seasons[schedule.seasonKey] : undefined;
  const todayHoursText = schedule.getHoursDisplay
    ? schedule.getHoursDisplay(clock.month, os.openAllDayText)
    : os.openAllDayText;

  const manualOverride: ManualOperatingOverride =
    options?.manualOverride ?? storageService.getSpotStatusOverride(spotId);

  // 1. Staff manual overrides take highest precedence
  if (manualOverride === 'force_closed_weather') {
    return {
      spotId,
      code: 'closed_manual',
      isOpen: false,
      badgeLabel: os.badges.closedWeather,
      reason: os.reasons.closedManualWeather,
      todayHoursText,
      seasonPeriodText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  if (manualOverride === 'force_closed_temp') {
    return {
      spotId,
      code: 'closed_manual',
      isOpen: false,
      badgeLabel: os.badges.closedManual,
      reason: os.reasons.closedManualTemp,
      todayHoursText,
      seasonPeriodText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  if (manualOverride === 'force_open') {
    return {
      spotId,
      code: 'open',
      isOpen: true,
      badgeLabel: os.badges.open,
      reason: os.reasons.openManual,
      todayHoursText,
      seasonPeriodText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  // 2. Seasonal / limited-period operating check (e.g., Summer swimming beach, Strawberry picking, Marine season)
  if (schedule.isInSeason && !schedule.isInSeason({ month: clock.month, day: clock.day })) {
    const seasonLabel = seasonPeriodText || os.badges.closedSeason;
    return {
      spotId,
      code: 'closed_season',
      isOpen: false,
      badgeLabel: os.badges.closedSeason,
      reason: fmt(os.reasons.closedSeason, { season: seasonLabel }),
      todayHoursText: seasonPeriodText ? `${seasonPeriodText} (${todayHoursText})` : todayHoursText,
      seasonPeriodText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  // 3. Regular weekly holiday check (e.g., Mondays or Wednesdays)
  if (schedule.closedWeekdays?.includes(clock.dayOfWeek)) {
    const weekdayName = getWeekdayLabel(clock.dayOfWeek, os.weekdays);
    return {
      spotId,
      code: 'closed_holiday',
      isOpen: false,
      badgeLabel: os.badges.closedHoliday,
      reason: fmt(os.reasons.closedHolidayWeekday, { weekday: weekdayName }),
      todayHoursText,
      seasonPeriodText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  // Determine whether within operating hours now
  const windows = schedule.getSeasonalWindows
    ? schedule.getSeasonalWindows(clock.month)
    : schedule.windows;
  const isWithinHours = schedule.is24h
    ? true
    : (windows || []).some(
        (w) => clock.minutesSinceMidnight >= w.startMin && clock.minutesSinceMidnight <= w.endMin
      );

  // 4. Severe weather suspension check from real-time weather data
  if (weather) {
    const wCat = weather.weatherCategory;
    const wind = weather.windSpeedKmH;
    const precip = weather.precipitation;
    const temp = Math.round(weather.temperature);
    const vars = {
      weather: weather.weatherText,
      temp,
      wind,
      precip,
      hours: todayHoursText,
    };

    if (schedule.sensitivity === 'marine') {
      if (wCat === 'thunder' || wind >= 25 || precip >= 3) {
        return {
          spotId,
          code: 'closed_weather',
          isOpen: false,
          badgeLabel: os.badges.closedWeather,
          reason: fmt(os.reasons.closedWeatherMarine, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (schedule.sensitivity === 'valley') {
      if (wCat === 'thunder' || precip >= 4 || wind >= 35) {
        return {
          spotId,
          code: 'closed_weather',
          isOpen: false,
          badgeLabel: os.badges.closedWeather,
          reason: fmt(os.reasons.closedWeatherValley, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (schedule.sensitivity === 'stargazing') {
      if (
        (isWithinHours || clock.minutesSinceMidnight >= m(17, 0)) &&
        (wCat === 'thunder' || wCat === 'rain' || precip >= 1 || wind >= 25)
      ) {
        return {
          spotId,
          code: 'closed_weather',
          isOpen: false,
          badgeLabel: os.badges.closedWeather,
          reason: fmt(os.reasons.closedWeatherStars, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
      if (wind >= 38 || wCat === 'thunder') {
        return {
          spotId,
          code: 'closed_weather',
          isOpen: false,
          badgeLabel: os.badges.closedWeather,
          reason: fmt(os.reasons.closedWeatherStorm, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (schedule.sensitivity === 'beach') {
      if (wCat === 'thunder' || wind >= 28 || precip >= 12) {
        return {
          spotId,
          code: 'closed_weather',
          isOpen: false,
          badgeLabel: os.badges.closedWeather,
          reason: fmt(os.reasons.closedWeatherStorm, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (
      schedule.sensitivity === 'coastal' ||
      schedule.sensitivity === 'town_outdoor'
    ) {
      if (wCat === 'thunder' || wind >= 36 || precip >= 15) {
        return {
          spotId,
          code: 'closed_weather',
          isOpen: false,
          badgeLabel: os.badges.closedWeather,
          reason: fmt(os.reasons.closedWeatherStorm, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else {
      // indoor / onsen / town_indoor only close on typhoon/extreme storm
      if (wind >= 48 || (wCat === 'thunder' && precip >= 20)) {
        return {
          spotId,
          code: 'closed_weather',
          isOpen: false,
          badgeLabel: os.badges.closedWeather,
          reason: fmt(os.reasons.closedWeatherStorm, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    }
  }

  // 5. Outside operating hours check
  if (!isWithinHours) {
    return {
      spotId,
      code: 'closed_hours',
      isOpen: false,
      badgeLabel: os.badges.closedHours,
      reason: fmt(os.reasons.closedHours, { hours: todayHoursText }),
      todayHoursText,
      seasonPeriodText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  // 6. Open now — check moderate weather advisories or normal open
  if (weather) {
    const wCat = weather.weatherCategory;
    const wind = weather.windSpeedKmH;
    const precip = weather.precipitation;
    const pop = weather.precipitationProb;
    const temp = Math.round(weather.temperature);
    const vars = {
      weather: weather.weatherText,
      temp,
      wind,
      precip,
      hours: todayHoursText,
    };

    if (schedule.sensitivity === 'marine') {
      if (wind >= 18) {
        return {
          spotId,
          code: 'caution',
          isOpen: true,
          badgeLabel: os.badges.caution,
          reason: fmt(os.reasons.cautionWind, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
      if (wCat === 'rain' || pop >= 60 || precip >= 0.5) {
        return {
          spotId,
          code: 'caution',
          isOpen: true,
          badgeLabel: os.badges.caution,
          reason: fmt(os.reasons.cautionRain, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (schedule.sensitivity === 'stargazing') {
      if (wCat === 'cloudy' || pop >= 60) {
        return {
          spotId,
          code: 'caution',
          isOpen: true,
          badgeLabel: os.badges.caution,
          reason: fmt(os.reasons.cautionCloudyStars, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (schedule.sensitivity === 'onsen') {
      if (wCat === 'thunder' || wind >= 30) {
        return {
          spotId,
          code: 'caution',
          isOpen: true,
          badgeLabel: os.badges.caution,
          reason: fmt(os.reasons.cautionOnsenOutdoor, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
      if (wCat === 'rain' || precip >= 1) {
        return {
          spotId,
          code: 'open',
          isOpen: true,
          badgeLabel: os.badges.open,
          reason: fmt(os.reasons.openIndoorRain, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (
      schedule.sensitivity === 'coastal' ||
      schedule.sensitivity === 'beach' ||
      schedule.sensitivity === 'valley' ||
      schedule.sensitivity === 'town_outdoor'
    ) {
      if (wind >= 24) {
        return {
          spotId,
          code: 'caution',
          isOpen: true,
          badgeLabel: os.badges.caution,
          reason: fmt(os.reasons.cautionWind, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
      if (wCat === 'rain' || precip >= 0.5 || pop >= 65) {
        return {
          spotId,
          code: 'caution',
          isOpen: true,
          badgeLabel: os.badges.caution,
          reason: fmt(os.reasons.cautionRain, vars),
          todayHoursText,
          seasonPeriodText,
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (wCat === 'rain' || precip >= 1) {
      return {
        spotId,
        code: 'open',
        isOpen: true,
        badgeLabel: os.badges.open,
        reason: fmt(os.reasons.openIndoorRain, vars),
        todayHoursText,
        seasonPeriodText,
        manualOverride,
        checkedAt: clock.timeStr,
      };
    }

    return {
      spotId,
      code: 'open',
      isOpen: true,
      badgeLabel: os.badges.open,
      reason: fmt(schedule.is24h ? os.reasons.open24h : os.reasons.openNormal, vars),
      todayHoursText,
      seasonPeriodText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  return {
    spotId,
    code: 'open',
    isOpen: true,
    badgeLabel: os.badges.open,
    reason: todayHoursText,
    todayHoursText,
    seasonPeriodText,
    manualOverride,
    checkedAt: clock.timeStr,
  };
}

export interface SpotDateAvailability {
  isAvailable: boolean;
  code?: 'closed_season' | 'closed_holiday' | 'closed_manual';
  badgeLabel?: string;
  reason?: string;
  seasonLabel?: string;
  nextOpenDateStr?: string;
}

/**
 * Evaluates whether a given YYYY-MM-DD calendar date falls within the spot's
 * seasonal opening period and non-holiday days (respecting staff overrides for today).
 */
export function evaluateSpotDateAvailability(
  spotId: string,
  dateStr: string,
  lang: Language | string = 'ja',
  manualOverride?: ManualOperatingOverride
): SpotDateAvailability {
  const os = getAppViewT(lang).operatingStatus;
  const schedule = SPOT_SCHEDULES[spotId];
  if (!schedule) {
    return { isAvailable: true };
  }

  const seasonLabel = schedule.seasonKey ? os.seasons[schedule.seasonKey] : undefined;
  const parts = dateStr.split('-').map((v) => parseInt(v, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { isAvailable: true, seasonLabel };
  }

  const [y, mo, da] = parts;
  const targetDate = new Date(y, mo - 1, da, 12, 0, 0);
  const jstTodayStr = getNichinanJstClock().dateStr;
  const resolvedOverride = manualOverride ?? storageService.getSpotStatusOverride(spotId);

  if (dateStr === jstTodayStr) {
    if (resolvedOverride === 'force_open') {
      return { isAvailable: true, seasonLabel };
    }
    if (resolvedOverride === 'force_closed_weather') {
      return {
        isAvailable: false,
        code: 'closed_manual',
        badgeLabel: os.badges.closedWeather,
        reason: os.reasons.closedManualWeather,
        seasonLabel,
        nextOpenDateStr: findNextOpenDateStr(schedule, targetDate),
      };
    }
    if (resolvedOverride === 'force_closed_temp') {
      return {
        isAvailable: false,
        code: 'closed_manual',
        badgeLabel: os.badges.closedManual,
        reason: os.reasons.closedManualTemp,
        seasonLabel,
        nextOpenDateStr: findNextOpenDateStr(schedule, targetDate),
      };
    }
  }

  if (schedule.isInSeason && !schedule.isInSeason({ month: mo, day: da })) {
    return {
      isAvailable: false,
      code: 'closed_season',
      badgeLabel: os.badges.closedSeason,
      reason: fmt(os.reasons.closedSeason, { season: seasonLabel || os.badges.closedSeason }),
      seasonLabel,
      nextOpenDateStr: findNextOpenDateStr(schedule, targetDate),
    };
  }

  const dow = targetDate.getDay();
  if (schedule.closedWeekdays?.includes(dow)) {
    return {
      isAvailable: false,
      code: 'closed_holiday',
      badgeLabel: os.badges.closedHoliday,
      reason: fmt(os.reasons.closedHolidayWeekday, {
        weekday: getWeekdayLabel(dow, os.weekdays),
      }),
      seasonLabel,
      nextOpenDateStr: findNextOpenDateStr(schedule, targetDate),
    };
  }

  return { isAvailable: true, seasonLabel };
}

function findNextOpenDateStr(schedule: SpotOperatingSchedule, fromDate: Date): string {
  const cursor = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate(), 12, 0, 0);
  for (let i = 1; i <= 366; i++) {
    cursor.setDate(cursor.getDate() + 1);
    const mo = cursor.getMonth() + 1;
    const da = cursor.getDate();
    const dow = cursor.getDay();
    const inSeason = schedule.isInSeason ? schedule.isInSeason({ month: mo, day: da }) : true;
    const isHoliday = schedule.closedWeekdays ? schedule.closedWeekdays.includes(dow) : false;
    if (inSeason && !isHoliday) {
      return `${cursor.getFullYear()}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
    }
  }
  return '';
}

export function getCachedSpotOperatingStatus(
  spotId: string,
  lang: Language | string = 'ja'
): SpotOperatingStatus | null {
  const weather = getCachedSpotWeather(spotId, lang);
  if (!weather) return null;
  return evaluateSpotOperatingStatus(spotId, weather, lang);
}

export async function fetchSpotOperatingStatus(
  spotId: string,
  lang: Language | string = 'ja',
  forceRefresh = false
): Promise<SpotOperatingStatus> {
  const weather = await fetchSpotWeather(spotId, lang, forceRefresh);
  return evaluateSpotOperatingStatus(spotId, weather, lang);
}
