'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileCheck2,
  KeyRound,
  Lock,
  MapPin,
  Package,
  PhoneCall,
  Pill,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Volume2,
} from 'lucide-react';
import { verifyCustodyChain } from '@/lib/custodyHash';
import { QrScannerPanel } from './QrScannerPanel';
import { speakText, type TranslationPack } from '@/lib/translations';
import type {
  CustodyLogRow,
  HouseholdMedicineRecord,
  HouseholdRecord,
  OrderRecord,
} from '@/lib/types';

interface PatientPortalViewProps {
  t: TranslationPack;
  resident: HouseholdRecord;
  medicines: HouseholdMedicineRecord[];
  orders: OrderRecord[];
  custodyLogs: CustodyLogRow[];
  onRequestRefill: (
    householdId: string,
    medicineName: string
  ) => Promise<{ created: boolean; order: OrderRecord }>;
  onLinkTelehealth: (
    householdId: string
  ) => Promise<{ created: boolean; order: OrderRecord }>;
  onVerifyHandover: (
    orderId: string,
    scannedToken: string,
    enteredOtp: string
  ) => Promise<{ ok: boolean; reason?: string }>;
  onReportDamaged: (orderId: string) => Promise<void>;
  onOpenEmergency: () => void;
}

export function PatientPortalView({
  t,
  resident,
  medicines,
  orders,
  custodyLogs,
  onRequestRefill,
  onLinkTelehealth,
  onVerifyHandover,
  onReportDamaged,
  onOpenEmergency,
}: PatientPortalViewProps) {
  const [subTab, setSubTab] = useState<'medicines' | 'deliveries'>('medicines');
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [ivrLog, setIvrLog] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [scannedByOrder, setScannedByOrder] = useState<Record<string, string>>({});
  const [otpByOrder, setOtpByOrder] = useState<Record<string, string>>({});
  const [errorByOrder, setErrorByOrder] = useState<Record<string, string>>({});
  const [handoverSuccess, setHandoverSuccess] = useState<string | null>(null);
  const [chainValid, setChainValid] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    void verifyCustodyChain(custodyLogs).then((res) => {
      if (active) setChainValid(res.isValid);
    });
    return () => {
      active = false;
    };
  }, [custodyLogs]);

  const myMeds = useMemo(
    () => medicines.filter((m) => m.household_id === resident.id),
    [medicines, resident.id]
  );

  const myOrders = useMemo(
    () => orders.filter((o) => o.household_id === resident.id),
    [orders, resident.id]
  );

  const incomingOrders = useMemo(
    () =>
      myOrders.filter(
        (o) =>
          o.status === 'ASSIGNED' ||
          o.status === 'PICKED_UP' ||
          o.status === 'FALLBACK_COURIER'
      ),
    [myOrders]
  );

  const pastOrders = useMemo(
    () =>
      myOrders.filter(
        (o) => o.status === 'DELIVERED' || o.status === 'DAMAGED_REFUNDED'
      ),
    [myOrders]
  );

  const handleLinkTelehealth = async () => {
    setBusyId('telehealth');
    try {
      const res = await onLinkTelehealth(resident.id);
      const msg = res.created
        ? `Telehealth e-Rx linked: ${res.order.medicine_name} (${res.order.package_code})`
        : `Active refill already queued for ${res.order.medicine_name} (${res.order.package_code})`;
      setAlertMessage(msg);
      speakText(msg, t.speechLang);
    } finally {
      setBusyId(null);
    }
  };

  const handleIvrKey = async (key: string) => {
    if (key === '1') {
      const lowestMed = [...myMeds].sort((a, b) => a.days_left - b.days_left)[0];
      const medName = lowestMed?.medicine_name ?? 'Amlodipine 5mg';
      const res = await onRequestRefill(resident.id, medName);
      const voice = t.patient.ivrVoiceRefill(medName);
      setIvrLog(`Key 1 → ${voice} (${res.order.package_code})`);
      speakText(voice, t.speechLang);
    } else if (key === '2') {
      const latest = myOrders[0];
      const code = latest?.package_code ?? 'PKG-101';
      const statusLabel = latest ? t.statuses[latest.status] : t.statuses.REFILL_REQUESTED;
      const voice = t.patient.ivrVoiceStatus(code, statusLabel);
      setIvrLog(`Key 2 → ${voice}`);
      speakText(voice, t.speechLang);
    } else if (key === '9') {
      const voice = t.patient.ivrVoiceEmergency;
      setIvrLog(`Key 9 → ${voice}`);
      speakText(voice, t.speechLang);
      onOpenEmergency();
    } else {
      setIvrLog(`Key ${key} pressed — use 1 (Refill), 2 (Status), or 9 (911 Emergency).`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Resident Identity + Simple Chain Badge (Never raw hashes or JSON) */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{resident.head_name}</h2>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-teal-700" />
              {resident.village_name} ({resident.zone}) • {resident.phone}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              chainValid
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-rose-100 text-rose-900'
            }`}
          >
            {chainValid ? (
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-700" />
            )}
            {chainValid ? t.patient.chainVerifiedBadge : t.patient.chainAlertBadge}
          </span>
        </div>

        {/* Sub-Tabs: Tab A (Medicines) | Tab B (Incoming Deliveries) */}
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('medicines')}
            className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
              subTab === 'medicines'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.patient.tabMedicines}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('deliveries')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              subTab === 'deliveries'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{t.patient.tabDeliveries}</span>
            {incomingOrders.length > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                {incomingOrders.length}
              </span>
            )}
          </button>
        </div>
      </section>

      {subTab === 'medicines' ? (
        <>
          {/* Telehealth e-Rx Link */}
          <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-indigo-950">
                <div className="font-bold">Need an updated doctor prescription?</div>
                <div className="text-indigo-800">
                  Import a verified clinic or video-visit Rx directly into Metro Central Pharmacy.
                </div>
              </div>
              <button
                type="button"
                disabled={busyId === 'telehealth'}
                onClick={() => void handleLinkTelehealth()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-800 disabled:opacity-50"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>{t.patient.linkTelehealth}</span>
              </button>
            </div>
            {alertMessage && (
              <p className="mt-2.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-indigo-900 ring-1 ring-indigo-200">
                {alertMessage}
              </p>
            )}
          </section>

          {/* Chronic Medicines List */}
          <section className="space-y-2.5">
            {myMeds.map((med) => {
              const pct = Math.max(
                0,
                Math.min(100, Math.round((med.days_left / med.total_days) * 100))
              );
              const isLow = med.days_left / med.total_days <= 0.1;
              const activeOrder = myOrders.find(
                (o) =>
                  o.medicine_name === med.medicine_name &&
                  o.status !== 'DELIVERED' &&
                  o.status !== 'DAMAGED_REFUNDED'
              );

              return (
                <div
                  key={med.id}
                  className={`rounded-2xl border p-4 shadow-xs ${
                    isLow ? 'border-rose-300 bg-rose-50/70' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Pill className={`h-4 w-4 ${isLow ? 'text-rose-600' : 'text-teal-700'}`} />
                        <h3 className="text-sm font-bold text-slate-900">
                          {med.medicine_name}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {med.condition} • Rx: <span className="font-mono">{med.prescription_id}</span>
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isLow ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {med.days_left}/{med.total_days} {t.patient.daysLeft} ({pct}%)
                    </span>
                  </div>

                  <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isLow ? 'bg-rose-600' : pct <= 25 ? 'bg-amber-500' : 'bg-teal-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {activeOrder ? (
                      <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                        {activeOrder.package_code} • {t.statuses[activeOrder.status]}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === med.id}
                        onClick={async () => {
                          setBusyId(med.id);
                          try {
                            const res = await onRequestRefill(resident.id, med.medicine_name);
                            setAlertMessage(
                              `Refill requested for ${med.medicine_name} (${res.order.package_code}).`
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{t.patient.requestRefill}</span>
                      </button>
                    )}

                    <span className="text-[11px] font-medium text-slate-500">
                      Auto-Refill ≤ 10% Enabled
                    </span>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Feature-Phone IVR Simulator */}
          <section className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <PhoneCall className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-sm font-bold">{t.patient.ivrTitle}</h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">{t.patient.ivrSubtitle}</p>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                1-800-MEDI-911
              </span>
            </div>

            <div className="mt-3 space-y-1 rounded-xl bg-slate-800/80 p-3 text-xs">
              <div className="font-semibold text-emerald-300">{t.patient.ivrPress1}</div>
              <div className="font-semibold text-sky-300">{t.patient.ivrPress2}</div>
              <div className="font-semibold text-rose-300">{t.patient.ivrPress9}</div>
            </div>

            <div className="mx-auto mt-3 grid max-w-xs grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((digit) => {
                const isAction = digit === '1' || digit === '2' || digit === '9';
                return (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => void handleIvrKey(digit)}
                    className={`flex h-11 flex-col items-center justify-center rounded-xl font-bold transition active:scale-95 ${
                      digit === '1'
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : digit === '2'
                        ? 'bg-sky-600 text-white hover:bg-sky-500'
                        : digit === '9'
                        ? 'bg-rose-600 text-white hover:bg-rose-500'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <span className="text-sm">{digit}</span>
                    {isAction && (
                      <span className="text-[9px] font-medium uppercase tracking-wide opacity-90">
                        {digit === '1' ? 'Refill' : digit === '2' ? 'Status' : '911'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {ivrLog && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/60 p-2.5 text-xs text-emerald-200">
                <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{ivrLog}</span>
              </div>
            )}
          </section>
        </>
      ) : (
        /* Tab B: Incoming Deliveries (Receiver Hand-Over) */
        <section className="space-y-3">
          {handoverSuccess && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
              <Unlock className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{handoverSuccess}</span>
            </div>
          )}

          {incomingOrders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 shadow-xs">
              No incoming packages ready for hand-over right now.
            </div>
          ) : (
            incomingOrders.map((ord) => {
              const expectedToken = ord.qr_seal_token ?? ord.package_code;
              const scanned = scannedByOrder[ord.id] ?? null;
              const enteredOtp = otpByOrder[ord.id] ?? '';
              const errMsg = errorByOrder[ord.id];
              const photoSrc = ord.sealed_photo_url || '/sealed-pack-sample.svg';

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-teal-700" />
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                          {ord.package_code}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {ord.medicine_name}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {t.statuses[ord.status]} • {resident.village_name} ({ord.zone})
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                        <Lock className="h-3 w-3" />
                        Escrow {ord.escrow_status}: ${ord.fee_usd.toFixed(2)}
                      </span>
                      {ord.delivery_otp && (
                        <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-800">
                          {t.patient.demoHint}: {ord.delivery_otp}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Pharmacy's Uploaded Sealed Bag Photo */}
                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700">
                      <span className="inline-flex items-center gap-1.5">
                        <Camera className="h-3.5 w-3.5 text-teal-700" />
                        {t.patient.pharmacyPhotoLabel}
                      </span>
                      {ord.packed_photo_timestamp && (
                        <span className="font-mono text-[10px] text-slate-500">
                          {new Date(ord.packed_photo_timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoSrc}
                      alt={`Sealed medicine bag for ${ord.package_code}`}
                      className="h-44 w-full object-contain bg-white p-2"
                    />
                  </div>

                  {/* Key 1: QR Seal Scan */}
                  <div className="mt-3">
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Key 1 — Verify Intact QR Seal
                    </div>
                    <QrScannerPanel
                      expectedToken={expectedToken}
                      scannedToken={scanned}
                      onTokenScanned={(tok) => {
                        setScannedByOrder((prev) => ({ ...prev, [ord.id]: tok }));
                        setErrorByOrder((prev) => ({ ...prev, [ord.id]: '' }));
                      }}
                      liveScanLabel={t.patient.liveScanBtn}
                      simulateScanLabel={t.patient.simulateScanBtn}
                    />
                  </div>

                  {/* Key 2: 4-Digit OTP */}
                  <div className="mt-3">
                    <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <KeyRound className="h-3.5 w-3.5" />
                      Key 2 — {t.patient.enterOtp}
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

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                            setHandoverSuccess(
                              `${ord.package_code} verified & delivered! Escrow released ($${ord.fee_usd.toFixed(2)}) and supply reset to 30 days.`
                            );
                          }
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t.patient.verifyHandoverBtn}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === ord.id}
                      onClick={async () => {
                        setBusyId(ord.id);
                        try {
                          await onReportDamaged(ord.id);
                          setHandoverSuccess(
                            `${ord.package_code} flagged for damaged seal. Escrow ($${ord.fee_usd.toFixed(2)}) REFUNDED.`
                          );
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <AlertTriangle className="h-4 w-4" />
                      <span>{t.patient.reportDamagedBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {pastOrders.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Delivery History ({pastOrders.length})
              </h4>
              <div className="space-y-1.5">
                {pastOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold ${
                      ord.escrow_status === 'REFUNDED'
                        ? 'bg-rose-50 text-rose-900'
                        : 'bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    <span>
                      <span className="font-mono font-bold">{ord.package_code}</span> •{' '}
                      {ord.medicine_name}
                    </span>
                    <span className="rounded bg-white/80 px-2 py-0.5 text-[10px] font-extrabold">
                      {t.statuses[ord.status]} • {ord.escrow_status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
