import {
  NichinanSpot,
  ModelCourse,
  CourseStep,
  StartLocationId,
  TransportMode,
  TripDuration,
  TripPreference,
  Language,
  SpotOperatingStatus,
} from '../types';
import { nichinanSpotsData } from '../data/initialData';
import { getLocalizedSpot } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';
import { APP_VIEWS_JA_EN } from '../i18n/appViewsJaEn';
import type { SpotWeatherData } from './weatherService';
import {
  evaluateSpotDateAvailability,
  getNichinanJstClock,
} from './operatingStatusService';

export type WeatherConditionChoice = 'auto' | 'sunny' | 'rainy';

export const MARINE_SPOT_IDS = new Set<string>([
  'spot-ocean-kayak',
  'spot-marine-viewer-nango',
  'spot-odotsu-beach',
]);

export const EXPOSED_OUTDOOR_IDS = new Set<string>([
  'spot-sunmesse',
  'spot-udo-shrine',
  'spot-inohae-valley',
  'spot-horikawa-canal',
  'spot-carp-road',
  'spot-stargazing-tour',
]);

export const RAIN_SAFE_INDOOR_IDS = new Set<string>([
  'spot-hinata-no-yado',
  'spot-hotel-kitago',
  'spot-katsuo-aburi',
  'spot-minami-strawberry',
  'spot-obi-castle',
  'spot-michi-nango',
  'spot-carp-station',
  'spot-aburatsu-bar',
]);

export function isWeatherBadForOutdoor(weather: SpotWeatherData | undefined | null): boolean {
  if (!weather) return false;
  return (
    weather.weatherCategory === 'rain' ||
    weather.weatherCategory === 'thunder' ||
    weather.weatherCategory === 'fog' ||
    weather.precipitation >= 0.3 ||
    weather.precipitationProb >= 55 ||
    weather.windSpeedKmH >= 22
  );
}

export function getCourseSpotAdultCost(spot: NichinanSpot): number {
  const jstDow = getNichinanJstClock().dayOfWeek;
  const isWeekend = jstDow === 0 || jstDow === 6;

  switch (spot.id) {
    case 'spot-sunmesse':
      // Regular walk-in adult entrance (¥900 applies only to 15+ group advance booking)
      return 1000;
    case 'spot-obi-castle':
      // Town walk is free; Ayumi-chan食べあるき＆見学マップ reference is ¥1,000
      return 1000;
    case 'spot-katsuo-aburi':
      return 1700;
    case 'spot-hinata-no-yado':
      return 1050;
    case 'spot-hotel-kitago':
      return isWeekend ? 1000 : 800;
    case 'spot-minami-strawberry':
      return 2400;
    case 'spot-ocean-kayak':
      return 5000;
    case 'spot-marine-viewer-nango':
      return 2400;
    default:
      return spot.requiresReservation ? spot.reservationPriceAdult ?? 0 : 0;
  }
}

export interface LocationPreset {
  id: StartLocationId;
  name: string;
  shortLabel: string;
  lat: number;
  lng: number;
  description: string;
}

export const START_LOCATION_PRESETS: LocationPreset[] = [
  {
    id: 'miyazaki_airport',
    name: '宮崎空港・宮崎市内・青島方面から（国道220号北側）',
    shortLabel: '宮崎空港・青島方面',
    lat: 31.8772,
    lng: 131.4486,
    description: '宮崎市街・空港から日南海岸へドライブで南下するスタート地点',
  },
  {
    id: 'nichinan_coast',
    name: '鵜戸・日南海岸エリア（サンメッセ・鵜戸神宮付近）',
    shortLabel: '鵜戸・日南海岸',
    lat: 31.6505,
    lng: 131.4667,
    description: '日南海岸の絶景オーシャンビューが広がる海岸線の中心地',
  },
  {
    id: 'obi_castle',
    name: '飫肥（おび）城下町・飫肥駅周辺',
    shortLabel: '飫肥城下町エリア',
    lat: 31.6292,
    lng: 131.3503,
    description: '「九州の小京都」と呼ばれる飫肥城や武家屋敷が並ぶ歴史の街',
  },
  {
    id: 'aburatsu_port',
    name: '油津港・油津駅・堀川運河周辺',
    shortLabel: '油津港・商店街',
    lat: 31.5871,
    lng: 131.3959,
    description: '赤レンガ倉庫や堀川運河、新鮮なカツオ料理が集まる港町',
  },
  {
    id: 'nango_station',
    name: '南郷駅・道の駅なんごう・目井津港周辺',
    shortLabel: '南郷・道の駅エリア',
    lat: 31.5360,
    lng: 131.3723,
    description: 'マンゴーの里、エメラルドグリーンの島々、海辺の温泉が自慢の南端エリア',
  },
];

