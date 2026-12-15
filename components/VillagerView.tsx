'use client';

import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CalendarMinus,
  CheckCircle2,
  FileCheck2,
  Home,
  PhoneCall,
  Pill,
  Volume2,
} from 'lucide-react';
import { speakText, type TranslationPack } from '@/lib/translations';
import type { HouseholdMedicineRecord, HouseholdRecord, OrderRecord } from '@/lib/types';

interface VillagerViewProps {
  t: TranslationPack;
  households: HouseholdRecord[];
  medicines: HouseholdMedicineRecord[];
  orders: OrderRecord[];
  onSimulateDay: (
    householdId: string
  ) => Promise<Array<{ medicineName: string; daysLeft: number; order: OrderRecord }>>;
  onLinkESanjeevani: (
    householdId: string
  ) => Promise<{ created: boolean; order: OrderRecord }>;
  onIvrRequestRefill: (
    householdId: string,
    medicineName: string
  ) => Promise<{ created: boolean; order: OrderRecord }>;
  onOpenEmergency: () => void;
}

export function VillagerView({
  t,
  households,
  medicines,
  orders,
  onSimulateDay,
  onLinkESanjeevani,
  onIvrRequestRefill,
  onOpenEmergency,
}: VillagerViewProps) {
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>(
    households[0]?.id ?? ''
  );
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [ivrLog, setIvrLog] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeHouseholdId =
    households.some((h) => h.id === selectedHouseholdId)
      ? selectedHouseholdId
      : households[0]?.id ?? '';

  const activeHousehold = useMemo(
    () => households.find((h) => h.id === activeHouseholdId),
    [activeHouseholdId, households]
  );

  const householdMeds = useMemo(
    () => medicines.filter((m) => m.household_id === activeHouseholdId),
    [activeHouseholdId, medicines]
  );

  const householdOrders = useMemo(
    () => orders.filter((o) => o.household_id === activeHouseholdId),
    [activeHouseholdId, orders]
  );

  const handleSimulateDay = async () => {
    if (!activeHouseholdId || busy) return;
    setBusy(true);
    try {
      const triggered = await onSimulateDay(activeHouseholdId);
      if (triggered.length > 0) {
        const first = triggered[0];
        const msg = `${t.villager.refillTriggeredBanner} (${first.medicineName} → ${first.order.package_code})`;
        setAlertMessage(msg);
        speakText(t.villager.autoRefillVoice(first.medicineName, first.daysLeft), t.speechLang);
      } else {
        setAlertMessage(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLinkESanjeevani = async () => {
    if (!activeHouseholdId || busy) return;
    setBusy(true);
    try {
      const res = await onLinkESanjeevani(activeHouseholdId);
      const msg = res.created
        ? `e-Sanjeevani Rx imported: ${res.order.medicine_name} (${res.order.package_code})`
        : `Active refill already queued for ${res.order.medicine_name} (${res.order.package_code})`;
      setAlertMessage(msg);
      speakText(msg, t.speechLang);
    } finally {
      setBusy(false);
    }
  };

  const handleIvrKey = async (key: string) => {
    if (!activeHouseholdId) return;
    if (key === '1') {
      const lowestMed = [...householdMeds].sort((a, b) => a.days_left - b.days_left)[0];
      const medName = lowestMed?.medicine_name ?? 'Amlodipine 5mg';
      const res = await onIvrRequestRefill(activeHouseholdId, medName);
      const voice = t.villager.ivrVoiceRefill(medName);
      setIvrLog(`Key 1 → ${voice} (${res.order.package_code})`);
      speakText(voice, t.speechLang);
    } else if (key === '2') {
      const latest = householdOrders[0];
      const code = latest?.package_code ?? 'PKG-101';
      const statusLabel = latest ? t.statuses[latest.status] : t.statuses.REFILL_REQUESTED;
      const voice = t.villager.ivrVoiceStatus(code, statusLabel);
      setIvrLog(`Key 2 → ${voice}`);
      speakText(voice, t.speechLang);
    } else if (key === '9') {
      const voice = t.villager.ivrVoiceEmergency;
      setIvrLog(`Key 9 → ${voice}`);
      speakText(voice, t.speechLang);
      onOpenEmergency();
    } else {
      setIvrLog(`Key ${key} pressed — use 1 (Refill), 2 (Status), or 9 (108 Emergency).`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Household Selector */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.villager.title}</h2>
            <p className="text-xs text-slate-500">{t.villager.subtitle}</p>
          </div>
          {activeHousehold && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
              <Home className="h-3.5 w-3.5" />
              {activeHousehold.ward} • {activeHousehold.village_name}
            </span>
          )}
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {t.villager.selectHousehold}
          </label>
          <select
            value={activeHouseholdId}
            onChange={(e) => {
              setSelectedHouseholdId(e.target.value);
              setAlertMessage(null);
            }}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
          >
            {households.map((h) => (
              <option key={h.id} value={h.id}>
                {h.head_name} ({h.ward} — {h.phone})
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSimulateDay()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
          >
            <CalendarMinus className="h-4 w-4" />
            <span>{t.villager.simulateDay}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLinkESanjeevani()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2.5 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100 disabled:opacity-50"
          >
            <FileCheck2 className="h-4 w-4" />
            <span>{t.villager.linkESanjeevani}</span>
          </button>
        </div>

        {alertMessage && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
            <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{alertMessage}</span>
          </div>
        )}
      </section>

      {/* Chronic Medicines Progress Bars */}
      <section className="space-y-2.5">
        {householdMeds.map((med) => {
          const pct = Math.max(0, Math.min(100, Math.round((med.days_left / med.total_days) * 100)));
          const isCritical = med.days_left / med.total_days <= 0.1;
          const activeOrder = householdOrders.find(
            (o) => o.medicine_name === med.medicine_name && o.status !== 'DELIVERED'
          );

          return (
            <div
              key={med.id}
              className={`rounded-2xl border p-4 shadow-xs ${
                isCritical
                  ? 'border-rose-300 bg-rose-50/70'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Pill className={`h-4 w-4 ${isCritical ? 'text-rose-600' : 'text-teal-700'}`} />
                    <h3 className="text-sm font-bold text-slate-900">{med.medicine_name}</h3>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {med.condition} • Rx: <span className="font-mono">{med.prescription_id}</span>
                  </p>
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    isCritical
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {med.days_left}/{med.total_days} {t.villager.daysLeft} ({pct}%)
                </span>
              </div>

              {/* Visual Progress Bar */}
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isCritical
                      ? 'bg-rose-600'
                      : pct <= 25
                      ? 'bg-amber-500'
                      : 'bg-teal-600'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                  {t.villager.autoRefillActive}
                </span>

                {activeOrder && (
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                    {activeOrder.package_code} • {t.statuses[activeOrder.status]}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Interactive IVR / Missed-Call Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold">{t.villager.ivrTitle}</h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">{t.villager.ivrSubtitle}</p>
          </div>
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
            1800-DAWA-108
          </span>
        </div>

        <div className="mt-3 space-y-1.5 rounded-xl bg-slate-800/80 p-3 text-xs">
          <div className="font-semibold text-emerald-300">{t.villager.ivrPress1}</div>
          <div className="font-semibold text-sky-300">{t.villager.ivrPress2}</div>
          <div className="font-semibold text-rose-300">{t.villager.ivrPress9}</div>
        </div>

        {/* Phone Keypad UI */}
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
                    {digit === '1' ? 'Refill' : digit === '2' ? 'Status' : '108'}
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
    </div>
  );
}
