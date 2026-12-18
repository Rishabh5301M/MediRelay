'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BellRing,
  Bus,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Clock,
  Link2Off,
  Lock,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import {
  verifyCustodyChain,
  type ChainVerificationResult,
} from '@/lib/custodyHash';
import {
  batchPackedOrdersByVillage,
  rankRoutesForVillage,
} from '@/lib/routeMatch';
import { sanitizeDisplayText } from '@/lib/sanitizeText';
import type { TranslationPack } from '@/lib/translations';
import type {
  CustodyLogRow,
  HouseholdRecord,
  OrderRecord,
  RouteRecord,
} from '@/lib/types';

export type AdminSection = 'all' | 'telemetry' | 'dispatch' | 'evidence' | 'audit';

interface AdminDispatchAuditViewProps {
  t: TranslationPack;
  activeSection?: AdminSection;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  routes: RouteRecord[];
  custodyLogs: CustodyLogRow[];
  onSimulateGlobalDay: () => Promise<
    Array<{
      residentName: string;
      medicineName: string;
      daysLeft: number;
      order: OrderRecord;
    }>
  >;
  onSimulateCarrierArrival: () => Promise<string | null>;
  onAutoAssignBestRoute: (
    batchId: string,
    villageName: string,
    orderIds: string[]
  ) => Promise<void>;
  onSimulateFallback: (batchId: string) => Promise<void>;
  onSimulateTamper: () => Promise<void>;
}

