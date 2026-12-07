import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import { Reservation, NichinanSpot } from '../types';
import { storageService } from '../services/storageService';
import {
  Camera,
  X,
  CheckCircle2,
  AlertTriangle,
  Ticket,
  Play,
  ImagePlus,
  CreditCard,
  Smartphone,
  ShieldCheck,
  ArrowLeft,
  Receipt,
  Store,
  Ban,
} from 'lucide-react';
import { Language, getSpotTranslation } from '../i18n/translations';
import { getAppViewT, fmt } from '../i18n/appViewTranslations';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (reservation: Reservation) => void;
  reservations: Reservation[];
  spots?: NichinanSpot[];
  assignedSpotId?: string | null;
  currentLanguage?: Language;
}

type ScannerPhase = 'scan' | 'payment' | 'paid';

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
  reservations,
  spots = [],
  assignedSpotId,
  currentLanguage = 'ja',
}) => {
  const activeAssignedSpotId =
    assignedSpotId !== undefined ? assignedSpotId : storageService.getStaffAssignedSpotId();
  const assignedSpot = spots.find((s) => s.id === activeAssignedSpotId);
  const assignedSpotName = assignedSpot
    ? getSpotTranslation(assignedSpot.id, currentLanguage)?.name || assignedSpot.name
    : '';

  const [manualCode, setManualCode] = useState<string>('');
  const [modalPhase, setModalPhase] = useState<ScannerPhase>('scan');
  const [activeTicket, setActiveTicket] = useState<Reservation | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<Reservation['paymentMethod']>('paypay');
  const [scanError, setScanError] = useState<string>('');

  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>('');
  const [frameDetectedFlash, setFrameDetectedFlash] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastDecodedRef = useRef<{ value: string; at: number } | null>(null);
  const isMountedOpenRef = useRef<boolean>(false);

  const av = getAppViewT(currentLanguage);
  const s = av.adminAndScanner;

  const getDisplaySpotName = (res: Reservation) =>
    getSpotTranslation(res.spotId, currentLanguage)?.name || res.spotName;

  const formatCustomerName = (name: string) =>
    av.common.honorific ? `${name} ${av.common.honorific}` : name;

  useEffect(() => {
    setScanError('');
    setCameraError('');
  }, [currentLanguage]);

  // Subtle beep when QR code is recognized
  const playScanBeep = () => {
    try {
      const audioCtx = new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.16);
    } catch {
      // ignore audio restrictions
    }
  };

  // Play pleasant chime on payment & check-in completion
  const playSuccessChime = () => {
    try {
      const audioCtx = new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } catch {
      // Audio not supported or blocked
    }
  };

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsStartingCamera(false);
    setFrameDetectedFlash(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError('');
    setIsStartingCamera(true);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    const currS = getAppViewT(currentLanguage).adminAndScanner;

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(currS.scannerCamUnavailable);
        setIsStartingCamera(false);
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (!isMountedOpenRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        try {
          await videoEl.play();
        } catch {
          // autoPlay/playsInline handles playback once metadata loads
        }
      }
      setCameraActive(true);
      setIsStartingCamera(false);
    } catch (err) {
      console.warn('Camera access denied or unavailable', err);
      setCameraError(currS.scannerCamDenied);
      setCameraActive(false);
      setIsStartingCamera(false);
    }
  }, [currentLanguage]);

  useEffect(() => {
    isMountedOpenRef.current = isOpen;
    if (isOpen) {
      lastDecodedRef.current = null;
      setModalPhase('scan');
      setActiveTicket(null);
      setScanError('');
      startCamera();
    } else {
      stopCamera();
      setModalPhase('scan');
      setActiveTicket(null);
      setScanError('');
      setCameraError('');
    }
    return () => {
      isMountedOpenRef.current = false;
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  // Resolve scanned QR code into a Reservation object
  const resolveReservationFromCode = useCallback(
    (codeOrPayload: string): Reservation | null => {
      const raw = codeOrPayload.trim();
      if (!raw) return null;

      let searchTicketNum = raw;
      let searchId = raw;
      let parsedJson: Record<string, unknown> | null = null;

      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsedJson = parsed as Record<string, unknown>;
          if (parsedJson.ticket) searchTicketNum = String(parsedJson.ticket).trim();
          if (parsedJson.id) searchId = String(parsedJson.id).trim();
        }
      } catch {
        // plain text code
      }

      const currentList = storageService.getAllReservations();
      const existing = currentList.find(
        (r) =>
          r.ticketNumber.toLowerCase() === searchTicketNum.toLowerCase() ||
          r.id.toLowerCase() === searchId.toLowerCase()
      );
      if (existing) {
        return existing;
      }

      // Cross-device support
      if (
        parsedJson &&
        (parsedJson.type === 'NICHINAN_TOURISM_DIGITAL_TICKET' ||
          (parsedJson.ticket && parsedJson.spot))
      ) {
        const guests = Math.max(1, Number(parsedJson.guests) || 1);
        const ad =
          parsedJson.ad !== undefined &&
          parsedJson.ad !== null &&
          !Number.isNaN(Number(parsedJson.ad))
            ? Math.max(0, Number(parsedJson.ad))
            : guests;
        const ch =
          parsedJson.ch !== undefined &&
          parsedJson.ch !== null &&
          !Number.isNaN(Number(parsedJson.ch))
            ? Math.max(0, Number(parsedJson.ch))
            : 0;
        const rawCat = String(parsedJson.cat || 'day');
        const slotCategory: Reservation['slotCategory'] =
          rawCat === 'sunset' || rawCat === 'night' ? rawCat : 'day';
        const rawPm = String(parsedJson.pm || 'paypay');
        const paymentMethod: Reservation['paymentMethod'] =
          rawPm === 'credit_card' || rawPm === 'local_pay' ? rawPm : 'paypay';

        let bookedAtStr = new Date().toLocaleString('ja-JP');
        try {
          bookedAtStr = new Date().toLocaleString(currentLanguage || 'ja-JP');
        } catch {
          bookedAtStr = new Date().toLocaleString();
        }

        const spotId = String(parsedJson.spotId || 'spot-sunmesse');
        const fallbackSpotName =
          getSpotTranslation(spotId, currentLanguage)?.name || String(parsedJson.spot || '');

        return {
          id: searchId || `NCN-${Date.now()}`,
          ticketNumber: searchTicketNum || `NCN-${Math.floor(1000 + Math.random() * 9000)}`,
          spotId,
          spotName: String(parsedJson.spot || fallbackSpotName),
          customerName: String(parsedJson.name || 'Guest'),
          phone: String(parsedJson.phone || '000-0000-0000'),
          date: String(parsedJson.date || new Date().toISOString().split('T')[0]),
          slotCategory,
          timeRange: String(parsedJson.slot || '11:00 - 12:00'),
          adultCount: ad,
          childCount: ch,
          selectedOption: parsedJson.opt ? String(parsedJson.opt) : undefined,
          totalAmount:
            typeof parsedJson.amt === 'number' && !Number.isNaN(parsedJson.amt)
              ? parsedJson.amt
              : ad * 1000 + ch * 500,
          paymentMethod,
          status: 'valid',
          bookedAt: bookedAtStr,
        };
      }

      return null;
    },
    [currentLanguage]
  );

  const handleQrRecognized = useCallback(
    (codeOrPayload: string) => {
      const resolved = resolveReservationFromCode(codeOrPayload);
      if (!resolved) {
        const currS = getAppViewT(currentLanguage).adminAndScanner;
        setScanError(fmt(currS.scannerNotFound, { code: codeOrPayload }));
        return;
      }

      // Security check: If staff is registered to a specific venue, block other venues' tickets!
      if (activeAssignedSpotId && resolved.spotId !== activeAssignedSpotId) {
        const targetSpotName =
          getSpotTranslation(resolved.spotId, currentLanguage)?.name || resolved.spotName;
        const myName = assignedSpotName || '自施設';
        setScanError(
          `⚠️ 受付不可: このチケットは「${targetSpotName}」の予約です。当施設（${myName}）のチケットではないため受付・決済できません。`
        );
        return;
      }

      setScanError('');
      playScanBeep();
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(100);
        } catch {
          // ignore
        }
      }

      stopCamera();
      setActiveTicket(resolved);
      setSelectedPaymentMethod(resolved.paymentMethod || 'paypay');
      setModalPhase('payment');
    },
    [currentLanguage, resolveReservationFromCode, stopCamera, activeAssignedSpotId, assignedSpotName]
  );

  // Real-time QR code detection specifically focused on the center reticle frame
  useEffect(() => {
    if (!isOpen || !cameraActive || modalPhase !== 'scan') return;

    type NativeBarcodeDetector = {
      detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
    };
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => NativeBarcodeDetector;
      }
    ).BarcodeDetector;
    const detector = BarcodeDetectorCtor
      ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
      : null;

    let isScanning = false;

    const handleDecodedValue = (raw: string) => {
      const now = Date.now();
      const prev = lastDecodedRef.current;
      if (!prev || prev.value !== raw || now - prev.at > 2500) {
        lastDecodedRef.current = { value: raw, at: now };
        setFrameDetectedFlash(true);
        window.setTimeout(() => {
          handleQrRecognized(raw);
        }, 220);
      }
    };

    const scanFrame = async () => {
      if (isScanning) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;
      if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

      isScanning = true;
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;

        const roiSize = Math.max(120, Math.round(Math.min(vw, vh) * 0.72));
        const sx = Math.max(0, Math.round((vw - roiSize) / 2));
        const sy = Math.max(0, Math.round((vh - roiSize) / 2));
        const targetSize = Math.min(640, Math.max(420, roiSize));

        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(video, sx, sy, roiSize, roiSize, 0, 0, targetSize, targetSize);

        if (detector) {
          try {
            const barcodes = await detector.detect(canvas);
            const hit = barcodes.find((b) => Boolean(b.rawValue));
            if (hit?.rawValue) {
              handleDecodedValue(hit.rawValue);
              return;
            }
          } catch {
            // Fall through to jsQR
          }
        }

        const imageData = ctx.getImageData(0, 0, targetSize, targetSize);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (code && code.data) {
          handleDecodedValue(code.data);
        }
      } finally {
        isScanning = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void scanFrame();
    }, 150);

    return () => window.clearInterval(intervalId);
  }, [isOpen, cameraActive, modalPhase, handleQrRecognized]);

  // Decode QR code from a captured camera photo or uploaded image
  const handleImageFileScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          handleQrRecognized(code.data);
        } else {
          setScanError(s.scannerImageFailed);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleQrRecognized(manualCode.trim());
    setManualCode('');
  };

  const handleSimulateScanNext = () => {
    const all = storageService.getAllReservations();
    const validRes = activeAssignedSpotId
      ? reservations.find((r) => r.status === 'valid' && r.spotId === activeAssignedSpotId) ||
        all.find((r) => r.status === 'valid' && r.spotId === activeAssignedSpotId) ||
        reservations.find((r) => r.status === 'valid')
      : reservations.find((r) => r.status === 'valid') ||
        all.find((r) => r.status === 'valid');

    if (validRes) {
      handleQrRecognized(validRes.ticketNumber);
    } else {
      const targetSpotId = activeAssignedSpotId || 'spot-sunmesse';
      const targetSpot = spots.find((s) => s.id === targetSpotId);
      const spotLoc = getSpotTranslation(targetSpotId, currentLanguage);
      let bookedAtStr = new Date().toLocaleString('ja-JP');
      try {
        bookedAtStr = new Date().toLocaleString(currentLanguage || 'ja-JP');
      } catch {
        bookedAtStr = new Date().toLocaleString();
      }
      const demoRes: Reservation = {
        id: `NCN-${Date.now()}`,
        ticketNumber: `NCN-${Math.floor(1000 + Math.random() * 9000)}`,
        spotId: targetSpotId,
        spotName: spotLoc?.name || targetSpot?.name || 'SunMesse Nichinan',
        customerName: av.booking.defaultCustomerName,
        phone: '090-0000-0000',
        date: new Date().toISOString().split('T')[0],
        slotCategory: 'day',
        timeRange: '11:00 - 12:00',
        adultCount: 2,
        childCount: 0,
        selectedOption: spotLoc?.reservationOptions?.[0]
          ? `${spotLoc.reservationOptions[0]} (2${av.common.guestUnit})`
          : av.booking.basicPlanNoOptions,
        totalAmount: 2800,
        paymentMethod: 'paypay',
        status: 'valid',
        bookedAt: bookedAtStr,
      };
      storageService.addReservation(demoRes);
      handleQrRecognized(demoRes.ticketNumber);
    }
  };

  const handleConfirmPayment = () => {
    if (!activeTicket) return;
    if (activeAssignedSpotId && activeTicket.spotId !== activeAssignedSpotId) {
      setScanError(
        `⚠️ 受付不可: 「${activeTicket.spotName}」のチケットは当施設（${assignedSpotName}）では受付・決済できません。`
      );
      return;
    }
    const paidRes = storageService.completeReservationPayment(activeTicket, selectedPaymentMethod);
    playSuccessChime();
    setActiveTicket(paidRes);
    setModalPhase('paid');
    onScanSuccess(paidRes);
  };

  const handleReturnToScanner = () => {
    lastDecodedRef.current = null;
    setActiveTicket(null);
    setScanError('');
    setModalPhase('scan');
    void startCamera();
  };

  if (!isOpen) return null;

  return (
    <div
      id="modal-qr-scanner"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div className="bg-white text-slate-900 rounded-3xl p-4 sm:p-6 max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 relative space-y-4 box-border">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="min-w-0 pr-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 bg-sky-50 px-2 py-0.5 rounded-md">
                {s.scannerBadge}
              </span>
              {assignedSpot && (
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-300 flex items-center gap-1">
                  <Store className="w-3 h-3 text-emerald-600" />
                  <span>{assignedSpotName} 専任受付中</span>
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-lg font-bold text-slate-900 mt-1 flex items-center gap-1.5 truncate">
              {modalPhase === 'scan' ? (
                <>
                  <Camera className="w-4 h-4 text-sky-600 shrink-0" />
                  <span className="truncate">{s.scannerTitleScan}</span>
                </>
              ) : modalPhase === 'payment' ? (
                <>
                  <CreditCard className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{s.scannerTitlePayment}</span>
                </>
              ) : (
                <>
                  <Receipt className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{s.scannerTitlePaid}</span>
                </>
              )}
            </h3>
          </div>
          <button
            id="btn-close-scanner-modal"
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors shrink-0 cursor-pointer"
            aria-label={av.common.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden canvas & file input for real-time + photo QR decoding */}
        <canvas ref={canvasRef} className="hidden" />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleImageFileScan}
          className="hidden"
        />

        {/* PHASE 1: SCANNER */}
        {modalPhase === 'scan' && (
          <>
            {/* Camera Viewfinder Box */}
            <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border-2 border-slate-800">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cameraActive ? 'w-full h-full object-cover' : 'hidden'}
              />

              {cameraActive ? (
                <>
                  {/* Scan target reticle overlay */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div
                      className={`w-44 h-44 sm:w-52 sm:h-52 border-2 rounded-2xl relative transition-all duration-200 ${
                        frameDetectedFlash
                          ? 'border-emerald-400 bg-emerald-400/20 scale-105 shadow-[0_0_24px_rgba(52,211,153,0.85)]'
                          : 'border-sky-400/85'
                      }`}
                    >
                      <div className="absolute top-0 left-0 w-5 h-5 border-t-4 border-l-4 border-cyan-300 -mt-1 -ml-1 rounded-tl" />
                      <div className="absolute top-0 right-0 w-5 h-5 border-t-4 border-r-4 border-cyan-300 -mt-1 -mr-1 rounded-tr" />
                      <div className="absolute bottom-0 left-0 w-5 h-5 border-b-4 border-l-4 border-cyan-300 -mb-1 -ml-1 rounded-bl" />
                      <div className="absolute bottom-0 right-0 w-5 h-5 border-b-4 border-r-4 border-cyan-300 -mb-1 -mr-1 rounded-br" />
                      <div className="w-full h-0.5 bg-cyan-400/90 absolute top-1/2 -translate-y-1/2 animate-pulse shadow-[0_0_8px_#38bdf8]" />
                    </div>
                  </div>
                  <div className="absolute bottom-2 inset-x-0 text-center text-[11px] text-white/95 bg-black/60 py-1 px-2">
                    {frameDetectedFlash ? s.scannerReticleSuccess : s.scannerReticleHint}
                  </div>
                </>
              ) : (
                <div className="text-center p-4 text-slate-400 space-y-2.5">
                  <Camera
                    className={`w-8 h-8 mx-auto text-slate-400 ${
                      isStartingCamera ? 'animate-pulse text-sky-400' : ''
                    }`}
                  />
                  <p className="text-xs text-slate-200 font-medium">
                    {isStartingCamera ? s.scannerCamStarting : s.scannerCamIdle}
                  </p>
                  {cameraError && (
                    <p className="text-[11px] text-amber-300 max-w-xs mx-auto leading-relaxed">
                      {cameraError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      id="btn-restart-camera"
                      type="button"
                      onClick={startCamera}
                      disabled={isStartingCamera}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{s.scannerCamStartBtn}</span>
                    </button>
                    <button
                      id="btn-capture-qr-photo"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{s.scannerPhotoUploadBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {cameraActive && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] font-bold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{s.scannerPhotoInlineBtn}</span>
                </button>
              </div>
            )}

            {scanError && (
              <div className="p-3.5 rounded-2xl border bg-rose-50 border-rose-300 text-rose-900 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="font-bold">{scanError}</p>
              </div>
            )}

            {/* Instant Auto-Scan Simulation Button */}
            <div className="p-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <span className="text-xs font-extrabold text-emerald-900 block">
                  {s.scannerQuickTitle}
                </span>
                <span className="text-[11px] text-emerald-700 block">{s.scannerQuickDesc}</span>
              </div>
              <button
                type="button"
                onClick={handleSimulateScanNext}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{s.scannerQuickBtn}</span>
              </button>
            </div>

            {/* Manual Ticket Input */}
            <form onSubmit={handleManualSubmit} className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">
                {s.scannerManualLabel}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={s.scannerManualPlaceholder}
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs cursor-pointer shrink-0"
                >
                  {s.scannerManualBtn}
                </button>
              </div>
            </form>

            {/* Demo Fast Verification Shortcuts */}
            <div className="pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-500 font-semibold block mb-2">
                {s.scannerDemoShortcuts}
              </span>
              <div className="flex flex-wrap gap-2">
                {reservations
                  .filter((r) => r.status === 'valid')
                  .slice(0, 4)
                  .map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleQrRecognized(r.ticketNumber)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-medium border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Ticket className="w-3 h-3 text-sky-600 shrink-0" />
                      <span className="truncate">
                        {r.ticketNumber} ({r.customerName}
                        {s.scannerDemoGuestSuffix ? ` ${s.scannerDemoGuestSuffix}` : ''})
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          </>
        )}

        {/* PHASE 2: SCANNED TICKET DETAILS & PAYMENT SCREEN */}
        {modalPhase === 'payment' && activeTicket && (
          <div className="space-y-4 animate-fade-in">
            {/* Scan Status Banner */}
            {activeTicket.status === 'used' ? (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-amber-950">{s.scannerUsedBannerTitle}</p>
                  <p className="text-amber-800 mt-0.5">
                    {fmt(s.scannerUsedBannerSub, {
                      time: activeTicket.usedAt || s.scannerTodayWord,
                    })}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center gap-2.5 text-xs">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-extrabold text-emerald-950">{s.scannerSuccessBannerTitle}</p>
                  <p className="text-emerald-800 text-[11px]">{s.scannerSuccessBannerSub}</p>
                </div>
              </div>
            )}

            {/* Ticket Details Card */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <span className="font-mono font-extrabold text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded-lg">
                  {activeTicket.ticketNumber}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    activeTicket.status === 'used'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                >
                  {activeTicket.status === 'used' ? s.scannerStatusUsed : s.scannerStatusPending}
                </span>
              </div>

              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <span className="text-slate-500">{s.scannerDetailSpot}</span>
                <strong className="text-slate-900 text-right">
                  {getDisplaySpotName(activeTicket)}
                </strong>

                <span className="text-slate-500">{s.scannerDetailName}</span>
                <strong className="text-slate-900 text-right">
                  {formatCustomerName(activeTicket.customerName)}
                </strong>

                <span className="text-slate-500">{s.scannerDetailDateTime}</span>
                <strong className="text-slate-900 text-right">
                  {activeTicket.date} / {activeTicket.timeRange}
                </strong>

                <span className="text-slate-500">{s.scannerDetailGuests}</span>
                <strong className="text-slate-900 text-right">
                  {fmt(av.ticket.guestsSummary, {
                    adults: activeTicket.adultCount,
                    childrenPart:
                      activeTicket.childCount > 0
                        ? fmt(av.ticket.guestsChildPart, { count: activeTicket.childCount })
                        : '',
                    total: activeTicket.adultCount + activeTicket.childCount,
                  })}
                </strong>

                {activeTicket.selectedOption && (
                  <>
                    <span className="text-slate-500">{s.scannerDetailOptions}</span>
                    <strong className="text-slate-900 text-right break-words">
                      {activeTicket.selectedOption}
                    </strong>
                  </>
                )}
              </div>

              <div className="pt-2.5 mt-1 border-t border-slate-200 flex items-center justify-between">
                <span className="font-bold text-slate-700">{s.scannerDetailPayAmount}</span>
                <span className="text-2xl font-black text-amber-900">
                  ¥{activeTicket.totalAmount.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Payment Method Selection (only when ticket is valid/unpaid) */}
            {activeTicket.status === 'valid' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 block">
                  {s.scannerSelectPayMethod}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPaymentMethod('paypay')}
                    className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                      selectedPaymentMethod === 'paypay'
                        ? 'border-red-500 bg-red-50 ring-1 ring-red-500 text-red-900 font-bold shadow-xs'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="w-4 h-4 mx-auto text-red-600 mb-1" />
                    <span className="text-xs block font-bold">{s.scannerPayPayLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPaymentMethod('credit_card')}
                    className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                      selectedPaymentMethod === 'credit_card'
                        ? 'border-sky-500 bg-sky-50 ring-1 ring-sky-500 text-sky-900 font-bold shadow-xs'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 mx-auto text-sky-600 mb-1" />
                    <span className="text-xs block font-bold">{s.scannerCardLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPaymentMethod('local_pay')}
                    className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                      selectedPaymentMethod === 'local_pay'
                        ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500 text-emerald-900 font-bold shadow-xs'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 mx-auto text-emerald-600 mb-1" />
                    <span className="text-xs block font-bold">{s.scannerLocalPayLabel}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={handleReturnToScanner}
                className="sm:w-auto px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{s.scannerReturnToScan}</span>
              </button>

              {activeTicket.status === 'valid' && (
                <button
                  id="btn-qr-confirm-payment"
                  type="button"
                  onClick={handleConfirmPayment}
                  className="flex-1 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-sm shadow-lg transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {fmt(s.scannerConfirmPayBtn, {
                      amount: activeTicket.totalAmount.toLocaleString(),
                    })}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* PHASE 3: PAYMENT COMPLETED RECEIPT */}
        {modalPhase === 'paid' && activeTicket && (
          <div className="space-y-4 text-center py-2 animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-1">
              <h4 className="text-lg font-black text-slate-900">{s.scannerPaidHeading}</h4>
              <p className="text-xs text-slate-600">
                {fmt(s.scannerPaidSub, {
                  name: activeTicket.customerName,
                  total: activeTicket.adultCount + activeTicket.childCount,
                })}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">{s.scannerPaidTicketNum}</span>
                <strong className="font-mono text-slate-900">{activeTicket.ticketNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{s.scannerPaidSpot}</span>
                <strong className="text-slate-900 text-right">
                  {getDisplaySpotName(activeTicket)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{s.scannerPaidMethod}</span>
                <strong className="text-slate-900">
                  {s.payMethodNames[activeTicket.paymentMethod]}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{s.scannerPaidTime}</span>
                <strong className="text-slate-900">{activeTicket.usedAt || s.dashDoneWord}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-emerald-200">
                <span className="font-bold text-emerald-950">{s.scannerPaidTotal}</span>
                <strong className="text-base font-black text-emerald-800">
                  ¥{activeTicket.totalAmount.toLocaleString()}
                </strong>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={handleReturnToScanner}
                className="flex-1 px-4 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{s.scannerScanNextBtn}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
              >
                {av.common.close}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

