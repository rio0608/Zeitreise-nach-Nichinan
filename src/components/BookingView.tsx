import React, { useState, useEffect, useRef } from 'react';
import { Reservation, SlotCategory, NichinanSpot } from '../types';
import { storageService } from '../services/storageService';
import {
  Calendar,
  Clock,
  Users,
  CreditCard,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sun,
  Sunset,
  Moon,
  Sparkles,
  ShieldCheck,
  Smartphone,
  MapPin,
  Ticket,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { Language, getLocalizedSpot } from '../i18n/translations';

// Time slot presets according to category
const TIME_SLOT_OPTIONS: Record<SlotCategory, { range: string; note: string }[]> = {
  day: [
    { range: '09:30 - 10:30', note: '朝一番・澄んだ空気と快適体験' },
    { range: '11:00 - 12:00', note: '日南ブルー爽快タイム' },
    { range: '13:00 - 14:00', note: '南国の太陽きらめく時間' },
    { range: '14:30 - 15:30', note: 'ゆったり午後の時間' },
  ],
  sunset: [
    { range: '16:00 - 17:00', note: '夕暮れグラデーション' },
    { range: '17:00 - 18:00', note: '大人気★茜色のサンセット' },
    { range: '18:00 - 19:00', note: 'トワイライト黄昏マジックアワー' },
  ],
  night: [
    { range: '18:30 - 19:30', note: 'ライトアップ点灯直後' },
    { range: '19:30 - 20:30', note: '満天星空＆夜景の贅沢な時間' },
    { range: '20:30 - 21:30', note: '静寂の夜の特別な体験' },
  ],
};

const CATEGORY_LABELS: Record<SlotCategory, string> = {
  day: '昼の部',
  sunset: '夕方サンセット',
  night: '夜の部',
};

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
  selectedDate?: string
): { available: boolean; isPast?: boolean; reason?: string } => {
  if (!spot) {
    if (selectedDate && isSlotTimePassed(selectedDate, range)) {
      return {
        available: false,
        isPast: true,
        reason: '開始時刻を過ぎているため本日は選択できません',
      };
    }
    return { available: true };
  }

  if (!spot.timeSuitability.includes(cat)) {
    return {
      available: false,
      reason: `${CATEGORY_LABELS[cat]}は営業時間外です`,
    };
  }

  switch (spot.id) {
    case 'spot-sunmesse':
      if (cat === 'sunset' && (range === '17:00 - 18:00' || range === '18:00 - 19:00')) {
        return {
          available: false,
          reason: '17:00閉園（最終入場 16:30）のため営業時間外です',
        };
      }
      break;
    case 'spot-ocean-kayak':
      if (cat === 'sunset' && range === '18:00 - 19:00') {
        return {
          available: false,
          reason: 'サンセット便終了後のため営業時間外です',
        };
      }
      break;
    case 'spot-aburatsu-bar':
      if (cat === 'sunset' && range === '16:00 - 17:00') {
        return {
          available: false,
          reason: 'ナイトバル17:30開店の前のため準備中（営業時間外）です',
        };
      }
      break;
    case 'spot-nango-onsen':
      if (cat === 'day' && range === '09:30 - 10:30') {
        return {
          available: false,
          reason: '10:00開館前のため営業時間外です',
        };
      }
      break;
    case 'spot-katsuo-aburi':
      if (cat === 'day' && range === '09:30 - 10:30') {
        return {
          available: false,
          reason: '11:00開店前のため営業時間外です',
        };
      }
      if (cat === 'day' && range === '14:30 - 15:30') {
        return {
          available: false,
          reason: '昼営業終了（14:30）〜準備中のため営業時間外です',
        };
      }
      if (cat === 'night' && range === '20:30 - 21:30') {
        return {
          available: false,
          reason: '20:30ラストオーダーのため営業時間外です',
        };
      }
      break;
    case 'spot-stargazing-tour':
      if (cat === 'night' && range === '18:30 - 19:30') {
        return {
          available: false,
          reason: '19:45集合のため開始時間外（営業時間外）です',
        };
      }
      break;
  }

  if (selectedDate && isSlotTimePassed(selectedDate, range)) {
    return {
      available: false,
      isPast: true,
      reason: '開始時刻を過ぎているため本日は選択できません',
    };
  }

  return { available: true };
};

