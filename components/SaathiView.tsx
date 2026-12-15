'use client';

import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  EyeOff,
  MapPin,
  Package,
  Shield,
  Wallet,
} from 'lucide-react';
import { QrScannerPanel } from './QrScannerPanel';
import type { TranslationPack } from '@/lib/translations';
import type { HouseholdRecord, OrderRecord, RouteRecord } from '@/lib/types';

interface SaathiViewProps {
  t: TranslationPack;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  routes: RouteRecord[];
  onConfirmPickup: (orderId: string, scannedToken: string) => Promise<boolean>;
}

export function SaathiView({
  t,
  households,
  orders,
  routes,
  onConfirmPickup,
}: SaathiViewProps) {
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

  const saathiOrders = useMemo(
    () => orders.filter((o) => o.status === 'ASSIGNED' || o.status === 'PICKED_UP'),
    [orders]
  );

  const batches = useMemo(() => {
    const map = new Map<string, OrderRecord[]>();
    for (const o of saathiOrders) {
      const key = o.batch_id ?? o.package_code;
      const list = map.get(key) ?? [];
      list.push(o);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([batchId, list]) => {
      const firstHh = householdById.get(list[0].household_id);
      const carrier = list[0].assigned_route_id
        ? routeById.get(list[0].assigned_route_id)
        : undefined;
      return {
        batchId,
        villageName: firstHh?.village_name ?? 'Kuspalla, Khurda',
        carrierName: carrier?.carrier_name ?? 'Verified Saathi Carrier',
        totalFeeInr: list.reduce((sum, o) => sum + o.fee_inr, 0),
        orders: list,
      };
    });
  }, [householdById, routeById, saathiOrders]);

  return (
    <div className="space-y-4">
      {/* Header + Verified Badge + Blind Privacy Banner */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.saathi.title}</h2>
            <p className="text-xs text-slate-500">{t.saathi.subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
            <BadgeCheck className="h-4 w-4 text-emerald-700" />
            {t.saathi.verifiedBadge}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white">
          <EyeOff className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{t.saathi.blindPrivacyBanner}</span>
        </div>
      </section>

      {batches.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500 shadow-xs">
          No assigned batches yet. Assign a batch in Tab 3 (Pharmacy &amp; Route Match).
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
              {/* Batch Summary Header (STRICTLY BLIND: no medicine, no patient name, no condition) */}
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-teal-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                      {batch.batchId}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {batch.carrierName}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-sm font-bold text-slate-900">
                    <MapPin className="h-4 w-4 text-teal-700" />
                    <span>{batch.villageName}</span>
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50 px-3 py-2 text-right">
                  <div className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase text-emerald-700">
                    <Wallet className="h-3 w-3" />
                    {t.saathi.batchEarnings}
                  </div>
                  <div className="text-lg font-extrabold text-emerald-900">
                    ₹{batch.totalFeeInr}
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
                  <span>{t.saathi.acceptBatchBtn}</span>
                </button>
              ) : (
                <div className="mt-3 space-y-3">
                  {batch.orders.map((ord) => {
                    const hh = householdById.get(ord.household_id);
                    const village = hh?.village_name ?? batch.villageName;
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
                        {/* Strictly ONLY package_code, ward, village_name, batch_id, fee_inr */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-teal-700" />
                            <span className="font-mono text-sm font-extrabold text-slate-900">
                              {ord.package_code}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                              {ord.ward}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-emerald-800">
                            Fee: ₹{ord.fee_inr}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-600">
                          Destination: <strong>{village}</strong> • Batch:{' '}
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
                              liveScanLabel={t.saathi.liveScanBtn}
                              simulateScanLabel={t.saathi.simulateScanBtn}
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
                              {t.saathi.confirmPickupBtn}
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
