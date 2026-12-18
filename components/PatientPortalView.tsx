'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Camera,
  Clock,
  FileCheck2,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  PhoneCall,
  Pill,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Star,
  Volume2,
  XCircle,
} from 'lucide-react';
import { verifyCustodyChain } from '@/lib/custodyHash';
import { CameraCaptureModal } from './CameraCaptureModal';
import { MaskedCallModal } from './MaskedCallModal';
import { OrderChatModal } from './OrderChatModal';
import { speakText, type TranslationPack } from '@/lib/translations';
import type {
  CustodyLogRow,
  HouseholdMedicineRecord,
  HouseholdRecord,
  OrderMessageRecord,
  OrderRecord,
  RouteRecord,
} from '@/lib/types';

export type PatientSection = 'medicines' | 'deliveries' | 'messages' | 'history';

interface PatientPortalViewProps {
  t: TranslationPack;
  activeSection?: PatientSection;
  onSectionChange?: (sec: PatientSection) => void;
  resident: HouseholdRecord;
  medicines: HouseholdMedicineRecord[];
  orders: OrderRecord[];
  routes: RouteRecord[];
  custodyLogs: CustodyLogRow[];
  orderMessages: OrderMessageRecord[];
  onRequestRefill: (
    householdId: string,
    medicineName: string,
    rxPhotoUrl?: string | null
  ) => Promise<{ created: boolean; order: OrderRecord }>;
  onLinkTelehealth: (
    householdId: string,
    rxPhotoUrl?: string | null
  ) => Promise<{ created: boolean; order: OrderRecord }>;
  onReportMissingItem: (
    orderId: string,
    issuePhotoUrl: string | null,
    issueNote: string
  ) => Promise<void>;
  onReportDamaged: (orderId: string) => Promise<void>;
  onRateCarrier: (orderId: string, stars: number) => Promise<void>;
  onSendMessage: (params: {
    orderId: string;
    senderRole: 'patient' | 'carrier' | 'system';
    senderLabel: string;
    body: string;
  }) => Promise<void>;
  onMarkMessagesRead: (orderId: string, readerRole: 'patient' | 'carrier') => Promise<void>;
  onOpenEmergency: () => void;
}