const hasCategoryOpenSlotOnDate = (
  spot: NichinanSpot | undefined,
  cat: SlotCategory,
  selectedDate: string
): boolean => {
  if (!isCategoryAvailable(spot, cat)) return false;
  return TIME_SLOT_OPTIONS[cat].some(
    (s) => getSlotAvailability(spot, cat, s.range, selectedDate).available
  );
};

const getDefaultSlotForCategory = (
  spot: NichinanSpot | undefined,
  cat: SlotCategory,
  selectedDate?: string
): string => {
  const slots = TIME_SLOT_OPTIONS[cat];
  const firstOpen = slots.find(
    (s) => getSlotAvailability(spot, cat, s.range, selectedDate).available
  );
  return (firstOpen || slots[0]).range;
};

const getDefaultSlotForSpot = (
  spot: NichinanSpot | undefined,
  selectedDate?: string
): { category: SlotCategory; range: string } => {
  const order: SlotCategory[] = ['day', 'sunset', 'night'];
  if (selectedDate) {
    const firstWithFutureSlot = order.find((cat) =>
      hasCategoryOpenSlotOnDate(spot, cat, selectedDate)
    );
    if (firstWithFutureSlot) {
      return {
        category: firstWithFutureSlot,
        range: getDefaultSlotForCategory(spot, firstWithFutureSlot, selectedDate),
      };
    }
  }
  const firstCat = order.find((cat) => isCategoryAvailable(spot, cat)) || 'day';
  return {
    category: firstCat,
    range: getDefaultSlotForCategory(spot, firstCat, selectedDate),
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
  // Filter spots that can be booked
  const bookableSpots = spots.filter((s) => s.requiresReservation);

  // Stepper state: 1: スポット・日時, 2: 人数・オプション, 3: 確認・決済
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

  const initialDefaultSlot = getDefaultSlotForSpot(rawSpot, todayStr);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedCategory, setSelectedCategory] = useState<SlotCategory>(initialDefaultSlot.category);
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>(initialDefaultSlot.range);

  const [adultCount, setAdultCount] = useState<number>(0);
  const [adultInputStr, setAdultInputStr] = useState<string>('0');
  const [childCount, setChildCount] = useState<number>(0);
  const [childInputStr, setChildInputStr] = useState<string>('0');
  const [selectedOptionsMap, setSelectedOptionsMap] = useState<Record<number, boolean>>({});
  const [optionCounts, setOptionCounts] = useState<Record<number, number>>({});
  const [optionInputStrs, setOptionInputStrs] = useState<Record<number, string>>({});

  const [customerName, setCustomerName] = useState<string>('日南 太郎');
  const [phonePart1, setPhonePart1] = useState<string>('090');
  const [phonePart2, setPhonePart2] = useState<string>('1234');
  const [phonePart3, setPhonePart3] = useState<string>('5678');
  const phoneInput1Ref = useRef<HTMLInputElement>(null);
  const phoneInput2Ref = useRef<HTMLInputElement>(null);
  const phoneInput3Ref = useRef<HTMLInputElement>(null);
  const [formError, setFormError] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'paypay' | 'credit_card' | 'local_pay'>('paypay');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // When changing spot, reset selected options and pick an open future category/slot by default
  const handleSpotChange = (spotId: string) => {
    setSelectedSpotId(spotId);
    setSelectedOptionsMap({});
    setOptionCounts({});
    setOptionInputStrs({});
    const nextSpot = bookableSpots.find((s) => s.id === spotId);
    const nextDefault = getDefaultSlotForSpot(nextSpot, selectedDate);
    setSelectedCategory(nextDefault.category);
    setSelectedTimeRange(nextDefault.range);
  };

  // When changing date, ensure selected category & slot are valid (not past on today)
  const handleDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    const currentStatus = getSlotAvailability(rawSpot, selectedCategory, selectedTimeRange, nextDate);
    if (!currentStatus.available) {
      const nextDefault = getDefaultSlotForSpot(rawSpot, nextDate);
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
      const match = optText.match(/[（(]\s*([+-])\s*[¥￥]?([\d,]+)\s*(?:円|日元|JPY)?\s*[)）]/i);
      if (match) {
        const num = parseInt(match[2].replace(/,/g, ''), 10);
        if (!Number.isNaN(num)) {
          return match[1] === '-' ? -num : num;
        }
      }
    }
    return 0;
  };

  const formatOptionDelta = (delta: number): string => {
    if (delta > 0) return `+¥${delta.toLocaleString()} / 名`;
    if (delta < 0) return `-¥${Math.abs(delta).toLocaleString()} / 名`;
    return '¥0 / 名';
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
      .sort((a, b) => a - b);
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
    currentSpot?.reservationOptions && currentSpot.reservationOptions.length > 0
  );
  const hasValidGuestCount = totalGuests > 0;
  const isOptionAllocationComplete = !hasSpotOptions || totalAssignedOptionGuests === totalGuests;
  const canProceedStep2 = hasValidGuestCount && isOptionAllocationComplete;

  const selectedOption =
    selectedOptionsDetail.length > 0
      ? selectedOptionsDetail.map((item) => `${item.name} (${item.count}名)`).join(' / ')
      : '基本プラン（追加オプションなし）';

  const totalOptionPrice = selectedOptionsDetail.reduce((sum, item) => sum + item.subtotal, 0);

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

  // Pricing rules
  const pricePerAdult = currentSpot?.reservationPriceAdult || 1000;
  const pricePerChild = currentSpot?.reservationPriceChild || 500;
  const baseAmount = adultCount * pricePerAdult + childCount * pricePerChild;
  const totalAmount = Math.max(0, baseAmount + totalOptionPrice);

  const timeSlotOptions = TIME_SLOT_OPTIONS;

  const currentCategoryAvailable = isCategoryAvailable(rawSpot, selectedCategory);
  const currentSlotStatus = getSlotAvailability(rawSpot, selectedCategory, selectedTimeRange, selectedDate);
  const isCurrentSelectionAvailable = currentCategoryAvailable && currentSlotStatus.available;
  const hasAnySlotToday = (['day', 'sunset', 'night'] as SlotCategory[]).some((cat) =>
    hasCategoryOpenSlotOnDate(rawSpot, cat, selectedDate)
  );

  const handleCategoryChange = (cat: SlotCategory) => {
    if (!hasCategoryOpenSlotOnDate(rawSpot, cat, selectedDate) && isCategoryAvailable(rawSpot, cat)) {
      return;
    }
    setSelectedCategory(cat);
    setSelectedTimeRange(getDefaultSlotForCategory(rawSpot, cat, selectedDate));
  };

  const handleConfirmReservation = () => {
    if (!hasValidGuestCount || !isOptionAllocationComplete) {
      setFormError('ご利用人数と全員分のオプションを選択してください。');
      return;
    }
    const p1 = phonePart1.trim();
    const p2 = phonePart2.trim();
    const p3 = phonePart3.trim();
    if (!customerName.trim() || !p1 || !p2 || !p3) {
      setFormError('お名前とお電話番号（3つの枠すべて・各最大4桁）をご入力ください。');
      return;
    }

    setFormError('');
    setIsProcessing(true);

    setTimeout(() => {
      const uniqueId = `NCN-${selectedDate.replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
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
        selectedOptionsDetail,
        totalAmount,
        paymentMethod,
        status: 'valid',
        bookedAt: new Date().toLocaleString('ja-JP'),
      };

      storageService.addReservation(newReservation);
      setIsProcessing(false);
      onBookingCompleted(newReservation);
    }, 900);
  };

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
          <span>観光スポット一覧へ戻る</span>
        </button>

        <div className="text-right">
          <span className="text-[11px] font-bold text-sky-800 bg-white px-3 py-1 rounded-full border border-sky-300 shadow-xs">
            QRチケット即時発行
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
          日南 観光体験・特別入場チケット事前予約
        </h1>
        <p className={`text-xs ${currentTheme === 'night' ? 'text-slate-300' : 'text-slate-500'}`}>
          スマホで完結・混雑日でも待たずにスムーズ利用！当日はQRコードを提示するだけ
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
            スポット・日時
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
            人数・オプション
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
            確認・決済
          </span>
        </div>
      </div>

      {/* STEP 1: スポット選択・日付・時間帯 */}
      {step === 1 && (
        <div className="space-y-5 bg-white text-slate-900 p-6 rounded-3xl border border-slate-100 shadow-md">
          {/* Target Spot Select */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 block">
              1. 予約する観光スポット・体験を選択
            </label>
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
                        <span className="text-[10px] text-sky-700 font-bold bg-white px-1.5 py-0.5 rounded border border-sky-100">
                          {loc.categoryLabel}
                        </span>
                        <span className="text-xs font-bold text-amber-700">
                          ¥{spot.reservationPriceAdult?.toLocaleString()}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 mt-1 truncate">{loc.name}</h4>
                      <p className="text-[11px] text-slate-500 truncate">{loc.area}</p>
                      {spot.reservationType === 'group_only' && (
                        <span className="inline-block mt-1 text-[10px] font-bold text-sky-800 bg-sky-100/80 border border-sky-200 px-1.5 py-0.5 rounded">
                          個人不要・団体要予約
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
                      {currentSpot.name}の事前予約について（団体専用）
                    </p>
                    <p className="text-slate-700 leading-relaxed">
                      <strong className="text-emerald-700">個人のお客様は事前予約不要</strong>です（当日そのまま窓口でチケットを購入してご入場いただけます）。
                      <strong className="text-sky-900">団体（15名以上・団体バス・学校行事など）</strong>でのご来場時のみ事前予約が必要です。
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Date Selector */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-sky-600" />
              <span>2. ご来場・利用希望日</span>
            </label>
            <input
              type="date"
              value={selectedDate}
              min={todayStr}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-slate-50/50"
            />
          </div>

          {/* Slot Category Selection (Day / Sunset / Night) */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-sky-600" />
                <span>3. ご希望の時間帯（昼・夕暮れ・夜）</span>
              </label>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                営業時間: {currentSpot.hours}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'day' as SlotCategory,
                    label: '昼の部',
                    sub: '09:30〜15:30',
                    icon: Sun,
                    activeClass:
                      'border-sky-500 bg-sky-50 text-sky-950 ring-2 ring-sky-500/30 font-bold shadow-xs',
                    idleClass: 'border-slate-200 text-slate-600 hover:bg-sky-50/40',
                    iconColor: 'text-sky-500',
                    subColor: 'text-sky-700',
                  },
                  {
                    id: 'sunset' as SlotCategory,
                    label: '夕方サンセット',
                    sub: '16:00〜19:00',
                    icon: Sunset,
                    activeClass:
                      'border-orange-500 bg-gradient-to-br from-orange-100 to-rose-100 text-orange-950 ring-2 ring-orange-500/30 font-bold shadow-xs',
                    idleClass: 'border-slate-200 text-slate-600 hover:bg-orange-50/40',
                    iconColor: 'text-orange-600',
                    subColor: 'text-rose-700',
                  },
                  {
                    id: 'night' as SlotCategory,
                    label: '夜の部',
                    sub: '18:30〜21:30',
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
                const hasFutureSlot = hasCategoryOpenSlotOnDate(rawSpot, catItem.id, selectedDate);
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
                        営業時間外
                      </span>
                    ) : isPastCategory ? (
                      <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded border bg-slate-200 text-slate-600 border-slate-300">
                        時間終了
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
            {!isCurrentSelectionAvailable && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-extrabold text-[11px]">
                      {currentSlotStatus.isPast ? '本日受付終了' : '営業時間外'}
                    </span>
                    <span className="font-extrabold text-rose-950">
                      {!hasAnySlotToday && selectedDate === todayStr
                        ? '本日の予約可能時間はすべて終了しました'
                        : '選択中の時間帯はご利用いただけません'}
                    </span>
                  </div>
                  <p className="text-rose-900 leading-relaxed">
                    {currentSlotStatus.reason}（{currentSpot.name}の営業時間：{currentSpot.hours}）
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {hasAnySlotToday ? (
                      <button
                        type="button"
                        onClick={() => {
                          const fallback = getDefaultSlotForSpot(rawSpot, selectedDate);
                          setSelectedCategory(fallback.category);
                          setSelectedTimeRange(fallback.range);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[11px] transition-colors cursor-pointer"
                      >
                        <span>
                          予約可能な時間帯（{CATEGORY_LABELS[getDefaultSlotForSpot(rawSpot, selectedDate).category]}）を選択
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDateChange(getTomorrowDateStr())}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[11px] transition-colors cursor-pointer"
                      >
                        <span>明日（{getTomorrowDateStr()}）の日付に切り替える</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Time Slot List */}
            <div className="pt-1 space-y-1.5">
              <span className="text-[11px] text-slate-500 font-medium">利用枠を選択:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {timeSlotOptions[selectedCategory].map((slot, idx) => {
                  const slotStatus = getSlotAvailability(rawSpot, selectedCategory, slot.range, selectedDate);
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
                          時間経過
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded shrink-0">
                          営業時間外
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
              <p className="text-[11px] font-bold text-rose-600">
                ※ {currentSlotStatus.isPast ? 'すでに時間が過ぎている枠は予約できません。別の時間帯または明日以降の日付を選択してください。' : '営業時間外のため予約へ進めません。営業中の時間帯を選択してください。'}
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
                  ? '次へ：人数・オプション選択'
                  : currentSlotStatus.isPast
                  ? '時間経過（選択不可）'
                  : '営業時間外（選択不可）'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: 人数・オプション選択 */}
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
              <span>戻る</span>
            </button>
            <span className="text-[11px] font-bold text-slate-400">ステップ 2 / 3</span>
          </div>

          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <span className="text-2xl">{currentSpot.imageEmoji}</span>
            <div>
              <h3 className="text-sm font-black text-slate-900">{currentSpot.name}</h3>
              <p className="text-xs text-slate-500">
                {selectedDate} / {selectedTimeRange}（{selectedCategory === 'day' ? '昼' : selectedCategory === 'sunset' ? '夕暮れ' : '夜'}）
              </p>
            </div>
          </div>

          {currentSpot?.reservationType === 'group_only' && (
            <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 flex items-start gap-2 text-xs text-sky-900">
              <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">
                  団体事前予約（代表者様による団体分のご予約）
                </span>
                <p className="text-[11px] text-sky-800/90 mt-0.5">
                  個人でのご来場は事前予約不要です。団体様（15名以上等）は下のボタンから人数をまとめて設定できます。
                </p>
              </div>
            </div>
          )}

          {/* Counts */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-sky-600" />
              <span>人数を選択してください</span>
            </label>

            {/* Adults */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-bold text-slate-800">大人（中学生以上）</span>
                  <span className="block text-xs text-slate-500">
                    ¥{pricePerAdult.toLocaleString()} / 名
                  </span>
                </div>
                <div className="flex items-center gap-2">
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
                    aria-label="大人人数"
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
                  <span className="text-[11px] font-bold text-slate-500 mr-1">団体クイック入力:</span>
                  {[15, 20, 30, 40].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleSetAdultCount(preset)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                        adultCount === preset
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                      }`}
                    >
                      {preset}名
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleSetAdultCount(adultCount + 5)}
                    className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 cursor-pointer"
                  >
                    +5名
                  </button>
                </div>
              )}
            </div>

            {/* Children */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <div>
                <span className="text-sm font-bold text-slate-800">小人（4歳〜小学生）</span>
                <span className="block text-xs text-slate-500">
                  ¥{pricePerChild.toLocaleString()} / 名（3歳以下無料）
                </span>
              </div>
              <div className="flex items-center gap-2">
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
                  aria-label="小人人数"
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

            {!hasValidGuestCount && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs font-bold text-rose-700">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>ご利用人数が0名です。大人または小人を1名以上選択してください。</span>
              </div>
            )}
          </div>

          {/* Spot Options if available (Multi-select + Required total = totalGuests) */}
          {currentSpot.reservationOptions && currentSpot.reservationOptions.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>
                    プラン・特典オプションを選択（予約人数 {totalGuests}名分をすべて選択・必須）
                  </span>
                </label>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    hasValidGuestCount && remainingOptionGuests === 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-rose-50 text-rose-800 border-rose-300'
                  }`}
                >
                  {hasValidGuestCount
                    ? remainingOptionGuests === 0
                      ? `✓ 全員分選択済み（${totalAssignedOptionGuests} / ${totalGuests}名）`
                      : `選択済み ${totalAssignedOptionGuests} / ${totalGuests}名（あと ${remainingOptionGuests}名 必要）`
                    : '人数を1名以上選択してください'}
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
                              className={`text-xs leading-snug block ${
                                isSelected ? 'font-bold text-slate-900' : ''
                              }`}
                            >
                              {opt}
                            </span>
                            {cannotAddUnselected && (
                              <span className="text-[10px] text-rose-600 font-bold block mt-0.5">
                                {hasValidGuestCount
                                  ? `※ 予約人数（合計 ${totalGuests}名）の上限に達しているため選択できません`
                                  : '※ 先に利用人数を1名以上選択してください'}
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${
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
                            <span className="text-[11px] font-bold text-amber-950">
                              利用人数（最大 {maxForThisOption}名）:
                            </span>
                            <div className="inline-flex items-center gap-1.5 bg-white rounded-lg border border-amber-300 px-1.5 py-0.5 shadow-2xs">
                              <button
                                type="button"
                                disabled={currentCount <= 0}
                                onClick={() => updateOptionGuestCount(idx, currentCount - 1)}
                                className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-black flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                aria-label={`${opt} の人数を減らす`}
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
                                aria-label={`${opt} の利用人数`}
                              />
                              <span className="text-[11px] font-bold text-slate-500 pr-0.5">名</span>
                              <button
                                type="button"
                                disabled={remainingOptionGuests <= 0}
                                onClick={() => updateOptionGuestCount(idx, currentCount + 1)}
                                className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-black flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                aria-label={`${opt} の人数を増やす`}
                              >
                                +
                              </button>
                            </div>
                            {remainingOptionGuests > 0 && (
                              <button
                                type="button"
                                onClick={() => updateOptionGuestCount(idx, maxForThisOption)}
                                className="px-2 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-900 cursor-pointer transition-colors"
                              >
                                残り全員を割り当て (+{remainingOptionGuests}名)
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
                            小計:{' '}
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
                  基本料金（大人 {adultCount}名{childCount > 0 ? ` / 小人 ${childCount}名` : ''}）
                </span>
                <span className="font-bold">¥{baseAmount.toLocaleString()}</span>
              </div>

              {selectedOptionsDetail.length > 0 ? (
                selectedOptionsDetail.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-slate-700 gap-2">
                    <span className="truncate">
                      オプション: {item.name} × {item.count}名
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
                  <span>選択オプション（追加なし）</span>
                  <span className="font-bold">¥0</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-amber-900 font-bold block">合計金額（税込）</span>
                <span className="text-[11px] text-slate-500">現地決済またはオンライン決済</span>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-amber-950">¥{totalAmount.toLocaleString()}</span>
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
              <p className="text-[11px] font-bold text-rose-600">
                ※ 人数が0名のため次へ進めません。大人または小人を1名以上選択してください。
              </p>
            ) : !isOptionAllocationComplete ? (
              <p className="text-[11px] font-bold text-rose-600">
                ※ 予約人数（{totalGuests}名）分のオプションがすべて選択されていません（残り {remainingOptionGuests}名）。全員分を選択してください。
              </p>
            ) : null}

            <button
              id="btn-booking-step2-next"
              type="button"
              disabled={!canProceedStep2}
              onClick={() => {
                if (!hasValidGuestCount) {
                  setFormError('ご利用人数を1名以上選択してください。');
                  return;
                }
                if (!isOptionAllocationComplete) {
                  setFormError(
                    `オプションの合計人数を予約人数（${totalGuests}名）と同じになるように選択してください（残り ${remainingOptionGuests}名）。`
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
                  ? '人数未選択（0名・選択不可）'
                  : !isOptionAllocationComplete
                  ? `オプションを全員分選択してください（残り ${remainingOptionGuests}名）`
                  : '次へ：確認とお支払い'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: お客様情報・決済・確定 */}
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
              <span>戻る</span>
            </button>
            <span className="text-[11px] font-bold text-slate-400">ステップ 3 / 3</span>
          </div>

          {/* Summary Box */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <span>{currentSpot.imageEmoji}</span>
                <span>{currentSpot.name}</span>
              </span>
              <span className="text-[11px] font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded">
                {currentSpot?.reservationType === 'group_only' ? '団体事前予約' : '事前予約'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-y-1.5 text-slate-600 pt-1">
              <span>ご利用日:</span>
              <strong className="text-slate-900 text-right">{selectedDate}</strong>

              <span>時間帯:</span>
              <strong className="text-slate-900 text-right">{selectedTimeRange}</strong>

              <span>人数:</span>
              <strong className="text-slate-900 text-right">
                大人 {adultCount}名{childCount > 0 ? ` / 小人 ${childCount}名` : ''}
              </strong>

              <span>選択オプション:</span>
              <strong className="text-slate-900 text-right break-words pl-2">
                {selectedOption}
              </strong>

              <span>基本料金:</span>
              <strong className="text-slate-700 text-right">
                ¥{baseAmount.toLocaleString()}
              </strong>

              <span>オプション追加料金:</span>
              <strong className="text-slate-700 text-right">
                {totalOptionPrice > 0
                  ? `+¥${totalOptionPrice.toLocaleString()}`
                  : totalOptionPrice < 0
                  ? `-¥${Math.abs(totalOptionPrice).toLocaleString()}`
                  : '¥0'}
              </strong>

              <span>合計料金:</span>
              <strong className="text-amber-800 font-extrabold text-sm text-right">
                ¥{totalAmount.toLocaleString()}
              </strong>
            </div>
          </div>

          {/* User Contact Inputs */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-700 block">
              お客様情報をご入力ください
            </label>

            <div>
              <label className="text-[11px] text-slate-500 font-semibold block mb-1">
                代表者氏名 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="例：日南 太郎"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-black placeholder:text-slate-400 focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-500 font-semibold block mb-1">
                ご連絡先電話番号（各枠 最大4桁） <span className="text-rose-500">*</span>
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
                  aria-label="電話番号（市外局番・携帯先頭 最大4桁）"
                  className="flex-1 min-w-0 max-w-[104px] px-2.5 py-2.5 rounded-xl border border-slate-300 text-center text-sm sm:text-base font-bold tracking-wider text-slate-900 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none bg-slate-50/40"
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
                  aria-label="電話番号（市内局番 最大4桁）"
                  className="flex-1 min-w-0 max-w-[104px] px-2.5 py-2.5 rounded-xl border border-slate-300 text-center text-sm sm:text-base font-bold tracking-wider text-slate-900 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none bg-slate-50/40"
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
                  aria-label="電話番号（加入者番号 最大4桁）"
                  className="flex-1 min-w-0 max-w-[104px] px-2.5 py-2.5 rounded-xl border border-slate-300 text-center text-sm sm:text-base font-bold tracking-wider text-slate-900 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none bg-slate-50/40"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                ※ それぞれの枠に半角数字（最大4桁まで）をご入力ください
              </p>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="text-xs font-bold text-slate-700 block">
              お支払い方法を選択
            </label>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('paypay')}
                className={`p-3 rounded-2xl border text-center transition-all ${
                  paymentMethod === 'paypay'
                    ? 'border-red-500 bg-red-50/70 ring-1 ring-red-500 text-red-900 font-bold shadow-xs'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Smartphone className="w-4 h-4 mx-auto text-red-600 mb-1" />
                <span className="text-xs block font-bold">PayPay</span>
                <span className="text-[10px] text-slate-500">即時決済</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('credit_card')}
                className={`p-3 rounded-2xl border text-center transition-all ${
                  paymentMethod === 'credit_card'
                    ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500 text-sky-900 font-bold shadow-xs'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="w-4 h-4 mx-auto text-sky-600 mb-1" />
                <span className="text-xs block font-bold">クレカ</span>
                <span className="text-[10px] text-slate-500">各種カード</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('local_pay')}
                className={`p-3 rounded-2xl border text-center transition-all ${
                  paymentMethod === 'local_pay'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500 text-emerald-900 font-bold shadow-xs'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="w-4 h-4 mx-auto text-emerald-600 mb-1" />
                <span className="text-xs block font-bold">現地払い</span>
                <span className="text-[10px] text-slate-500">窓口にて</span>
              </button>
            </div>
          </div>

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
                  <span>予約・QRチケット発行中...</span>
                </>
              ) : (
                <>
                  <Ticket className="w-4 h-4" />
                  <span>予約確定・QRチケットを発行する</span>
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
