'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  BellRing,
  Camera,
  CheckCircle2,
  Clock,
  EyeOff,
  KeyRound,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  PhoneCall,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { getLandmarkPin, VILLAGES } from '@/lib/routeMatch';
import { CameraCaptureModal } from './CameraCaptureModal';
import { MaskedCallModal } from './MaskedCallModal';
import { OrderChatModal } from './OrderChatModal';
import { QrScannerPanel } from './QrScannerPanel';
import type { TranslationPack } from '@/lib/translations';
import type {
  CarrierType,
  HouseholdRecord,
  OrderMessageRecord,
  OrderRecord,
  RouteRecord,
} from '@/lib/types';

export type CarrierSection = 'all' | 'wallet' | 'postTrip' | 'deliveries' | 'messages';

interface CarrierViewProps {
  t: TranslationPack;
  activeSection?: CarrierSection;
  carrierName: string;
  carrierType: CarrierType;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  routes: RouteRecord[];
  orderMessages: OrderMessageRecord[];
  onPostTrip: (params: {
    carrierName: string;
    carrierType: CarrierType;
    originLocation: string;
    destinationVillage: string;
    etaHours: number;
    maxCapacity: number;
    baseFeeUsd?: number;
  }) => Promise<{ route: RouteRecord; matchedOrderCodes: string[] }>;
  onConfirmPickup: (orderId: string, scannedToken: string) => Promise<boolean>;
  onMarkArrived: (orderId: string) => Promise<void>;
  onCompleteHandoverWithOtp: (
    orderId: string,
    scannedToken: string,
    enteredOtp: string
  ) => Promise<{ ok: boolean; reason?: string }>;
  onCompleteAlternateHandover: (
    orderId: string,
    handoverMode: 'Nominated Alternate (Approved OTP)' | 'Local Health Worker Buffer Point'
  ) => Promise<void>;
  onToggleReceiverPunctual: (orderId: string) => Promise<void>;
  onReportMissingItem: (
    orderId: string,
    issuePhotoUrl: string | null,
    issueNote: string
  ) => Promise<void>;
  onSendMessage: (params: {
    orderId: string;
    senderRole: 'patient' | 'carrier' | 'system';
    senderLabel: string;
    body: string;
  }) => Promise<void>;
  onMarkMessagesRead: (orderId: string, readerRole: 'patient' | 'carrier') => Promise<void>;
}

