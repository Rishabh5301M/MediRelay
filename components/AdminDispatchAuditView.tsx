'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bus,
  CalendarPlus,
  CheckCircle2,
  Link2Off,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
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
import type { TranslationPack } from '@/lib/translations';
import type {
  CustodyLogRow,
  HouseholdRecord,
  OrderRecord,
  RouteRecord,
} from '@/lib/types';

interface AdminDispatchAuditViewProps {
  t: TranslationPack;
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
  households,
  orders,
  routes,
  custodyLogs,
  onSimulateGlobalDay,
  onAutoAssignBestRoute,
  onSimulateFallback,
  onSimulateTamper,
}: AdminDispatchAuditViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clockNotice, setClockNotice] = useState<string | null>(null);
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

  const routeById = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes]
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
            .map((x) => `${x.residentName} (${x.medicineName} → ${x.order.package_code})`)
            .join(', ')}.`
        );
      } else {
        setClockNotice('+1 Day advanced across all residents. No new <=10% thresholds crossed.');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Global Demo Clock */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.admin.title}</h2>
            <p className="text-xs text-slate-500">{t.admin.subtitle}</p>
          </div>

          <button
            type="button"
            disabled={busyId === 'clock'}
            onClick={() => void handleSimulateClock()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-800 disabled:opacity-50"
          >
            <CalendarPlus className="h-4 w-4" />
            <span>{t.simulateClock}</span>
          </button>
        </div>

        {clockNotice && (
          <p className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
            {clockNotice}
          </p>
        )}
      </section>

      {/* Auto-Dispatch Route Match Engine */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <RouteIcon className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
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
                  className="rounded-xl border border-teal-300 bg-teal-50 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-teal-800">
                        {t.admin.batchReadyLabel}
                      </span>
                      <div className="text-sm font-extrabold text-slate-900">
                        {batch.batchId} • {batch.villageName}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-700">
                        {batch.packageCount} package(s) × ${unitFee.toFixed(2)} ={' '}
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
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
          <p className="mb-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No unpacked/unassigned batches waiting. Pack an order in Partner Pharmacy to queue a batch.
          </p>
        )}

        {/* Ranked Routes Table */}
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
          {t.admin.rankedRoutesTitle} (Target: {primaryDestination})
        </h4>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Rank & Carrier</th>
                <th className="px-3 py-2">Route</th>
                <th className="px-3 py-2">ETA</th>
                <th className="px-3 py-2">Rel.</th>
                <th className="px-3 py-2">Slots</th>
                <th className="px-3 py-2">Fee</th>
                <th className="px-3 py-2 text-right">Score</th>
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
                            ? 'bg-emerald-600 text-white'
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
                    {ranked.route.origin_location} → {ranked.route.village_name}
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
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono font-bold text-white">
                      {ranked.score.toFixed(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Surge Fallback Ladder */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {t.admin.activeBatchesTitle}
          </h3>
        </div>

        {activeAssignedBatches.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No active assigned batches in dispatch.
          </p>
        ) : (
          <div className="space-y-3">
            {activeAssignedBatches.map((batch) => (
              <div
                key={batch.batchId}
                className={`rounded-xl border p-3 ${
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
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                        {t.admin.surgeLabel}: {batch.surgeLevel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-700">
                      {batch.isFallbackCourier ? (
                        <span className="inline-flex items-center gap-1 text-indigo-800">
                          <Truck className="h-3.5 w-3.5" />
                          FALLBACK_COURIER • Express Courier / Clinic Buffer Stock Activated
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
                      Packages: {batch.orders.map((o) => o.package_code).join(', ')} • Total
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{t.admin.simulateRejectBtn}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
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

      {/* SHA-256 Hash-Chained Custody Audit Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">{t.admin.auditTitle}</h3>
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
            <span>{t.admin.simulateTamperBtn}</span>
          </button>
        </div>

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
                ? t.admin.chainVerified
                : `${t.admin.chainTampered} (${chainReport.tamperedCount} tampered, ${chainReport.brokenLinkCount} broken downstream)`}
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
                      {t.admin.tamperedBlockBadge}
                    </span>
                  )}
                  {isBroken && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      <Link2Off className="h-3 w-3" />
                      {t.admin.brokenLinkBadge}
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
