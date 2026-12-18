'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Upload, X } from 'lucide-react';

interface CameraCaptureModalProps {
  isOpen: boolean;
  title?: string;
  onClose: () => void;
  onCapture: (compressedDataUrl: string) => void;
}

const MAX_WIDTH = 720;
const JPEG_QUALITY = 0.65;

/**
 * Resizes and compresses any image source or canvas capture to max width 720px, JPEG 0.65.
 */
async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
      };
      img.onerror = () => reject(new Error('Could not load image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function CameraCaptureModal({
  isOpen,
  title = 'Capture Photo',
  onClose,
  onCapture,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (updateBeforeAwait = true) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        await Promise.resolve();
        setCameraError(
          'Camera API unavailable in this browser. Use "Upload from files" below.'
        );
        return;
      }
      if (updateBeforeAwait) {
        setStarting(true);
        setCameraError(null);
      }
      stopStream();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraError(null);
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? `Camera unavailable (${err.message}). Use "Upload from files" below.`
            : 'Camera permission denied. Use "Upload from files" below.'
        );
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      if (isOpen) {
        await startCamera(false);
      } else {
        stopStream();
      }
    };
    void init();
    return () => {
      active = false;
      stopStream();
    };
  }, [isOpen, startCamera, stopStream]);

  if (!isOpen) return null;

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const scale = video.videoWidth > MAX_WIDTH ? MAX_WIDTH / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    stopStream();
    onCapture(dataUrl);
    onClose();
  };

  const handleFileFallback = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      stopStream();
      onCapture(compressed);
      onClose();
    } catch {
      setCameraError('Could not process selected image file.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-700 bg-[#14171a] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[#c8f547]" />
            <h3 className="text-sm font-extrabold">{title}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-64 w-full object-cover"
            />
            {starting && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-semibold text-slate-300">
                Starting camera...
              </div>
            )}
            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/95 p-4 text-center">
                <p className="text-xs font-medium text-amber-300">{cameraError}</p>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry Camera</span>
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={Boolean(cameraError) || starting}
              onClick={handleSnap}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#c8f547] px-4 py-3 text-xs font-extrabold text-slate-950 transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Camera className="h-4 w-4" />
              <span>Capture Compressed Photo (720px JPEG)</span>
            </button>

            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-700 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white">
              <Upload className="h-3.5 w-3.5" />
              <span>Upload from files (fallback)</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileFallback(e.target.files?.[0])}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
