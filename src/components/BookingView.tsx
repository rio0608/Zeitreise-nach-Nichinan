import React, { useState, useEffect, useRef } from 'react';
import { Reservation, SlotCategory, NichinanSpot } from '../types';
import { storageService } from '../services/storageService';
import { auth, signInWithRealGoogle } from '../lib/firebase';
import { createReservationInFirestore } from '../services/firestoreReservationService';
import {
  Calendar,
  Clock,
  Users,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Sun,
  Sunset,
  Moon,
  Sparkles,
  ShieldCheck,
  Smartphone,
  Ticket,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { Language, getLocalizedSpot } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';
import { AppViewTranslation } from '../i18n/appViewTypes';
import { evaluateSpotDateAvailability } from '../services/operatingStatusService';

// Time slot presets according to category
const getTimeSlotOptions = (
  av: AppViewTranslation
): Record<SlotCategory, { range: string; note: string }[]> => ({
  day: [
    { range: '09:30 - 10:30', note: av.booking.slots.day[0] },
    { range: '11:00 - 12:00', note: av.booking.slots.day[1] },
    { range: '13:00 - 14:00', note: av.booking.slots.day[2] },
    { range: '14:30 - 15:30', note: av.booking.slots.day[3] },
  ],
  sunset: [
    { range: '16:00 - 17:00', note: av.booking.slots.sunset[0] },
    { range: '17:00 - 18:00', note: av.booking.slots.sunset[1] },
    { range: '18:00 - 19:00', note: av.booking.slots.sunset[2] },
  ],
  night: [
    { range: '18:30 - 19:30', note: av.booking.slots.night[0] },
    { range: '19:30 - 20:30', note: av.booking.slots.night[1] },
    { range: '20:30 - 21:30', note: av.booking.slots.night[2] },
  ],
});

const getCategoryLabels = (av: AppViewTranslation): Record<SlotCategory, string> => ({
  day: av.booking.catDay,
  sunset: av.booking.catSunset,
  night: av.booking.catNight,
});

const getLocalDateStr = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getTomorrowDateStr = (): string => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getLocalDateStr(d);
};

const isSlotTimePassed = (selectedDate: string, range: string): boolean => {
  const todayStr = getLocalDateStr();
  if (selectedDate !== todayStr) return false;

  const startPart = range.split('-')[0]?.trim();
  if (!startPart) return false;
  const [hStr, mStr] = startPart.split(':');
  const startH = parseInt(hStr, 10);
  const startM = parseInt(mStr, 10);
  if (Number.isNaN(startH) || Number.isNaN(startM)) return false;

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const slotStartMinutes = startH * 60 + startM;
  return nowMinutes >= slotStartMinutes;
};

const isCategoryAvailable = (spot: NichinanSpot | undefined, cat: SlotCategory): boolean => {
  if (!spot) return true;
  return spot.timeSuitability.includes(cat);
};

const getSlotAvailability = (
  spot: NichinanSpot | undefined,
  cat: SlotCategory,
  range: string,
  selectedDate: string | undefined,
  av: AppViewTranslation,
  lang: Language = 'ja'
): { available: boolean; isPast?: boolean; reason?: string } => {
  const catLabels = getCategoryLabels(av);
  const reasons = av.booking.slotReasons;

  if (!spot) {
    if (selectedDate && isSlotTimePassed(selectedDate, range)) {
      return {
        available: false,
        isPast: true,
        reason: reasons.pastToday,
      };
    }
    return { available: true };
  }

  if (!spot.timeSuitability.includes(cat)) {
    return {
      available: false,
      reason: fmt(reasons.catClosed, { cat: catLabels[cat] }),
    };
  }

  switch (spot.id) {
    case 'spot-sunmesse':
      if (cat === 'sunset' && (range === '17:00 - 18:00' || range === '18:00 - 19:00')) {
        return {
          available: false,
          reason: reasons.sunmesseSunset,
        };
      }
      break;
    case 'spot-ocean-kayak':
      if (cat === 'sunset' && range === '18:00 - 19:00') {
        return {
          available: false,
          reason: reasons.kayakSunset,
        };
      }
      break;
    case 'spot-aburatsu-bar':
      if (cat === 'sunset' && range === '16:00 - 17:00') {
        return {
          available: false,
          reason: reasons.barPreOpen,
        };
      }
      break;
    case 'spot-nango-onsen':
      if (cat === 'day' && range === '09:30 - 10:30') {
        return {
          available: false,
          reason: reasons.onsenPreOpen,
        };
      }
      break;
    case 'spot-hinata-no-yado':
      if (cat === 'day' && (range === '09:30 - 10:30' || range === '11:00 - 12:00')) {
        return {
          available: false,
          reason:
            lang === 'ja'
              ? '日帰り入浴（メイン営業時間 12:00〜22:00）前の準備時間帯のため選択できません（13:00以降をご選択ください）'
              : 'Day-trip main bath opens at 12:00 (please select 13:00 or later)',
        };
      }
      break;
    case 'spot-katsuo-aburi':
      if (cat === 'day' && range === '09:30 - 10:30') {
        return {
          available: false,
          reason: reasons.katsuoPreOpen,
        };
      }
      if (cat === 'day' && range === '14:30 - 15:30') {
        return {
          available: false,
          reason: reasons.katsuoMidBreak,
        };
      }
      if (cat === 'night' && range === '20:30 - 21:30') {
        return {
          available: false,
          reason: reasons.katsuoLastOrder,
        };
      }
      break;
    case 'spot-stargazing-tour':
      if (cat === 'night' && range === '18:30 - 19:30') {
        return {
          available: false,
          reason: reasons.starsEarly,
        };
      }
      break;
  }

  if (selectedDate && isSlotTimePassed(selectedDate, range)) {
    return {
      available: false,
      isPast: true,
      reason: reasons.pastToday,
    };
  }

  return { available: true };
};

const getEffectiveSpotAdultPrice = (
  spot: NichinanSpot | undefined,
  dateStr?: string
): number => {
  if (!spot) return 1000;
  if (spot.id === 'spot-hotel-kitago' && dateStr) {
    const [y, mo, da] = dateStr.split('-').map(Number);
    if (y && mo && da) {
      const dow = new Date(y, mo - 1, da).getDay();
      if (dow === 0 || dow === 6) return 1000;
    }
  }
  return spot.reservationPriceAdult ?? 1000;
};

const getSpotPricingDetailNote = (spotId: string | undefined, lang: Language): string | null => {
  if (!spotId) return null;
  const isJa = lang === 'ja';
  switch (spotId) {
    case 'spot-sunmesse':
      return isJa
        ? '団体予約（15名〜）割引：大人 ¥900 / 4歳〜小学生 ¥400 / 3歳以下無料（14名以下の個人当日券は大人 ¥1,000・小人 ¥500）'
        : 'Group (15+) rate: Adult ¥900 / Child (4–Elem.) ¥400 / 3 & under Free (Walk-in ≤14: Adult ¥1,000 / Child ¥500)';
    case 'spot-ocean-kayak':
      return isJa
        ? '栄松ビーチ シーカヤック体験（7〜9月）：おひとり ¥5,000（大人・小人同額 / 保険・器材一式込）'
        : 'Eimatsu Beach Sea Kayak (Jul–Sep): ¥5,000 / person (Adult & Child same rate; gear & insurance included)';
    case 'spot-katsuo-aburi':
      return isJa
        ? '日南一本釣りカツオ炙り重：1人前 ¥1,700（大人・小人同額 / 3通りの食べ方セット）'
        : 'Nichinan Bonito Aburi-Ju Set: ¥1,700 / serving (same rate for adult & child)';
    case 'spot-hotel-kitago':
      return isJa
        ? '日帰り入浴：平日 大人 ¥800（土日祝 ¥1,000）/ 小学生 ¥500 / 未就学児無料（岩盤浴セットは +¥400）'
        : 'Day-trip bath: Weekday Adult ¥800 (Weekend ¥1,000) / Elem. ¥500 / Preschool Free (+¥400 Stone Spa)';
    case 'spot-minami-strawberry':
      return isJa
        ? '完熟いちご狩り（1時間）：2/1〜4/12 大人 ¥2,400 / 小学生 ¥1,900（3歳〜未就学 ¥1,400・2歳以下無料 / 4/13以降は春料金）'
        : 'Strawberry Picking (1 hr): Adult ¥2,400 / Elem. ¥1,900 (Ages 3–5 ¥1,400 / 2 & under Free; Spring rates from Apr 13)';
    case 'spot-marine-viewer-nango':
      return isJa
        ? '水中観光船（約45分）：大人（中学生以上）¥2,400 / 小人（1歳〜小学生）¥1,200 / 0歳無料'
        : 'Underwater Sightseeing Boat (45 min): Adult (12+) ¥2,400 / Child (1 yr–Elem.) ¥1,200 / Under 1 Free';
    case 'spot-hinata-no-yado':
      return isJa
        ? '日帰り温泉：大人（12歳以上）¥1,050 / 小人（6〜11歳）¥500 / 5歳以下無料（タオル・浴衣レンタルは現地別料金）'
        : 'Day-trip Onsen: Adult (12+) ¥1,050 / Child (6–11) ¥500 / 5 & under Free';
    default:
      return null;
  }
};

