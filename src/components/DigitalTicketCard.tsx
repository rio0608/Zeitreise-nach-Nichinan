import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Reservation } from '../types';
import { CheckCircle2, Clock, Users, Sparkles, AlertCircle, Maximize2, Ticket, Trash2 } from 'lucide-react';
import { Language, getSpotTranslation } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';

interface DigitalTicketCardProps {
  reservation: Reservation;
  onOpenFullscreen?: () => void;
  onMarkAsUsed?: () => void;
  onDelete?: () => void;
  showAdminAction?: boolean;
  currentLanguage?: Language;
}

export const DigitalTicketCard: React.FC<DigitalTicketCardProps> = ({
  reservation,
  onOpenFullscreen,
  onMarkAsUsed,
  onDelete,
  showAdminAction = false,
  currentLanguage = 'ja',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const av = getAppViewT(currentLanguage);
  const displaySpotName =
    getSpotTranslation(reservation.spotId, currentLanguage)?.name || reservation.spotName;
  const formattedCustomer = av.common.honorific
    ? `${reservation.customerName} ${av.common.honorific}`
    : reservation.customerName;

  useEffect(() => {
    // Generate QR payload containing complete ticket & payment details
    const qrPayload = JSON.stringify({
      id: reservation.id,
      ticket: reservation.ticketNumber,
      spotId: reservation.spotId,
      spot: reservation.spotName,
      name: reservation.customerName,
      date: reservation.date,
      slot: reservation.timeRange,
      cat: reservation.slotCategory,
      ad: reservation.adultCount,
      ch: reservation.childCount,
      guests: reservation.adultCount + reservation.childCount,
      opt: reservation.selectedOption || '',
      amt: reservation.totalAmount,
      pm: reservation.paymentMethod,
      type: 'NICHINAN_TOURISM_DIGITAL_TICKET',
    });

    QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('Failed to generate QR code', err));
  }, [reservation]);

  const isUsed = reservation.status === 'used';

  return (
    <div
      id={`ticket-card-${reservation.id}`}
      className={`relative overflow-hidden rounded-3xl border ${
        isUsed
          ? 'bg-slate-50 border-slate-200 text-slate-500'
          : 'bg-white border-sky-100 shadow-xl text-slate-800'
      } transition-all`}
    >
      {/* Top Header of Ticket */}
      <div
        className={`px-6 py-4 flex items-center justify-between ${
          isUsed
            ? 'bg-slate-300 text-slate-700'
            : reservation.slotCategory === 'night'
            ? 'bg-gradient-to-r from-indigo-900 via-blue-900 to-sky-900 text-white'
            : reservation.slotCategory === 'sunset'
            ? 'bg-gradient-to-r from-orange-600 via-amber-600 to-amber-500 text-white'
            : 'bg-gradient-to-r from-sky-600 to-teal-600 text-white'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 pr-2">
          <div className="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center font-bold text-base shadow-inner shrink-0">
            <Ticket className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-medium tracking-wide uppercase opacity-90 truncate">
              {av.ticket.cardHeaderSubtitle}
            </div>
            <div className="text-base font-black tracking-tight line-clamp-1">
              {displaySpotName}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span
            className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-bold ${
              isUsed
                ? 'bg-slate-400 text-white'
                : 'bg-emerald-400 text-slate-950 shadow-sm'
            }`}
          >
            {isUsed ? av.ticket.statusUsed : av.ticket.statusValid}
          </span>
          <div className="text-[10px] font-mono mt-1 opacity-90">{reservation.ticketNumber}</div>
          {reservation.ownerUid && (
            <div className="text-[9px] font-bold mt-0.5 opacity-90">☁ クラウド同期済</div>
          )}
        </div>
      </div>

      {/* Main Body */}
      <div className="p-6">
        {/* QR Code Section */}
        <div className="flex flex-col items-center justify-center text-center">
          <div className="relative p-3 bg-white rounded-2xl shadow-inner border border-slate-100 group">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={av.ticket.qrAlt}
                className={`w-44 h-44 object-contain ${isUsed ? 'opacity-25 grayscale' : ''}`}
              />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
                {av.ticket.qrLoading}
              </div>
            )}

            {isUsed && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-xs rounded-2xl">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mb-1" />
                <span className="text-sm font-bold text-slate-800">{av.ticket.checkedInTitle}</span>
                <span className="text-[11px] text-slate-500">
                  {reservation.usedAt || av.ticket.checkedInFallback}
                </span>
              </div>
            )}

            {!isUsed && onOpenFullscreen && (
              <button
                id={`btn-expand-qr-${reservation.id}`}
                onClick={onOpenFullscreen}
                className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-slate-900/80 text-white hover:bg-slate-900 transition-colors shadow cursor-pointer"
                title={av.ticket.expandQrTitle}
                aria-label={av.ticket.expandQrTitle}
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="mt-2.5 text-xs text-slate-500 font-medium">
            {isUsed ? av.ticket.qrUsedHint : av.ticket.qrPresentHint}
          </p>
        </div>

        {/* Dashed divider ticket style with notch circles */}
        <div className="relative my-5">
          <div className="border-t-2 border-dashed border-slate-200" />
          <div className="absolute -left-9 -top-3 w-6 h-6 bg-slate-100 rounded-full" />
          <div className="absolute -right-9 -top-3 w-6 h-6 bg-slate-100 rounded-full" />
        </div>

        {/* Ticket Details Grid */}
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-slate-500 flex items-center gap-1.5 text-xs">
              <Clock className="w-4 h-4 text-sky-500" />
              {av.ticket.dateLabel}
            </span>
            <span className="font-bold text-slate-800 text-xs sm:text-sm">
              {reservation.date} / {reservation.timeRange}
            </span>
          </div>

          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-slate-500 flex items-center gap-1.5 text-xs">
              <Users className="w-4 h-4 text-sky-500" />
              {av.ticket.guestsLabel}
            </span>
            <span className="font-bold text-slate-800 text-xs sm:text-sm">
              {fmt(av.ticket.guestsSummary, {
                adults: reservation.adultCount,
                childrenPart:
                  reservation.childCount > 0
                    ? fmt(av.ticket.guestsChildPart, { count: reservation.childCount })
                    : '',
                total: reservation.adultCount + reservation.childCount,
              })}
            </span>
          </div>

          {reservation.selectedOption && (
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-slate-500 flex items-center gap-1.5 text-xs">
                <Sparkles className="w-4 h-4 text-amber-500" />
                {av.ticket.optionsLabel}
              </span>
              <span className="font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded text-xs truncate max-w-[200px]">
                {reservation.selectedOption}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-slate-500 text-xs">{av.ticket.customerLabel}</span>
            <span className="font-medium text-slate-800 text-xs sm:text-sm">
              {formattedCustomer}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs">{av.ticket.amountLabel}</span>
            <span className="font-bold text-base text-slate-900">
              ¥{reservation.totalAmount.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Staff note */}
        <div className="mt-4 p-3 rounded-xl bg-sky-50 border border-sky-100 text-[11px] text-sky-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">{av.ticket.staffNoteTitle}</p>
            <p className="text-sky-700 mt-0.5">{av.ticket.staffNoteDesc}</p>
          </div>
        </div>

        {/* Staff override action if allowed */}
        {showAdminAction && !isUsed && onMarkAsUsed && (
          <button
            id={`btn-admin-mark-used-${reservation.id}`}
            onClick={onMarkAsUsed}
            className="w-full mt-4 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-colors text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {av.ticket.adminMarkUsedBtn}
          </button>
        )}

        {/* Delete Ticket Action */}
        {onDelete && (
          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
            <button
              id={`btn-delete-ticket-${reservation.id}`}
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 border border-rose-200 font-bold text-xs transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{av.ticket.deleteTicketBtn}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