export function CarrierView({
  t,
  activeSection = 'all',
  carrierName,
  carrierType,
  households,
  orders,
  routes,
  orderMessages,
  onPostTrip,
  onConfirmPickup,
  onMarkArrived,
  onCompleteHandoverWithOtp,
  onCompleteAlternateHandover,
  onToggleReceiverPunctual,
  onReportMissingItem,
  onSendMessage,
  onMarkMessagesRead,
}: CarrierViewProps) {
  const [originLocation, setOriginLocation] = useState('Metro Central');
  const [destinationVillage, setDestinationVillage] = useState<string>(VILLAGES[0]);
  const [etaHours, setEtaHours] = useState(1.5);
  const [spareCapacity, setSpareCapacity] = useState(5);
  const [tripNotice, setTripNotice] = useState<string | null>(null);
  const [postingTrip, setPostingTrip] = useState(false);

  const [acceptedBatches, setAcceptedBatches] = useState<Record<string, boolean>>({});
  const [pickupScanByOrder, setPickupScanByOrder] = useState<Record<string, string>>({});
  const [deliveryScanByOrder, setDeliveryScanByOrder] = useState<Record<string, string>>({});
  const [otpByOrder, setOtpByOrder] = useState<Record<string, string>>({});
  const [errByOrder, setErrByOrder] = useState<Record<string, string>>({});
  const [issueOpenByOrder, setIssueOpenByOrder] = useState<Record<string, boolean>>({});
  const [issueNoteByOrder, setIssueNoteByOrder] = useState<Record<string, string>>({});
  const [issuePhotoByOrder, setIssuePhotoByOrder] = useState<Record<string, string>>({});
  const [issueCameraOrderId, setIssueCameraOrderId] = useState<string | null>(null);
  const [altOpenByOrder, setAltOpenByOrder] = useState<Record<string, boolean>>({});
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);
  const [callOrderId, setCallOrderId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const chatOrder = useMemo(
    () => orders.find((o) => o.id === chatOrderId) ?? null,
    [chatOrderId, orders]
  );
  const callOrder = useMemo(
    () => orders.find((o) => o.id === callOrderId) ?? null,
    [callOrderId, orders]
  );

  const carrierTrustTier = useMemo(() => {
    const completedCount = orders.filter((o) => o.status === 'DELIVERED').length;
    const activeRoute = routes.find((r) => r.carrier_name === carrierName);
    const rel = activeRoute?.reliability_score ?? 0.92;
    if (completedCount >= 3 || rel >= 0.96) {
      return 'Tier 3 Senior Corridor Partner';
    }
    if (completedCount >= 1 || rel >= 0.92) {
      return 'Tier 2 Verified Carrier — Eligible for Priority Batches';
    }
    return 'Tier 1 Verified Carrier';
  }, [carrierName, orders, routes]);

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  const routeById = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes]
  );

  // Carrier Earnings Wallet KPIs
  const wallet = useMemo(() => {
    let earned = 0;
    let inTransitPending = 0;
    for (const o of orders) {
      if (o.status === 'DELIVERED' && o.escrow_status === 'RELEASED') {
        earned += o.fee_usd;
      } else if (
        o.status === 'ASSIGNED' ||
        o.status === 'PICKED_UP' ||
        o.status === 'ARRIVED'
      ) {
        inTransitPending += o.fee_usd;
      }
    }
    return { earned, inTransitPending };
  }, [orders]);

  const carrierOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'ASSIGNED' ||
          o.status === 'PICKED_UP' ||
          o.status === 'ARRIVED' ||
          o.status === 'DELIVERED' ||
          o.status === 'DELIVERED_WITH_ISSUE'
      ),
    [orders]
  );

  const batches = useMemo(() => {
    const map = new Map<string, OrderRecord[]>();
    for (const o of carrierOrders) {
      const key = o.batch_id ?? o.package_code;
      const list = map.get(key) ?? [];
      list.push(o);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([batchId, list]) => {
      const firstHh = householdById.get(list[0].household_id);
      const assignedRoute = list[0].assigned_route_id
        ? routeById.get(list[0].assigned_route_id)
        : undefined;
      return {
        batchId,
        destination: firstHh?.village_name ?? 'Pine Valley',
        origin: assignedRoute?.origin_location ?? 'Metro Central',
        carrierLabel: assignedRoute?.carrier_name ?? carrierName,
        totalFeeUsd: list.reduce((sum, o) => sum + o.fee_usd, 0),
        orders: list,
      };
    });
  }, [carrierName, carrierOrders, householdById, routeById]);

  const handlePostTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (postingTrip) return;
    setPostingTrip(true);
    try {
      const res = await onPostTrip({
        carrierName,
        carrierType,
        originLocation,
        destinationVillage,
        etaHours,
        maxCapacity: spareCapacity,
        baseFeeUsd: 3.0,
      });
      if (res.matchedOrderCodes.length > 0) {
        setTripNotice(
          `Trip posted (${res.route.origin_location} → ${res.route.village_name})! Auto-matched ${res.matchedOrderCodes.length} package(s): ${res.matchedOrderCodes.join(', ')}.`
        );
      } else {
        setTripNotice(
          `Trip posted (${res.route.origin_location} → ${res.route.village_name}, ${res.route.max_capacity} spare slots). Dispatch will auto-match new packed packages.`
        );
      }
    } finally {
      setPostingTrip(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Carrier Earnings Wallet Card */}
      {(activeSection === 'all' || activeSection === 'wallet') && (
      <section className="bento-dark p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-[#c8f547]" />
            <h2 className="text-base font-extrabold">Carrier Earnings Wallet</h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c8f547] px-3 py-1 text-xs font-extrabold text-slate-950">
              <ShieldCheck className="h-4 w-4" />
              {carrierTrustTier}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#c8f547]">
              <BadgeCheck className="h-4 w-4" />
              {t.carrier.verifiedBadge}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-3.5">
            <div className="text-[11px] font-semibold text-slate-300">
              Total Money Earned (Released)
            </div>
            <div className="mt-1 text-2xl font-black text-[#c8f547]">
              ${wallet.earned.toFixed(2)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <div className="text-[11px] font-semibold text-slate-300">
              In-Transit Pending (Escrow)
            </div>
            <div className="mt-1 text-2xl font-black text-white">
              ${wallet.inTransitPending.toFixed(2)}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Post My Trip + Blind Privacy Protocol (FIXED CONTRAST) */}
      {(activeSection === 'all' || activeSection === 'postTrip') && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="bento-card p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
                {t.carrier.title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Signed in as <strong className="text-slate-800">{carrierName}</strong> (
                {carrierType})
              </p>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-2.5 flex items-center gap-2">
              <Navigation className="h-4 w-4 text-teal-700" />
              <h4 className="text-sm font-extrabold text-slate-900">
                {t.carrier.postTripTitle}
              </h4>
            </div>

            <form
              onSubmit={(e) => void handlePostTrip(e)}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Starting Location
                </label>
                <input
                  type="text"
                  required
                  value={originLocation}
                  onChange={(e) => setOriginLocation(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Destination
                </label>
                <select
                  value={destinationVillage}
                  onChange={(e) => setDestinationVillage(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  <option value="Pine Valley">Pine Valley (Zone 1)</option>
                  <option value="Oakridge">Oakridge (Zone 2)</option>
                  <option value="Riverbend">Riverbend (Zone 3)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Departure / ETA (Hours)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="12"
                  value={etaHours}
                  onChange={(e) => setEtaHours(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Spare Capacity (Packages)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={spareCapacity}
                  onChange={(e) => setSpareCapacity(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                />
              </div>

              <button
                type="submit"
                disabled={postingTrip}
                className="sm:col-span-2 rounded-full bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
              >
                {t.carrier.postTripBtn}
              </button>
            </form>

            {tripNotice && (
              <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
                {tripNotice}
              </p>
            )}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-[#0f172a] p-5 text-white shadow-lg lg:col-span-5">
          <div>
            <div className="flex items-center gap-2 text-[#c8f547]">
              <EyeOff className="h-5 w-5" />
              <h3 className="text-sm font-extrabold uppercase tracking-wide">
                Blind Privacy Protocol
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-200">
              {t.carrier.blindPrivacyBanner}
            </p>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-800/90 p-3.5 text-xs">
            <div className="font-bold text-[#c8f547]">How Handover Works:</div>
            <ol className="mt-1.5 list-inside list-decimal space-y-1 text-[11px] text-slate-100">
              <li>Scan QR at Pharmacy → Pickup Confirmed ✓</li>
              <li>Tap Mark Arrived at destination → alerts Receiver</li>
              <li>Enter Receiver&apos;s 4-digit OTP → Delivered &amp; Paid ✓</li>
            </ol>
          </div>
        </section>
      </div>
      )}

      {/* Messages / Pings Quick Overview when Messages section is focused */}
      {activeSection === 'messages' && (
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Active Delivery Messages &amp; Pings (Blind Privacy)
            </h3>
          </div>
          {carrierOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No active deliveries to message.</p>
          ) : (
            <div className="space-y-2">
              {carrierOrders.map((ord) => {
                const thread = orderMessages.filter((m) => m.order_id === ord.id);
                const unread = thread.filter(
                  (m) => !m.is_read && m.sender_role === 'patient'
                ).length;
                return (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {ord.package_code} • Resident • {ord.zone}
                      </div>
                      <div className="text-[11px] text-slate-500">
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

      {/* Blind-Privacy Assigned / In-Transit / Completed Batches */}
      {(activeSection === 'all' || activeSection === 'deliveries') &&
        (batches.length === 0 ? (
        <section className="bento-card p-6 text-center text-xs text-slate-500">
          No assigned batches yet. Post a trip above or assign a batch in System Dispatch.
        </section>
      ) : (
        batches.map((batch) => {
          const hasStartedAny = batch.orders.some((o) => o.status !== 'ASSIGNED');
          const isAccepted = acceptedBatches[batch.batchId] || hasStartedAny;

          return (
            <section key={batch.batchId} className="bento-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-900 px-3 py-0.5 font-mono text-xs font-bold text-white">
                      {batch.batchId}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {batch.carrierLabel}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-sm font-extrabold text-slate-900">
                    <MapPin className="h-4 w-4 text-teal-700" />
                    <span>
                      {batch.origin} → {batch.destination}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#c8f547] px-3.5 py-2 text-right text-slate-950">
                  <div className="flex items-center justify-end gap-1 text-[10px] font-extrabold uppercase">
                    <Wallet className="h-3 w-3" />
                    {t.carrier.batchEarnings}
                  </div>
                  <div className="text-lg font-black">${batch.totalFeeUsd.toFixed(2)}</div>
                </div>
              </div>

              {!isAccepted ? (
                <button
                  type="button"
                  onClick={() =>
                    setAcceptedBatches((prev) => ({ ...prev, [batch.batchId]: true }))
                  }
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800"
                >
                  <Shield className="h-4 w-4" />
                  <span>{t.carrier.acceptBatchBtn}</span>
                </button>
              ) : (
                <div className="mt-3 space-y-3">
                  {batch.orders.map((ord) => {
                    const hh = householdById.get(ord.household_id);
                    const destination = hh?.village_name ?? batch.destination;
                    const sealToken = ord.qr_seal_token ?? ord.package_code;
                    const pickupScanned = pickupScanByOrder[ord.id] ?? null;
                    const deliveryScanned = deliveryScanByOrder[ord.id] ?? null;
                    const enteredOtp = otpByOrder[ord.id] ?? '';
                    const errMsg = errByOrder[ord.id];
                    const issueOpen = issueOpenByOrder[ord.id] ?? false;
                    const unreadPings = orderMessages.filter(
                      (m) =>
                        m.order_id === ord.id &&
                        !m.is_read &&
                        m.sender_role === 'patient'
                    ).length;

                    return (
                      <div
                        key={ord.id}
                        className={`rounded-2xl border p-4 ${
                          ord.status === 'DELIVERED' || ord.status === 'DELIVERED_WITH_ISSUE'
                            ? 'border-emerald-200 bg-emerald-50/70'
                            : 'border-slate-200 bg-slate-50/80'
                        }`}
                      >
                        {/* Strictly ONLY package_code, zone, destination, batch_id, payout */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-teal-700" />
                            <span className="font-mono text-sm font-extrabold text-slate-900">
                              {ord.package_code}
                            </span>
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                              {ord.zone}
                            </span>
                          </div>
                          <span className="text-xs font-extrabold text-emerald-800">
                            Payout: ${ord.fee_usd.toFixed(2)}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-600">
                          Landmark Pin:{' '}
                          <strong className="text-slate-900">
                            {ord.landmark_pin || getLandmarkPin(destination, ord.zone)}
                          </strong>{' '}
                          • Batch: <span className="font-mono">{ord.batch_id}</span>
                        </p>

                        {/* STEP 1: ASSIGNED -> Pickup QR Scan */}
                        {ord.status === 'ASSIGNED' && (
                          <div className="mt-3 space-y-2.5">
                            <QrScannerPanel
                              expectedToken={sealToken}
                              scannedToken={pickupScanned}
                              onTokenScanned={(tok) =>
                                setPickupScanByOrder((prev) => ({ ...prev, [ord.id]: tok }))
                              }
                              liveScanLabel={t.carrier.liveScanBtn}
                              simulateScanLabel={t.carrier.simulateScanBtn}
                            />

                            <button
                              type="button"
                              disabled={pickupScanned !== sealToken || busyId === ord.id}
                              onClick={async () => {
                                if (!pickupScanned) return;
                                setBusyId(ord.id);
                                try {
                                  await onConfirmPickup(ord.id, pickupScanned);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="w-full rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                            >
                              {t.carrier.confirmPickupBtn}
                            </button>
                          </div>
                        )}

                        {/* STEP 2: PICKED_UP -> Pickup Confirmed ✓ + Mark Arrived / Call Receiver */}
                        {ord.status === 'PICKED_UP' && (
                          <div className="mt-3 space-y-2.5">
                            <div className="flex items-center gap-1.5 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-900">
                              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                              <span>Pickup Confirmed ✓</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <button
                                type="button"
                                disabled={busyId === ord.id}
                                onClick={async () => {
                                  setBusyId(ord.id);
                                  try {
                                    await onMarkArrived(ord.id);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                              >
                                <BellRing className="h-3.5 w-3.5" />
                                <span>Mark Arrived / Notify Receiver</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setCallOrderId(ord.id)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                              >
                                <PhoneCall className="h-3.5 w-3.5 text-teal-700" />
                                <span>Masked Call Relay</span>
                              </button>

                              <button
                                type="button"
                                disabled={busyId === ord.id}
                                onClick={async () => {
                                  setBusyId(ord.id);
                                  try {
                                    await onMarkArrived(ord.id);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>Simulate Arrival</span>
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => setChatOrderId(ord.id)}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                            >
                              <MessageSquare className="h-3.5 w-3.5 text-teal-700" />
                              <span>Messages / Pings</span>
                              {unreadPings > 0 && (
                                <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  {unreadPings} New Ping
                                </span>
                              )}
                            </button>
                          </div>
                        )}

                        {/* STEP 3: ARRIVED -> Carrier verifies QR Seal + Enters Receiver's 4-Digit OTP */}
                        {ord.status === 'ARRIVED' && (
                          <div className="mt-3 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#c8f547] px-3 py-2 text-xs font-extrabold text-slate-950">
                              <span className="inline-flex items-center gap-1.5">
                                <Clock className="h-4 w-4" />
                                Arrived at{' '}
                                {ord.arrived_at
                                  ? new Date(ord.arrived_at).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'Now'}{' '}
                                — Wait-Penalty Protection Active
                              </span>
                              {ord.delivery_otp && (
                                <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-900">
                                  Demo OTP: {ord.delivery_otp}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setCallOrderId(ord.id)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-100"
                              >
                                <PhoneCall className="h-3.5 w-3.5 text-teal-700" />
                                <span>Masked Call Relay</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setChatOrderId(ord.id)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-100"
                              >
                                <MessageSquare className="h-3.5 w-3.5 text-teal-700" />
                                <span>Messages / Pings</span>
                                {unreadPings > 0 && (
                                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                    {unreadPings} New Ping
                                  </span>
                                )}
                              </button>
                            </div>

                            <QrScannerPanel
                              expectedToken={sealToken}
                              scannedToken={deliveryScanned}
                              onTokenScanned={(tok) => {
                                setDeliveryScanByOrder((prev) => ({
                                  ...prev,
                                  [ord.id]: tok,
                                }));
                                setErrByOrder((prev) => ({ ...prev, [ord.id]: '' }));
                              }}
                              liveScanLabel={t.carrier.liveScanBtn}
                              simulateScanLabel={t.carrier.simulateScanBtn}
                            />

                            <div>
                              <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                <KeyRound className="h-3.5 w-3.5" />
                                Enter Receiver&apos;s 4-Digit OTP
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                value={enteredOtp}
                                onChange={(e) => {
                                  setOtpByOrder((prev) => ({
                                    ...prev,
                                    [ord.id]: e.target.value,
                                  }));
                                  setErrByOrder((prev) => ({ ...prev, [ord.id]: '' }));
                                }}
                                placeholder="4-digit OTP from Receiver"
                                className="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-slate-900 focus:border-teal-600 focus:outline-none"
                              />
                            </div>

                            {errMsg && (
                              <p className="rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800">
                                {errMsg}
                              </p>
                            )}

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <button
                                type="button"
                                disabled={busyId === ord.id}
                                onClick={async () => {
                                  setBusyId(ord.id);
                                  try {
                                    const res = await onCompleteHandoverWithOtp(
                                      ord.id,
                                      deliveryScanned ?? '',
                                      enteredOtp
                                    );
                                    if (!res.ok) {
                                      setErrByOrder((prev) => ({
                                        ...prev,
                                        [ord.id]: res.reason ?? 'Verification failed.',
                                      }));
                                    }
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-4 w-4 text-[#c8f547]" />
                                <span>Verify OTP &amp; Complete Handover</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setIssueOpenByOrder((prev) => ({
                                    ...prev,
                                    [ord.id]: !issueOpen,
                                  }))
                                }
                                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
                              >
                                <AlertCircle className="h-4 w-4" />
                                <span>Report Missing Item (Partial)</span>
                              </button>
                            </div>

                            {/* Secondary Fallback: Receiver Unavailable -> Alternate / Health Worker */}
                            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setAltOpenByOrder((prev) => ({
                                    ...prev,
                                    [ord.id]: !prev[ord.id],
                                  }))
                                }
                                className="flex w-full items-center justify-between text-left text-xs font-bold text-indigo-950"
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <UserCheck className="h-4 w-4 text-indigo-700" />
                                  Receiver Unavailable? Hand over to Nominated Alternate / Health Worker
                                </span>
                                <span className="text-[11px] underline">
                                  {altOpenByOrder[ord.id] ? 'Hide' : 'Select'}
                                </span>
                              </button>

                              {altOpenByOrder[ord.id] && (
                                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <button
                                    type="button"
                                    disabled={busyId === ord.id}
                                    onClick={async () => {
                                      setBusyId(ord.id);
                                      try {
                                        await onCompleteAlternateHandover(
                                          ord.id,
                                          'Nominated Alternate (Approved OTP)'
                                        );
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                    className="rounded-full bg-indigo-700 px-3 py-2 text-[11px] font-bold text-white hover:bg-indigo-800 disabled:opacity-50"
                                  >
                                    Nominated Alternate (Approved OTP)
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === ord.id}
                                    onClick={async () => {
                                      setBusyId(ord.id);
                                      try {
                                        await onCompleteAlternateHandover(
                                          ord.id,
                                          'Local Health Worker Buffer Point'
                                        );
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                    className="rounded-full border border-indigo-300 bg-white px-3 py-2 text-[11px] font-bold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50"
                                  >
                                    Local Health Worker Buffer Point
                                  </button>
                                </div>
                              )}
                            </div>

                            {issueOpen && (
                              <div className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5">
                                <div className="text-xs font-extrabold text-amber-950">
                                  Partial Handover — Snap Contents &amp; Note Missing Item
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
                                  placeholder="e.g., 1 strip missing from pack"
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
                                        ? 'Retake Photo'
                                        : 'Open Camera'}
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
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                    className="rounded-full bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
                                  >
                                    Complete Partial Handover
                                  </button>
                                </div>
                                {issuePhotoByOrder[ord.id] && (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={issuePhotoByOrder[ord.id]}
                                    alt="Missing item proof"
                                    className="h-24 w-32 rounded-xl border border-amber-300 object-cover"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* STEP 4: DELIVERED / DELIVERED_WITH_ISSUE */}
                        {ord.status === 'DELIVERED' && (
                          <div className="mt-2.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-extrabold text-emerald-900">
                              <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                                Delivered &amp; Paid ✓
                                {ord.handover_mode && (
                                  <span className="font-semibold text-emerald-800">
                                    ({ord.handover_mode})
                                  </span>
                                )}
                              </span>
                              <span>+${ord.fee_usd.toFixed(2)} Released</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => void onToggleReceiverPunctual(ord.id)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                                ord.receiver_punctual
                                  ? 'bg-[#c8f547] text-slate-950'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>
                                {ord.receiver_punctual
                                  ? 'Tagged: Receiver Punctual / Responsive ✓'
                                  : 'Tag Receiver: Punctual / Responsive'}
                              </span>
                            </button>
                          </div>
                        )}

                        {ord.status === 'DELIVERED_WITH_ISSUE' && (
                          <div className="mt-2.5 flex items-center justify-between rounded-xl bg-amber-100 px-3 py-2 text-xs font-extrabold text-amber-950">
                            <span>Partial Handover Logged • Admin Refund Review</span>
                            <span>Escrow {ord.escrow_status}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })))}

      <CameraCaptureModal
        isOpen={issueCameraOrderId !== null}
        title="Snap Contents Photo for Missing Item"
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
        viewerRole="carrier"
        viewerLabel={carrierName}
        messages={orderMessages}
        onClose={() => setChatOrderId(null)}
        onSend={async (body) => {
          if (!chatOrder) return;
          await onSendMessage({
            orderId: chatOrder.id,
            senderRole: 'carrier',
            senderLabel: carrierName,
            body,
          });
        }}
        onMarkRead={async () => {
          if (!chatOrder) return;
          await onMarkMessagesRead(chatOrder.id, 'carrier');
        }}
      />

      <MaskedCallModal
        key={callOrder?.id ?? 'closed'}
        isOpen={callOrder !== null}
        order={callOrder}
        recipientLabel={callOrder ? `Resident • ${callOrder.zone}` : 'Resident'}
        onClose={() => setCallOrderId(null)}
        onSendQuickMessageInstead={async () => {
          if (!callOrder) return;
          const targetId = callOrder.id;
          setCallOrderId(null);
          await onSendMessage({
            orderId: targetId,
            senderRole: 'system',
            senderLabel: 'MediRelay Relay',
            body: `${carrierName} switched from masked call to live order chat.`,
          });
          setChatOrderId(targetId);
        }}
      />
    </div>
  );
}