const hasCategoryOpenSlotOnDate = (
  spot: NichinanSpot | undefined,
  cat: SlotCategory,
  selectedDate: string,
  av: AppViewTranslation,
  lang: Language = 'ja'
): boolean => {
  if (!isCategoryAvailable(spot, cat)) return false;
  const options = getTimeSlotOptions(av);
  return options[cat].some(
    (s) => getSlotAvailability(spot, cat, s.range, selectedDate, av, lang).available
  );
};

const getDefaultSlotForCategory = (
  spot: NichinanSpot | undefined,
  cat: SlotCategory,
  selectedDate: string | undefined,
  av: AppViewTranslation,
  lang: Language = 'ja'
): string => {
  const slots = getTimeSlotOptions(av)[cat];
  const firstOpen = slots.find(
    (s) => getSlotAvailability(spot, cat, s.range, selectedDate, av, lang).available
  );
  return (firstOpen || slots[0]).range;
};

const getDefaultSlotForSpot = (
  spot: NichinanSpot | undefined,
  selectedDate: string | undefined,
  av: AppViewTranslation,
  lang: Language = 'ja'
): { category: SlotCategory; range: string } => {
  const order: SlotCategory[] = ['day', 'sunset', 'night'];
  if (selectedDate) {
    const firstWithFutureSlot = order.find((cat) =>
      hasCategoryOpenSlotOnDate(spot, cat, selectedDate, av, lang)
    );
    if (firstWithFutureSlot) {
      return {
        category: firstWithFutureSlot,
        range: getDefaultSlotForCategory(spot, firstWithFutureSlot, selectedDate, av, lang),
      };
    }
  }
  const firstCat = order.find((cat) => isCategoryAvailable(spot, cat)) || 'day';
  return {
    category: firstCat,
    range: getDefaultSlotForCategory(spot, firstCat, selectedDate, av, lang),
  };
};

interface BookingViewProps {
  initialSpot?: NichinanSpot | null;
  spots: NichinanSpot[];
  onBack: () => void;
  onBookingCompleted: (reservation: Reservation) => void;
  currentLanguage?: Language;
  currentTheme?: 'day' | 'sunset' | 'night';
}