export function AdminDispatchAuditView({
  t,
  activeSection = 'all',
  households,
  orders,
  routes,
  custodyLogs,
  onSimulateGlobalDay,
  onSimulateCarrierArrival,
  onAutoAssignBestRoute,
  onSimulateFallback,
  onSimulateTamper,
}: AdminDispatchAuditViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clockNotice, setClockNotice] = useState<string | null>(null);
  const [tampering, setTampering] = useState(false);
  const [liveTime, setLiveTime] = useState<string>('');
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string } | null>(
    null
  );

  const [chainReport, setChainReport] = useState<ChainVerificationResult>({
    isValid: true,
    totalRecords: 0,
    tamperedCount: 0,
    brokenLinkCount: 0,
    blocks: [],
  });

  // Live Real-Time Clock
  useEffect(() => {
    const update = () => {
      setLiveTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    void verifyCustodyChain(custodyLogs).then((result) => {
      if (active) setChainReport(result);
    });
    return () => {
      active = false;
    };
  }, [custodyLogs]);

  const routeById = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes]
  );

  const orderById = useMemo(
    () => new Map(orders.map((o) => [o.id, o])),
    [orders]
  );

  const packedCount = useMemo(
    () => orders.filter((o) => o.status === 'PHARMACY_PACKED').length,
    [orders]
  );

  const readyBatches = useMemo(
    () => batchPackedOrdersByVillage(orders, households, 3.0),
    [households, orders]
  );

  const primaryDestination = readyBatches[0]?.villageName ?? 'Pine Valley';

  const rankedRoutes = useMemo(
    () =>
      rankRoutesForVillage(routes, primaryDestination, Math.max(1, packedCount)),
    [packedCount, primaryDestination, routes]
  );

  const activeAssignedBatches = useMemo(() => {
    const map = new Map<string, OrderRecord[]>();
    for (const o of orders) {
      if (o.status === 'ASSIGNED' || o.status === 'FALLBACK_COURIER') {
        const key = o.batch_id ?? o.package_code;
        const arr = map.get(key) ?? [];
        arr.push(o);
        map.set(key, arr);
      }
    }
    return Array.from(map.entries()).map(([batchId, batchOrders]) => ({
      batchId,
      orders: batchOrders,
      route: batchOrders[0]?.assigned_route_id
        ? routeById.get(batchOrders[0].assigned_route_id)
        : undefined,
      surgeLevel: Math.max(...batchOrders.map((o) => o.surge_level)),
      isFallbackCourier: batchOrders.some((o) => o.status === 'FALLBACK_COURIER'),
      totalFeeUsd: batchOrders.reduce((sum, o) => sum + o.fee_usd, 0),
    }));
  }, [orders, routeById]);

  const handleSimulateClock = async () => {
    setBusyId('clock');
    try {
      const triggered = await onSimulateGlobalDay();
      if (triggered.length > 0) {
        setClockNotice(
          `+1 Day advanced across all residents. Auto-refill triggered for: ${triggered
            .map((x) => `${x.residentName} (${x.medicineName} -> ${x.order.package_code})`)
            .join(', ')}.`
        );
      } else {
        setClockNotice('+1 Day advanced across all residents. No new <=10% thresholds crossed.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSimulateArrival = async () => {
    setBusyId('arrival');
    try {
      const pkg = await onSimulateCarrierArrival();
      setClockNotice(
        pkg
          ? `${pkg} marked ARRIVED! Patient screen now displays arrival alert & handover prompt.`
          : 'No PICKED_UP package in transit right now.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const topScore = rankedRoutes[0]?.score ?? 0;

  // STEM Operations Telemetry Metrics (safe against division-by-zero)
  const stemMetrics = useMemo(() => {
    const nonCancelled = orders.filter((o) => o.status !== 'CANCELLED');
    const matched = nonCancelled.filter(
      (o) =>
        o.assigned_route_id !== null ||
        o.status === 'ASSIGNED' ||
        o.status === 'PICKED_UP' ||
        o.status === 'ARRIVED' ||
        o.status === 'DELIVERED' ||
        o.status === 'DELIVERED_WITH_ISSUE' ||
        o.status === 'FALLBACK_COURIER'
    );
    const matchRate =
      nonCancelled.length > 0 ? Math.round((matched.length / nonCancelled.length) * 100) : 0;

    const dispatchedOrCompleted = orders.filter(
      (o) =>
        o.status !== 'REFILL_REQUESTED' &&
        o.status !== 'PHARMACY_PACKED' &&
        o.status !== 'CANCELLED'
    );
    const cleanDelivered = orders.filter((o) => o.status === 'DELIVERED');
    const deliverySuccessRate =
      dispatchedOrCompleted.length > 0
        ? Math.round((cleanDelivered.length / dispatchedOrCompleted.length) * 100)
        : 0;

    const completed = orders.filter(
      (o) =>
        o.status === 'DELIVERED' ||
        o.status === 'DELIVERED_WITH_ISSUE' ||
        o.status === 'DAMAGED_REFUNDED'
    );
    const issues = completed.filter(
      (o) => o.status === 'DELIVERED_WITH_ISSUE' || o.status === 'DAMAGED_REFUNDED'
    );
    const disputeRate =
      completed.length > 0 ? Math.round((issues.length / completed.length) * 100) : 0;

    const paidDelivered = orders.filter(
      (o) => o.status === 'DELIVERED' && o.escrow_status === 'RELEASED'
    );
    const avgPayout =
      paidDelivered.length > 0
        ? paidDelivered.reduce((sum, o) => sum + o.fee_usd, 0) / paidDelivered.length
        : 0;

    return { matchRate, deliverySuccessRate, disputeRate, avgPayout };
  }, [orders]);

  const ordersWithEvidence = useMemo(
    () =>
      orders.filter(
        (o) => o.rx_photo_url || o.sealed_photo_url || o.issue_photo_url
      ),
    [orders]
  );

  return (
    <div className="space-y-4">
      {/* STEM Operations Telemetry + Corridor Telemetry + Network Counters */}
      {(activeSection === 'all' || activeSection === 'telemetry') && (
      <>
      <section className="bento-dark p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#c8f547]">
            STEM Operations Telemetry
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-300">
            Live Network KPIs
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/10 p-3.5">
            <div className="text-[11px] font-semibold text-slate-300">Match Rate</div>
            <div className="mt-1 text-2xl font-black text-[#c8f547]">
              {stemMetrics.matchRate}%
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <div className="text-[11px] font-semibold text-slate-300">
              Delivery Success Rate
            </div>
            <div className="mt-1 text-2xl font-black text-emerald-300">
              {stemMetrics.deliverySuccessRate}%
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <div className="text-[11px] font-semibold text-slate-300">
              Dispute / Issue Rate
            </div>
            <div className="mt-1 text-2xl font-black text-amber-300">
              {stemMetrics.disputeRate}%
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <div className="text-[11px] font-semibold text-slate-300">
              Avg Carrier Payout
            </div>
            <div className="mt-1 text-2xl font-black text-white">
              ${stemMetrics.avgPayout.toFixed(2)}
            </div>
          </div>
        </div>
      </section>

      {/* Moved Corridor Telemetry & Network Summary Counters */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="bento-card p-5 lg:col-span-5">
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Network Overview
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/80">
              <div className="text-[11px] font-semibold text-slate-500">Residents</div>
              <div className="mt-0.5 text-xl font-black text-slate-900">
                {households.length}
              </div>
            </div>
            <div className="rounded-2xl bg-teal-50 p-3 ring-1 ring-teal-200/80">
              <div className="text-[11px] font-semibold text-teal-800">Active Trips</div>
              <div className="mt-0.5 text-xl font-black text-teal-800">
                {routes.length}
              </div>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-200/80">
              <div className="text-[11px] font-semibold text-emerald-800">Chain Log</div>
              <div className="mt-0.5 text-xl font-black text-emerald-800">
                {custodyLogs.length} {chainReport.isValid ? '\u2713' : '!'}
              </div>
            </div>
          </div>
        </section>

        <section className="bento-dark p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Activity className="h-4 w-4" />
              Corridor Telemetry
            </span>
            <span className="rounded-full bg-[#c8f547] px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950">
              LIVE NETWORK
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3">
              <div>
                <div className="text-xs font-bold">Generic Rx Savings</div>
                <div className="text-[10px] text-slate-300">Metformin &bull; $45 &rarr; $9</div>
              </div>
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] font-extrabold text-emerald-300">
                -80%
              </span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3">
              <div>
                <div className="text-xs font-bold">Blind Privacy</div>
                <div className="text-[10px] text-slate-300">Zero PHI on routes</div>
              </div>
              <Lock className="h-4 w-4 text-amber-300" />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3">
              <div>
                <div className="text-xs font-bold">Two-Key Escrow</div>
                <div className="text-[10px] text-slate-300">QR + OTP + Photo</div>
              </div>
              <CheckCircle2 className="h-4 w-4 text-[#c8f547]" />
            </div>
          </div>
        </section>
      </div>
      </>
      )}
      {/* Header + Live Real-Time Clock + Demo Fast-Forward Controls */}
      <section className="bento-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {t.admin.title}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 font-mono text-xs font-bold text-[#c8f547]">
                <Clock className="h-3.5 w-3.5" />
                <span>{liveTime || 'Live'}</span>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{t.admin.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyId === 'clock'}
              onClick={() => void handleSimulateClock()}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
            >
              <CalendarPlus className="h-4 w-4 text-[#c8f547]" />
              <span>Simulate +1 Day</span>
            </button>

            <button
              type="button"
              disabled={busyId === 'arrival'}
              onClick={() => void handleSimulateArrival()}
              className="inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
            >
              <BellRing className="h-4 w-4" />
              <span>Simulate Carrier Arrival</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[#f5f3ff] p-3 ring-1 ring-violet-100">
            <div className="text-[11px] font-bold text-violet-900/70">Top Route Score</div>
            <div className="mt-0.5 text-2xl font-black text-slate-900">
              {topScore.toFixed(1)}
            </div>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
            <div className="text-[11px] font-bold text-emerald-800">Ready Batches</div>
            <div className="mt-0.5 text-2xl font-black text-emerald-950">
              {readyBatches.length}
            </div>
          </div>
          <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-100">
            <div className="text-[11px] font-bold text-amber-800">Active Dispatch</div>
            <div className="mt-0.5 text-2xl font-black text-amber-950">
              {activeAssignedBatches.length}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900 p-3 text-white">
            <div className="text-[11px] font-bold text-slate-400">Audit Ledger</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-2xl font-black text-[#c8f547]">
              {chainReport.totalRecords}
              <span className="text-xs font-bold text-white">
                {chainReport.isValid ? '\u2713' : '!'}
              </span>
            </div>
          </div>
        </div>

        {clockNotice && (
          <p className="mt-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-900">
            {clockNotice}
          </p>
        )}
      </section>

      {/* Auto-Dispatch Route Match Engine */}
      {(activeSection === 'all' || activeSection === 'dispatch') && (
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <RouteIcon className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-extrabold text-slate-900">
            {t.admin.routeMatchTitle}
          </h3>
        </div>

        {readyBatches.length > 0 ? (
          <div className="mb-4 space-y-2.5">
            {readyBatches.map((batch) => {
              const topForVillage =
                rankRoutesForVillage(routes, batch.villageName, batch.packageCount)[0]
                  ?.route;
              const unitFee = topForVillage?.base_fee_usd ?? 3.0;
              return (
                <div
                  key={batch.batchId}
                  className="rounded-2xl border border-teal-300 bg-teal-50/70 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-teal-800">
                        {t.admin.batchReadyLabel}
                      </span>
                      <div className="text-sm font-extrabold text-slate-900">
                        {batch.batchId} &bull; {batch.villageName}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-700">
                        {batch.packageCount} package(s) &times; ${unitFee.toFixed(2)} ={' '}
                        <strong className="text-teal-900">
                          ${(batch.packageCount * unitFee).toFixed(2)} batch payout
                        </strong>{' '}
                        ({batch.orders.map((o) => o.package_code).join(', ')})
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === batch.batchId}
                      onClick={async () => {
                        setBusyId(batch.batchId);
                        try {
                          await onAutoAssignBestRoute(
                            batch.batchId,
                            batch.villageName,
                            batch.orders.map((o) => o.id)
                          );
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t.admin.autoAssignBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mb-4 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-500">
            No unpacked/unassigned batches waiting. Pack an order in Partner Pharmacy to queue a batch.
          </p>
        )}

        {/* Ranked Routes Table */}
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
          {t.admin.rankedRoutesTitle} (Target: {primaryDestination})
        </h4>
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Rank &amp; Carrier</th>
                <th className="px-3 py-2.5">Route</th>
                <th className="px-3 py-2.5">ETA</th>
                <th className="px-3 py-2.5">Rel.</th>
                <th className="px-3 py-2.5">Slots</th>
                <th className="px-3 py-2.5">Fee</th>
                <th className="px-3 py-2.5 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {rankedRoutes.map((ranked, idx) => (
                <tr
                  key={ranked.route.id}
                  className={idx === 0 ? 'bg-emerald-50/60' : undefined}
                >
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                          idx === 0
                            ? 'bg-[#c8f547] text-slate-950'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <Bus className="h-3.5 w-3.5 text-teal-700" />
                      <span>{ranked.route.carrier_name}</span>
                      {ranked.route.verified_id && (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px] text-slate-600">
                    {ranked.route.origin_location} &rarr; {ranked.route.village_name}
                  </td>
                  <td className="px-3 py-2.5 font-medium">{ranked.route.eta_hours}h</td>
                  <td className="px-3 py-2.5 font-medium">
                    {Math.round(ranked.route.reliability_score * 100)}%
                  </td>
                  <td className="px-3 py-2.5 font-medium">
                    {ranked.availableCapacity}/{ranked.route.max_capacity}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">
                    ${ranked.route.base_fee_usd.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className="rounded-full bg-slate-900 px-2.5 py-0.5 font-mono font-bold text-white">
                      {ranked.score.toFixed(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* Surge Fallback Ladder */}
      {(activeSection === 'all' || activeSection === 'dispatch') && (
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            {t.admin.activeBatchesTitle}
          </h3>
        </div>

        {activeAssignedBatches.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-500">
            No active assigned batches in dispatch.
          </p>
        ) : (
          <div className="space-y-3">
            {activeAssignedBatches.map((batch) => (
              <div
                key={batch.batchId}
                className={`rounded-2xl border p-3.5 ${
                  batch.isFallbackCourier
                    ? 'border-indigo-300 bg-indigo-50'
                    : batch.surgeLevel > 0
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-slate-900">
                        {batch.batchId}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                        {t.admin.surgeLabel}: {batch.surgeLevel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-700">
                      {batch.isFallbackCourier ? (
                        <span className="inline-flex items-center gap-1 text-indigo-800">
                          <Truck className="h-3.5 w-3.5" />
                          FALLBACK_COURIER &bull; Express Courier / Clinic Buffer Stock Activated
                        </span>
                      ) : (
                        <span>
                          Assigned Carrier:{' '}
                          <strong className="text-slate-900">
                            {batch.route?.carrier_name ?? 'Unassigned'}
                          </strong>
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Packages: {batch.orders.map((o) => o.package_code).join(', ')} &bull; Total
                      Fee: <strong>${batch.totalFeeUsd.toFixed(2)}</strong>
                    </p>
                  </div>

                  {!batch.isFallbackCourier ? (
                    <button
                      type="button"
                      disabled={busyId === batch.batchId}
                      onClick={async () => {
                        setBusyId(batch.batchId);
                        try {
                          await onSimulateFallback(batch.batchId);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{t.admin.simulateRejectBtn}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Guaranteed Delivery
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Order Photo Evidence Inspector (Rx + Sealed Bag + Issue Photos) */}
      {(activeSection === 'all' || activeSection === 'evidence') && (
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <Camera className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-extrabold text-slate-900">
            Order Photo Evidence &amp; Issue Review ({ordersWithEvidence.length})
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ordersWithEvidence.map((ord) => (
            <div
              key={ord.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-extrabold text-slate-900">
                  {ord.package_code} &bull; {ord.medicine_name}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200">
                  {t.statuses[ord.status]}
                </span>
              </div>

              {ord.issue_note && (
                <p className="mt-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-950">
                  Issue Note: {ord.issue_note}
                </p>
              )}

              {ord.handover_mode && (
                <p className="mt-1 text-[11px] font-semibold text-teal-800">
                  Handover Mode: {ord.handover_mode}
                </p>
              )}

              {/* 48h Claim Window & Auto-Purge Privacy Policy Badges */}
              {ord.status === 'DELIVERED' && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-bold text-teal-900">
                    48h Claim Window Open
                  </span>
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-800">
                    Auto-Purge Media: Scheduled in 48h (Privacy Protected)
                  </span>
                </div>
              )}

              {(ord.status === 'DELIVERED_WITH_ISSUE' ||
                ord.status === 'DAMAGED_REFUNDED') && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                    Media Frozen for Dispute Review
                  </span>
                </div>
              )}

              <div className="mt-2 flex flex-wrap gap-1.5">
                {ord.rx_photo_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        title: `${ord.package_code} \u2014 Patient Prescription (Rx)`,
                        url: ord.rx_photo_url!,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-900 hover:bg-indigo-200"
                  >
                    <Camera className="h-3 w-3" />
                    <span>View Rx Photo</span>
                  </button>
                )}
                {ord.sealed_photo_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        title: `${ord.package_code} \u2014 Pharmacy Sealed Bag Photo`,
                        url: ord.sealed_photo_url!,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-200"
                  >
                    <Camera className="h-3 w-3" />
                    <span>View Sealed Bag</span>
                  </button>
                )}
                {ord.issue_photo_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        title: `${ord.package_code} \u2014 Missing Item / Damage Photo`,
                        url: ord.issue_photo_url!,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-900 hover:bg-rose-200"
                  >
                    <Camera className="h-3 w-3" />
                    <span>View Issue Photo</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* SHA-256 Hash-Chained Custody Audit Log */}
      {(activeSection === 'all' || activeSection === 'audit') && (
      <section className="bento-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">{t.admin.auditTitle}</h3>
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
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{t.admin.simulateTamperBtn}</span>
          </button>
        </div>

        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5 ${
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
                ? t.admin.chainVerified
                : `${t.admin.chainTampered} (${chainReport.tamperedCount} tampered, ${chainReport.brokenLinkCount} broken downstream)`}
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
              chainReport.isValid
                ? 'bg-[#c8f547] text-slate-950'
                : 'bg-rose-900 text-rose-100'
            }`}
          >
            {chainReport.totalRecords} blocks
          </span>
        </div>

        <div className="mt-3 space-y-2.5">
          {chainReport.blocks.map((block) => {
            const isTampered = block.status === 'TAMPERED';
            const isBroken = block.status === 'BROKEN_DOWNSTREAM';
            const linkedOrder = orderById.get(block.log.order_id);

            return (
              <div
                key={block.log.id}
                className={`rounded-2xl border p-3.5 text-xs ${
                  isTampered
                    ? 'border-rose-500 bg-rose-50 ring-2 ring-rose-400/50'
                    : isBroken
                    ? 'border-amber-400 bg-amber-50'
                    : 'border-slate-200 bg-slate-50/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                      #{block.index + 1}
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {block.log.package_code}
                    </span>
                    <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-900">
                      {block.log.event_type}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {linkedOrder?.rx_photo_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            title: `${block.log.package_code} \u2014 Rx Photo`,
                            url: linkedOrder.rx_photo_url!,
                          })
                        }
                        className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
                      >
                        Rx Photo
                      </button>
                    )}
                    {linkedOrder?.sealed_photo_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            title: `${block.log.package_code} \u2014 Sealed Bag Photo`,
                            url: linkedOrder.sealed_photo_url!,
                          })
                        }
                        className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-50"
                      >
                        Bag Photo
                      </button>
                    )}
                    {linkedOrder?.issue_photo_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            title: `${block.log.package_code} \u2014 Issue Photo`,
                            url: linkedOrder.issue_photo_url!,
                          })
                        }
                        className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800"
                      >
                        Issue Photo
                      </button>
                    )}

                    {isTampered && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        <AlertOctagon className="h-3 w-3" />
                        {t.admin.tamperedBlockBadge}
                      </span>
                    )}
                    {isBroken && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        <Link2Off className="h-3 w-3" />
                        {t.admin.brokenLinkBadge}
                      </span>
                    )}
                    {block.status === 'VALID' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        SHA-256 VALID
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-1.5 text-[11px] text-slate-700">
                  <strong>Actor:</strong> {sanitizeDisplayText(block.log.actor_role)} &bull;{' '}
                  <span className="font-mono text-slate-500">{block.log.timestamp}</span>
                </div>

                <div className="mt-1.5 overflow-x-auto rounded-xl bg-white p-2.5 font-mono text-[10px] text-slate-700 ring-1 ring-slate-200">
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
                      ! {block.reason}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Photo Preview Lightbox Modal */}
      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-extrabold text-slate-900">
                {previewPhoto.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewPhoto.url}
              alt={previewPhoto.title}
              className="mt-3 max-h-[70vh] w-full rounded-2xl bg-slate-50 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
