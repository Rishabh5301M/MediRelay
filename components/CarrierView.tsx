'use client';

import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  EyeOff,
  MapPin,
  Navigation,
  Package,
  Shield,
  Wallet,
} from 'lucide-react';
import { VILLAGES } from '@/lib/routeMatch';
import { QrScannerPanel } from './QrScannerPanel';
import type { TranslationPack } from '@/lib/translations';
import type {
  CarrierType,
  HouseholdRecord,
  OrderRecord,
  RouteRecord,
} from '@/lib/types';

interface CarrierViewProps {
  t: TranslationPack;
  carrierName: string;
  carrierType: CarrierType;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  routes: RouteRecord[];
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
}

export function CarrierView({
  t,
  carrierName,
  carrierType,
  households,
  orders,
  routes,
  onPostTrip,
  onConfirmPickup,
}: CarrierViewProps) {
  const [originLocation, setOriginLocation] = useState('Metro Central');
  const [destinationVillage, setDestinationVillage] = useState<string>(VILLAGES[0]);
  const [etaHours, setEtaHours] = useState(1.5);
  const [spareCapacity, setSpareCapacity] = useState(5);
  const [tripNotice, setTripNotice] = useState<string | null>(null);
  const [postingTrip, setPostingTrip] = useState(false);

  const [acceptedBatches, setAcceptedBatches] = useState<Record<string, boolean>>({});
  const [scannedByOrder, setScannedByOrder] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  const routeById = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes]
  );

  const carrierOrders = useMemo(
    () => orders.filter((o) => o.status === 'ASSIGNED' || o.status === 'PICKED_UP'),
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
      {/* Carrier Header + Verified Gov ID + Blind Privacy */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.carrier.title}</h2>
            <p className="text-xs text-slate-500">
              Signed in as <strong className="text-slate-800">{carrierName}</strong> ({carrierType})
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
            <BadgeCheck className="h-4 w-4 text-emerald-700" />
            {t.carrier.verifiedBadge}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white">
          <EyeOff className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{t.carrier.blindPrivacyBanner}</span>
        </div>
      </section>

      {/* Post My Trip Form (Live Supabase `routes` insertion + Auto-Match) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Navigation className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">{t.carrier.postTripTitle}</h3>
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
            className="sm:col-span-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
          >
            {t.carrier.postTripBtn}
          </button>
        </form>

        {tripNotice && (
          <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            {tripNotice}
          </p>
        )}
      </section>

      {/* Blind-Privacy Assigned Batches */}
      {batches.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500 shadow-xs">
          No assigned batches yet. Post a trip above or assign a batch in System Dispatch.
        </section>
      ) : (
        batches.map((batch) => {
          const allPickedUp = batch.orders.every((o) => o.status === 'PICKED_UP');
          const isAccepted = acceptedBatches[batch.batchId] || allPickedUp;

          return (
            <section
              key={batch.batchId}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              {/* Strictly ONLY package_code, zone, destination, batch_id, earnings ($) */}
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-teal-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                      {batch.batchId}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {batch.carrierLabel}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-sm font-bold text-slate-900">
                    <MapPin className="h-4 w-4 text-teal-700" />
                    <span>
                      {batch.origin} → {batch.destination}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50 px-3 py-2 text-right">
                  <div className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase text-emerald-700">
                    <Wallet className="h-3 w-3" />
                    {t.carrier.batchEarnings}
                  </div>
                  <div className="text-lg font-extrabold text-emerald-900">
                    ${batch.totalFeeUsd.toFixed(2)}
                  </div>
                </div>
              </div>

              {!isAccepted ? (
                <button
                  type="button"
                  onClick={() =>
                    setAcceptedBatches((prev) => ({ ...prev, [batch.batchId]: true }))
                  }
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800"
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
                    const scanned = scannedByOrder[ord.id] ?? null;
                    const isPicked = ord.status === 'PICKED_UP';

                    return (
                      <div
                        key={ord.id}
                        className={`rounded-xl border p-3 ${
                          isPicked
                            ? 'border-emerald-200 bg-emerald-50/70'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-teal-700" />
                            <span className="font-mono text-sm font-extrabold text-slate-900">
                              {ord.package_code}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                              {ord.zone}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-emerald-800">
                            Earnings: ${ord.fee_usd.toFixed(2)}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-600">
                          Destination: <strong>{destination}</strong> • Batch:{' '}
                          <span className="font-mono">{ord.batch_id}</span>
                        </p>

                        {isPicked ? (
                          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-900">
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            <span>PICKED_UP • Custody Hash Logged</span>
                          </div>
                        ) : (
                          <div className="mt-3 space-y-2.5">
                            <QrScannerPanel
                              expectedToken={sealToken}
                              scannedToken={scanned}
                              onTokenScanned={(tok) =>
                                setScannedByOrder((prev) => ({ ...prev, [ord.id]: tok }))
                              }
                              liveScanLabel={t.carrier.liveScanBtn}
                              simulateScanLabel={t.carrier.simulateScanBtn}
                            />

                            <button
                              type="button"
                              disabled={scanned !== sealToken || busyId === ord.id}
                              onClick={async () => {
                                if (!scanned) return;
                                setBusyId(ord.id);
                                try {
                                  await onConfirmPickup(ord.id, scanned);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                            >
                              {t.carrier.confirmPickupBtn}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