export function PatientPortalView({
  t,
  activeSection,
  onSectionChange,
  resident,
  medicines,
  orders,
  routes,
  custodyLogs,
  orderMessages,
  onRequestRefill,
  onLinkTelehealth,
  onReportMissingItem,
  onReportDamaged,
  onRateCarrier,
  onSendMessage,
  onMarkMessagesRead,
  onOpenEmergency,
}: PatientPortalViewProps) {
  const [localSubTab, setLocalSubTab] = useState<PatientSection>('medicines');
  const currentTab = activeSection ?? localSubTab;
  const setTab = (next: PatientSection) => {
    setLocalSubTab(next);
    onSectionChange?.(next);
  };

  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [ivrLog, setIvrLog] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [chainValid, setChainValid] = useState<boolean>(true);

  // Optional Rx photo upload state
  const [rxCameraOpen, setRxCameraOpen] = useState(false);
  const [rxPhotoUrl, setRxPhotoUrl] = useState<string | null>(null);

  // Live messaging, masked call & partial missing item flow
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);
  const [callOrderId, setCallOrderId] = useState<string | null>(null);
  const [issueOpenByOrder, setIssueOpenByOrder] = useState<Record<string, boolean>>({});
  const [issueNoteByOrder, setIssueNoteByOrder] = useState<Record<string, string>>({});
  const [issuePhotoByOrder, setIssuePhotoByOrder] = useState<Record<string, string>>({});
  const [issueCameraOrderId, setIssueCameraOrderId] = useState<string | null>(null);
  const [handoverFeedback, setHandoverFeedback] = useState<string | null>(null);

  const chatOrder = useMemo(
    () => orders.find((o) => o.id === chatOrderId) ?? null,
    [chatOrderId, orders]
  );
  const callOrder = useMemo(
    () => orders.find((o) => o.id === callOrderId) ?? null,
    [callOrderId, orders]
  );

  useEffect(() => {
    let active = true;
    void verifyCustodyChain(custodyLogs).then((res) => {
      if (active) setChainValid(res.isValid);
    });
    return () => {
      active = false;
    };
  }, [custodyLogs]);

  const routeById = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes]
  );

  const myMeds = useMemo(
    () => medicines.filter((m) => m.household_id === resident.id),
    [medicines, resident.id]
  );

  const myOrders = useMemo(
    () => orders.filter((o) => o.household_id === resident.id),
    [orders, resident.id]
  );

  const cancelledOrders = useMemo(
    () => myOrders.filter((o) => o.status === 'CANCELLED'),
    [myOrders]
  );

  const incomingOrders = useMemo(
    () =>
      myOrders.filter(
        (o) =>
          o.status === 'ASSIGNED' ||
          o.status === 'PICKED_UP' ||
          o.status === 'ARRIVED' ||
          o.status === 'FALLBACK_COURIER'
      ),
    [myOrders]
  );

  const pastOrders = useMemo(
    () =>
      myOrders.filter(
        (o) =>
          o.status === 'DELIVERED' ||
          o.status === 'DELIVERED_WITH_ISSUE' ||
          o.status === 'DAMAGED_REFUNDED' ||
          o.status === 'CANCELLED'
      ),
    [myOrders]
  );

  const lowestDays = useMemo(() => {
    if (myMeds.length === 0) return 30;
    return Math.min(...myMeds.map((m) => m.days_left));
  }, [myMeds]);

  const handleLinkTelehealth = async () => {
    setBusyId('telehealth');
    try {
      const res = await onLinkTelehealth(resident.id, rxPhotoUrl);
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
      const res = await onRequestRefill(resident.id, medName, rxPhotoUrl);
      const voice = t.patient.ivrVoiceRefill(medName);
      setIvrLog(`Key 1 -> ${voice} (${res.order.package_code})`);
      speakText(voice, t.speechLang);
    } else if (key === '2') {
      const latest = myOrders[0];
      const code = latest?.package_code ?? 'PKG-101';
      const statusLabel = latest ? t.statuses[latest.status] : t.statuses.REFILL_REQUESTED;
      const voice = t.patient.ivrVoiceStatus(code, statusLabel);
      setIvrLog(`Key 2 -> ${voice}`);
      speakText(voice, t.speechLang);
    } else if (key === '9') {
      const voice = t.patient.ivrVoiceEmergency;
      setIvrLog(`Key 9 -> ${voice}`);
      speakText(voice, t.speechLang);
      onOpenEmergency();
    } else {
      setIvrLog(`Key ${key} pressed \u2014 use 1 (Refill), 2 (Status), or 9 (911 Emergency).`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Cancelled / Rejected Rx Alerts */}
      {cancelledOrders.length > 0 && (
        <section className="space-y-2">
          {cancelledOrders.map((ord) => (
            <div
              key={ord.id}
              className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-950 shadow-xs"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <div className="font-extrabold">
                  Order {ord.package_code} ({ord.medicine_name}) Rejected by Pharmacy
                </div>
                <div className="mt-0.5 text-rose-800">
                  Reason: <strong>{ord.rejection_reason ?? 'Invalid Prescription'}</strong> &bull;
                  Escrow refunded. Please upload a valid Rx and request again.
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Health Overview Header + Bento KPI Row */}
      <section className="bento-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Patient Health Overview
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-teal-700" />
              {resident.head_name} &bull; {resident.village_name} ({resident.zone}) &bull; {resident.phone}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
              chainValid
                ? 'bg-[#c8f547] text-slate-950'
                : 'bg-rose-100 text-rose-900'
            }`}
          >
            {chainValid ? (
              <ShieldCheck className="h-4 w-4 text-slate-950" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-700" />
            )}
            {chainValid ? t.patient.chainVerifiedBadge : t.patient.chainAlertBadge}
          </span>
        </div>

        {/* Bento Metric Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[#f5f3ff] p-3.5 ring-1 ring-violet-100">
            <div className="text-[11px] font-bold text-violet-900/70">Active Prescriptions</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{myMeds.length}</span>
              <span className="rounded-full bg-violet-200 px-2 py-0.5 text-[10px] font-bold text-violet-900">
                30-day cycle
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#ecfdf5] p-3.5 ring-1 ring-emerald-100">
            <div className="text-[11px] font-bold text-emerald-900/70">Lowest Supply</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{lowestDays}d</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  lowestDays <= 3
                    ? 'bg-rose-200 text-rose-900'
                    : 'bg-emerald-200 text-emerald-900'
                }`}
              >
                {lowestDays <= 3 ? 'Refill Due' : 'On Track'}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
            <div className="text-[11px] font-bold text-slate-500">Incoming Packages</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {incomingOrders.length}
              </span>
              <span className="rounded-full bg-[#c8f547] px-2 py-0.5 text-[10px] font-bold text-slate-950">
                Escrow Held
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
            <div className="text-[11px] font-bold text-slate-500">History</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {pastOrders.length}
              </span>
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                Orders
              </span>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setTab('medicines')}
            className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
              currentTab === 'medicines'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Medicines
          </button>
          <button
            type="button"
            onClick={() => setTab('deliveries')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              currentTab === 'deliveries'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Incoming Deliveries</span>
            {incomingOrders.length > 0 && (
              <span className="rounded-full bg-[#c8f547] px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                {incomingOrders.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('messages')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              currentTab === 'messages'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Messages</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              currentTab === 'history'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Order History</span>
            {pastOrders.length > 0 && (
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-800">
                {pastOrders.length}
              </span>
            )}
          </button>
        </div>
      </section>

      {currentTab === 'medicines' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Column: Rx Photo + Telehealth + Medicines Bento Stack */}
          <div className="space-y-4 lg:col-span-7">
            {/* Snap / Upload Rx + Link Telehealth */}
            <section className="bento-card border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-violet-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-indigo-950">
                  <div className="font-extrabold">Prescription (Rx) &amp; Telehealth</div>
                  <div className="text-indigo-800">
                    Snap your paper Rx for pharmacy verification or import Telehealth e-Rx.
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRxCameraOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-teal-300 bg-white px-3.5 py-2 text-xs font-bold text-teal-900 shadow-2xs transition hover:bg-teal-50"
                  >
                    <Camera className="h-3.5 w-3.5 text-teal-700" />
                    <span>{rxPhotoUrl ? 'Retake Rx Photo' : 'Snap / Upload Rx'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === 'telehealth'}
                    onClick={() => void handleLinkTelehealth()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-800 disabled:opacity-50"
                  >
                    <FileCheck2 className="h-4 w-4" />
                    <span>{t.patient.linkTelehealth}</span>
                  </button>
                </div>
              </div>

              {rxPhotoUrl && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white p-2.5">
                  <div className="flex items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={rxPhotoUrl}
                      alt="Uploaded prescription preview"
                      className="h-12 w-16 rounded-lg border border-slate-200 object-cover"
                    />
                    <span className="text-xs font-bold text-emerald-800">
                      Rx photo attached &mdash; will be sent with your next refill request.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRxPhotoUrl(null)}
                    className="rounded-full px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100"
                  >
                    Clear
                  </button>
                </div>
              )}

              {alertMessage && (
                <p className="mt-2.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-semibold text-indigo-900 ring-1 ring-indigo-200">
                  {alertMessage}
                </p>
              )}
            </section>

            <section className="space-y-3">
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
                    o.status !== 'DELIVERED_WITH_ISSUE' &&
                    o.status !== 'DAMAGED_REFUNDED' &&
                    o.status !== 'CANCELLED'
                );

                return (
                  <div
                    key={med.id}
                    className={`bento-card p-4 ${
                      isLow ? 'border-rose-300 bg-rose-50/40' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                            isLow
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-violet-100 text-violet-700'
                          }`}
                        >
                          <Pill className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900">
                            {med.medicine_name}
                          </h3>
                          <p className="text-[11px] font-medium text-slate-500">
                            {med.condition} &bull; Rx:{' '}
                            <span className="font-mono">{med.prescription_id}</span>
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                          isLow
                            ? 'bg-rose-600 text-white'
                            : 'bg-[#c8f547] text-slate-950'
                        }`}
                      >
                        {med.days_left}/{med.total_days} {t.patient.daysLeft} ({pct}%)
                      </span>
                    </div>

                    <div className="mt-3.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isLow
                            ? 'bg-rose-600'
                            : pct <= 25
                            ? 'bg-amber-500'
                            : 'bg-violet-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      {activeOrder ? (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                          {activeOrder.package_code} &bull; {t.statuses[activeOrder.status]}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === med.id}
                          onClick={async () => {
                            setBusyId(med.id);
                            try {
                              const res = await onRequestRefill(
                                resident.id,
                                med.medicine_name,
                                rxPhotoUrl
                              );
                              setAlertMessage(
                                `Refill requested for ${med.medicine_name} (${res.order.package_code}).`
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>{t.patient.requestRefill}</span>
                        </button>
                      )}

                      <span className="text-[11px] font-semibold text-slate-500">
                        Auto-Refill &le; 10% Enabled
                      </span>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>

          {/* Right Column: Dark Obsidian Bento Card for IVR Simulator */}
          <div className="lg:col-span-5">
            <section className="bento-dark p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <PhoneCall className="h-4 w-4 text-[#c8f547]" />
                    <h3 className="text-sm font-extrabold">{t.patient.ivrTitle}</h3>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{t.patient.ivrSubtitle}</p>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#c8f547]">
                  1-800-MEDI-911
                </span>
              </div>

              <div className="mt-3 space-y-1.5 rounded-2xl bg-white/5 p-3 text-xs">
                <div className="font-semibold text-[#c8f547]">{t.patient.ivrPress1}</div>
                <div className="font-semibold text-violet-300">{t.patient.ivrPress2}</div>
                <div className="font-semibold text-rose-300">{t.patient.ivrPress9}</div>
              </div>

              <div className="mx-auto mt-4 grid max-w-xs grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map(
                  (digit) => {
                    const isAction = digit === '1' || digit === '2' || digit === '9';
                    return (
                      <button
                        key={digit}
                        type="button"
                        onClick={() => void handleIvrKey(digit)}
                        className={`flex h-11 flex-col items-center justify-center rounded-2xl font-bold transition active:scale-95 ${
                          digit === '1'
                            ? 'bg-[#c8f547] text-slate-950 hover:brightness-95'
                            : digit === '2'
                            ? 'bg-violet-400 text-slate-950 hover:bg-violet-300'
                            : digit === '9'
                            ? 'bg-rose-600 text-white hover:bg-rose-500'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        <span className="text-sm">{digit}</span>
                        {isAction && (
                          <span className="text-[9px] font-extrabold uppercase tracking-wide">
                            {digit === '1' ? 'Refill' : digit === '2' ? 'Status' : '911'}
                          </span>
                        )}
                      </button>
                    );
                  }
                )}
              </div>

              {ivrLog && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl bg-white/10 p-3 text-xs text-emerald-200">
                  <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c8f547]" />
                  <span>{ivrLog}</span>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {(currentTab === 'deliveries' || currentTab === 'history') && (
        /* Tab B: Incoming Deliveries & Order History */
        <section className="space-y-3">
          {handoverFeedback && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-bold text-amber-950">
              {handoverFeedback}
            </div>
          )}

          {currentTab === 'deliveries' &&
            (incomingOrders.length === 0 ? (
            <div className="bento-card p-8 text-center text-xs text-slate-500">
              No incoming packages in transit right now.
            </div>
          ) : (
            incomingOrders.map((ord) => {
              const assignedRoute = ord.assigned_route_id
                ? routeById.get(ord.assigned_route_id)
                : undefined;
              const etaHours = assignedRoute?.eta_hours ?? 1.5;
              const photoSrc = ord.sealed_photo_url || '/sealed-pack-sample.svg';
              const isArrived = ord.status === 'ARRIVED';
              const issueOpen = issueOpenByOrder[ord.id] ?? false;

              return (
                <div key={ord.id} className="bento-card p-5">
                  {/* Flashing Arrival Banner */}
                  {isArrived && (
                    <div className="mb-3 flex items-center gap-2.5 rounded-2xl border border-emerald-400 bg-[#c8f547] px-4 py-3 text-xs font-extrabold text-slate-950 shadow-xs">
                      <Bell className="h-4 w-4 shrink-0 animate-bounce" />
                      <span>
                        Carrier has arrived! Come out to inspect your sealed bag &amp; share your
                        4-digit OTP below.
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-teal-700" />
                        <span className="rounded-full bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                          {ord.package_code}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">
                          {ord.medicine_name}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <Clock className="h-3.5 w-3.5 text-teal-700" />
                        {isArrived
                          ? 'Arrived at drop-off point'
                          : `${t.statuses[ord.status]} \u2014 ETA ~${etaHours} hrs`}
                        {assignedRoute && (
                          <span className="text-slate-400">
                            &bull; {assignedRoute.carrier_name}
                          </span>
                        )}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <Lock className="h-3 w-3" />
                      Escrow {ord.escrow_status}: ${ord.fee_usd.toFixed(2)}
                    </span>
                  </div>

                  {/* Pharmacy's Uploaded Sealed Bag Photo */}
                  <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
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
                      className="h-44 w-full bg-white object-contain p-2"
                    />
                  </div>

                  {/* Receiver's 4-Digit Handover OTP Display */}
                  <div className="mt-3 rounded-2xl bg-[#14171a] p-4 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#c8f547]">
                          <KeyRound className="h-4 w-4" />
                          <span>Your 4-Digit Handover OTP</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-300">
                          Share this OTP with your carrier ONLY after checking the sealed bag.
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white px-4 py-2 font-mono text-xl font-black tracking-widest text-slate-950">
                        {ord.delivery_otp ?? '----'}
                      </div>
                    </div>
                  </div>

                  {/* Ping Carrier + Masked Call + Issue Reporting */}
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={async () => {
                        await onSendMessage({
                          orderId: ord.id,
                          senderRole: 'patient',
                          senderLabel: `${resident.head_name} (${ord.zone})`,
                          body: `Ping for ${ord.package_code}: Checking delivery arrival status.`,
                        });
                        setChatOrderId(ord.id);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-[#c8f547]" />
                      <span>Contact / Ping Carrier</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCallOrderId(ord.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <PhoneCall className="h-3.5 w-3.5 text-teal-700" />
                      <span>Masked Call Relay</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setIssueOpenByOrder((prev) => ({
                          ...prev,
                          [ord.id]: !issueOpen,
                        }))
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
                    >
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Report Missing Item</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === ord.id}
                      onClick={async () => {
                        setBusyId(ord.id);
                        try {
                          await onReportDamaged(ord.id);
                          setHandoverFeedback(
                            `${ord.package_code} flagged for damaged seal. Escrow ($${ord.fee_usd.toFixed(2)}) REFUNDED.`
                          );
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Damaged Seal (Refund)</span>
                    </button>
                  </div>

                  {issueOpen && (
                    <div className="mt-3 space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50/70 p-3.5">
                      <div className="text-xs font-extrabold text-amber-950">
                        Partial Handover &mdash; Report Missing Item
                      </div>
                      <input
                        type="text"
                        value={issueNoteByOrder[ord.id] ?? ''}
                        onChange={(e) =>
                          setIssueNoteByOrder((prev) => ({
                            ...prev,
                            [ord.id]: e.target.value,
                          }))
                        }
                        placeholder="Describe missing item (e.g., 1 strip missing)"
                        className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIssueCameraOrderId(ord.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-950"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <span>
                            {issuePhotoByOrder[ord.id]
                              ? 'Retake Contents Photo'
                              : 'Snap Contents Photo'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === ord.id}
                          onClick={async () => {
                            setBusyId(ord.id);
                            try {
                              await onReportMissingItem(
                                ord.id,
                                issuePhotoByOrder[ord.id] ?? null,
                                issueNoteByOrder[ord.id] ?? '1 strip missing'
                              );
                              setHandoverFeedback(
                                `${ord.package_code} marked DELIVERED_WITH_ISSUE for Admin/Pharmacy partial refund review.`
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="rounded-full bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
                        >
                          Submit Partial Handover
                        </button>
                      </div>
                      {issuePhotoByOrder[ord.id] && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={issuePhotoByOrder[ord.id]}
                          alt="Missing item evidence"
                          className="h-24 w-32 rounded-xl border border-amber-300 object-cover"
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })))}

          {pastOrders.length > 0 && (
            <div className="bento-card p-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Delivery History ({pastOrders.length})
              </h4>
              <div className="space-y-2.5">
                {pastOrders.map((ord) => {
                  const isCleanDelivered = ord.status === 'DELIVERED';
                  const isDispute =
                    ord.status === 'DELIVERED_WITH_ISSUE' ||
                    ord.status === 'DAMAGED_REFUNDED';
                  const canRate =
                    ord.status === 'DELIVERED' || ord.status === 'DELIVERED_WITH_ISSUE';

                  return (
                    <div
                      key={ord.id}
                      className={`space-y-2 rounded-2xl p-3.5 text-xs ${
                        ord.status === 'CANCELLED' || ord.escrow_status === 'REFUNDED'
                          ? 'bg-rose-50 text-rose-900'
                          : ord.status === 'DELIVERED_WITH_ISSUE'
                          ? 'bg-amber-50 text-amber-900'
                          : 'bg-emerald-50 text-emerald-900'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                        <span>
                          <span className="font-mono font-bold">{ord.package_code}</span> &bull;{' '}
                          {ord.medicine_name}
                          {ord.rejection_reason && (
                            <span className="ml-1 text-[11px] font-normal">
                              ({ord.rejection_reason})
                            </span>
                          )}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold">
                          {t.statuses[ord.status]} &bull; {ord.escrow_status}
                        </span>
                      </div>

                      {/* 48h Claim Window & Auto-Purge Privacy Policy Badges */}
                      {isCleanDelivered && (
                        <div className="flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-teal-900 ring-1 ring-teal-200">
                            48h Claim Window Open
                          </span>
                          <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200">
                            Auto-Purge Media: Scheduled in 48h (Privacy Protected)
                          </span>
                        </div>
                      )}

                      {isDispute && (
                        <div className="flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                            Media Frozen for Dispute Review
                          </span>
                        </div>
                      )}

                      {/* Post-Delivery Rate Your Carrier Widget */}
                      {canRate && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2">
                          <span className="text-[11px] font-bold text-slate-700">
                            {ord.carrier_rating ? 'Carrier Rating Locked:' : 'Rate Your Carrier:'}
                          </span>
                          {ord.carrier_rating ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                              Rated &#9733; {ord.carrier_rating}/5
                            </span>
                          ) : (
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => void onRateCarrier(ord.id, star)}
                                  aria-label={`Rate ${star} stars`}
                                  className="rounded-md p-1 text-amber-500 transition hover:bg-amber-100"
                                >
                                  <Star className="h-4 w-4 fill-amber-400" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {currentTab === 'messages' && (
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Live Order Messages
            </h3>
          </div>
          {myOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No orders available for messaging yet.</p>
          ) : (
            <div className="space-y-2">
              {myOrders.map((ord) => {
                const thread = orderMessages.filter((m) => m.order_id === ord.id);
                const unread = thread.filter(
                  (m) => !m.is_read && m.sender_role === 'carrier'
                ).length;
                const carrier = ord.assigned_route_id
                  ? routeById.get(ord.assigned_route_id)?.carrier_name
                  : 'Assigned Carrier';

                return (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {ord.package_code} &bull; {ord.medicine_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {carrier} &bull;{' '}
                        {thread.length > 0
                          ? `Latest: "${thread[thread.length - 1].body}"`
                          : 'No messages yet'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChatOrderId(ord.id)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-[#c8f547]" />
                      <span>Open Chat</span>
                      {unread > 0 && (
                        <span className="rounded-full bg-[#c8f547] px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                          {unread} New
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <CameraCaptureModal
        isOpen={rxCameraOpen}
        title="Snap / Upload Prescription (Rx)"
        onClose={() => setRxCameraOpen(false)}
        onCapture={(dataUrl) => setRxPhotoUrl(dataUrl)}
      />

      <CameraCaptureModal
        isOpen={issueCameraOrderId !== null}
        title="Snap Missing Item / Contents Photo"
        onClose={() => setIssueCameraOrderId(null)}
        onCapture={(dataUrl) => {
          if (issueCameraOrderId) {
            setIssuePhotoByOrder((prev) => ({
              ...prev,
              [issueCameraOrderId]: dataUrl,
            }));
          }
        }}
      />

      <OrderChatModal
        isOpen={chatOrder !== null}
        order={chatOrder}
        viewerRole="patient"
        viewerLabel={`${resident.head_name} (${resident.zone})`}
        messages={orderMessages}
        onClose={() => setChatOrderId(null)}
        onSend={async (body) => {
          if (!chatOrder) return;
          await onSendMessage({
            orderId: chatOrder.id,
            senderRole: 'patient',
            senderLabel: `${resident.head_name} (${resident.zone})`,
            body,
          });
        }}
        onMarkRead={async () => {
          if (!chatOrder) return;
          await onMarkMessagesRead(chatOrder.id, 'patient');
        }}
      />

      <MaskedCallModal
        key={callOrder?.id ?? 'closed'}
        isOpen={callOrder !== null}
        order={callOrder}
        recipientLabel={
          callOrder?.assigned_route_id
            ? routeById.get(callOrder.assigned_route_id)?.carrier_name ?? 'Assigned Carrier'
            : 'Assigned Carrier'
        }
        onClose={() => setCallOrderId(null)}
        onSendQuickMessageInstead={async () => {
          if (!callOrder) return;
          const targetId = callOrder.id;
          setCallOrderId(null);
          await onSendMessage({
            orderId: targetId,
            senderRole: 'system',
            senderLabel: 'MediRelay Relay',
            body: `Resident (${callOrder.zone}) switched from masked call to live order chat.`,
          });
          setChatOrderId(targetId);
        }}
      />
    </div>
  );
}