// Accurate WGS84 Spot coordinates lookup (all 17 Nichinan spots)
export const SPOT_COORDINATES: Record<string, { lat: number; lng: number }> = {
  'spot-sunmesse': { lat: 31.6615, lng: 131.4588 },
  'spot-udo-shrine': { lat: 31.6505, lng: 131.4667 },
  'spot-obi-castle': { lat: 31.6292, lng: 131.3503 },
  'spot-ocean-kayak': { lat: 31.6956, lng: 131.4560 },
  'spot-aburatsu-bar': { lat: 31.5836, lng: 131.4029 },
  'spot-nango-onsen': { lat: 31.5250, lng: 131.3786 },
  'spot-katsuo-aburi': { lat: 31.5806, lng: 131.3996 },
  'spot-stargazing-tour': { lat: 31.5171, lng: 131.3816 },
  'spot-michi-nango': { lat: 31.5031, lng: 131.3792 },
  'spot-inohae-valley': { lat: 31.7300, lng: 131.3700 },
  'spot-horikawa-canal': { lat: 31.5830, lng: 131.4041 },
  'spot-carp-road': { lat: 31.5855, lng: 131.4015 },
  'spot-carp-station': { lat: 31.5871, lng: 131.3959 },
  'spot-hotel-kitago': { lat: 31.7029, lng: 131.3639 },
  'spot-minami-strawberry': { lat: 31.6788, lng: 131.3788 },
  'spot-odotsu-beach': { lat: 31.5551, lng: 131.3817 },
  'spot-marine-viewer-nango': { lat: 31.5144, lng: 131.3746 },
};

function rawHaversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Haversine straight-line distance in km (rounded to 0.1 km)
export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  return Math.round(rawHaversineKm(lat1, lon1, lat2, lon2) * 10) / 10;
}

// Realistic Nichinan road-network distance and travel-time estimator
export function estimateRoadRoute(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): { distanceKm: number; carMinutes: number; walkingMinutes: number } {
  const directKm = rawHaversineKm(lat1, lon1, lat2, lon2);

  if (directKm < 0.08) {
    return { distanceKm: 0.1, carMinutes: 1, walkingMinutes: 1 };
  }

  let roadFactor = 1.3;
  let avgCarSpeedKmH = 40;

  const isKitagoTarget = (lat: number, lon: number) =>
    lat >= 31.66 && lat <= 31.76 && lon < 131.40;
  const isNorthToKitagoInland =
    (lat1 > 31.80 && isKitagoTarget(lat2, lon2)) ||
    (lat2 > 31.80 && isKitagoTarget(lat1, lon1));

  const isNorthToObiInland =
    (lat1 > 31.80 && lat2 < 31.66 && lon2 < 131.365) ||
    (lat2 > 31.80 && lat1 < 31.66 && lon1 < 131.365);

  const isCrossCoastInlandDivide =
    (lon1 < 131.395 && lon2 > 131.435 && lat1 < 31.76 && lat2 < 31.76) ||
    (lon2 < 131.395 && lon1 > 131.435 && lat1 < 31.76 && lat2 < 31.76);

  if (directKm < 1.2) {
    roadFactor = 1.25;
    avgCarSpeedKmH = 24;
  } else if (directKm < 2.2) {
    // Winding coastal headland roads (e.g. Sunmesse–Udo, Tonoura–Michi-no-Eki Nango)
    roadFactor = 1.85;
    avgCarSpeedKmH = 32;
  } else if (isNorthToKitagoInland) {
    roadFactor = 1.68;
    avgCarSpeedKmH = 44;
  } else if (directKm < 19) {
    roadFactor = isCrossCoastInlandDivide ? 1.52 : 1.28;
    avgCarSpeedKmH = isCrossCoastInlandDivide ? 38 : 40;
  } else if (isNorthToObiInland) {
    roadFactor = 1.45;
    avgCarSpeedKmH = 46;
  } else {
    roadFactor = 1.28;
    avgCarSpeedKmH = 46;
  }

  const distanceKm = Math.max(0.1, Math.round(directKm * roadFactor * 10) / 10);
  const carMinutes = Math.max(
    directKm < 0.6 ? 1 : 2,
    Math.round((distanceKm / avgCarSpeedKmH) * 60) + (directKm < 1.2 ? 1 : 0)
  );
  const walkingMinutes = Math.max(1, Math.round((distanceKm / 4.5) * 60));

  return { distanceKm, carMinutes, walkingMinutes };
}

export function getLocalizedPresets(lang: Language | string = 'ja'): LocationPreset[] {
  const presetsT = getAppViewT(lang).course.presets;
  return START_LOCATION_PRESETS.map((p) => {
    const pt = presetsT[p.id];
    if (!pt) return p;
    return {
      ...p,
      name: pt.shortLabel,
      shortLabel: pt.shortLabel,
      description: pt.description,
    };
  });
}

// Find nearest starting preset from GPS coordinates
export function findNearestPreset(
  userLat: number,
  userLng: number,
  lang: Language | string = 'ja'
): { preset: LocationPreset; distanceKm: number } {
  const presets = getLocalizedPresets(lang);
  let nearest = presets[0];
  let minDistance = estimateRoadRoute(userLat, userLng, nearest.lat, nearest.lng).distanceKm;

  for (const preset of presets) {
    const dist = estimateRoadRoute(userLat, userLng, preset.lat, preset.lng).distanceKm;
    if (dist < minDistance) {
      minDistance = dist;
      nearest = preset;
    }
  }

  return { preset: nearest, distanceKm: minDistance };
}

