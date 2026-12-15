'use client';

import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Bus,
  Camera,
  CheckCircle2,
  PackageCheck,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Truck,
  Zap,
} from 'lucide-react';
import {
  batchPackedOrdersByVillage,
  getMedicinePricing,
  rankRoutesForVillage,
} from '@/lib/routeMatch';
import type { TranslationPack } from '@/lib/translations';
import type { HouseholdRecord, OrderRecord, RouteRecord } from '@/lib/types';

interface PharmacyViewProps {
  t: TranslationPack;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  routes: RouteRecord[];
  onToggleJanAushadhi: (orderId: string) => Promise<void>;
  onPackAndSeal: (orderId: string) => Promise<void>;
  onAutoAssignBestRoute: (
    batchId: string,
    villageName: string,
    orderIds: string[]
  ) => Promise<void>;
  onSimulateFallback: (batchId: string) => Promise<void>;
}

export function PharmacyView({
  t,
  households,
  orders,
  routes,
  onToggleJanAushadhi,
  onPackAndSeal,
  onAutoAssignBestRoute,
  onSimulateFallback,
}: PharmacyViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  const routeById = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes]
  );

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'REFILL_REQUESTED'),
    [orders]
  );

  const recentlyPackedOrders = useMemo(
    () => orders.filter((o) => o.status === 'PHARMACY_PACKED'),
    [orders]
  );

  const rankedRoutes = useMemo(
    () => rankRoutesForVillage(routes, 'Kuspalla, Khurda', Math.max(1, recentlyPackedOrders.length)),
    [recentlyPackedOrders.length, routes]
  );

  const bestRouteFee = rankedRoutes[0]?.route.base_fee_inr ?? 35;

  const readyBatches = useMemo(
    () => batchPackedOrdersByVillage(orders, households, bestRouteFee),
    [bestRouteFee, households, orders]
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
      totalFee: batchOrders.reduce((sum, o) => sum + o.fee_inr, 0),
    }));
  }, [orders, routeById]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">{t.pharmacy.title}</h2>
        <p className="text-xs text-slate-500">{t.pharmacy.subtitle}</p>
      </section>

      {/* Pending Refill Requests */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">{t.pharmacy.pendingTitle}</h3>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
            {pendingOrders.length}
          </span>
        </div>

        {pendingOrders.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No pending refill requests. Trigger one in Villager or Health Worker tab!
          </p>
        ) : (
          <div className="space-y-3">
            {pendingOrders.map((ord) => {
              const hh = householdById.get(ord.household_id);
              const pricing = getMedicinePricing(
                ord.medicine_name,
                ord.is_generic_jan_aushadhi
              );
              const isBusy = busyId === ord.id;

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
                        {hh?.head_name ?? 'Household'} • {ord.ward} ({hh?.village_name ?? 'Kuspalla, Khurda'}) •{' '}
                        <span className="font-semibold text-indigo-700">
                          {ord.prescription_source}
                        </span>
                      </p>
                    </div>

                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      {t.statuses[ord.status]}
                    </span>
                  </div>

                  {/* Jan Aushadhi Toggle */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white p-2.5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={ord.is_generic_jan_aushadhi}
                        onChange={() => void onToggleJanAushadhi(ord.id)}
                        className="h-4 w-4 accent-emerald-600"
                      />
                      <span>{t.pharmacy.janAushadhiToggle}</span>
                    </label>

                    <div className="text-right text-xs">
                      {ord.is_generic_jan_aushadhi ? (
                        <span className="font-bold text-emerald-700">
                          <span className="mr-1.5 text-slate-400 line-through">
                            ₹{pricing.brandedPrice}
                          </span>
                          ₹{pricing.genericPrice} • {t.pharmacy.savingsLabel}: ₹
                          {pricing.savings}
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-700">
                          Branded MRP: ₹{pricing.brandedPrice}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setBusyId(ord.id);
                      try {
                        await onPackAndSeal(ord.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
                  >
                    <PackageCheck className="h-4 w-4" />
                    <span>{t.pharmacy.packSealBtn}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Packed QR Seal Cards (Preview) */}
      {recentlyPackedOrders.length > 0 && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wide text-emerald-900">
            Sealed Packages Ready for Batch Dispatch ({recentlyPackedOrders.length})
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {recentlyPackedOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-3"
              >
                <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5">
                  <QRCodeSVG value={ord.qr_seal_token ?? ord.package_code} size={64} />
                </div>
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-slate-900">
                      {ord.package_code}
                    </span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      ESCROW HELD
                    </span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-slate-600">
                    {ord.qr_seal_token}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    <Camera className="h-3 w-3 text-teal-700" />
                    Sealed Photo:{' '}
                    {ord.packed_photo_timestamp
                      ? new Date(ord.packed_photo_timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Verified'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Route Match Engine & Auto-Batching */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <RouteIcon className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            {t.pharmacy.routeMatchTitle}
          </h3>
        </div>

        {/* Ready Village Batches */}
        {readyBatches.length > 0 ? (
          <div className="mb-4 space-y-2.5">
            {readyBatches.map((batch) => (
              <div
                key={batch.batchId}
                className="rounded-xl border border-teal-300 bg-teal-50 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-teal-800">
                      {t.pharmacy.batchReadyLabel}
                    </span>
                    <div className="text-sm font-extrabold text-slate-900">
                      {batch.batchId} • {batch.villageName}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700">
                      {batch.packageCount} package(s) × ₹{bestRouteFee} ={' '}
                      <span className="font-bold text-teal-900">
                        ₹{batch.packageCount * bestRouteFee} combined earnings
                      </span>{' '}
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
                    <span>{t.pharmacy.autoAssignBtn}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mb-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            Pack a pending refill order above to form a village dispatch batch.
          </p>
        )}

        {/* Ranked Routes Table */}
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
          {t.pharmacy.rankedRoutesTitle}
        </h4>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Rank & Carrier</th>
                <th className="px-3 py-2">ETA</th>
                <th className="px-3 py-2">Rel.</th>
                <th className="px-3 py-2">Slots</th>
                <th className="px-3 py-2">Fee</th>
                <th className="px-3 py-2 text-right">Match Score</th>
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
                  <td className="px-3 py-2.5 font-medium">{ranked.route.eta_hours}h</td>
                  <td className="px-3 py-2.5 font-medium">
                    {Math.round(ranked.route.reliability_score * 100)}%
                  </td>
                  <td className="px-3 py-2.5 font-medium">
                    {ranked.availableCapacity}/{ranked.route.max_capacity}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">
                    ₹{ranked.route.base_fee_inr}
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

      {/* Active Dispatched Batches & Interactive Fallback Ladder */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {t.pharmacy.activeBatchesTitle}
          </h3>
        </div>

        {activeAssignedBatches.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No batches currently waiting for Saathi pickup.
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
                        {t.pharmacy.surgeLabel}: {batch.surgeLevel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-700">
                      {batch.isFallbackCourier ? (
                        <span className="inline-flex items-center gap-1 text-indigo-800">
                          <Truck className="h-3.5 w-3.5" />
                          FALLBACK_COURIER • Nearest Sub-Centre Buffer Stock Activated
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
                      Fee: <strong>₹{batch.totalFee}</strong>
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
                      <span>{t.pharmacy.simulateRejectBtn}</span>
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
    </div>
  );
}