export const BookingView: React.FC<BookingViewProps> = ({
  initialSpot,
  spots,
  onBack,
  onBookingCompleted,
  currentLanguage = 'ja',
  currentTheme = 'day',
}) => {
  const av = getAppViewT(currentLanguage);
  const b = av.booking;
  const categoryLabels = getCategoryLabels(av);
  const timeSlotOptions = getTimeSlotOptions(av);

  // Filter spots that can be booked
  const bookableSpots = spots.filter((s) => s.requiresReservation);

  // Stepper state: 1: Spot & Time, 2: Guests & Options, 3: Confirm & Pay
  const [step, setStep] = useState<number>(1);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  // Form states (using local timezone YYYY-MM-DD so today's cutoffs match local time)
  const todayStr = getLocalDateStr();
  const [selectedSpotId, setSelectedSpotId] = useState<string>(
    initialSpot?.id || bookableSpots[0]?.id || 'spot-sunmesse'
  );
  const rawSpot = bookableSpots.find((s) => s.id === selectedSpotId) || bookableSpots[0];
  const currentSpot = getLocalizedSpot(rawSpot, currentLanguage);
  const isGroupOnlySpot =
    rawSpot?.id === 'spot-sunmesse' || rawSpot?.reservationType === 'group_only';
  const minGuestsRequired = isGroupOnlySpot ? 15 : 1;

  const initialDefaultSlot = getDefaultSlotForSpot(rawSpot, todayStr, av, currentLanguage);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedCategory, setSelectedCategory] = useState<SlotCategory>(
    initialDefaultSlot.category
  );
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>(initialDefaultSlot.range);

  const [adultCount, setAdultCount] = useState<number>(0);
  const [adultInputStr, setAdultInputStr] = useState<string>('0');
  const [childCount, setChildCount] = useState<number>(0);
  const [childInputStr, setChildInputStr] = useState<string>('0');
  const [selectedOptionsMap, setSelectedOptionsMap] = useState<Record<number, boolean>>({});
  const [optionCounts, setOptionCounts] = useState<Record<number, number>>({});
  const [optionInputStrs, setOptionInputStrs] = useState<Record<number, string>>({});

  const [customerName, setCustomerName] = useState<string>('');
  const [phonePart1, setPhonePart1] = useState<string>('');
  const [phonePart2, setPhonePart2] = useState<string>('');
  const [phonePart3, setPhonePart3] = useState<string>('');
  const phoneInput1Ref = useRef<HTMLInputElement>(null);
  const phoneInput2Ref = useRef<HTMLInputElement>(null);
  const phoneInput3Ref = useRef<HTMLInputElement>(null);
  const [formError, setFormError] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'paypay' | 'credit_card' | 'local_pay'>(
    'paypay'
  );

  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Reset form validation error on language switch
  useEffect(() => {
    setFormError('');
  }, [currentLanguage]);

  // When changing spot, reset selected options and pick an open future category/slot by default
  const handleSpotChange = (spotId: string) => {
    setSelectedSpotId(spotId);
    setSelectedOptionsMap({});
    setOptionCounts({});
    setOptionInputStrs({});
    const nextSpot = bookableSpots.find((s) => s.id === spotId);
    const nextDefault = getDefaultSlotForSpot(nextSpot, selectedDate, av, currentLanguage);
    setSelectedCategory(nextDefault.category);
    setSelectedTimeRange(nextDefault.range);
  };

  // When changing date, ensure selected category & slot are valid (not past on today)
  const handleDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    const currentStatus = getSlotAvailability(
      rawSpot,
      selectedCategory,
      selectedTimeRange,
      nextDate,
      av,
      currentLanguage
    );
    if (!currentStatus.available) {
      const nextDefault = getDefaultSlotForSpot(rawSpot, nextDate, av, currentLanguage);
      setSelectedCategory(nextDefault.category);
      setSelectedTimeRange(nextDefault.range);
    }
  };

  // Resolve option price difference cleanly (using structured prices or fallback regex)
  const getOptionPrice = (spot: NichinanSpot | undefined, idx: number, optText?: string): number => {
    const structured = spot?.reservationOptionPrices?.[idx];
    if (typeof structured === 'number' && !Number.isNaN(structured)) {
      return structured;
    }
    if (optText) {
      const match = optText.match(
        /[（(]\s*([+-])\s*(?:[¥￥]\s*)?([\d,.\s]+?)(?:\s*[^\d)）]+)?\s*[)）]/
      );
      if (match) {
        const num = parseInt(match[2].replace(/[^\d]/g, ''), 10);
        if (!Number.isNaN(num)) {
          return match[1] === '-' ? -num : num;
        }
      }
    }
    return 0;
  };

  const formatOptionDelta = (delta: number): string => {
    if (delta > 0) return fmt(b.optionDeltaPlus, { amt: delta.toLocaleString() });
    if (delta < 0) return fmt(b.optionDeltaMinus, { amt: Math.abs(delta).toLocaleString() });
    return b.optionDeltaZero;
  };

  const totalGuests = adultCount + childCount;

  const sanitizeNumericInput = (raw: string): string => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    return digits.replace(/^0+(?=\d)/, '');
  };

  const clampOptionCountsToMax = (
    counts: Record<number, number>,
    maxTotal: number
  ): Record<number, number> => {
    let remaining = Math.max(0, maxTotal);
    const next: Record<number, number> = {};
    const keys = Object.keys(counts)
      .map((k) => Number(k))
      .sort((a, bIdx) => a - bIdx);
    for (const key of keys) {
      if (remaining <= 0) {
        next[key] = 0;
        continue;
      }
      const val = Math.max(0, Math.floor(counts[key] || 0));
      const take = Math.min(val, remaining);
      next[key] = take;
      remaining -= take;
    }
    return next;
  };

  const syncOptionStringsAfterClamp = (nextTotal: number) => {
    setOptionCounts((prev) => {
      const clamped = clampOptionCountsToMax(prev, nextTotal);
      setOptionInputStrs((prevStrs) => {
        const updatedStrs = { ...prevStrs };
        Object.keys(clamped).forEach((k) => {
          const idx = Number(k);
          if (updatedStrs[idx] !== '') {
            updatedStrs[idx] = String(clamped[idx]);
          }
        });
        return updatedStrs;
      });
      return clamped;
    });
  };

  const handleSetAdultCount = (nextAdultRaw: number) => {
    const nextAdult = Math.max(0, Math.floor(nextAdultRaw));
    setAdultCount(nextAdult);
    setAdultInputStr(String(nextAdult));
    setFormError('');
    syncOptionStringsAfterClamp(nextAdult + childCount);
  };

  const handleAdultInputChange = (raw: string) => {
    const sanitized = sanitizeNumericInput(raw);
    setAdultInputStr(sanitized);
    const parsed = sanitized === '' ? 0 : parseInt(sanitized, 10);
    const safeVal = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    setAdultCount(safeVal);
    setFormError('');
    syncOptionStringsAfterClamp(safeVal + childCount);
  };

  const handleSetChildCount = (nextChildRaw: number) => {
    const nextChild = Math.max(0, Math.floor(nextChildRaw));
    setChildCount(nextChild);
    setChildInputStr(String(nextChild));
    setFormError('');
    syncOptionStringsAfterClamp(adultCount + nextChild);
  };

  const handleChildInputChange = (raw: string) => {
    const sanitized = sanitizeNumericInput(raw);
    setChildInputStr(sanitized);
    const parsed = sanitized === '' ? 0 : parseInt(sanitized, 10);
    const safeVal = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    setChildCount(safeVal);
    setFormError('');
    syncOptionStringsAfterClamp(adultCount + safeVal);
  };

  // Compute detailed per-option selections sharing a single totalGuests pool across all options
  const clampedOptionCounts = clampOptionCountsToMax(optionCounts, totalGuests);

  const selectedOptionsDetail = (currentSpot?.reservationOptions || [])
    .map((optName, idx) => {
      const count = selectedOptionsMap[idx] ? clampedOptionCounts[idx] || 0 : 0;
      const unitPrice = getOptionPrice(currentSpot, idx, optName);
      return {
        name: optName,
        unitPrice,
        count,
        subtotal: unitPrice * count,
      };
    })
    .filter((item) => item.count > 0);

  const totalAssignedOptionGuests = selectedOptionsDetail.reduce((sum, item) => sum + item.count, 0);
  const remainingOptionGuests = Math.max(0, totalGuests - totalAssignedOptionGuests);
  const hasSpotOptions = Boolean(
    rawSpot?.reservationOptions &&
      rawSpot.reservationOptions.length > 0 &&
      currentSpot?.reservationOptions &&
      currentSpot.reservationOptions.length > 0
  );
  const hasValidGuestCount = totalGuests >= minGuestsRequired;
  const isBelowGroupMin = isGroupOnlySpot && totalGuests > 0 && totalGuests < minGuestsRequired;
  const remainingMinGuests = Math.max(0, minGuestsRequired - totalGuests);
  const guestMinAlertMsg =
    currentLanguage === 'ja'
      ? `サンメッセ日南の事前予約は合計15名以上の団体限定です（現在 ${totalGuests}名・あと ${remainingMinGuests}名 必要です）。14名以下の個人・少人数のお客様は事前予約不要で当日そのままご入場いただけます。`
      : `Advance booking for SunMesse Nichinan requires a group of at least 15 guests (currently ${totalGuests}; add ${remainingMinGuests} more). Parties of 14 or fewer may enter on the day without reservation.`;
  const guestBlockedMinMsg =
    currentLanguage === 'ja'
      ? `合計15名以上で予約可能です（現在 ${totalGuests}名・あと ${remainingMinGuests}名）`
      : `At least 15 guests required (${remainingMinGuests} more needed)`;
  const guestNextMinLabel =
    currentLanguage === 'ja'
      ? `15名以上で予約可能（あと${remainingMinGuests}名）`
      : `Min. 15 guests (+${remainingMinGuests})`;
  const guestErrMinMsg =
    currentLanguage === 'ja'
      ? 'サンメッセ日南は合計15名以上から事前予約が可能です。人数を追加してください。'
      : 'SunMesse Nichinan requires at least 15 guests for advance booking.';
  const isOptionAllocationComplete = !hasSpotOptions || totalAssignedOptionGuests === totalGuests;
  const canProceedStep2 = hasValidGuestCount && isOptionAllocationComplete;

  const selectedOption =
    hasSpotOptions && selectedOptionsDetail.length > 0
      ? selectedOptionsDetail
          .map((item) => `${item.name} (${item.count}${av.common.guestUnit.trim()})`)
          .join(' / ')
      : undefined;

  const totalOptionPrice = hasSpotOptions
    ? selectedOptionsDetail.reduce((sum, item) => sum + item.subtotal, 0)
    : 0;

  const toggleOptionSelection = (idx: number) => {
    const currentlyChecked = Boolean(selectedOptionsMap[idx]);
    if (currentlyChecked) {
      setSelectedOptionsMap((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
      setOptionCounts((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
      setOptionInputStrs((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
      return;
    }

    const otherTotal = Object.entries(clampedOptionCounts).reduce(
      (sum, [k, v]) => (Number(k) === idx || !selectedOptionsMap[Number(k)] ? sum : sum + v),
      0
    );
    const remaining = Math.max(0, totalGuests - otherTotal);
    if (remaining <= 0) {
      return;
    }
    const initialVal = 1;
    setSelectedOptionsMap((prev) => ({ ...prev, [idx]: true }));
    setOptionCounts((prev) => ({ ...prev, [idx]: initialVal }));
    setOptionInputStrs((prev) => ({ ...prev, [idx]: String(initialVal) }));
    setFormError('');
  };

  const updateOptionGuestCount = (idx: number, nextCount: number) => {
    const otherTotal = Object.entries(clampedOptionCounts).reduce(
      (sum, [k, v]) => (Number(k) === idx || !selectedOptionsMap[Number(k)] ? sum : sum + v),
      0
    );
    const maxForThisOption = Math.max(0, totalGuests - otherTotal);
    const safeVal = Number.isNaN(nextCount) ? 0 : Math.floor(nextCount);
    const clamped = Math.max(0, Math.min(maxForThisOption, safeVal));
    setSelectedOptionsMap((prev) => ({ ...prev, [idx]: true }));
    setOptionCounts((prev) => ({ ...prev, [idx]: clamped }));
    setOptionInputStrs((prev) => ({ ...prev, [idx]: String(clamped) }));
    setFormError('');
  };

  const handleOptionInputChange = (idx: number, raw: string) => {
    const sanitized = sanitizeNumericInput(raw);
    const otherTotal = Object.entries(clampedOptionCounts).reduce(
      (sum, [k, v]) => (Number(k) === idx || !selectedOptionsMap[Number(k)] ? sum : sum + v),
      0
    );
    const maxForThisOption = Math.max(0, totalGuests - otherTotal);
    setSelectedOptionsMap((prev) => ({ ...prev, [idx]: true }));

    if (sanitized === '') {
      setOptionInputStrs((prev) => ({ ...prev, [idx]: '' }));
      setOptionCounts((prev) => ({ ...prev, [idx]: 0 }));
      setFormError('');
      return;
    }

    const parsed = parseInt(sanitized, 10);
    const clamped = Math.max(0, Math.min(maxForThisOption, Number.isNaN(parsed) ? 0 : parsed));
    setOptionCounts((prev) => ({ ...prev, [idx]: clamped }));
    setOptionInputStrs((prev) => ({ ...prev, [idx]: String(clamped) }));
    setFormError('');
  };

  // Pricing rules (accurate official facility pricing including weekday/weekend for Kitago)
  const pricePerAdult = getEffectiveSpotAdultPrice(rawSpot, selectedDate);
  const pricePerChild = rawSpot?.reservationPriceChild ?? 500;
  const pricingDetailNote = getSpotPricingDetailNote(rawSpot?.id, currentLanguage);
  const baseAmount = adultCount * pricePerAdult + childCount * pricePerChild;
  const totalAmount = Math.max(0, baseAmount + totalOptionPrice);

  const dateAvailability = evaluateSpotDateAvailability(
    rawSpot?.id || '',
    selectedDate,
    currentLanguage
  );
  const currentCategoryAvailable = isCategoryAvailable(rawSpot, selectedCategory);
  const currentSlotStatus = getSlotAvailability(
    rawSpot,
    selectedCategory,
    selectedTimeRange,
    selectedDate,
    av,
    currentLanguage
  );
  const isCurrentSelectionAvailable =
    dateAvailability.isAvailable && currentCategoryAvailable && currentSlotStatus.available;
  const hasAnySlotToday = (['day', 'sunset', 'night'] as SlotCategory[]).some((cat) =>
    hasCategoryOpenSlotOnDate(rawSpot, cat, selectedDate, av, currentLanguage)
  );

  const handleCategoryChange = (cat: SlotCategory) => {
    if (
      !hasCategoryOpenSlotOnDate(rawSpot, cat, selectedDate, av, currentLanguage) &&
      isCategoryAvailable(rawSpot, cat)
    ) {
      return;
    }
    setSelectedCategory(cat);
    setSelectedTimeRange(getDefaultSlotForCategory(rawSpot, cat, selectedDate, av, currentLanguage));
  };

  const handleConfirmReservation = async () => {
    if (!hasValidGuestCount) {
      setFormError(isBelowGroupMin ? guestErrMinMsg : b.errSubmitInvalidStep2);
      return;
    }
    if (!isOptionAllocationComplete) {
      setFormError(b.errSubmitInvalidStep2);
      return;
    }
    const p1 = phonePart1.trim();
    const p2 = phonePart2.trim();
    const p3 = phonePart3.trim();
    if (!customerName.trim() || !p1 || !p2 || !p3) {
      setFormError(b.errSubmitMissingFields);
      return;
    }

    setFormError('');
    setIsProcessing(true);

    try {
      let activeAuthUser = auth.currentUser;
      if (!activeAuthUser) {
        activeAuthUser = await signInWithRealGoogle();
      }

      const randomHex =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
          : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const uniqueId = `NCN-${selectedDate.replace(/-/g, '')}-${randomHex}`;
      let bookedAtStr = new Date().toLocaleString('ja-JP');
      try {
        bookedAtStr = new Date().toLocaleString(currentLanguage || 'ja-JP');
      } catch {
        bookedAtStr = new Date().toLocaleString();
      }

      const newReservation: Reservation = {
        id: uniqueId,
        ticketNumber: `NCN-${Math.floor(1000 + Math.random() * 9000)}`,
        spotId: currentSpot.id,
        spotName: currentSpot.name,
        customerName: customerName.trim(),
        phone: `${p1}-${p2}-${p3}`,
        date: selectedDate,
        slotCategory: selectedCategory,
        timeRange: selectedTimeRange,
        adultCount,
        childCount,
        selectedOption,
        selectedOptionsDetail:
          hasSpotOptions && selectedOptionsDetail.length > 0 ? selectedOptionsDetail : undefined,
        totalAmount,
        paymentMethod,
        status: 'valid',
        bookedAt: bookedAtStr,
      };

      const fsSaved = await createReservationInFirestore(newReservation, activeAuthUser);
      storageService.addReservation(fsSaved);
      // Best-effort mirror to local Express server so legacy endpoints stay consistent
      void storageService
        .createReservationOnServer({ ...fsSaved, preserveId: true } as Reservation & {
          preserveId?: boolean;
        })
        .catch(() => {});
      onBookingCompleted(fsSaved);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      let msg =
        currentLanguage === 'ja'
          ? '予約のクラウド保存に失敗しました。通信環境をご確認のうえ再度お試しください。'
          : 'Failed to save reservation to the cloud. Please check your connection and try again.';

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        msg =
          currentLanguage === 'ja'
            ? '全端末へ予約を同期するため、Googleアカウントでログインしてから確定してください。'
            : 'Please sign in with Google so your reservation syncs across all devices.';
      } else if (code === 'auth/popup-blocked') {
        msg =
          currentLanguage === 'ja'
            ? 'ポップアップがブロックされました。ブラウザのポップアップ許可をオンにして再度お試しください。'
            : 'Pop-up was blocked. Please allow pop-ups in your browser and try again.';
      } else if (err instanceof Error && err.message && !err.message.trim().startsWith('{')) {
        msg = err.message;
      }
      setFormError(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const fallbackDefaultSlot = getDefaultSlotForSpot(rawSpot, selectedDate, av, currentLanguage);
  const tomorrowStr = getTomorrowDateStr();

  return (
    <div className="space-y-6 pb-16">
      {/* Top-Left Back Navigation & Badge (Flush Top-Left, High Contrast) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          id="btn-booking-back-to-list"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900 bg-white hover:bg-sky-50 px-4 py-2 rounded-full border-2 border-sky-500 shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
        >
          <span className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
            <ChevronLeft className="w-3.5 h-3.5 stroke-[2.75]" />
          </span>
          <span>{av.common.backToList}</span>
        </button>

        <div className="text-right">
          <span className="text-[11px] font-bold text-sky-800 bg-white px-3 py-1 rounded-full border border-sky-300 shadow-xs">
            {b.badgeQr}
          </span>
        </div>
      </div>

      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-1">
          <h1
            className={`text-xl sm:text-2xl font-black tracking-tight ${
              currentTheme === 'night' ? 'text-white' : 'text-slate-900'
            }`}
          >
            {b.pageTitle}
          </h1>
          <p className={`text-xs ${currentTheme === 'night' ? 'text-slate-300' : 'text-slate-500'}`}>
            {b.pageSubtitle}
          </p>
        </div>

        {/* Stepper Indicator */}
        <div className="flex items-center justify-between relative px-6 py-2 bg-white text-slate-900 rounded-2xl border border-slate-100 shadow-xs">
          <div className="flex flex-col items-center gap-1 z-10">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step >= 1 ? 'bg-sky-600 text-white shadow-xs' : 'bg-slate-100 text-slate-400'
              }`}
            >
              1
            </div>
            <span className={`text-[11px] font-bold ${step >= 1 ? 'text-sky-800' : 'text-slate-400'}`}>
              {b.step1Label}
            </span>
          </div>

          <div className={`flex-1 h-0.5 mx-2 ${step >= 2 ? 'bg-sky-500' : 'bg-slate-200'}`} />

          <div className="flex flex-col items-center gap-1 z-10">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step >= 2 ? 'bg-sky-600 text-white shadow-xs' : 'bg-slate-100 text-slate-400'
              }`}
            >
              2
            </div>
            <span className={`text-[11px] font-bold ${step >= 2 ? 'text-sky-800' : 'text-slate-400'}`}>
              {b.step2Label}
            </span>
          </div>

          <div className={`flex-1 h-0.5 mx-2 ${step >= 3 ? 'bg-sky-500' : 'bg-slate-200'}`} />

          <div className="flex flex-col items-center gap-1 z-10">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step >= 3 ? 'bg-sky-600 text-white shadow-xs' : 'bg-slate-100 text-slate-400'
              }`}
            >
              3
            </div>
            <span className={`text-[11px] font-bold ${step >= 3 ? 'text-sky-800' : 'text-slate-400'}`}>
              {b.step3Label}
            </span>
          </div>
        </div>

        {/* STEP 1: Spot, Date & Time Slot */}
        {step === 1 && (
          <div className="space-y-5 bg-white text-slate-900 p-6 rounded-3xl border border-slate-100 shadow-md">
            {/* Target Spot Select */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">{b.selectSpotLabel}</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {bookableSpots.map((spot) => {
                  const loc = getLocalizedSpot(spot, currentLanguage);
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => handleSpotChange(spot.id)}
                      className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                        selectedSpotId === spot.id
                          ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-500/20 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 shadow-xs">
                        {spot.imageUrl ? (
                          <img
                            src={spot.imageUrl}
                            alt={loc.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="w-full h-full flex items-center justify-center text-xl bg-white">
                            {spot.imageEmoji}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] text-sky-700 font-bold bg-white px-1.5 py-0.5 rounded border border-sky-100 truncate">
                            {loc.categoryLabel}
                          </span>
                          <span className="text-xs font-bold text-amber-700 shrink-0">
                            ¥{spot.reservationPriceAdult?.toLocaleString()}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 mt-1 truncate">{loc.name}</h4>
                        <p className="text-[11px] text-slate-500 truncate">{loc.area}</p>
                        {spot.reservationType === 'group_only' && (
                          <span className="inline-block mt-1 text-[10px] font-bold text-sky-800 bg-sky-100/80 border border-sky-200 px-1.5 py-0.5 rounded">
                            {b.groupOnlyBadge}（{currentLanguage === 'ja' ? '団体15名〜 / 通常¥1,000' : 'Group 15+ / Reg ¥1,000'}）
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Group-Only Guidance for Sunmesse Nichinan */}
              {currentSpot?.reservationType === 'group_only' && (
                <div className="mt-3 p-4 rounded-2xl bg-sky-50/90 border border-sky-200">
                  <div className="flex items-start gap-2">
                    <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <p className="font-extrabold text-sky-950">
                        {fmt(b.groupGuidanceTitle, { name: currentSpot.name })}
                      </p>
                      <p className="text-slate-700 leading-relaxed">{b.groupGuidanceBody}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Date Selector */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-sky-600" />
                <span>{b.dateLabel}</span>
              </label>
              <input
                type="date"
                value={selectedDate}
                min={todayStr}
                max={(() => {
                  const maxD = new Date();
                  maxD.setMonth(maxD.getMonth() + 1);
                  return getLocalDateStr(maxD);
                })()}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-slate-50/50"
              />
              {!dateAvailability.isAvailable && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-extrabold text-[11px]">
                        {dateAvailability.badgeLabel}
                      </span>
                      {dateAvailability.seasonLabel && (
                        <span className="font-bold text-rose-900">
                          {dateAvailability.seasonLabel}
                        </span>
                      )}
                    </div>
                    {dateAvailability.reason && (
                      <p className="text-rose-900 leading-relaxed font-medium">
                        {dateAvailability.reason}
                      </p>
                    )}
                    {dateAvailability.nextOpenDateStr && (
                      <button
                        type="button"
                        onClick={() => handleDateChange(dateAvailability.nextOpenDateStr!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[11px] transition-colors cursor-pointer"
                      >
                        <span>
                          {fmt(av.operatingStatus.switchToOpenDate, {
                            date: dateAvailability.nextOpenDateStr,
                          })}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Slot Category Selection (Day / Sunset / Night) */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-sky-600" />
                  <span>{b.timeSlotLabel}</span>
                </label>
                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                  {b.hoursLabel} {currentSpot.hours}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'day' as SlotCategory,
                      label: b.catDay,
                      sub: b.catDaySub,
                      icon: Sun,
                      activeClass:
                        'border-sky-500 bg-sky-50 text-sky-950 ring-2 ring-sky-500/30 font-bold shadow-xs',
                      idleClass: 'border-slate-200 text-slate-600 hover:bg-sky-50/40',
                      iconColor: 'text-sky-500',
                      subColor: 'text-sky-700',
                    },
                    {
                      id: 'sunset' as SlotCategory,
                      label: b.catSunset,
                      sub: b.catSunsetSub,
                      icon: Sunset,
                      activeClass:
                        'border-orange-500 bg-gradient-to-br from-orange-100 to-rose-100 text-orange-950 ring-2 ring-orange-500/30 font-bold shadow-xs',
                      idleClass: 'border-slate-200 text-slate-600 hover:bg-orange-50/40',
                      iconColor: 'text-orange-600',
                      subColor: 'text-rose-700',
                    },
                    {
                      id: 'night' as SlotCategory,
                      label: b.catNight,
                      sub: b.catNightSub,
                      icon: Moon,
                      activeClass:
                        'border-indigo-600 bg-indigo-50 text-slate-900 ring-2 ring-indigo-600/30 font-bold shadow-xs',
                      idleClass: 'border-slate-200 text-slate-600 hover:bg-indigo-50/40',
                      iconColor: 'text-indigo-600',
                      subColor: 'text-indigo-700',
                    },
                  ] as const
                ).map((catItem) => {
                  const isOpen = isCategoryAvailable(rawSpot, catItem.id);
                  const hasFutureSlot = hasCategoryOpenSlotOnDate(
                    rawSpot,
                    catItem.id,
                    selectedDate,
                    av,
                    currentLanguage
                  );
                  const isPastCategory = isOpen && !hasFutureSlot;
                  const isSelected = selectedCategory === catItem.id;
                  const Icon = catItem.icon;

                  return (
                    <button
                      key={catItem.id}
                      type="button"
                      disabled={isPastCategory}
                      onClick={() => handleCategoryChange(catItem.id)}
                      className={`relative p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1 ${
                        isPastCategory
                          ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-70'
                          : isSelected
                          ? isOpen
                            ? `${catItem.activeClass} cursor-pointer`
                            : 'border-rose-500 bg-rose-50/90 text-rose-950 ring-2 ring-rose-500/30 font-bold shadow-xs cursor-pointer'
                          : isOpen
                          ? `${catItem.idleClass} cursor-pointer`
                          : 'border-dashed border-slate-300 bg-slate-50/80 text-slate-400 hover:bg-rose-50/40 hover:border-rose-300 cursor-pointer'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${
                          isPastCategory
                            ? 'text-slate-400'
                            : isOpen
                            ? catItem.iconColor
                            : isSelected
                            ? 'text-rose-600'
                            : 'text-slate-400'
                        }`}
                      />
                      <span className="text-xs font-bold">{catItem.label}</span>
                      {!isOpen ? (
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded border ${
                            isSelected
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {b.outOfHours}
                        </span>
                      ) : isPastCategory ? (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded border bg-slate-200 text-slate-600 border-slate-300">
                          {b.timeEnded}
                        </span>
                      ) : (
                        <span className={`text-[10px] font-bold ${catItem.subColor}`}>
                          {catItem.sub}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Out of Hours or Past Cutoff Notice Banner */}
              {dateAvailability.isAvailable && !isCurrentSelectionAvailable && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-extrabold text-[11px]">
                        {currentSlotStatus.isPast ? b.pastBadge : b.outOfHours}
                      </span>
                      <span className="font-extrabold text-rose-950">
                        {!hasAnySlotToday && selectedDate === todayStr
                          ? b.allSlotsEndedToday
                          : b.selectedSlotUnavailable}
                      </span>
                    </div>
                    <p className="text-rose-900 leading-relaxed">
                      {fmt(b.reasonWithHours, {
                        reason: currentSlotStatus.reason || '',
                        name: currentSpot.name,
                        hours: currentSpot.hours,
                      })}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {hasAnySlotToday ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory(fallbackDefaultSlot.category);
                            setSelectedTimeRange(fallbackDefaultSlot.range);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          <span>
                            {fmt(b.switchAvailableSlot, {
                              cat: categoryLabels[fallbackDefaultSlot.category],
                            })}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDateChange(tomorrowStr)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          <span>{fmt(b.switchTomorrow, { date: tomorrowStr })}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Time Slot List */}
              <div className="pt-1 space-y-1.5">
                <span className="text-[11px] text-slate-500 font-medium">{b.chooseSlotPrompt}</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {timeSlotOptions[selectedCategory].map((slot, idx) => {
                    const slotStatus = getSlotAvailability(
                      rawSpot,
                      selectedCategory,
                      slot.range,
                      selectedDate,
                      av,
                      currentLanguage
                    );
                    const isPast = Boolean(slotStatus.isPast);
                    const isSelected = selectedTimeRange === slot.range && !isPast;

                    return (
                      <label
                        key={idx}
                        className={`flex items-center justify-between gap-2 p-3 rounded-xl border transition-all ${
                          isPast
                            ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-65 select-none'
                            : isSelected
                            ? slotStatus.available
                              ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500 font-bold text-sky-900 shadow-xs cursor-pointer'
                              : 'border-rose-500 bg-rose-50/80 ring-1 ring-rose-500 font-bold text-rose-900 shadow-xs cursor-pointer'
                            : slotStatus.available
                            ? 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white cursor-pointer'
                            : 'border-dashed border-rose-200 bg-rose-50/30 text-slate-400 hover:border-rose-300 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="radio"
                            name="timeSlot"
                            checked={isSelected}
                            disabled={isPast}
                            onChange={() => {
                              if (!isPast) {
                                setSelectedTimeRange(slot.range);
                              }
                            }}
                            className={
                              isPast
                                ? 'text-slate-300 cursor-not-allowed'
                                : slotStatus.available
                                ? 'text-sky-600 focus:ring-sky-500'
                                : 'text-rose-600 focus:ring-rose-500'
                            }
                          />
                          <span className={`text-xs ${!slotStatus.available ? 'line-through' : ''}`}>
                            {slot.range}
                          </span>
                        </div>
                        {slotStatus.available ? (
                          <span className="text-[10px] text-slate-500 text-right">{slot.note}</span>
                        ) : isPast ? (
                          <span className="text-[10px] font-extrabold text-slate-600 bg-slate-200 border border-slate-300 px-1.5 py-0.5 rounded shrink-0">
                            {b.timePassedTag}
                          </span>
                        ) : (
                          <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded shrink-0">
                            {b.outOfHours}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 flex flex-col items-end gap-1.5">
              {!isCurrentSelectionAvailable && (
                <p className="text-[11px] font-bold text-rose-600 text-right">
                  {!dateAvailability.isAvailable
                    ? dateAvailability.reason || dateAvailability.badgeLabel
                    : currentSlotStatus.isPast
                    ? b.step1ErrorPast
                    : b.step1ErrorOutOfHours}
                </p>
              )}
              <button
                type="button"
                disabled={!isCurrentSelectionAvailable}
                onClick={() => setStep(2)}
                className={`flex items-center gap-1.5 px-6 py-3 rounded-2xl font-bold text-sm shadow-md transition-all ${
                  isCurrentSelectionAvailable
                    ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                }`}
              >
                <span>
                  {isCurrentSelectionAvailable
                    ? b.step1Next
                    : !dateAvailability.isAvailable
                    ? dateAvailability.badgeLabel || b.step1DisabledHours
                    : currentSlotStatus.isPast
                    ? b.step1DisabledPast
                    : b.step1DisabledHours}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Guests & Options */}
        {step === 2 && (
          <div className="space-y-5 bg-white text-slate-900 p-6 rounded-3xl border border-slate-100 shadow-md">
            {/* Top-Left Back Button inside Step 2 */}
            <div className="flex items-center justify-between gap-2">
              <button
                id="btn-booking-step2-back"
                type="button"
                onClick={() => {
                  setFormError('');
                  setStep(1);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-extrabold text-slate-800 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 text-sky-600 stroke-[2.5]" />
                <span>{av.common.back}</span>
              </button>
              <span className="text-[11px] font-bold text-slate-400">
                {fmt(av.common.stepOf, { step: 2 })}
              </span>
            </div>

            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <span className="text-2xl">{currentSpot.imageEmoji}</span>
              <div>
                <h3 className="text-sm font-black text-slate-900">{currentSpot.name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedDate} / {selectedTimeRange} (
                  {selectedCategory === 'day'
                    ? b.catShortDay
                    : selectedCategory === 'sunset'
                    ? b.catShortSunset
                    : b.catShortNight}
                  )
                </p>
              </div>
            </div>

            {currentSpot?.reservationType === 'group_only' && (
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 flex items-start gap-2 text-xs text-sky-900">
                <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">{b.groupStep2Title}</span>
                  <p className="text-[11px] text-sky-800/90 mt-0.5">{b.groupStep2Desc}</p>
                </div>
              </div>
            )}

            {/* Counts */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-sky-600" />
                <span>{b.selectGuestsLabel}</span>
              </label>

              {/* Adults */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-slate-800">{b.adultLabel}</span>
                    <span className="block text-xs text-slate-500">
                      {fmt(b.perGuestUnit, { price: pricePerAdult.toLocaleString() })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={adultCount <= 0}
                      onClick={() => handleSetAdultCount(Math.max(0, adultCount - 1))}
                      className="w-8 h-8 rounded-full bg-white border border-slate-300 font-black text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-sm shadow-xs cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={adultInputStr}
                      onChange={(e) => handleAdultInputChange(e.target.value)}
                      onBlur={() => {
                        if (adultInputStr === '') {
                          setAdultInputStr('0');
                        }
                      }}
                      className="w-14 text-center font-extrabold text-base text-black bg-white border border-slate-300 rounded-lg py-1 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      aria-label={b.adultAria}
                    />
                    <button
                      type="button"
                      onClick={() => handleSetAdultCount(adultCount + 1)}
                      className="w-8 h-8 rounded-full bg-white border border-slate-300 font-black text-slate-700 hover:bg-slate-100 flex items-center justify-center text-sm shadow-xs cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {currentSpot?.reservationType === 'group_only' && (
                  <div className="flex items-center flex-wrap gap-1.5 pt-2 border-t border-slate-200/70">
                    <span className="text-[11px] font-bold text-slate-500 mr-1">
                      {b.groupQuickInput}
                    </span>
                    {[15, 20, 30, 40].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleSetAdultCount(preset)}
                        className={`px-2 py-0.5 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                          adultCount === preset
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                        }`}
                      >
                        {preset}
                        {av.common.guestUnit}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSetAdultCount(adultCount + 5)}
                      className="px-2 py-0.5 rounded-md text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 cursor-pointer"
                    >
                      +5{av.common.guestUnit}
                    </button>
                  </div>
                )}
              </div>

              {/* Children */}
              <div className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <div>
                  <span className="text-sm font-bold text-slate-800">{b.childLabel}</span>
                  <span className="block text-xs text-slate-500">
                    {fmt(b.perGuestUnit, { price: pricePerChild.toLocaleString() })}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={childCount <= 0}
                    onClick={() => handleSetChildCount(Math.max(0, childCount - 1))}
                    className="w-8 h-8 rounded-full bg-white border border-slate-300 font-black text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-sm shadow-xs cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={childInputStr}
                    onChange={(e) => handleChildInputChange(e.target.value)}
                    onBlur={() => {
                      if (childInputStr === '') {
                        setChildInputStr('0');
                      }
                    }}
                    className="w-14 text-center font-extrabold text-base text-black bg-white border border-slate-300 rounded-lg py-1 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    aria-label={b.childAria}
                  />
                  <button
                    type="button"
                    onClick={() => handleSetChildCount(childCount + 1)}
                    className="w-8 h-8 rounded-full bg-white border border-slate-300 font-black text-slate-700 hover:bg-slate-100 flex items-center justify-center text-sm shadow-xs cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {pricingDetailNote && (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-2 text-xs text-amber-950 leading-relaxed">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{pricingDetailNote}</span>
                </div>
              )}

              {!hasValidGuestCount && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs font-bold text-rose-700 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{isBelowGroupMin ? guestMinAlertMsg : b.zeroGuestsAlert}</span>
                </div>
              )}
            </div>

            {/* Spot Options if available (Multi-select + Required total = totalGuests) */}
            {hasSpotOptions && currentSpot.reservationOptions && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>{fmt(b.optionsHeading, { total: totalGuests })}</span>
                  </label>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                      hasValidGuestCount && remainingOptionGuests === 0
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-rose-50 text-rose-800 border-rose-300'
                    }`}
                  >
                    {hasValidGuestCount
                      ? remainingOptionGuests === 0
                        ? fmt(b.optionsAllAssigned, {
                            assigned: totalAssignedOptionGuests,
                            total: totalGuests,
                          })
                        : fmt(b.optionsRemaining, {
                            assigned: totalAssignedOptionGuests,
                            total: totalGuests,
                            remaining: remainingOptionGuests,
                          })
                      : b.optionsNeedGuest}
                  </span>
                </div>

                <div className="space-y-2">
                  {currentSpot.reservationOptions.map((opt, idx) => {
                    const delta = getOptionPrice(currentSpot, idx, opt);
                    const isSelected = Boolean(selectedOptionsMap[idx]);
                    const currentCount = isSelected ? clampedOptionCounts[idx] || 0 : 0;
                    const currentInputStr =
                      optionInputStrs[idx] !== undefined
                        ? optionInputStrs[idx]
                        : String(currentCount);
                    const maxForThisOption = currentCount + remainingOptionGuests;
                    const cannotAddUnselected = !isSelected && remainingOptionGuests <= 0;
                    const itemSubtotal = delta * currentCount;

                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'border-amber-400 bg-amber-50/70 ring-1 ring-amber-400 text-slate-900'
                            : cannotAddUnselected
                            ? 'border-slate-200 bg-slate-50 text-slate-400 opacity-70'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                        }`}
                      >
                        <label
                          className={`flex items-center justify-between gap-2.5 ${
                            cannotAddUnselected ? 'cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              id={`chk-booking-option-${idx}`}
                              type="checkbox"
                              checked={isSelected}
                              disabled={cannotAddUnselected}
                              onChange={() => toggleOptionSelection(idx)}
                              className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                            />
                            <div className="min-w-0">
                              <span
                                className={`text-xs sm:text-sm leading-snug block ${
                                  isSelected ? 'font-bold text-slate-900' : ''
                                }`}
                              >
                                {opt}
                              </span>
                              {cannotAddUnselected && (
                                <span className="text-xs text-rose-600 font-bold block mt-0.5">
                                  {hasValidGuestCount
                                    ? fmt(b.optionsLimitReached, { total: totalGuests })
                                    : b.optionsNeedGuestFirst}
                                </span>
                              )}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 text-xs font-extrabold px-2 py-0.5 rounded-md border ${
                              delta > 0
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : delta < 0
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {formatOptionDelta(delta)}
                          </span>
                        </label>

                        {isSelected && (
                          <div className="mt-2.5 pt-2.5 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-amber-950">
                                {fmt(b.optionUsageMax, { max: maxForThisOption })}
                              </span>
                              <div className="inline-flex items-center gap-1.5 bg-white rounded-lg border border-amber-300 px-1.5 py-0.5 shadow-2xs">
                                <button
                                  type="button"
                                  disabled={currentCount <= 0}
                                  onClick={() => updateOptionGuestCount(idx, currentCount - 1)}
                                  className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-black flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                  aria-label={fmt(b.decreaseOptionAria, { opt })}
                                >
                                  -
                                </button>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  value={currentInputStr}
                                  onChange={(e) => handleOptionInputChange(idx, e.target.value)}
                                  onBlur={() => {
                                    if (currentInputStr === '') {
                                      setOptionInputStrs((prev) => ({ ...prev, [idx]: '0' }));
                                    }
                                  }}
                                  className="w-14 text-center font-extrabold text-black bg-transparent focus:outline-none"
                                  aria-label={fmt(b.optionCountAria, { opt })}
                                />
                                <span className="text-xs font-bold text-slate-500 pr-0.5">
                                  {av.common.guestUnit.trim()}
                                </span>
                                <button
                                  type="button"
                                  disabled={remainingOptionGuests <= 0}
                                  onClick={() => updateOptionGuestCount(idx, currentCount + 1)}
                                  className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-black flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                  aria-label={fmt(b.increaseOptionAria, { opt })}
                                >
                                  +
                                </button>
                              </div>
                              {remainingOptionGuests > 0 && (
                                <button
                                  type="button"
                                  onClick={() => updateOptionGuestCount(idx, maxForThisOption)}
                                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-xs font-bold text-amber-900 cursor-pointer transition-colors"
                                >
                                  {fmt(b.assignRemainingBtn, { remaining: remainingOptionGuests })}
                                </button>
                              )}
                            </div>

                            <span
                              className={`font-extrabold ${
                                itemSubtotal > 0
                                  ? 'text-amber-800'
                                  : itemSubtotal < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {av.common.subtotal}:{' '}
                              {itemSubtotal > 0
                                ? `+¥${itemSubtotal.toLocaleString()}`
                                : itemSubtotal < 0
                                ? `-¥${Math.abs(itemSubtotal).toLocaleString()}`
                                : '¥0'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Estimated Total Display */}
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 space-y-2.5">
              <div className="space-y-1.5 text-xs border-b border-amber-200/70 pb-2.5">
                <div className="flex items-center justify-between text-slate-700">
                  <span>
                    {fmt(b.baseFeeLabel, {
                      adults: adultCount,
                      childrenPart:
                        childCount > 0 ? fmt(b.childrenPart, { count: childCount }) : '',
                    })}
                  </span>
                  <span className="font-bold">¥{baseAmount.toLocaleString()}</span>
                </div>

                {hasSpotOptions &&
                  (selectedOptionsDetail.length > 0 ? (
                    selectedOptionsDetail.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-slate-700 gap-2">
                        <span className="truncate">
                          {fmt(b.optionPrefix, { name: item.name, count: item.count })}
                        </span>
                        <span
                          className={`font-bold shrink-0 ${
                            item.subtotal > 0
                              ? 'text-amber-800'
                              : item.subtotal < 0
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {item.subtotal > 0
                            ? `+¥${item.subtotal.toLocaleString()}`
                            : item.subtotal < 0
                            ? `-¥${Math.abs(item.subtotal).toLocaleString()}`
                            : '¥0'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-between text-slate-500">
                      <span>{b.noExtraOptionsLabel}</span>
                      <span className="font-bold">¥0</span>
                    </div>
                  ))}
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs sm:text-sm text-amber-900 font-bold block">{b.totalTaxIncl}</span>
                  <span className="text-xs text-slate-500">{b.paymentOnSiteOrOnline}</span>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-black text-amber-950">
                    ¥{totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {formError}
              </div>
            )}

            <div className="pt-2 flex flex-col items-end gap-1.5">
              {!hasValidGuestCount ? (
                <p className="text-xs font-bold text-rose-600">
                  {isBelowGroupMin ? guestBlockedMinMsg : b.step2BlockedZero}
                </p>
              ) : !isOptionAllocationComplete ? (
                <p className="text-xs font-bold text-rose-600">
                  {fmt(b.step2BlockedOptions, {
                    total: totalGuests,
                    remaining: remainingOptionGuests,
                  })}
                </p>
              ) : null}

              <button
                id="btn-booking-step2-next"
                type="button"
                disabled={!canProceedStep2}
                onClick={() => {
                  if (!hasValidGuestCount) {
                    setFormError(isBelowGroupMin ? guestErrMinMsg : b.step2ErrZero);
                    return;
                  }
                  if (!isOptionAllocationComplete) {
                    setFormError(
                      fmt(b.step2ErrOptions, {
                        total: totalGuests,
                        remaining: remainingOptionGuests,
                      })
                    );
                    return;
                  }
                  setFormError('');
                  setStep(3);
                }}
                className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-6 py-3 rounded-2xl font-bold text-sm shadow-md transition-all ${
                  canProceedStep2
                    ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                }`}
              >
                <span>
                  {!hasValidGuestCount
                    ? isBelowGroupMin
                      ? guestNextMinLabel
                      : b.step2NextZero
                    : !isOptionAllocationComplete
                    ? fmt(b.step2NextOptions, { remaining: remainingOptionGuests })
                    : b.step2NextReady}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Review, Customer Info & Payment */}
        {step === 3 && (
          <div className="space-y-5 bg-white text-slate-900 p-6 rounded-3xl border border-slate-100 shadow-md">
            {/* Top-Left Back Button inside Step 3 */}
            <div className="flex items-center justify-between gap-2">
              <button
                id="btn-booking-step3-back"
                type="button"
                disabled={isProcessing}
                onClick={() => {
                  setFormError('');
                  setStep(2);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-extrabold text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4 text-sky-600 stroke-[2.5]" />
                <span>{av.common.back}</span>
              </button>
              <span className="text-[11px] font-bold text-slate-400">
                {fmt(av.common.stepOf, { step: 3 })}
              </span>
            </div>

            {/* Summary Box */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 gap-2">
                <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5 min-w-0">
                  <span>{currentSpot.imageEmoji}</span>
                  <span className="truncate">{currentSpot.name}</span>
                </span>
                <span className="text-[11px] font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded shrink-0">
                  {currentSpot?.reservationType === 'group_only'
                    ? b.groupReservationTag
                    : b.standardReservationTag}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-y-1.5 text-slate-600 pt-1">
                <span>{b.summaryDate}</span>
                <strong className="text-slate-900 text-right">{selectedDate}</strong>

                <span>{b.summaryTime}</span>
                <strong className="text-slate-900 text-right">{selectedTimeRange}</strong>

                <span>{b.summaryGuests}</span>
                <strong className="text-slate-900 text-right">
                  {fmt(av.ticket.guestsSummary, {
                    adults: adultCount,
                    childrenPart:
                      childCount > 0 ? fmt(av.ticket.guestsChildPart, { count: childCount }) : '',
                    total: totalGuests,
                  })}
                </strong>

                {hasSpotOptions && selectedOption && (
                  <>
                    <span>{b.summaryOptions}</span>
                    <strong className="text-slate-900 text-right break-words pl-2">
                      {selectedOption}
                    </strong>
                  </>
                )}

                <span>{b.summaryBaseFee}</span>
                <strong className="text-slate-700 text-right">
                  ¥{baseAmount.toLocaleString()}
                </strong>

                {hasSpotOptions && (
                  <>
                    <span>{b.summaryOptionFee}</span>
                    <strong className="text-slate-700 text-right">
                      {totalOptionPrice > 0
                        ? `+¥${totalOptionPrice.toLocaleString()}`
                        : totalOptionPrice < 0
                        ? `-¥${Math.abs(totalOptionPrice).toLocaleString()}`
                        : '¥0'}
                    </strong>
                  </>
                )}

                <span>{b.summaryTotal}</span>
                <strong className="text-amber-800 font-extrabold text-sm text-right">
                  ¥{totalAmount.toLocaleString()}
                </strong>
              </div>
            </div>

            {/* User Contact Inputs */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-700 block">
                {b.customerInfoHeading}
              </label>

              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">
                  {b.repNameLabel} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setFormError('');
                  }}
                  placeholder={b.repNamePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none bg-white"
                />
              </div>

              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">
                  {b.phoneLabel} <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <input
                    ref={phoneInput1Ref}
                    id="input-booking-phone-1"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={phonePart1}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setPhonePart1(digits);
                      setFormError('');
                      if (digits.length === 4) {
                        phoneInput2Ref.current?.focus();
                      }
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text').trim();
                      const hyphenParts = pasted.split(/[-ー−\s]+/).map((s) => s.replace(/\D/g, ''));
                      if (hyphenParts.length >= 3) {
                        e.preventDefault();
                        setPhonePart1(hyphenParts[0].slice(0, 4));
                        setPhonePart2(hyphenParts[1].slice(0, 4));
                        setPhonePart3(hyphenParts[2].slice(0, 4));
                        setFormError('');
                      }
                    }}
                    placeholder="090"
                    aria-label={b.phoneAria1}
                    className="flex-1 min-w-0 max-w-[104px] px-2.5 py-2.5 rounded-xl border border-slate-300 text-center text-sm sm:text-base font-bold tracking-wider text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none bg-white"
                  />
                  <span className="text-slate-500 font-black text-base shrink-0 select-none" aria-hidden="true">
                    -
                  </span>
                  <input
                    ref={phoneInput2Ref}
                    id="input-booking-phone-2"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={phonePart2}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setPhonePart2(digits);
                      setFormError('');
                      if (digits.length === 4) {
                        phoneInput3Ref.current?.focus();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' && phonePart2 === '') {
                        phoneInput1Ref.current?.focus();
                      }
                    }}
                    placeholder="1234"
                    aria-label={b.phoneAria2}
                    className="flex-1 min-w-0 max-w-[104px] px-2.5 py-2.5 rounded-xl border border-slate-300 text-center text-sm sm:text-base font-bold tracking-wider text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none bg-white"
                  />
                  <span className="text-slate-500 font-black text-base shrink-0 select-none" aria-hidden="true">
                    -
                  </span>
                  <input
                    ref={phoneInput3Ref}
                    id="input-booking-phone-3"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={phonePart3}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setPhonePart3(digits);
                      setFormError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' && phonePart3 === '') {
                        phoneInput2Ref.current?.focus();
                      }
                    }}
                    placeholder="5678"
                    aria-label={b.phoneAria3}
                    className="flex-1 min-w-0 max-w-[104px] px-2.5 py-2.5 rounded-xl border border-slate-300 text-center text-sm sm:text-base font-bold tracking-wider text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none bg-white"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1">{b.phoneHint}</p>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="text-xs font-bold text-slate-700 block">
                {b.paymentMethodLabel}
              </label>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('paypay')}
                  className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                    paymentMethod === 'paypay'
                      ? 'border-red-500 bg-red-50/70 ring-1 ring-red-500 text-red-900 font-bold shadow-xs'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-4 h-4 mx-auto text-red-600 mb-1" />
                  <span className="text-xs block font-bold">{b.payPayTitle}</span>
                  <span className="text-[11px] text-slate-500">{b.payPaySub}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('credit_card')}
                  className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                    paymentMethod === 'credit_card'
                      ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500 text-sky-900 font-bold shadow-xs'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-4 h-4 mx-auto text-sky-600 mb-1" />
                  <span className="text-xs block font-bold">{b.cardTitle}</span>
                  <span className="text-[11px] text-slate-500">{b.cardSub}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('local_pay')}
                  className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                    paymentMethod === 'local_pay'
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500 text-emerald-900 font-bold shadow-xs'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 mx-auto text-emerald-600 mb-1" />
                  <span className="text-xs block font-bold">{b.localPayTitle}</span>
                  <span className="text-[11px] text-slate-500">{b.localPaySub}</span>
                </button>
              </div>
            </div>

            {!auth.currentUser && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {currentLanguage === 'ja'
                    ? '現在スタッフ専用モードのため、予約を全端末・受付管理へリアルタイム反映させるには「確定」時にGoogleアカウントでのログインが必要です。'
                    : 'Please sign in with Google when confirming so this reservation syncs across all devices.'}
                </span>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {formError}
              </div>
            )}

            {/* Action Button */}
            <div className="pt-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleConfirmReservation}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800 text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{b.submittingBtn}</span>
                  </>
                ) : (
                  <>
                    <Ticket className="w-4 h-4" />
                    <span>{b.submitBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
