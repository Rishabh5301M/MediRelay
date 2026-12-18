'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquare, Mic, MicOff, Phone, PhoneOff, ShieldCheck } from 'lucide-react';
import type { OrderRecord } from '@/lib/types';

interface MaskedCallModalProps {
  isOpen: boolean;
  order: OrderRecord | null;
  recipientLabel: string;
  onClose: () => void;
  onSendQuickMessageInstead: () => Promise<void>;
}

function formatDuration(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function MaskedCallModal({
  isOpen,
  order,
  recipientLabel,
  onClose,
  onSendQuickMessageInstead,
}: MaskedCallModalProps) {
  const [connected, setConnected] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let tickInterval: ReturnType<typeof setInterval> | null = null;
    const connectTimeout = setTimeout(() => {
      setConnected(true);
      tickInterval = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    }, 1500);

    return () => {
      clearTimeout(connectTimeout);
      if (tickInterval) clearInterval(tickInterval);
    };
  }, [isOpen]);

  if (!isOpen || !order) return null;

  const handleClose = () => {
    setConnected(false);
    setSeconds(0);
    setMuted(false);
    onClose();
  };

  const handleQuickMsg = async () => {
    setConnected(false);
    setSeconds(0);
    setMuted(false);
    await onSendQuickMessageInstead();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-700 bg-[#14171a] p-6 text-center text-white shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#c8f547]/15 ring-2 ring-[#c8f547]/40">
          <Phone
            className={`h-7 w-7 text-[#c8f547] ${!connected ? 'animate-pulse' : ''}`}
          />
        </div>

        <div className="mt-4">
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] font-bold text-[#c8f547]">
            {order.package_code}
          </span>
          <h3 className="mt-2 text-lg font-extrabold">{recipientLabel}</h3>
          <p className="mt-1 font-mono text-xs font-semibold text-emerald-300">
            {connected
              ? `Connected via +1-800-RELAY \u2022 ${formatDuration(seconds)}`
              : 'Connecting via +1-800-RELAY...'}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-1.5 rounded-2xl bg-white/5 px-3 py-2 text-[11px] font-medium text-slate-300">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#c8f547]" />
          <span>Simulated Relay &mdash; Personal phone numbers hidden on both ends</span>
        </div>

        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition ${
              muted
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{muted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-500"
          >
            <PhoneOff className="h-4 w-4" />
            <span>End Call</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleQuickMsg()}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-700 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10"
        >
          <MessageSquare className="h-3.5 w-3.5 text-[#c8f547]" />
          <span>Send Quick Message Instead</span>
        </button>
      </div>
    </div>
  );
}
