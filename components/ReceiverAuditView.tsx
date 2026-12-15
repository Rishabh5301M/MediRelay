'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  KeyRound,
  Link2Off,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  verifyCustodyChain,
  type ChainVerificationResult,
} from '@/lib/custodyHash';
import { QrScannerPanel } from './QrScannerPanel';
import type { TranslationPack } from '@/lib/translations';
import type { CustodyLogRow, HouseholdRecord, OrderRecord } from '@/lib/types';

interface ReceiverAuditViewProps {
  t: TranslationPack;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  custodyLogs: CustodyLogRow[];
  onVerifyHandover: (
    orderId: string,
    scannedToken: string,
    enteredOtp: string
  ) => Promise<{ ok: boolean; reason?: string }>;
  onSimulateTamper: () => Promise<void>;
}

export function ReceiverAuditView({
  t,
  households,
  orders,
  custodyLogs,
  onVerifyHandover,
  onSimulateTamper,
}: ReceiverAuditViewProps) {
  const [scannedByOrder, setScannedByOrder] = useState<Record<string, string>>({});
  const [otpByOrder, setOtpByOrder] = useState<Record<string, string>>({});
  const [errorByOrder, setErrorByOrder] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tampering, setTampering] = useState(false);

  const [chainReport, setChainReport] = useState<ChainVerificationResult>({
    isValid: true,
    totalRecords: 0,
    tamperedCount: 0,
    brokenLinkCount: 0,
    blocks: [],
  });

  useEffect(() => {
    let active = true;
    void verifyCustodyChain(custodyLogs).then((result) => {
      if (active) setChainReport(result);
    });
    return () => {
      active = false;
    };
  }, [custodyLogs]);

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  const handoverCandidates = useMemo(
    () => orders.filter((o) => o.status === 'PICKED_UP' || o.status === 'FALLBACK_COURIER'),
    [orders]
  );

  const deliveredOrders = useMemo(
    () => orders.filter((o) => o.status === 'DELIVERED'),
    [orders]
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">{t.receiver.title}</h2>
        <p className="text-xs text-slate-500">{t.receiver.subtitle}</p>
      </section>

      {/* Two-Key Package Hand-Over */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">{t.receiver.handoverTitle}</h3>
        </div>

        {successMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
            <Unlock className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{successMsg}</span>
          </div>
        )}

        {handoverCandidates.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No packages currently awaiting receiver hand-over. Confirm pickup in Tab 4 (Saathi) first.
          </p>
        ) : (
          <div className="space-y-3">
            {handoverCandidates.map((ord) => {
              const hh = householdById.get(ord.household_id);
              const expectedToken = ord.qr_seal_token ?? ord.package_code;
              const scanned = scannedByOrder[ord.id] ?? null;
              const enteredOtp = otpByOrder[ord.id] ?? '';
              const errMsg = errorByOrder[ord.id];

              return (
                <div
                  key={ord.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                          {ord.package_code}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {ord.medicine_name}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {hh?.head_name ?? 'Household'} • {ord.ward} ({hh?.village_name ?? 'Kuspalla, Khurda'})
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                        <Lock className="h-3 w-3" />
                        Escrow: {ord.escrow_status} (₹{ord.fee_inr})
                      </span>
                      {ord.delivery_otp && (
                        <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-800">
                          {t.receiver.demoHint}: {ord.delivery_otp}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Key 1: QR Seal */}
                  <div className="mt-3">
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Key 1 — Tamper-Evident QR Seal
                    </div>
                    <QrScannerPanel
                      expectedToken={expectedToken}
                      scannedToken={scanned}
                      onTokenScanned={(tok) => {
                        setScannedByOrder((prev) => ({ ...prev, [ord.id]: tok }));
                        setErrorByOrder((prev) => ({ ...prev, [ord.id]: '' }));
                      }}
                      liveScanLabel={t.receiver.liveScanBtn}
                      simulateScanLabel={t.receiver.simulateScanBtn}
                    />
                  </div>

                  {/* Key 2: 4-Digit OTP */}
                  <div className="mt-3">
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Key 2 — {t.receiver.enterOtp}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={enteredOtp}
                      onChange={(e) => {
                        setOtpByOrder((prev) => ({ ...prev, [ord.id]: e.target.value }));
                        setErrorByOrder((prev) => ({ ...prev, [ord.id]: '' }));
                      }}
                      placeholder="4-digit OTP"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold tracking-widest text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  {errMsg && (
                    <p className="mt-2 rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800">
                      {errMsg}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={busyId === ord.id}
                    onClick={async () => {
                      setBusyId(ord.id);
                      try {
                        const res = await onVerifyHandover(
                          ord.id,
                          scanned ?? '',
                          enteredOtp
                        );
                        if (!res.ok) {
                          setErrorByOrder((prev) => ({
                            ...prev,
                            [ord.id]: res.reason ?? 'Verification failed.',
                          }));
                        } else {
                          setSuccessMsg(
                            `${ord.package_code} delivered! Escrow RELEASED (₹${ord.fee_inr}), household days_left reset to 30, and DELIVERED block added to SHA-256 log.`
                          );
                        }
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t.receiver.verifyHandoverBtn}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {deliveredOrders.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Completed Deliveries ({deliveredOrders.length})
            </div>
            {deliveredOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
              >
                <span className="font-semibold">
                  <span className="font-mono font-bold">{ord.package_code}</span> •{' '}
                  {ord.medicine_name}
                </span>
                <span className="rounded bg-emerald-200 px-2 py-0.5 text-[10px] font-extrabold">
                  DELIVERED • ESCROW {ord.escrow_status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SHA-256 Hash-Chained Custody Audit Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">{t.receiver.auditTitle}</h3>
          <button
            type="button"
            disabled={tampering || custodyLogs.length === 0}
            onClick={async () => {
              setTampering(true);
              try {
                await onSimulateTamper();
              } finally {
                setTampering(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{t.receiver.simulateTamperBtn}</span>
          </button>
        </div>

        {/* Real-Time Chain Verification Banner */}
        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
            chainReport.isValid
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-rose-400 bg-rose-600 text-white'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-extrabold">
            {chainReport.isValid ? (
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" />
            ) : (
              <AlertOctagon className="h-5 w-5 shrink-0 text-white" />
            )}
            <span>
              {chainReport.isValid
                ? t.receiver.chainVerified
                : `${t.receiver.chainTampered} (${chainReport.tamperedCount} tampered, ${chainReport.brokenLinkCount} broken downstream)`}
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
              chainReport.isValid
                ? 'bg-emerald-200 text-emerald-900'
                : 'bg-rose-900 text-rose-100'
            }`}
          >
            {chainReport.totalRecords} blocks
          </span>
        </div>

        {/* Block List */}
        <div className="mt-3 space-y-2.5">
          {chainReport.blocks.map((block) => {
            const isTampered = block.status === 'TAMPERED';
            const isBroken = block.status === 'BROKEN_DOWNSTREAM';

            return (
              <div
                key={block.log.id}
                className={`rounded-xl border p-3 text-xs ${
                  isTampered
                    ? 'border-rose-500 bg-rose-50 ring-2 ring-rose-400/50'
                    : isBroken
                    ? 'border-amber-400 bg-amber-50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      #{block.index + 1}
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {block.log.package_code}
                    </span>
                    <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-900">
                      {block.log.event_type}
                    </span>
                  </div>

                  {isTampered && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      <AlertOctagon className="h-3 w-3" />
                      {t.receiver.tamperedBlockBadge}
                    </span>
                  )}
                  {isBroken && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      <Link2Off className="h-3 w-3" />
                      {t.receiver.brokenLinkBadge}
                    </span>
                  )}
                  {block.status === 'VALID' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      SHA-256 VALID
                    </span>
                  )}
                </div>

                <div className="mt-1.5 text-[11px] text-slate-700">
                  <strong>Actor:</strong> {block.log.actor_role} •{' '}
                  <span className="font-mono text-slate-500">{block.log.timestamp}</span>
                </div>

                <div className="mt-1 overflow-x-auto rounded bg-white p-2 font-mono text-[10px] text-slate-700 ring-1 ring-slate-200">
                  <div>
                    <span className="font-bold text-slate-500">payload:</span>{' '}
                    {block.log.payload_json}
                  </div>
                  <div className="mt-0.5 truncate">
                    <span className="font-bold text-slate-500">prev:</span>{' '}
                    {block.log.prev_hash}
                  </div>
                  <div className="truncate">
                    <span className="font-bold text-slate-500">curr:</span>{' '}
                    {block.log.curr_hash}
                  </div>
                  {!block.status.startsWith('VALID') && (
                    <div className="mt-1 font-sans font-bold text-rose-700">
                      ⚠ {block.reason}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
