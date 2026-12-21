import React, { useState, useEffect } from 'react';
import { Reservation } from '../types';
import { DigitalTicketCard } from './DigitalTicketCard';
import { storageService } from '../services/storageService';
import { auth } from '../lib/firebase';
import { deleteReservationInFirestore } from '../services/firestoreReservationService';
import { ChevronLeft, Ticket, X, PlusCircle, Trash2, AlertTriangle } from 'lucide-react';
import QRCode from 'qrcode';
import { Language, getSpotTranslation } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';

interface TicketViewProps {
  reservations: Reservation[];
  onBack: () => void;
  onBookMore: () => void;
  onRefresh: () => void;
  currentLanguage?: Language;
}

export const TicketView: React.FC<TicketViewProps> = ({
  reservations,
  onBack,
  onBookMore,
  onRefresh,
  currentLanguage = 'ja',
}) => {
  const av = getAppViewT(currentLanguage);
  const getDisplaySpotName = (res: Reservation) =>
    getSpotTranslation(res.spotId, currentLanguage)?.name || res.spotName;
  const formatGuestName = (name: string) =>
    av.common.honorific ? `${name} ${av.common.honorific}` : name;

  const validReservations = reservations.filter((r) => r.status === 'valid');
  const [activeReservationId, setActiveReservationId] = useState<string>(
    validReservations[0]?.id || ''
  );
  const [fullscreenQr, setFullscreenQr] = useState<Reservation | null>(null);
  const [fullscreenQrImg, setFullscreenQrImg] = useState<string>('');
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<Reservation | null>(null);

  const activeRes =
    validReservations.find((r) => r.id === activeReservationId) || validReservations[0];
  const activeFullscreenQr =
    fullscreenQr && validReservations.some((r) => r.id === fullscreenQr.id) ? fullscreenQr : null;

  const handleOpenFullscreen = (res: Reservation) => {
    setFullscreenQr(res);
    QRCode.toDataURL(
      JSON.stringify({
        id: res.id,
        ticket: res.ticketNumber,
        spotId: res.spotId,
        spot: res.spotName,
        name: res.customerName,
        date: res.date,
        slot: res.timeRange,
        cat: res.slotCategory,
        ad: res.adultCount,
        ch: res.childCount,
        guests: res.adultCount + res.childCount,
        opt: res.selectedOption || '',
        amt: res.totalAmount,
        pm: res.paymentMethod,
        type: 'NICHINAN_TOURISM_DIGITAL_TICKET',
      }),
      {
        width: 400,
        margin: 3,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#ffffff' },
      }
    ).then((url) => setFullscreenQrImg(url));
  };

  useEffect(() => {
    void storageService.syncMyReservationsFromServer();
  }, []);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    const deletedId = confirmDeleteTarget.id;
    if (auth.currentUser) {
      try {
        await deleteReservationInFirestore(deletedId);
      } catch {
        // Legacy local-only reservation or already deleted in Firestore
      }
    }
    await storageService.deleteReservationOnServer(deletedId);
    if (fullscreenQr?.id === deletedId) {
      setFullscreenQr(null);
    }
    const remaining = validReservations.filter((r) => r.id !== deletedId);
    setActiveReservationId(remaining[0]?.id || '');
    setConfirmDeleteTarget(null);
    onRefresh();
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          id="btn-ticket-view-back"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900 bg-white hover:bg-sky-50 px-4 py-2 rounded-full border-2 border-sky-500 shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
        >
          <span className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
            <ChevronLeft className="w-3.5 h-3.5 stroke-[2.75]" />
          </span>
          <span>{av.common.backToList}</span>
        </button>

        <button
          id="btn-ticket-book-another"
          type="button"
          onClick={onBookMore}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800 bg-white hover:bg-sky-50 px-3.5 py-2 rounded-full border border-sky-300 shadow-sm transition-colors cursor-pointer"
        >
          <PlusCircle className="w-3.5 h-3.5 text-sky-600" />
          <span>{av.ticket.bookAnother}</span>
        </button>
      </div>

      <div className="max-w-xl mx-auto space-y-6">
        {validReservations.length === 0 ? (
          <div className="bg-white text-slate-900 rounded-3xl p-8 text-center shadow-lg border border-slate-100 space-y-4">
            <div className="w-16 h-16 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center mx-auto text-2xl">
              <Ticket className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-800">{av.ticket.emptyTitle}</h3>
            <p className="text-xs text-slate-500">{av.ticket.emptyDesc}</p>
            <button
              onClick={onBookMore}
              className="px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-sm shadow-md transition-all cursor-pointer"
            >
              {av.ticket.emptyBtn}
            </button>
          </div>
        ) : (
          <>
            {/* Multiple Ticket Switcher Tabs if user has more than 1 ticket */}
            {validReservations.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                {validReservations.map((res) => (
                  <button
                    key={res.id}
                    id={`tab-ticket-${res.id}`}
                    onClick={() => setActiveReservationId(res.id)}
                    className={`px-4 py-2 rounded-2xl text-xs font-bold shrink-0 transition-all border cursor-pointer ${
                      activeRes?.id === res.id
                        ? 'bg-sky-600 text-white border-sky-600 shadow-md'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="max-w-[160px] truncate">{getDisplaySpotName(res)}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          res.status === 'valid' ? 'bg-emerald-400' : 'bg-slate-400'
                        }`}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Active Ticket Card */}
            {activeRes && (
              <DigitalTicketCard
                reservation={activeRes}
                onOpenFullscreen={() => handleOpenFullscreen(activeRes)}
                onDelete={() => setConfirmDeleteTarget(activeRes)}
                currentLanguage={currentLanguage}
              />
            )}
          </>
        )}

        {/* Fullscreen QR Modal */}
        {activeFullscreenQr && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white text-slate-900 rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl relative space-y-4">
              <button
                onClick={() => setFullscreenQr(null)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                aria-label={av.common.close}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="pt-2">
                <span className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full">
                  {av.ticket.fullscreenBadge}
                </span>
                <h4 className="text-base font-bold text-slate-900 mt-2">
                  {getDisplaySpotName(activeFullscreenQr)}
                </h4>
                <p className="text-xs text-slate-500">
                  {formatGuestName(activeFullscreenQr.customerName)} / {activeFullscreenQr.date}{' '}
                  {activeFullscreenQr.timeRange}
                </p>
              </div>

              <div className="p-3 bg-white border border-slate-200 rounded-2xl flex justify-center shadow-inner">
                {fullscreenQrImg ? (
                  <img
                    src={fullscreenQrImg}
                    alt={av.ticket.fullscreenQrAlt}
                    className="w-64 h-64 object-contain"
                  />
                ) : (
                  <div className="w-64 h-64 flex items-center justify-center">
                    {av.ticket.generating}
                  </div>
                )}
              </div>

              <div className="text-xs text-slate-500 font-medium">
                {av.ticket.ticketNumLabel}{' '}
                <strong className="font-mono text-slate-800">
                  {activeFullscreenQr.ticketNumber}
                </strong>
              </div>

              <button
                onClick={() => setFullscreenQr(null)}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-xs text-slate-700 transition-colors cursor-pointer"
              >
                {av.common.close}
              </button>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {confirmDeleteTarget && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white text-slate-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-slate-100">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold text-slate-900">
                    {av.ticket.deleteModalTitle}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {av.ticket.deleteModalDesc}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-900">
                  {getDisplaySpotName(confirmDeleteTarget)}
                </div>
                <div className="text-slate-600">
                  {confirmDeleteTarget.date} / {confirmDeleteTarget.timeRange}
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  {av.ticket.ticketNumLabel} {confirmDeleteTarget.ticketNumber}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  id="btn-cancel-delete-ticket"
                  type="button"
                  onClick={() => setConfirmDeleteTarget(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  {av.common.cancel}
                </button>
                <button
                  id="btn-confirm-delete-ticket"
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{av.ticket.deleteConfirmBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

