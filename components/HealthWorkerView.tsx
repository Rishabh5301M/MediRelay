'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Camera,
  EyeOff,
  Phone,
  Pill,
  RefreshCw,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { VILLAGES } from '@/lib/routeMatch';
import { CameraCaptureModal } from './CameraCaptureModal';
import type { TranslationPack } from '@/lib/translations';
import type { HouseholdMedicineRecord, HouseholdRecord, OrderRecord } from '@/lib/types';

export type HealthWorkerSection = 'all' | 'roster' | 'register' | 'demand';

interface HealthWorkerViewProps {
  t: TranslationPack;
  activeSection?: HealthWorkerSection;
  households: HouseholdRecord[];
  medicines: HouseholdMedicineRecord[];
  orders: OrderRecord[];
  onRaiseAssistedRefill: (
    householdId: string,
    medicineName: string,
    rxPhotoUrl?: string | null
  ) => Promise<{ created: boolean; order: OrderRecord }>;
  onRegisterResident: (params: {
    headName: string;
    villageName: string;
    phone: string;
    medicineName: string;
    condition: string;
    daysLeft?: number;
  }) => Promise<HouseholdRecord>;
}

export function HealthWorkerView({
  t,
  activeSection = 'all',
  households,
  medicines,
  orders,
  onRaiseAssistedRefill,
  onRegisterResident,
}: HealthWorkerViewProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rxCameraOpen, setRxCameraOpen] = useState(false);
  const [rxPhotoUrl, setRxPhotoUrl] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newVillage, setNewVillage] = useState<string>(VILLAGES[0]);
  const [newPhone, setNewPhone] = useState('');
  const [newMedicine, setNewMedicine] = useState('Amlodipine 5mg');
  const [newCondition, setNewCondition] = useState('Hypertension');
  const [newDaysLeft, setNewDaysLeft] = useState(5);

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  const regionalDemand = useMemo(() => {
    const zoneMap = new Map<string, Map<string, number>>();

    for (const order of orders) {
      if (
        order.status === 'DELIVERED' ||
        order.status === 'DELIVERED_WITH_ISSUE' ||
        order.status === 'DAMAGED_REFUNDED' ||
        order.status === 'CANCELLED'
      ) {
        continue;
      }
      if (!zoneMap.has(order.zone)) zoneMap.set(order.zone, new Map());
      const medMap = zoneMap.get(order.zone)!;
      medMap.set(order.medicine_name, (medMap.get(order.medicine_name) ?? 0) + 1);
    }

    for (const med of medicines) {
      if (med.days_left <= 7) {
        const hh = householdById.get(med.household_id);
        const zone = hh?.zone ?? 'Zone 1';
        const hasActive = orders.some(
          (o) =>
            o.household_id === med.household_id &&
            o.medicine_name === med.medicine_name &&
            o.status !== 'DELIVERED' &&
            o.status !== 'DELIVERED_WITH_ISSUE' &&
            o.status !== 'DAMAGED_REFUNDED' &&
            o.status !== 'CANCELLED'
        );
        if (!hasActive) {
          if (!zoneMap.has(zone)) zoneMap.set(zone, new Map());
          const medMap = zoneMap.get(zone)!;
          medMap.set(med.medicine_name, (medMap.get(med.medicine_name) ?? 0) + 1);
        }
      }
    }

    return Array.from(zoneMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([zone, medMap]) => ({
        zone,
        items: Array.from(medMap.entries()).map(([medicine, count]) => ({
          medicine,
          count,
        })),
      }));
  }, [householdById, medicines, orders]);

  const dueSoonCount = useMemo(
    () => medicines.filter((m) => m.days_left <= 5).length,
    [medicines]
  );

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || busyKey === 'register') return;
    setBusyKey('register');
    try {
      const created = await onRegisterResident({
        headName: newName,
        villageName: newVillage,
        phone: newPhone,
        medicineName: newMedicine,
        condition: newCondition,
        daysLeft: newDaysLeft,
      });
      setFeedback(
        `Registered ${created.head_name} in ${created.village_name} (${created.zone}) with ${newMedicine}.`
      );
      setNewName('');
      setNewPhone('');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + KPI Strip */}
      <section className="bento-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {t.healthWorker.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.healthWorker.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => setRxCameraOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-900 hover:bg-teal-100"
          >
            <Camera className="h-3.5 w-3.5 text-teal-700" />
            <span>{rxPhotoUrl ? 'Rx Photo Attached \u2713' : 'Snap / Upload Prescription (Rx)'}</span>
          </button>
        </div>

        {rxPhotoUrl && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-2.5">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={rxPhotoUrl}
                alt="Assisted Rx preview"
                className="h-12 w-16 rounded-lg border border-slate-200 object-cover"
              />
              <span className="text-xs font-bold text-emerald-900">
                Captured Rx photo will attach to the next assisted refill you place.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRxPhotoUrl(null)}
              className="rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-white"
            >
              Clear
            </button>
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#f5f3ff] p-3 ring-1 ring-violet-100">
            <div className="text-[11px] font-bold text-slate-500">Residents</div>
            <div className="mt-0.5 text-xl font-black text-slate-900">{households.length}</div>
          </div>
          <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-100">
            <div className="text-[11px] font-bold text-amber-800">Due &le; 5 Days</div>
            <div className="mt-0.5 text-xl font-black text-amber-950">{dueSoonCount}</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
            <div className="text-[11px] font-bold text-emerald-800">Active Zones</div>
            <div className="mt-0.5 text-xl font-black text-emerald-950">3</div>
          </div>
        </div>

        {feedback && (
          <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
            {feedback}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Assisted Care Roster */}
        {(activeSection === 'all' || activeSection === 'roster') && (
        <section
          className={`bento-card p-5 ${
            activeSection === 'roster' ? 'lg:col-span-12' : 'lg:col-span-7'
          }`}
        >
          <div className="mb-3 flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {t.healthWorker.assistedRosterTitle}
            </h3>
          </div>

          <div className="space-y-2.5">
            {households.map((hh) => {
              const hhMeds = medicines.filter((m) => m.household_id === hh.id);
              return (
                <div
                  key={hh.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="text-sm font-extrabold text-slate-900">
                      {hh.head_name}{' '}
                      <span className="ml-1 rounded-full bg-[#c8f547] px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                        {hh.village_name} &bull; {hh.zone}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                      <Phone className="h-3 w-3" />
                      {hh.phone}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    {hhMeds.map((med) => {
                      const activeOrder = orders.find(
                        (o) =>
                          o.household_id === hh.id &&
                          o.medicine_name === med.medicine_name &&
                          o.status !== 'DELIVERED' &&
                          o.status !== 'DELIVERED_WITH_ISSUE' &&
                          o.status !== 'DAMAGED_REFUNDED' &&
                          o.status !== 'CANCELLED'
                      );
                      const key = `${hh.id}-${med.id}`;

                      return (
                        <div
                          key={med.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-slate-200/80"
                        >
                          <div className="flex items-center gap-1.5">
                            <Pill
                              className={`h-3.5 w-3.5 ${
                                med.days_left <= 3 ? 'text-rose-600' : 'text-teal-700'
                              }`}
                            />
                            <span className="font-bold text-slate-800">
                              {med.medicine_name}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ({med.days_left}/{med.total_days}d)
                            </span>
                          </div>

                          {activeOrder ? (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                              {activeOrder.package_code} &bull; {t.statuses[activeOrder.status]}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyKey === key}
                              onClick={async () => {
                                setBusyKey(key);
                                try {
                                  const res = await onRaiseAssistedRefill(
                                    hh.id,
                                    med.medicine_name,
                                    rxPhotoUrl
                                  );
                                  setFeedback(
                                    `Assisted refill placed for ${hh.head_name} (${med.medicine_name} -> ${res.order.package_code}).`
                                  );
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>{t.healthWorker.raiseRefillBtn}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        )}

        {/* Right Column: Dark Anonymized Regional Demand + Register Form */}
        {(activeSection === 'all' ||
          activeSection === 'demand' ||
          activeSection === 'register') && (
        <div
          className={`space-y-4 ${
            activeSection === 'all' ? 'lg:col-span-5' : 'lg:col-span-12'
          }`}
        >
          {(activeSection === 'all' || activeSection === 'demand') && (
          <section className="bento-dark p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#c8f547]" />
                <h3 className="text-sm font-extrabold">
                  {t.healthWorker.regionalDemandTitle}
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-violet-300">
                <EyeOff className="h-3 w-3" />
                Zero Names
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {t.healthWorker.regionalPrivacyNote}
            </p>

            <div className="mt-4 space-y-2.5">
              {regionalDemand.length === 0 ? (
                <p className="rounded-2xl bg-white/5 p-3 text-xs text-slate-400">
                  No urgent supply demand queued across Zones 1-3.
                </p>
              ) : (
                regionalDemand.map((group) => (
                  <div key={group.zone} className="rounded-2xl bg-white/10 p-3">
                    <div className="text-xs font-extrabold uppercase tracking-wide text-[#c8f547]">
                      {group.zone}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.items.map((item) => (
                        <span
                          key={item.medicine}
                          className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold text-white"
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
          )}

          {(activeSection === 'all' || activeSection === 'register') && (
          <section className="bento-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-teal-700" />
              <h3 className="text-sm font-extrabold text-slate-900">
                {t.healthWorker.registerResidentTitle}
              </h3>
            </div>

            <form
              onSubmit={(e) => void handleRegister(e)}
              className="grid grid-cols-1 gap-2.5"
            >
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Resident Full Name (e.g., Dorothy Miller)"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
              />
              <select
                value={newVillage}
                onChange={(e) => setNewVillage(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
              >
                <option value="Pine Valley">Pine Valley (Zone 1)</option>
                <option value="Oakridge">Oakridge (Zone 2)</option>
                <option value="Riverbend">Riverbend (Zone 3)</option>
              </select>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Feature Phone / Landline (+1 555-0192)"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
              />
              <select
                value={newMedicine}
                onChange={(e) => setNewMedicine(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
              >
                <option value="Amlodipine 5mg">Amlodipine 5mg</option>
                <option value="Metformin 500mg">Metformin 500mg</option>
                <option value="Levothyroxine 50mcg">Levothyroxine 50mcg</option>
                <option value="Atorvastatin 10mg">Atorvastatin 10mg</option>
                <option value="Losartan 50mg">Losartan 50mg</option>
                <option value="Glimepiride 1mg">Glimepiride 1mg</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value)}
                  placeholder="Condition"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
                />
                <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-600">Days:</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={newDaysLeft}
                    onChange={(e) => setNewDaysLeft(Number(e.target.value) || 1)}
                    className="w-12 bg-transparent font-bold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busyKey === 'register'}
                className="rounded-full bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
              >
                {t.healthWorker.registerResidentTitle}
              </button>
            </form>
          </section>
          )}
        </div>
        )}
      </div>

      <CameraCaptureModal
        isOpen={rxCameraOpen}
        title="Snap / Upload Resident Prescription (Rx)"
        onClose={() => setRxCameraOpen(false)}
        onCapture={(dataUrl) => setRxPhotoUrl(dataUrl)}
      />
    </div>
  );
}
