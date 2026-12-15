'use client';

import React, { useMemo, useState } from 'react';
import { Activity, EyeOff, ShieldCheck, UserPlus } from 'lucide-react';
import type { TranslationPack } from '@/lib/translations';
import type { HouseholdMedicineRecord, HouseholdRecord, OrderRecord } from '@/lib/types';

interface HealthWorkerViewProps {
  t: TranslationPack;
  households: HouseholdRecord[];
  medicines: HouseholdMedicineRecord[];
  orders: OrderRecord[];
  onRaiseAssistedRefill: (
    householdId: string,
    medicineName: string
  ) => Promise<{ created: boolean; order: OrderRecord }>;
}

export function HealthWorkerView({
  t,
  households,
  medicines,
  orders,
  onRaiseAssistedRefill,
}: HealthWorkerViewProps) {
  const [selectedHhId, setSelectedHhId] = useState<string>(households[0]?.id ?? '');
  const [selectedMed, setSelectedMed] = useState<string>('Amlodipine 5mg');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  /**
   * Privacy-preserving ward + medicine demand aggregation.
   * Strictly omits individual patient names and phone numbers.
   */
  const wardAggregation = useMemo(() => {
    const wardMap = new Map<string, Map<string, number>>();

    // Aggregate active refill orders + medicines due within 7 days
    for (const order of orders) {
      if (order.status === 'DELIVERED') continue;
      if (!wardMap.has(order.ward)) wardMap.set(order.ward, new Map());
      const medCounts = wardMap.get(order.ward)!;
      medCounts.set(order.medicine_name, (medCounts.get(order.medicine_name) ?? 0) + 1);
    }

    for (const med of medicines) {
      if (med.days_left <= 7) {
        const hh = householdById.get(med.household_id);
        const ward = hh?.ward ?? 'Ward 1';
        const alreadyOrdered = orders.some(
          (o) =>
            o.household_id === med.household_id &&
            o.medicine_name === med.medicine_name &&
            o.status !== 'DELIVERED'
        );
        if (!alreadyOrdered) {
          if (!wardMap.has(ward)) wardMap.set(ward, new Map());
          const medCounts = wardMap.get(ward)!;
          medCounts.set(med.medicine_name, (medCounts.get(med.medicine_name) ?? 0) + 1);
        }
      }
    }

    return Array.from(wardMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ward, medCounts]) => ({
        ward,
        items: Array.from(medCounts.entries()).map(([medicine, count]) => ({
          medicine,
          count,
        })),
      }));
  }, [householdById, medicines, orders]);

  const stockReadiness = useMemo(() => {
    const totalChronic = medicines.length;
    const dueSoon = medicines.filter((m) => m.days_left <= 5).length;
    const queuedOrTransit = orders.filter((o) => o.status !== 'DELIVERED').length;
    const delivered = orders.filter((o) => o.status === 'DELIVERED').length;
    return { totalChronic, dueSoon, queuedOrTransit, delivered };
  }, [medicines, orders]);

  const activeHhId = households.some((h) => h.id === selectedHhId)
    ? selectedHhId
    : households[0]?.id ?? '';

  const handleRaiseRefill = async () => {
    if (!activeHhId || busy) return;
    setBusy(true);
    try {
      const res = await onRaiseAssistedRefill(activeHhId, selectedMed);
      const hh = householdById.get(activeHhId);
      setFeedback(
        res.created
          ? `Assisted refill queued for ${hh?.ward ?? 'Ward'} (${res.order.package_code} — ${selectedMed}).`
          : `Refill already active for this household in ${hh?.ward ?? 'Ward'} (${res.order.package_code}).`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Privacy Mask Notice */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">{t.healthWorker.title}</h2>
        <p className="text-xs text-slate-500">{t.healthWorker.subtitle}</p>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
          <EyeOff className="h-4 w-4 shrink-0 text-indigo-700" />
          <span>{t.healthWorker.privacyNotice}</span>
        </div>
      </section>

      {/* Village Stock Readiness Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            {t.healthWorker.stockReadinessTitle}
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">Tracked Chronic Rx</div>
            <div className="mt-1 text-xl font-extrabold text-slate-900">
              {stockReadiness.totalChronic}
            </div>
          </div>
          <div className="rounded-xl bg-amber-50 p-3">
            <div className="text-[11px] font-medium text-amber-800">Due Within 5 Days</div>
            <div className="mt-1 text-xl font-extrabold text-amber-900">
              {stockReadiness.dueSoon}
            </div>
          </div>
          <div className="rounded-xl bg-teal-50 p-3">
            <div className="text-[11px] font-medium text-teal-800">Active Pipeline</div>
            <div className="mt-1 text-xl font-extrabold text-teal-900">
              {stockReadiness.queuedOrTransit}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <div className="text-[11px] font-medium text-emerald-800">Delivered</div>
            <div className="mt-1 text-xl font-extrabold text-emerald-900">
              {stockReadiness.delivered}
            </div>
          </div>
        </div>
      </section>

      {/* Anonymous Ward Demand */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            {t.healthWorker.wardDemandTitle}
          </h3>
        </div>

        <div className="space-y-2.5">
          {wardAggregation.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
              All wards are currently stocked above threshold.
            </p>
          ) : (
            wardAggregation.map((group) => (
              <div
                key={group.ward}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-teal-800">
                    {group.ward}
                  </span>
                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                    {group.items.reduce((s, i) => s + i.count, 0)} {t.healthWorker.packagesNeeded}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <span
                      key={item.medicine}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                    >
                      {item.count}x {item.medicine}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Raise Assisted Refill (Strictly Anonymous Household IDs) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            {t.healthWorker.raiseRefillTitle}
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Anonymous Household Token
            </label>
            <select
              value={activeHhId}
              onChange={(e) => setSelectedHhId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
            >
              {households.map((h, idx) => (
                <option key={h.id} value={h.id}>
                  Household #{idx + 1} • {h.ward} ({h.village_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Chronic Medicine
            </label>
            <select
              value={selectedMed}
              onChange={(e) => setSelectedMed(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
            >
              <option value="Amlodipine 5mg">Amlodipine 5mg</option>
              <option value="Metformin 500mg">Metformin 500mg</option>
              <option value="Levothyroxine 50mcg">Levothyroxine 50mcg</option>
              <option value="Atorvastatin 10mg">Atorvastatin 10mg</option>
              <option value="Losartan 50mg">Losartan 50mg</option>
              <option value="Glimepiride 1mg">Glimepiride 1mg</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRaiseRefill()}
          className="mt-3 w-full rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
        >
          {t.healthWorker.raiseRefillBtn}
        </button>

        {feedback && (
          <p className="mt-2.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            {feedback}
          </p>
        )}
      </section>
    </div>
  );
}
