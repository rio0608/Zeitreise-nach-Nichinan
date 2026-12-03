import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import { Reservation } from '../types';
import { storageService } from '../services/storageService';
import {
  Camera,
  X,
  CheckCircle2,
  AlertTriangle,
  Ticket,
  Play,
  ImagePlus,
} from 'lucide-react';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (reservation: Reservation) => void;
  reservations: Reservation[];
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
  reservations,
}) => {
  const [manualCode, setManualCode] = useState<string>('');
  const [scanResult, setScanResult] = useState<{
    status: 'success' | 'already_used' | 'not_found';
    reservation?: Reservation;
    message: string;
  } | null>(null);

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

  // Play pleasant chime on check-in success
  const playSuccessChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.12); // A5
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

    // Stop any previous stream first
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'このブラウザ／表示環境ではライブカメラが利用できません。下の「カメラ撮影・画像読取」または自動・手動スキャンをご利用ください。'
        );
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
        // Fallback for devices/desktops where ideal constraints fail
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
      setCameraError(
        'カメラを起動できませんでした（カメラ権限が未許可、または埋め込み画面で制限されています）。下の「カメラ撮影・画像読取」「自動スキャン実行」「手動番号照合」をご利用ください。'
      );
      setCameraActive(false);
      setIsStartingCamera(false);
    }
  }, []);

  useEffect(() => {
    isMountedOpenRef.current = isOpen;
    if (isOpen) {
      lastDecodedRef.current = null;
      startCamera();
    } else {
      stopCamera();
      setScanResult(null);
      setCameraError('');
    }
    return () => {
      isMountedOpenRef.current = false;
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  const processTicketVerification = useCallback(
    (codeOrPayload: string) => {
      let searchTicketNum = codeOrPayload.trim();
      let searchId = codeOrPayload.trim();

      try {
        const parsed = JSON.parse(codeOrPayload);
        if (parsed.ticket) searchTicketNum = String(parsed.ticket).trim();
        if (parsed.id) searchId = String(parsed.id).trim();
      } catch {
        // plain text string code
      }

      const currentList = storageService.getAllReservations();
      const target = currentList.find(
        (r) =>
          r.ticketNumber.toLowerCase() === searchTicketNum.toLowerCase() ||
          r.id.toLowerCase() === searchId.toLowerCase()
      );

      if (!target) {
        setScanResult({
          status: 'not_found',
          message: `該当するチケットが見つかりませんでした（入力値: ${codeOrPayload}）`,
        });
        return;
      }

      if (target.status === 'used') {
        setScanResult({
          status: 'already_used',
          reservation: target,
          message: `このチケットはすでに受付・利用済みです。（利用日時: ${target.usedAt || '本日'}）`,
        });
        return;
      }

      // Success: mark as used
      const updated = storageService.updateReservationStatus(target.id, 'used');
      if (updated) {
        playSuccessChime();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(120);
          } catch {
            // ignore
          }
        }
        setScanResult({
          status: 'success',
          reservation: updated,
          message: `受付照合完了！【${updated.spotName}】 ${updated.customerName}様（${updated.adultCount + updated.childCount}名様）をご案内ください。`,
        });
        onScanSuccess(updated);
      }
    },
    [onScanSuccess]
  );

  // Real-time QR code detection specifically focused on the center reticle frame (枠内)
  useEffect(() => {
    if (!isOpen || !cameraActive) return;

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
        window.setTimeout(() => setFrameDetectedFlash(false), 700);
        processTicketVerification(raw);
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

        // Crop strictly to the center reticle region (~68% of shorter dimension, covering the visible frame)
        const roiSize = Math.max(120, Math.round(Math.min(vw, vh) * 0.72));
        const sx = Math.max(0, Math.round((vw - roiSize) / 2));
        const sy = Math.max(0, Math.round((vh - roiSize) / 2));
        // Normalize analysis canvas size to improve jsQR detection on both small and dense QR codes
        const targetSize = Math.min(640, Math.max(420, roiSize));

        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(video, sx, sy, roiSize, roiSize, 0, 0, targetSize, targetSize);

        // 1) Try native hardware-accelerated BarcodeDetector on the center frame first if supported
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

        // 2) Run jsQR on the cropped center frame (枠内)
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
  }, [isOpen, cameraActive, processTicketVerification]);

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
          processTicketVerification(code.data);
        } else {
          setScanResult({
            status: 'not_found',
            message: '画像からQRコードを読み取れませんでした。QRコードがはっきり写るように撮影してお試しください。',
          });
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    processTicketVerification(manualCode.trim());
    setManualCode('');
  };

  const handleSimulateScanNext = () => {
    const validRes = reservations.find((r) => r.status === 'valid') || storageService.getAllReservations().find((r) => r.status === 'valid');
    if (validRes) {
      processTicketVerification(validRes.ticketNumber);
    } else {
      // Create a demo ticket on the fly if none exist
      const demoRes: Reservation = {
        id: `NCN-${Date.now()}`,
        ticketNumber: `NCN-${Math.floor(1000 + Math.random() * 9000)}`,
        spotId: 'spot-sunmesse',
        spotName: 'サンメッセ日南 入場＆園内カート確約チケット',
        customerName: '日南 ゲスト',
        phone: '090-0000-0000',
        date: new Date().toISOString().split('T')[0],
        slotCategory: 'day',
        timeRange: '11:00 - 12:00',
        adultCount: 2,
        childCount: 0,
        selectedOption: '入場＋園内ラウンドカート優先確約',
        totalAmount: 2800,
        paymentMethod: 'paypay',
        status: 'valid',
        bookedAt: new Date().toLocaleString('ja-JP'),
      };
      storageService.addReservation(demoRes);
      processTicketVerification(demoRes.ticketNumber);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="modal-qr-scanner"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div className="bg-white rounded-3xl p-4 sm:p-6 max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 relative space-y-4 box-border">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="min-w-0 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 bg-sky-50 px-2 py-0.5 rounded-md">
              施設スタッフ受付端末
            </span>
            <h3 className="text-sm sm:text-lg font-bold text-slate-900 mt-1 flex items-center gap-1.5 truncate">
              <Camera className="w-4 h-4 text-sky-600 shrink-0" />
              <span className="truncate">入場・利用QRコードスキャナー</span>
            </h3>
          </div>
          <button
            id="btn-close-scanner-modal"
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors shrink-0 cursor-pointer"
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

        {/* Camera Viewfinder Box */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border-2 border-slate-800">
          {/* Keep video element mounted at all times so stream attaches cleanly */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={cameraActive ? 'w-full h-full object-cover' : 'hidden'}
          />

          {cameraActive ? (
            <>
              {/* Scan target reticle overlay (matches center cropped scan region) */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div
                  className={`w-44 h-44 sm:w-52 sm:h-52 border-2 rounded-2xl relative transition-all duration-200 ${
                    frameDetectedFlash
                      ? 'border-emerald-400 bg-emerald-400/15 scale-105 shadow-[0_0_24px_rgba(52,211,153,0.75)]'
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
                {frameDetectedFlash
                  ? '✓ 枠内のQRコードを読み取りました！'
                  : '枠内にQRコードを合わせると自動でスキャンします'}
              </div>
            </>
          ) : (
            <div className="text-center p-4 text-slate-400 space-y-2.5">
              <Camera className={`w-8 h-8 mx-auto text-slate-400 ${isStartingCamera ? 'animate-pulse text-sky-400' : ''}`} />
              <p className="text-xs text-slate-200 font-medium">
                {isStartingCamera ? 'カメラを起動しています...' : 'ライブカメラ待機中・または未接続'}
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
                  <span>カメラを起動する</span>
                </button>
                <button
                  id="btn-capture-qr-photo"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>カメラ撮影・画像読取</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Camera Photo Capture Shortcut when live camera is running too */}
        {cameraActive && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[11px] font-bold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>写真・画像からQRを読み取る</span>
            </button>
          </div>
        )}

        {/* Instant Camera / QR Simulation Button (Foolproof when camera hardware API is restricted) */}
        <div className="p-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <span className="text-xs font-extrabold text-emerald-900 block">
              ⚡ クイック・QR自動スキャン（シミュレーション）
            </span>
            <span className="text-[11px] text-emerald-700 block">
              カメラが起動しない環境でもワンタップで次待ちチケットを即時照合できます
            </span>
          </div>
          <button
            type="button"
            onClick={handleSimulateScanNext}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>自動スキャン実行</span>
          </button>
        </div>

        {/* Scan Result Notification */}
        {scanResult && (
          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm animate-fade-in ${
              scanResult.status === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : scanResult.status === 'already_used'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-red-50 border-red-300 text-red-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {scanResult.status === 'success' && (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              )}
              {scanResult.status === 'already_used' && (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              {scanResult.status === 'not_found' && (
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="font-bold">{scanResult.message}</p>
                {scanResult.reservation && (
                  <div className="mt-2 text-xs opacity-90 space-y-0.5">
                    <p className="truncate">施設: <strong>{scanResult.reservation.spotName}</strong></p>
                    <p>代表者: {scanResult.reservation.customerName} 様</p>
                    <p>日時: {scanResult.reservation.date} / {scanResult.reservation.timeRange}</p>
                    <p>
                      人数: 大人 {scanResult.reservation.adultCount}名
                      {scanResult.reservation.childCount > 0 && ` / 小人 ${scanResult.reservation.childCount}名`}
                    </p>
                    {scanResult.reservation.selectedOption && (
                      <p className="truncate">オプション: {scanResult.reservation.selectedOption}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Manual Ticket Input */}
        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="text-xs font-bold text-slate-700 block">
            手動番号照合（チケット番号またはQRコード値）
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="例: NCN-5192 または NCN-1049"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs cursor-pointer shrink-0"
            >
              照合・受付
            </button>
          </div>
        </form>

        {/* Demo Fast Verification Shortcuts */}
        <div className="pt-2 border-t border-slate-100">
          <span className="text-[11px] text-slate-500 font-semibold block mb-2">
            デモ用：テスト照合ショートカット（未受付チケット）
          </span>
          <div className="flex flex-wrap gap-2">
            {reservations
              .filter((r) => r.status === 'valid')
              .slice(0, 4)
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => processTicketVerification(r.ticketNumber)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-medium border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Ticket className="w-3 h-3 text-sky-600 shrink-0" />
                  <span className="truncate">{r.ticketNumber}（{r.customerName}様）</span>
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
