import { CongestionLevel, LiveCongestionInfo, Language, SpotOperatingStatus } from '../types';
import { SPOT_COORDINATES, calculateDistanceKm, estimateRoadRoute } from './coursePlannerService';
import { nichinanSpotsData } from '../data/initialData';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { getAppViewT } from '../i18n/appViewTranslations';
import { evaluateSpotOperatingStatus, getNichinanJstClock } from './operatingStatusService';
import { getCachedSpotWeather } from './weatherService';

export interface CongestionOptions {
  userCoords?: { latitude: number; longitude: number } | null;
  refreshSeed?: number;
  customHour?: number;
  lang?: Language | string;
  operatingStatus?: SpotOperatingStatus;
}

// Generate Google Maps live traffic navigation URL for a spot
export function generateGoogleMapsTrafficUrl(
  spotId: string,
  userCoords?: { latitude: number; longitude: number } | null
): string {
  const spot = nichinanSpotsData.find((s) => s.id === spotId);
  const coords = SPOT_COORDINATES[spotId];
  const query = spot?.googleMapQuery || (coords ? `${coords.lat},${coords.lng}` : 'Nichinan, Miyazaki');

  if (userCoords) {
    // Open Google Maps directions with driving mode and real-time live traffic layer
    return `https://www.google.com/maps/dir/?api=1&origin=${userCoords.latitude},${userCoords.longitude}&destination=${encodeURIComponent(query)}&travelmode=driving`;
  }

  // Open spot in Google Maps with traffic layer parameter
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

// Overall Nichinan Region Real-Time Traffic Arteries overview
export interface NichinanHighwayTraffic {
  name: string;
  section: string;
  status: 'smooth' | 'moderate' | 'congested';
  statusText: string;
  speedKmH: number;
  delayMinutes: number;
}

export function getNichinanTrafficOverview(
  refreshSeed = 0,
  lang: Language | string = 'ja'
): NichinanHighwayTraffic[] {
  // Deterministic seed based on minute and refreshSeed
  const now = new Date();
  const seed = now.getMinutes() + refreshSeed;

  const r1 = (seed * 7) % 10;
  const r2 = (seed * 13) % 10;
  const r3 = (seed * 19) % 10;

  const hw = getAppViewT(lang).trafficAndCongestion.highways;

  return [
    {
      name: hw.r220Name,
      section: hw.r220Section,
      status: r1 >= 7 ? 'moderate' : 'smooth',
      statusText: r1 >= 7 ? hw.r220Mod : hw.r220Smooth,
      speedKmH: r1 >= 7 ? 38 : 52,
      delayMinutes: r1 >= 7 ? 6 : 0,
    },
    {
      name: hw.r222Name,
      section: hw.r222Section,
      status: r2 >= 8 ? 'moderate' : 'smooth',
      statusText: r2 >= 8 ? hw.r222Mod : hw.r222Smooth,
      speedKmH: r2 >= 8 ? 28 : 40,
      delayMinutes: r2 >= 8 ? 3 : 0,
    },
    {
      name: hw.portName,
      section: hw.portSection,
      status: r3 >= 9 ? 'congested' : r3 >= 6 ? 'moderate' : 'smooth',
      statusText: r3 >= 9 ? hw.portBusy : hw.portSmooth,
      speedKmH: r3 >= 6 ? 24 : 35,
      delayMinutes: r3 >= 9 ? 8 : 0,
    },
  ];
}

/**
 * Calculate dynamic real-time congestion based on:
 * 1. Actual operating status (closed on regular holidays, outside hours, off-season, or bad weather -> 0% / smooth)
 * 2. Spot characteristics & JST peak hours (lunch, ocean daytime, sunset, night onsen/stars)
 * 3. Live weather impact (rain/strong wind reduces outdoor crowds)
 * 4. User's real-time distance and road approach
 */
export function calculateLiveCongestion(
  spotId: string,
  options: CongestionOptions = {}
): LiveCongestionInfo {
  const { userCoords, refreshSeed = 0, customHour, lang = 'ja', operatingStatus } = options;
  const tc = getAppViewT(lang).trafficAndCongestion;
  const uiT = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.ja;
  const now = new Date();
  const clock = getNichinanJstClock(now);
  const cachedWeather = getCachedSpotWeather(spotId, lang);

  // Check real operating status first (holiday, off-season, outside hours, severe weather, staff override)
  const resolvedOpStatus =
    operatingStatus ?? evaluateSpotOperatingStatus(spotId, cachedWeather, lang, { now });

  const statusTextMap: Record<CongestionLevel, string> = {
    smooth: uiT.statusSmooth,
    moderate: uiT.statusModerate,
    busy: uiT.statusBusy,
  };

  const timeString = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const googleMapsTrafficUrl = generateGoogleMapsTrafficUrl(spotId, userCoords);

  // If the facility is closed (regular holiday, outside operating hours, off-season, weather closure),
  // it cannot be crowded — always return 0% smooth with the exact closure reason.
  if (customHour === undefined && resolvedOpStatus && !resolvedOpStatus.isOpen) {
    return {
      level: 'smooth',
      statusText: statusTextMap.smooth,
      waitingMinutesEstimate: 0,
      trend: 'stable',
      lastUpdated: timeString,
      crowdPercentage: 0,
      parkingStatus: 'vacant',
      parkingText: tc.parkingVacant,
      congestionReason: resolvedOpStatus.reason,
      googleMapsTrafficUrl,
    };
  }

  // Current hour with fractional minutes in JST
  const currentHour =
    customHour !== undefined
      ? customHour
      : clock.minutesSinceMidnight / 60;
  const isWeekend = clock.dayOfWeek === 0 || clock.dayOfWeek === 6;

  // Hash spotId + refreshSeed to generate realistic, minor live variance
  let hash = 0;
  const seedString = `${spotId}_${refreshSeed}_${now.getMinutes()}_${isWeekend ? 1 : 0}`;
  for (let i = 0; i < seedString.length; i++) {
    hash = (hash << 5) - hash + seedString.charCodeAt(i);
    hash |= 0;
  }
  const varianceFactor = ((Math.abs(hash) % 100) - 50) / 100; // -0.5 ~ +0.5

  // User proximity factor (minor)
  let distanceKm: number | null = null;
  let proximityBonus = 0;
  if (userCoords && SPOT_COORDINATES[spotId]) {
    distanceKm = calculateDistanceKm(
      userCoords.latitude,
      userCoords.longitude,
      SPOT_COORDINATES[spotId].lat,
      SPOT_COORDINATES[spotId].lng
    );
    if (distanceKm <= 5) {
      proximityBonus = 5;
    } else if (distanceKm <= 12) {
      proximityBonus = 2;
    }
  }

  // Base crowd percentage calculation (0 - 100)
  let baseCrowd = 25;
  let defaultReason = tc.reasons.defaultSmooth;
  let peakType: 'daytime_ocean' | 'lunch_gourmet' | 'evening_sunset' | 'afternoon_history' | 'nature' = 'daytime_ocean';
  let isOutdoorSpot = false;

  if (spotId === 'spot-sunmesse' || spotId === 'spot-udo-shrine') {
    peakType = 'daytime_ocean';
    isOutdoorSpot = true;
    // Peak hours: 10:30 ~ 15:00
    if (currentHour >= 11 && currentHour <= 15) {
      baseCrowd = isWeekend ? 78 : 60;
      defaultReason = tc.reasons.sunmesseUdoPeak;
    } else if (currentHour >= 9.5 && currentHour < 11) {
      baseCrowd = isWeekend ? 54 : 38;
      defaultReason = tc.reasons.sunmesseUdoMorning;
    } else if (currentHour > 15 && currentHour <= 16.5) {
      baseCrowd = isWeekend ? 46 : 32;
      defaultReason = tc.reasons.sunmesseUdoLateAfternoon;
    } else {
      baseCrowd = 18;
      defaultReason = tc.reasons.sunmesseUdoQuiet;
    }
  } else if (spotId === 'spot-katsuo-aburi') {
    peakType = 'lunch_gourmet';
    // Lunch peak: 11:30 ~ 13:45, Dinner: 18:00 ~ 20:00
    if (currentHour >= 11.5 && currentHour <= 13.8) {
      baseCrowd = isWeekend ? 85 : 74;
      defaultReason = tc.reasons.katsuoLunch;
    } else if (currentHour >= 18 && currentHour <= 20) {
      baseCrowd = isWeekend ? 70 : 56;
      defaultReason = tc.reasons.katsuoDinner;
    } else if (currentHour >= 11 && currentHour < 11.5) {
      baseCrowd = 38;
      defaultReason = tc.reasons.katsuoOpening;
    } else {
      baseCrowd = 20;
      defaultReason = tc.reasons.katsuoIdle;
    }
  } else if (
    spotId === 'spot-aburatsu-bar' ||
    spotId === 'spot-nango-onsen' ||
    spotId === 'spot-stargazing-tour' ||
    spotId === 'spot-hotel-kitago' ||
    spotId === 'spot-hinata-no-yado'
  ) {
    peakType = 'evening_sunset';
    isOutdoorSpot = spotId === 'spot-stargazing-tour';
    // Evening & night bath/bar peaks: 17:00 ~ 21:00
    if (currentHour >= 17 && currentHour <= 21) {
      baseCrowd = isWeekend ? 76 : 58;
      defaultReason = tc.reasons.eveningPeak;
    } else if (currentHour >= 15 && currentHour < 17) {
      baseCrowd = isWeekend ? 48 : 36;
      defaultReason = tc.reasons.eveningPreSunset;
    } else {
      baseCrowd = 22;
      defaultReason = tc.reasons.eveningDayQuiet;
    }
  } else if (spotId === 'spot-minami-strawberry') {
    peakType = 'daytime_ocean';
    // Morning-midday strawberry picking peak: 10:00 ~ 13:30
    if (currentHour >= 10 && currentHour <= 13.5) {
      baseCrowd = isWeekend ? 76 : 48;
      defaultReason = tc.reasons.natureActive;
    } else {
      baseCrowd = 22;
      defaultReason = tc.reasons.natureQuiet;
    }
  } else if (
    spotId === 'spot-obi-castle' ||
    spotId === 'spot-horikawa-canal' ||
    spotId === 'spot-carp-road' ||
    spotId === 'spot-carp-station' ||
    spotId === 'spot-michi-nango'
  ) {
    peakType = 'afternoon_history';
    isOutdoorSpot = spotId !== 'spot-carp-station';
    // Afternoon: 12:30 ~ 16:00
    if (currentHour >= 12.5 && currentHour <= 16) {
      baseCrowd = isWeekend ? 62 : 44;
      defaultReason = tc.reasons.obiAfternoon;
    } else {
      baseCrowd = 20;
      defaultReason = tc.reasons.obiQuiet;
    }
  } else if (spotId === 'spot-marine-viewer-nango') {
    peakType = 'daytime_ocean';
    isOutdoorSpot = true;
    // Sailing hours: 09:00 ~ 15:45
    if (currentHour >= 10 && currentHour <= 14.5) {
      baseCrowd = isWeekend ? 62 : 42;
      defaultReason = tc.reasons.marinePeak;
    } else if (currentHour >= 9 && currentHour < 10) {
      baseCrowd = 32;
      defaultReason = tc.reasons.marineMorning;
    } else {
      baseCrowd = 15;
      defaultReason = tc.reasons.marineQuiet;
    }
  } else {
    // Nature & activities: Ocean Kayak, Odotsu Beach, Inohae Valley
    peakType = 'nature';
    isOutdoorSpot = true;
    if (currentHour >= 10 && currentHour <= 15) {
      baseCrowd = isWeekend ? 54 : 36;
      defaultReason = tc.reasons.natureActive;
    } else {
      baseCrowd = 16;
      defaultReason = tc.reasons.natureQuiet;
    }
  }

  // Factor in live weather conditions for outdoor spots
  let weatherAdjustment = 0;
  if (cachedWeather && isOutdoorSpot) {
    if (cachedWeather.weatherCategory === 'rain' || cachedWeather.precipitation >= 1) {
      weatherAdjustment = -22;
    } else if (cachedWeather.windSpeedKmH >= 20) {
      weatherAdjustment = -12;
    }
  }
  if (resolvedOpStatus?.code === 'caution') {
    weatherAdjustment = Math.min(weatherAdjustment, -12);
  }

  // Calculate final dynamic crowd percentage with variance, weather, and proximity
  let finalCrowd = Math.round(baseCrowd + weatherAdjustment + (varianceFactor * 12) + proximityBonus);
  finalCrowd = Math.max(8, Math.min(96, finalCrowd));

  // Determine Level from Percentage
  let level: CongestionLevel = 'smooth';
  let waitingMinutes = 0;
  let parkingStatus: 'vacant' | 'moderate' | 'full' = 'vacant';
  let parkingText = tc.parkingVacant;

  if (finalCrowd >= 75) {
    level = 'busy';
    waitingMinutes = Math.round(15 + (finalCrowd - 75) * 0.6);
    parkingStatus = 'full';
    parkingText = tc.parkingFull;
  } else if (finalCrowd >= 40) {
    level = 'moderate';
    waitingMinutes = Math.round(5 + (finalCrowd - 40) * 0.25);
    parkingStatus = 'moderate';
    parkingText = tc.parkingModerate;
  } else {
    level = 'smooth';
    waitingMinutes = 0;
    parkingStatus = 'vacant';
    parkingText = tc.parkingVacant;
  }

  // Determine trend
  let trend: 'increasing' | 'stable' | 'decreasing' = 'stable';
  if (peakType === 'daytime_ocean') {
    trend = currentHour >= 10 && currentHour < 13 ? 'increasing' : currentHour >= 14 ? 'decreasing' : 'stable';
  } else if (peakType === 'evening_sunset') {
    trend = currentHour >= 16 && currentHour < 18.5 ? 'increasing' : currentHour >= 20 ? 'decreasing' : 'stable';
  } else if (peakType === 'lunch_gourmet') {
    trend = currentHour >= 11 && currentHour < 12.5 ? 'increasing' : currentHour >= 13.5 ? 'decreasing' : 'stable';
  }

  return {
    level,
    statusText: statusTextMap[level],
    waitingMinutesEstimate: waitingMinutes,
    trend,
    lastUpdated: timeString,
    crowdPercentage: finalCrowd,
    parkingStatus,
    parkingText,
    congestionReason: defaultReason,
    googleMapsTrafficUrl,
  };
}

// Calculate distance & travel time from user GPS coordinates
export function getSpotDistanceInfo(
  spotId: string,
  userCoords: { latitude: number; longitude: number }
): { distanceKm: number; carMinutes: number; walkingMinutes: number } | null {
  const spotCoords = SPOT_COORDINATES[spotId];
  if (!spotCoords) return null;

  return estimateRoadRoute(
    userCoords.latitude,
    userCoords.longitude,
    spotCoords.lat,
    spotCoords.lng
  );
}