// Generate Google Maps Directions URL
export function generateGoogleMapsRouteUrl(startLocationName: string, spotIds: string[]): string {
  const spots = spotIds
    .map((id) => nichinanSpotsData.find((s) => s.id === id))
    .filter((s): s is NichinanSpot => Boolean(s));

  if (spots.length === 0) return 'https://www.google.com/maps';

  const origin = encodeURIComponent(startLocationName || spots[0].googleMapQuery);
  const destination = encodeURIComponent(spots[spots.length - 1].googleMapQuery);
  const waypoints = spots
    .slice(0, -1)
    .map((s) => encodeURIComponent(s.googleMapQuery))
    .join('|');

  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&waypoints=${waypoints}&travelmode=driving`;
}

// Curated Preset Recommended Courses (Official Verified Prices & Facilities)
export const CURATED_PRESET_COURSES: ModelCourse[] = [
  {
    id: 'course-nichinan-classic-1day',
    title: '日南ブルー定番！モアイ＆鵜戸神宮と小京都飫肥 1日満喫ドライブ',
    catchphrase: '太平洋の絶景パノラマから名物カツオ炙り重、江戸情緒の城下町まで王道を凝縮！',
    description: '日南を初めて訪れる方に最もおすすめの黄金ルート。午前は海と空の雄大な絶景、お昼は七輪で炙る一本釣りカツオ、午後は九州の小京都・飫肥を散策します。',
    duration: 'full_day',
    durationLabel: '1日（約7時間）',
    estimatedTotalHours: '約 7.0 時間',
    recommendedTransport: 'レンタカー・車（推奨）',
    totalDistanceKm: 48.5,
    estimatedBudgetAdult: 3700,
    tags: ['王道定番', '絶景オーシャンビュー', '名物グルメ', '歴史町歩き'],
    startLocationName: '宮崎空港・青島方面（北側）',
    containsMarineOrExposed: true,
    highlights: [
      '完全復刻のモアイ像7体と太平洋の大パノラマ（サンメッセ日南 / 大人¥1,000）',
      '断崖洞窟の朱塗り本殿で運玉投げ祈願（鵜戸神宮 / 参拝無料）',
      '日本一の日南一本釣りカツオ炙り重ランチ（魚料理 びびんや / ¥1,700）',
      '重厚な大手門と鯉が泳ぐ武家屋敷通りの散策（飫肥城下町 / あゆみちゃんマップ¥1,000）',
    ],
    steps: [
      {
        spotId: 'spot-sunmesse',
        timeSlot: '09:30 - 11:00',
        durationMinutes: 90,
        activityNote: 'モアイ像の前で記念撮影＆青い海を見下ろす丘の上を散策（通常個人大人1,000円 / 水曜定休）',
        transferNoteBefore: '宮崎方面より国道220号（日南海岸フェニックスロード）を南下',
        transferMinutesBefore: 35,
      },
      {
        spotId: 'spot-udo-shrine',
        timeSlot: '11:15 - 12:15',
        durationMinutes: 60,
        activityNote: '海食洞窟に鎮座する朱塗り本殿を参拝。崖下の「亀石」枡形へ運玉を投げ入れる名物祈願（参拝無料）',
        transferNoteBefore: '車で約10分（日南海岸を南へ）',
        transferMinutesBefore: 8,
      },
      {
        spotId: 'spot-katsuo-aburi',
        timeSlot: '12:45 - 14:00',
        durationMinutes: 75,
        activityNote: '新鮮な一本釣りカツオを卓上七輪で炙り、特製タレとお茶漬けで三度愉しむご当地ランチ（¥1,700 / 月曜定休）',
        transferNoteBefore: '車で約20分（油津港方面へ移動）',
        transferMinutesBefore: 20,
      },
      {
        spotId: 'spot-obi-castle',
        timeSlot: '14:20 - 16:30',
        durationMinutes: 130,
        activityNote: '飫肥杉の並木と石垣、武家屋敷を歩く。あゆみちゃんマップ（¥1,000）で食べ歩きや施設見学を満喫！',
        transferNoteBefore: '車で約15分（飫肥城下町へ）',
        transferMinutesBefore: 15,
      },
    ],
  },
  {
    id: 'course-nichinan-night-stars',
    title: '夕景マジックアワーから天然温泉ひなたの宿＆星空スポット 贅沢トワイライトコース',
    catchphrase: 'ノスタルジックな夕暮れの運河、赤レンガの灯り、日帰り温泉ひなたの宿と満天の星をめぐる夜の旅',
    description: '晴れた日の日南の夜を楽しむ特別コース。夕暮れの堀川運河から油津赤レンガ館・油津Yotten周辺、天然温泉ひなたの宿の日帰り入浴、栄松ビーチでの星空観賞まで満喫します。',
    duration: 'night_stay',
    durationLabel: '夕方〜夜（約5.5時間）',
    estimatedTotalHours: '約 5.5 時間',
    recommendedTransport: '車 または タクシー利用',
    totalDistanceKm: 13.8,
    estimatedBudgetAdult: 1050,
    tags: ['夕景サンセット', '天然温泉', '歴史運河', '星空観賞'],
    startLocationName: '油津港・油津駅周辺',
    containsMarineOrExposed: true,
    highlights: [
      'ガス灯が灯る石造り運河のノスタルジック散策（堀川運河）',
      '大正ロマンあふれる赤レンガ倉庫とYotten周辺の夜散歩（油津赤レンガ館 ＆ 油津Yotten）',
      '天然温泉の日帰り入浴で旅の疲れをリフレッシュ（天然温泉 ひなたの宿 日南宮崎 / 大人¥1,050）',
      '街明かりのないビーチで夜空を見上げる満天の星空観賞（栄松ビーチ / 無料）',
    ],
    steps: [
      {
        spotId: 'spot-horikawa-canal',
        timeSlot: '16:30 - 17:30',
        durationMinutes: 60,
        activityNote: '夕暮れ時の堀川運河と乙姫橋を散策。映画の舞台にもなったノスタルジックな石造りの景色を堪能',
        transferNoteBefore: '油津駅・港周辺からすぐ',
        transferMinutesBefore: 5,
      },
      {
        spotId: 'spot-aburatsu-bar',
        timeSlot: '17:35 - 18:45',
        durationMinutes: 70,
        activityNote: '夕暮れからライトアップされる赤レンガ倉庫と油津Yotten周辺で地元グルメやカフェ休憩',
        transferNoteBefore: '徒歩約5分（運河沿い）',
        transferMinutesBefore: 5,
      },
      {
        spotId: 'spot-hinata-no-yado',
        timeSlot: '18:55 - 20:00',
        durationMinutes: 65,
        activityNote: '天然温泉ひなたの宿 日南宮崎で日帰り温泉を満喫（大人¥1,050 / 最終受付21:00）',
        transferNoteBefore: '車で約8分（日南市街・吾田エリアへ）',
        transferMinutesBefore: 8,
      },
      {
        spotId: 'spot-stargazing-tour',
        timeSlot: '20:15 - 21:15',
        durationMinutes: 60,
        activityNote: '晴れた夜は街明かりの少ない栄松ビーチで、潮風とともに満天の星と天の川を無料で観賞',
        transferNoteBefore: '車で約15分（南郷・栄松ビーチへ）',
        transferMinutesBefore: 15,
      },
    ],
  },
  {
    id: 'course-nature-activity-refresh',
    title: 'エメラルドグリーンの海と苔の渓谷！シーカヤック＆森林セラピー癒やし旅',
    catchphrase: '栄松ビーチの透明な海でシーカヤックを満喫し、300種の苔が息づく渓谷でマイナスイオン深呼吸！',
    description: '夏季限定（7〜9月）で日南の豊かな自然を五感で体感するリフレッシュコース。午前は栄松ビーチでシーカヤック、午後は道の駅なんごうと猪八重渓谷で森林浴を楽しみます。',
    duration: 'full_day',
    durationLabel: '1日（約6.5時間）',
    estimatedTotalHours: '約 6.5 時間',
    recommendedTransport: 'レンタカー・車',
    totalDistanceKm: 64.5,
    estimatedBudgetAdult: 5000,
    tags: ['シーカヤック', '森林セラピー', '大自然リフレッシュ', '南国スイーツ'],
    startLocationName: '日南海岸・南郷エリア',
    containsMarineOrExposed: true,
    highlights: [
      '透き通る栄松ビーチの海上を進む爽快シーカヤック体験（7〜9月 / ¥5,000）',
      '碧い海を見下ろす丘で名物完熟マンゴーソフト（道の駅なんごう）',
      '環境省認定の森林セラピー基地・清流と滝の苔トレッキング（猪八重渓谷）',
    ],
    steps: [
      {
        spotId: 'spot-ocean-kayak',
        timeSlot: '09:30 - 11:30',
        durationMinutes: 120,
        activityNote: 'インストラクター付きのシーカヤック体験（¥5,000）。エメラルドグリーンの穏やかな海をクルーズ！',
        transferNoteBefore: '日南海岸・栄松ビーチ集合',
        transferMinutesBefore: 15,
      },
      {
        spotId: 'spot-michi-nango',
        timeSlot: '12:00 - 13:30',
        durationMinutes: 90,
        activityNote: '南国パノラマ展望の道の駅なんごうで休憩＆濃厚な日南産完熟マンゴーソフトクリームを堪能',
        transferNoteBefore: '車で約10分（南郷海岸沿いを南へ）',
        transferMinutesBefore: 10,
      },
      {
        spotId: 'spot-inohae-valley',
        timeSlot: '14:20 - 16:20',
        durationMinutes: 120,
        activityNote: '木漏れ日とマイナスイオンが降り注ぐ清流の苔散策。貴重な苔の絨毯と美しい滝に癒やされるトレッキング',
        transferNoteBefore: '車で約40分（北郷の山あいの渓谷へ）',
        transferMinutesBefore: 40,
      },
    ],
  },
  {
    id: 'course-half-day-highlights',
    title: 'サクッと半日！日南名所スピードダイジェスト',
    catchphrase: '限られた時間でも大満足！サンメッセ日南＆鵜戸神宮の2大名勝を効率よくめぐる半日プラン',
    description: 'ドライブの途中やフライト前後の約3.5時間で、日南の代表的な2大パワースポットを凝縮して巡るコンパクトなプランです。',
    duration: 'half_day',
    durationLabel: '半日（約3.5時間）',
    estimatedTotalHours: '約 3.5 時間',
    recommendedTransport: 'レンタカー・車 または 観光バス',
    totalDistanceKm: 36.5,
    estimatedBudgetAdult: 1000,
    tags: ['半日ショート', '絶景', 'パワースポット', '初心者向け'],
    startLocationName: '宮崎空港・日南海岸北側',
    containsMarineOrExposed: true,
    highlights: [
      '完全復刻のモアイ像と太平洋オーシャンビュー（サンメッセ日南 / 大人¥1,000）',
      '波打ち際の洞窟神社と名物運玉投げ（鵜戸神宮 / 参拝無料）',
    ],
    steps: [
      {
        spotId: 'spot-sunmesse',
        timeSlot: '10:00 - 11:45',
        durationMinutes: 105,
        activityNote: 'モアイ像7体との記念写真や丘の上からの眺望。南国の風を感じながら園内を散策（個人入場 大人1,000円）',
        transferNoteBefore: '宮崎方面より国道220号南下',
        transferMinutesBefore: 42,
      },
      {
        spotId: 'spot-udo-shrine',
        timeSlot: '12:00 - 13:30',
        durationMinutes: 90,
        activityNote: '荒波の打ち寄せる岩窟の中へ。朱塗り本殿で参拝し、亀石の背中に運玉を投げ入れる運試し！（参拝無料）',
        transferNoteBefore: '車で約10分',
        transferMinutesBefore: 8,
      },
    ],
  },
  {
    id: 'course-rainy-day-indoor',
    title: '☔ 雨の日でも安心！小京都の街歩き・カツオグルメ＆美肌温泉コース',
    catchphrase: '雨天・強風でも海や悪天候を避けて快適に楽しめる！屋内中心＆日帰り温泉の満喫ルート',
    description: '雨や風の強い日でも安心して楽しめるよう、海のレジャーや崖沿いの観光を外し、屋内グルメ・城下町の資料館・日帰り温泉を中心に組み合わせた雨天対応プランです。',
    duration: 'full_day',
    durationLabel: '1日（約6時間）',
    estimatedTotalHours: '約 6.0 時間',
    recommendedTransport: 'レンタカー・車',
    totalDistanceKm: 19.5,
    estimatedBudgetAdult: 3750,
    tags: ['雨の日おすすめ', '屋内中心', 'ご当地グルメ', '天然温泉'],
    startLocationName: '飫肥・日南市街エリア',
    isRainyAdapted: true,
    containsMarineOrExposed: false,
    weatherAdaptedNote: '雨・強風でも海・崖・野外レジャーを避け、屋内見学・室内ランチ・日帰り温泉で快適に楽しめる構成です',
    highlights: [
      '歴史資料館や屋敷内を巡る情緒ある城下町散歩（飫肥城下町 / あゆみちゃんマップ¥1,000）',
      '雨を気にせず卓上七輪で味わう一本釣りカツオ炙り重（魚料理 びびんや / ¥1,700）',
      '大正浪漫の赤レンガ展示館でカフェ＆休憩（油津赤レンガ館 ＆ 油津Yotten / 入館無料）',
      '地下から湧く天然温泉とサウナでほっこり温まる（天然温泉 ひなたの宿 日南宮崎 / 大人¥1,050）',
    ],
    steps: [
      {
        spotId: 'spot-obi-castle',
        timeSlot: '10:00 - 12:00',
        durationMinutes: 120,
        activityNote: '雨に濡れた石垣と杉木立が美しい飫肥へ。歴史資料館・豫章館など屋内見学スポットを中心に散策（あゆみちゃんマップ¥1,000）',
        transferNoteBefore: '飫肥城下町周辺よりスタート',
        transferMinutesBefore: 10,
      },
      {
        spotId: 'spot-katsuo-aburi',
        timeSlot: '12:20 - 13:35',
        durationMinutes: 75,
        activityNote: '名物「日南一本釣りカツオ炙り重」（¥1,700）を室内のお座敷でゆっくり堪能（月曜定休）',
        transferNoteBefore: '車で約15分（油津エリアへ）',
        transferMinutesBefore: 15,
      },
      {
        spotId: 'spot-aburatsu-bar',
        timeSlot: '13:45 - 14:45',
        durationMinutes: 60,
        activityNote: '大正時代築の油津赤レンガ館を見学し、屋内ギャラリーや油津商店街で雨宿りしながらお土産探し',
        transferNoteBefore: '車で約3分（油津港すぐ）',
        transferMinutesBefore: 3,
      },
      {
        spotId: 'spot-hinata-no-yado',
        timeSlot: '15:00 - 16:15',
        durationMinutes: 75,
        activityNote: '最後は「天然温泉 ひなたの宿 日南宮崎」（日帰り大人¥1,050）の湯船でゆったり疲れを癒やす贅沢締め',
        transferNoteBefore: '車で約8分（日南市街へ）',
        transferMinutesBefore: 8,
      },
    ],
  },
];

export function getLocalizedCuratedCourses(lang: Language | string = 'ja'): ModelCourse[] {
  const curatedT = getAppViewT(lang).course.curatedCourses;
  const fallbackEnT = APP_VIEWS_JA_EN.en.course.curatedCourses;
  return CURATED_PRESET_COURSES.map((course) => {
    const ct =
      curatedT[course.id as keyof typeof curatedT] ||
      (lang !== 'ja' ? fallbackEnT[course.id as keyof typeof fallbackEnT] : undefined);
    if (!ct) return course;
    return {
      ...course,
      title: ct.title,
      catchphrase: ct.catchphrase,
      description: ct.description,
      durationLabel: ct.durationLabel,
      estimatedTotalHours: ct.estimatedTotalHours,
      recommendedTransport: ct.recommendedTransport,
      tags: ct.tags,
      startLocationName: ct.startLocationName,
      highlights: ct.highlights,
      steps: course.steps.map((step, idx) => ({
        ...step,
        activityNote: ct.steps[idx]?.activityNote ?? step.activityNote,
        transferNoteBefore: ct.steps[idx]?.transferNoteBefore ?? step.transferNoteBefore,
      })),
    };
  });
}

export interface CourseSafetyEvaluation {
  overallBadWeather: boolean;
  hasRainyOutdoorConflict: boolean;
  conflictedSpotNames: string[];
  closedSpotNames: string[];
}

export function evaluateCourseWeatherSafety(
  course: ModelCourse,
  weatherBySpot: Record<string, SpotWeatherData>,
  operatingStatusBySpot: Record<string, SpotOperatingStatus>,
  weatherCondition: WeatherConditionChoice = 'auto',
  lang: Language | string = 'ja',
  spotsSource: NichinanSpot[] = nichinanSpotsData
): CourseSafetyEvaluation {
  const todayStr = getNichinanJstClock().dateStr;
  const weatherList = Object.values(weatherBySpot);
  const badCount = weatherList.filter((w) => isWeatherBadForOutdoor(w)).length;
  const overallBadWeather =
    weatherCondition === 'rainy'
      ? true
      : weatherCondition === 'sunny'
      ? false
      : weatherList.length > 0 && (badCount >= 2 || badCount / weatherList.length >= 0.4);

  const conflictedSpotNames: string[] = [];
  const closedSpotNames: string[] = [];

  for (const step of course.steps) {
    const rawSpot = spotsSource.find((s) => s.id === step.spotId);
    const spotName = rawSpot
      ? getLocalizedSpot(rawSpot, lang as Language).name
      : step.spotId;

    const status = operatingStatusBySpot[step.spotId];
    const dateCheck = evaluateSpotDateAvailability(step.spotId, todayStr, lang);
    if (
      status &&
      (status.code === 'closed_holiday' ||
        status.code === 'closed_season' ||
        status.code === 'closed_weather' ||
        status.code === 'closed_manual')
    ) {
      closedSpotNames.push(`${spotName}（${status.badgeLabel}）`);
    } else if (!dateCheck.isAvailable && dateCheck.badgeLabel) {
      closedSpotNames.push(`${spotName}（${dateCheck.badgeLabel}）`);
    }

    const spotWeather = weatherBySpot[step.spotId];
    const isSpotRainyOrWindy =
      weatherCondition === 'rainy' ||
      (weatherCondition === 'auto' &&
        (isWeatherBadForOutdoor(spotWeather) || (overallBadWeather && !spotWeather)));

    if (
      isSpotRainyOrWindy &&
      (MARINE_SPOT_IDS.has(step.spotId) || EXPOSED_OUTDOOR_IDS.has(step.spotId))
    ) {
      conflictedSpotNames.push(spotName);
    }
  }

  return {
    overallBadWeather,
    hasRainyOutdoorConflict: conflictedSpotNames.length > 0,
    conflictedSpotNames,
    closedSpotNames,
  };
}

// Dynamic Smart Model Course Generator (Weather, Holiday, & Season Aware)
export function generateSmartCourse(params: {
  startLocationId: StartLocationId;
  gpsCoords?: { latitude: number; longitude: number };
  duration: TripDuration;
  transport: TransportMode;
  preferences: TripPreference[];
  startTime?: string;
  lang?: Language | string;
  weatherCondition?: WeatherConditionChoice;
  weatherBySpot?: Record<string, SpotWeatherData>;
  operatingStatusBySpot?: Record<string, SpotOperatingStatus>;
  spots?: NichinanSpot[];
}): ModelCourse {
  const {
    startLocationId,
    gpsCoords,
    duration,
    transport,
    preferences,
    startTime = '09:30',
    lang = 'ja',
    weatherCondition = 'auto',
    weatherBySpot = {},
    operatingStatusBySpot = {},
    spots = nichinanSpotsData,
  } = params;
  const presets = getLocalizedPresets(lang);
  const dyn = getAppViewT(lang).course.dynamic;
  const todayJstStr = getNichinanJstClock().dateStr;

  // Determine effective weather across Nichinan (auto detects live rain/wind/thunder)
  const loadedWeather = Object.values(weatherBySpot);
  const badWeatherCount = loadedWeather.filter((w) => isWeatherBadForOutdoor(w)).length;
  const overallBadWeather =
    weatherCondition === 'rainy'
      ? true
      : weatherCondition === 'sunny'
      ? false
      : loadedWeather.length > 0 &&
        (badWeatherCount >= 2 || badWeatherCount / loadedWeather.length >= 0.4);

  // Determine actual starting point and base coordinates
  let startPreset = presets.find((p) => p.id === startLocationId) || presets[0];
  let startDisplayName = startPreset.shortLabel;

  if (startLocationId === 'current_gps' && gpsCoords) {
    const nearest = findNearestPreset(gpsCoords.latitude, gpsCoords.longitude, lang);
    startPreset = nearest.preset;
    startDisplayName = fmt(dyn.gpsStartPrefix, { label: nearest.preset.shortLabel });
  }

  // Determine maximum stops based on duration
  const maxStops = duration === 'half_day' ? 2 : duration === 'full_day' ? 4 : 4;

  // Filter eligible spots by operating status, seasonality, and live/selected weather
  const isSpotEligible = (spot: NichinanSpot, strictOutdoorFilter: boolean): boolean => {
    // South Nango hotel onsen is for overnight hotel guests only (use Hinata no Yado / Kitago instead)
    if (spot.id === 'spot-nango-onsen') return false;

    const op = operatingStatusBySpot[spot.id];
    if (
      op &&
      (op.code === 'closed_holiday' ||
        op.code === 'closed_season' ||
        op.code === 'closed_weather' ||
        op.code === 'closed_manual')
    ) {
      return false;
    }

    const dateAvail = evaluateSpotDateAvailability(spot.id, todayJstStr, lang);
    if (!dateAvail.isAvailable) {
      return false;
    }

    const spotWeather = weatherBySpot[spot.id];
    const spotBadWeather =
      weatherCondition === 'rainy' ||
      (weatherCondition === 'auto' &&
        (isWeatherBadForOutdoor(spotWeather) || (overallBadWeather && !spotWeather)));

    // STRICT SAFETY: Never recommend marine / beach / stargazing / wet valley spots in rainy or windy conditions
    if (
      spotBadWeather &&
      (MARINE_SPOT_IDS.has(spot.id) ||
        spot.id === 'spot-stargazing-tour' ||
        spot.id === 'spot-inohae-valley')
    ) {
      return false;
    }

    // In rainy mode, avoid exposed coastal/outdoor stops when enough indoor stops exist
    if (strictOutdoorFilter && overallBadWeather && EXPOSED_OUTDOOR_IDS.has(spot.id)) {
      return false;
    }

    return true;
  };

  let candidatePool = spots.filter((s) => isSpotEligible(s, true));
  if (candidatePool.length < maxStops) {
    // Relax only mildly-exposed town spots if needed, still NEVER adding marine/stargazing/valley in bad weather
    candidatePool = spots.filter((s) => isSpotEligible(s, false));
  }
  if (candidatePool.length === 0) {
    candidatePool = spots.filter((s) => RAIN_SAFE_INDOOR_IDS.has(s.id));
  }

  // Score spots based on preferences, weather suitability, and start location proximity
  const scoredSpots = candidatePool.map((spot) => {
    let score = 0;
    const coords = SPOT_COORDINATES[spot.id] || { lat: startPreset.lat, lng: startPreset.lng };
    const distToStart = estimateRoadRoute(startPreset.lat, startPreset.lng, coords.lat, coords.lng).distanceKm;

    // Proximity score: closer spots are favored initially
    score += Math.max(0, 45 - distToStart);

    // Weather safety & comfort scoring
    if (overallBadWeather && RAIN_SAFE_INDOOR_IDS.has(spot.id)) {
      score += 65;
    }

    // Preference matching
    if (preferences.includes('scenic') && spot.category === 'sightseeing') score += 35;
    if (preferences.includes('historic') && spot.category === 'historic') score += 35;
    if (preferences.includes('gourmet') && spot.category === 'gourmet') score += 35;
    if (
      preferences.includes('night_stars') &&
      (spot.category === 'onsen' ||
        spot.id === 'spot-hinata-no-yado' ||
        spot.id === 'spot-hotel-kitago' ||
        spot.id === 'spot-aburatsu-bar' ||
        (!overallBadWeather && spot.id === 'spot-stargazing-tour'))
    ) {
      score += 45;
    }
    if (preferences.includes('activity') && spot.category === 'experience') score += 35;
    if (
      preferences.includes('family') &&
      (spot.id === 'spot-sunmesse' ||
        spot.id === 'spot-udo-shrine' ||
        spot.id === 'spot-michi-nango' ||
        spot.id === 'spot-marine-viewer-nango' ||
        spot.id === 'spot-minami-strawberry' ||
        spot.id === 'spot-obi-castle')
    ) {
      score += 30;
    }

    // Time-of-day suitability for duration
    if (duration === 'night_stay' && spot.timeSuitability.includes('night')) score += 35;
    if (
      !overallBadWeather &&
      duration === 'half_day' &&
      (spot.id === 'spot-sunmesse' || spot.id === 'spot-udo-shrine')
    ) {
      score += 20;
    }

    return { spot, score, coords, distToStart };
  });

  // Sort by score
  scoredSpots.sort((a, b) => b.score - a.score);

  // Pick diverse spots
  const selectedSpots: NichinanSpot[] = [];
  const selectedCategories = new Set<string>();

  for (const item of scoredSpots) {
    if (selectedSpots.length >= maxStops) break;
    if (!selectedCategories.has(item.spot.category) || selectedSpots.length >= 3) {
      selectedSpots.push(item.spot);
      selectedCategories.add(item.spot.category);
    }
  }

  // Fill up if fewer than maxStops
  if (selectedSpots.length < maxStops) {
    for (const item of scoredSpots) {
      if (!selectedSpots.some((s) => s.id === item.spot.id)) {
        selectedSpots.push(item.spot);
        if (selectedSpots.length >= maxStops) break;
      }
    }
  }

  // Order spots by geographical road-distance chain from starting location
  const orderedSpots: NichinanSpot[] = [];
  let currentLat = startPreset.lat;
  let currentLng = startPreset.lng;
  const remaining = [...selectedSpots];

  while (remaining.length > 0) {
    let nearestIndex = 0;
    let minD = 9999;
    for (let i = 0; i < remaining.length; i++) {
      const c = SPOT_COORDINATES[remaining[i].id] || { lat: currentLat, lng: currentLng };
      const d = estimateRoadRoute(currentLat, currentLng, c.lat, c.lng).distanceKm;
      if (d < minD) {
        minD = d;
        nearestIndex = i;
      }
    }
    const nextSpot = remaining.splice(nearestIndex, 1)[0];
    orderedSpots.push(nextSpot);
    const nextCoords = SPOT_COORDINATES[nextSpot.id] || { lat: currentLat, lng: currentLng };
    currentLat = nextCoords.lat;
    currentLng = nextCoords.lng;
  }

  // Calculate timelines and step details using realistic road distance & travel time
  const effectiveStartTime = duration === 'night_stay' ? '16:30' : startTime;
  const [startHour, startMin] = effectiveStartTime.split(':').map(Number);
  let currentClockMinutes = (startHour || 9) * 60 + (startMin || 30);
  let totalDistance = 0;
  let totalElapsedMinutes = 0;
  let totalBudget = 0;

  const modeLabel = transport === 'car' ? dyn.modeCar : transport === 'bus' ? dyn.modeBus : dyn.modeBike;
  const steps: CourseStep[] = [];
  let prevLat = startPreset.lat;
  let prevLng = startPreset.lng;

  for (let i = 0; i < orderedSpots.length; i++) {
    const rawSpot = orderedSpots[i];
    const spot = getLocalizedSpot(rawSpot, lang as Language);
    const spotCoords = SPOT_COORDINATES[spot.id] || { lat: prevLat, lng: prevLng };
    const route = estimateRoadRoute(prevLat, prevLng, spotCoords.lat, spotCoords.lng);
    const stepDist = route.distanceKm;
    totalDistance += stepDist;

    const transferMins =
      transport === 'car'
        ? route.carMinutes
        : transport === 'bus'
        ? Math.max(route.carMinutes + 4, Math.round((stepDist / 26) * 60))
        : Math.max(3, Math.round((stepDist / 14) * 60));
    currentClockMinutes += transferMins;

    const startH = Math.floor(currentClockMinutes / 60);
    const startM = currentClockMinutes % 60;
    const durationMins = spot.requiresReservation ? 75 : 60;
    const endClockMins = currentClockMinutes + durationMins;
    const endH = Math.floor(endClockMins / 60);
    const endM = endClockMins % 60;
    totalElapsedMinutes += transferMins + durationMins;

    const formatTime = (h: number, m: number) =>
      `${String(h % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

    const timeSlot = `${formatTime(startH, startM)} - ${formatTime(endH, endM)}`;
    currentClockMinutes = endClockMins;

    // Exact official adult admission/experience budget calculation (no artificial inflation)
    totalBudget += getCourseSpotAdultCost(rawSpot);

    const transferNote =
      i === 0
        ? fmt(dyn.transferFirst, { start: startDisplayName, mode: modeLabel, mins: transferMins, dist: stepDist })
        : fmt(dyn.transferNext, { mode: modeLabel, mins: transferMins, dist: stepDist });

    const activityPrefix = overallBadWeather && RAIN_SAFE_INDOOR_IDS.has(spot.id)
      ? lang === 'ja'
        ? '【雨天安心・屋内/温泉】'
        : '[Rain-safe Indoor] '
      : '';

    steps.push({
      spotId: spot.id,
      timeSlot,
      durationMinutes: durationMins,
      activityNote: `${activityPrefix}${spot.daytimeHighlight || spot.description.slice(0, 60)}`,
      transferNoteBefore: transferNote,
      transferMinutesBefore: transferMins,
    });

    prevLat = spotCoords.lat;
    prevLng = spotCoords.lng;
  }

  const prefNames = preferences.map((p) => dyn.prefNames[p]);
  const durationName = dyn.durationNames[duration];
  const transportName = dyn.transportNames[transport];
  const themesText = prefNames.slice(0, 2).join(' & ') || dyn.defaultTheme;
  const localizedSpotNames = orderedSpots.map((s) => getLocalizedSpot(s, lang as Language).name).slice(0, 3).join(' · ');

  const title = fmt(dyn.titleTemplate, {
    start: startDisplayName,
    themes: themesText,
    duration: durationName,
    transport: transportName,
  });
  const catchphrase = fmt(dyn.catchphraseTemplate, {
    start: startDisplayName,
    spots: localizedSpotNames,
  });

  const totalHours = Math.round((totalElapsedMinutes / 60) * 10) / 10;

  return {
    id: `custom-course-${Date.now()}`,
    title: overallBadWeather ? (lang === 'ja' ? `☔ 雨天対応｜${title}` : `☔ Rain-Safe | ${title}`) : title,
    catchphrase,
    description: fmt(dyn.descTemplate, { start: startDisplayName, transport: transportName }),
    duration,
    durationLabel: durationName,
    estimatedTotalHours: fmt(dyn.approxHoursTemplate, { hours: totalHours }),
    recommendedTransport:
      transport === 'car' ? dyn.recTransportCar : transport === 'bus' ? dyn.recTransportBus : dyn.recTransportBike,
    totalDistanceKm: Math.round(totalDistance * 10) / 10,
    estimatedBudgetAdult: totalBudget,
    tags: [
      ...(overallBadWeather ? [lang === 'ja' ? '☔ 雨天・屋内優先' : '☔ Rain-Safe'] : []),
      startDisplayName,
      durationName,
      transportName,
      ...prefNames,
    ],
    startLocationName: startDisplayName,
    isRainyAdapted: overallBadWeather,
    containsMarineOrExposed: orderedSpots.some(
      (s) => MARINE_SPOT_IDS.has(s.id) || EXPOSED_OUTDOOR_IDS.has(s.id)
    ),
    weatherAdaptedNote: overallBadWeather
      ? lang === 'ja'
        ? '雨・強風の天候に配慮し、海・マリン体験・星空・渓谷などの屋外スポットを除外して、屋内施設・グルメ・日帰り温泉を中心に構成しました。'
        : 'Weather-adapted: Marine, beach, stargazing, and exposed outdoor spots were excluded in favor of indoor, gourmet, and hot spring facilities.'
      : undefined,
    steps,
    highlights: orderedSpots.map((s) => {
      const loc = getLocalizedSpot(s, lang as Language);
      return `${loc.name} (${loc.area}): ${loc.daytimeHighlight.slice(0, 55)}`;
    }),
  };
}
