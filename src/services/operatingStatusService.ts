import {
  ManualOperatingOverride,
  SpotOperatingStatus,
} from '../types';
import { Language } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';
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

interface TimeWindow {
  startMin: number; // minutes from 00:00
  endMin: number;   // minutes from 00:00
}

interface SpotOperatingSchedule {
  sensitivity: WeatherSensitivity;
  closedWeekdays?: number[]; // 0=Sun .. 6=Sat (JST)
  is24h?: boolean;
  windows?: TimeWindow[];
  getSeasonalWindows?: (month: number) => TimeWindow[];
  getHoursDisplay?: (month: number, openAllDayText: string) => string;
}

const m = (h: number, min: number) => h * 60 + min;

const SPOT_SCHEDULES: Record<string, SpotOperatingSchedule> = {
  'spot-sunmesse': {
    sensitivity: 'coastal',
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
    windows: [{ startMin: m(9, 0), endMin: m(18, 0) }],
    getHoursDisplay: () => '09:00 - 18:00',
  },
  'spot-aburatsu-bar': {
    sensitivity: 'indoor',
    windows: [
      { startMin: m(11, 30), endMin: m(15, 0) },
      { startMin: m(17, 30), endMin: m(23, 0) },
    ],
    getHoursDisplay: () => '11:30 - 15:00 / 17:30 - 23:00',
  },
  'spot-nango-onsen': {
    sensitivity: 'onsen',
    windows: [{ startMin: m(10, 0), endMin: m(21, 30) }],
    getHoursDisplay: () => '10:00 - 21:30',
  },
  'spot-katsuo-aburi': {
    sensitivity: 'indoor',
    windows: [
      { startMin: m(11, 0), endMin: m(14, 30) },
      { startMin: m(17, 0), endMin: m(21, 0) },
    ],
    getHoursDisplay: () => '11:00 - 14:30 / 17:00 - 21:00',
  },
  'spot-stargazing-tour': {
    sensitivity: 'stargazing',
    windows: [{ startMin: m(19, 30), endMin: m(21, 15) }],
    getHoursDisplay: () => '19:45 - 21:15',
  },
  'spot-michi-nango': {
    sensitivity: 'coastal',
    windows: [{ startMin: m(8, 30), endMin: m(17, 0) }],
    getHoursDisplay: () => '08:30 - 17:00',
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
    windows: [{ startMin: m(9, 30), endMin: m(16, 0) }],
    getHoursDisplay: () => '09:30 - 16:00',
  },
  'spot-odotsu-beach': {
    sensitivity: 'beach',
    is24h: true,
    getHoursDisplay: (_, openAllDayText) => openAllDayText,
  },
  'spot-marine-viewer-nango': {
    sensitivity: 'marine',
    closedWeekdays: [3], // Closed on Wednesdays
    windows: [{ startMin: m(9, 0), endMin: m(15, 45) }],
    getHoursDisplay: () => '09:00 - 15:45',
  },
};

export interface NichinanJstClock {
  month: number;
  dayOfWeek: number; // 0=Sun .. 6=Sat
  minutesSinceMidnight: number;
  timeStr: string;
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

export function getNichinanJstClock(now: Date = new Date()): NichinanJstClock {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tokyo',
      month: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const getVal = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const month = Number(getVal('month')) || now.getMonth() + 1;
    const weekdayStr = getVal('weekday');
    const dayOfWeek = WEEKDAY_MAP[weekdayStr] ?? now.getDay();
    let hour = Number(getVal('hour'));
    if (hour === 24) hour = 0;
    const minute = Number(getVal('minute')) || 0;
    return {
      month,
      dayOfWeek,
      minutesSinceMidnight: hour * 60 + minute,
      timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    };
  } catch {
    const hour = now.getHours();
    const minute = now.getMinutes();
    return {
      month: now.getMonth() + 1,
      dayOfWeek: now.getDay(),
      minutesSinceMidnight: hour * 60 + minute,
      timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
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
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  // 2. Regular weekly holiday check (e.g., Wednesdays for Marine Viewer Nango)
  if (schedule.closedWeekdays?.includes(clock.dayOfWeek)) {
    return {
      spotId,
      code: 'closed_holiday',
      isOpen: false,
      badgeLabel: os.badges.closedHoliday,
      reason: os.reasons.closedHolidayWed,
      todayHoursText,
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

  // 3. Severe weather suspension check from real-time weather data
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
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    }
  }

  // 4. Outside operating hours check
  if (!isWithinHours) {
    return {
      spotId,
      code: 'closed_hours',
      isOpen: false,
      badgeLabel: os.badges.closedHours,
      reason: fmt(os.reasons.closedHours, { hours: todayHoursText }),
      todayHoursText,
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  // 5. Open now — check moderate weather advisories or normal open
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
          manualOverride,
          checkedAt: clock.timeStr,
        };
      }
    } else if (wCat === 'rain' || precip >= 1) {
      // indoor / town_indoor in rain
      return {
        spotId,
        code: 'open',
        isOpen: true,
        badgeLabel: os.badges.open,
        reason: fmt(os.reasons.openIndoorRain, vars),
        todayHoursText,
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
      manualOverride,
      checkedAt: clock.timeStr,
    };
  }

  // Fallback before weather resolves
  return {
    spotId,
    code: 'open',
    isOpen: true,
    badgeLabel: os.badges.open,
    reason: todayHoursText,
    todayHoursText,
    manualOverride,
    checkedAt: clock.timeStr,
  };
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
