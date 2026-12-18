'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Camera, CheckCircle2, QrCode, Sparkles, X } from 'lucide-react';

const DynamicQrScanner = dynamic(
  () => import('@yudiel/react-qr-scanner').then((mod) => mod.Scanner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-48 items-center justify-center rounded-xl bg-slate-900 text-xs text-slate-300">
        Initializing camera scanner...
      </div>
    ),
  }
);

interface QrScannerPanelProps {
  expectedToken: string;
  scannedToken: string | null;
  onTokenScanned: (token: string) => void;
  liveScanLabel: string;
  simulateScanLabel: string;
}

export function QrScannerPanel({
  expectedToken,
  scannedToken,
  onTokenScanned,
  liveScanLabel,
  simulateScanLabel,
}: QrScannerPanelProps) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const isMatched = scannedToken !== null && scannedToken === expectedToken;

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setCameraError(null);
            setCameraOpen((prev) => !prev);
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100"
        >
          {cameraOpen ? <X className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5 text-teal-700" />}
          <span>{cameraOpen ? 'Close Camera' : liveScanLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCameraOpen(false);
            setCameraError(null);
            onTokenScanned(expectedToken);
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{simulateScanLabel}</span>
        </button>
      </div>

      {cameraOpen && (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-slate-950">
          <div className="h-52 w-full">
            <DynamicQrScanner
              onScan={(detected) => {
                const value = detected?.[0]?.rawValue;
                if (value) {
                  onTokenScanned(value);
                  setCameraOpen(false);
                }
              }}
              onError={(err) => {
                setCameraError(
                  err instanceof Error
                    ? err.message
                    : 'Camera unavailable on this device. Use Simulate QR Scan (Demo Mode).'
                );
              }}
              styles={{
                container: { width: '100%', height: '100%' },
              }}
            />
          </div>
          {cameraError && (
            <p className="bg-amber-950/90 px-3 py-2 text-xs text-amber-200">
              {cameraError}
            </p>
          )}
        </div>
      )}

      {scannedToken && (
        <div
          className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium ${
            isMatched
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            {isMatched ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <QrCode className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span className="truncate font-mono">{scannedToken}</span>
          </span>
          <span className="ml-2 shrink-0 font-semibold">
            {isMatched ? 'QR Verified' : 'Token Mismatch'}
          </span>
        </div>
      )}
    </div>
  );
}
