'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Database,
  Globe,
  HeartHandshake,
  HeartPulse,
  Hospital,
  Lock,
  LogOut,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AdminDispatchAuditView } from './AdminDispatchAuditView';
import { CarrierView } from './CarrierView';
import { HealthWorkerView } from './HealthWorkerView';
import { PatientPortalView } from './PatientPortalView';
import { PharmacyView } from './PharmacyView';
import { VILLAGES } from '@/lib/routeMatch';
import { TRANSLATIONS } from '@/lib/translations';
import type { CarrierType, Language } from '@/lib/types';
import { useDawaSaathiStore } from '@/lib/useDawaSaathiStore';

type ActiveRole = 'patient' | 'healthWorker' | 'pharmacy' | 'carrier' | 'admin' | null;

function LanguageSwitch({
  lang,
  onChange,
  dark = false,
}: {
  lang: Language;
  onChange: (l: Language) => void;
  dark?: boolean;
}) {
  return (
    <div
      className={`inline-flex items-center rounded-full p-0.5 ${
        dark
          ? 'bg-slate-800/90 ring-1 ring-slate-700'
          : 'bg-slate-100 ring-1 ring-slate-200'
      }`}
    >
      <Globe
        className={`ml-2 mr-1 hidden h-3.5 w-3.5 sm:block ${
          dark ? 'text-slate-300' : 'text-teal-700'
        }`}
      />
      {(
        [
          { code: 'en', label: 'EN' },
          { code: 'es', label: 'Español' },
          { code: 'hi', label: 'हिन्दी' },
        ] as const
      ).map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => onChange(item.code)}
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
            lang === item.code
              ? dark
                ? 'bg-white text-slate-950 shadow-xs'
                : 'bg-teal-700 text-white shadow-xs'
              : dark
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function MediRelayApp() {
  const [activeRole, setActiveRole] = useState<ActiveRole>(null);
  const [lang, setLang] = useState<Language>('en');
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  // Patient session state
  const [selectedResidentId, setSelectedResidentId] = useState<string>('');
  const [showPatientSignUp, setShowPatientSignUp] = useState(false);
  const [pName, setPName] = useState('');
  const [pVillage, setPVillage] = useState<string>(VILLAGES[0]);
  const [pPhone, setPPhone] = useState('');
  const [pMed, setPMed] = useState('Amlodipine 5mg');
  const [pCond, setPCond] = useState('Hypertension');

  // Carrier session state
  const [carrierName, setCarrierName] = useState('Alex Rivera (Daily Commuter)');
  const [carrierType, setCarrierType] = useState<CarrierType>('commuter');
  const [showCarrierSignUp, setShowCarrierSignUp] = useState(false);
  const [cNameInput, setCNameInput] = useState('');
  const [cTypeInput, setCTypeInput] = useState<CarrierType>('commuter');

  const [clockToast, setClockToast] = useState<string | null>(null);

  const store = useDawaSaathiStore();
  const t = TRANSLATIONS[lang];

  const activeResident =
    store.households.find((h) => h.id === selectedResidentId) ?? store.households[0];

  const counts = useMemo(
    () => ({
      pendingRx: store.orders.filter((o) => o.status === 'REFILL_REQUESTED').length,
      packedReady: store.orders.filter((o) => o.status === 'PHARMACY_PACKED').length,
      carrierTransit: store.orders.filter(
        (o) =>
          o.status === 'ASSIGNED' ||
          o.status === 'PICKED_UP' ||
          o.status === 'ARRIVED'
      ).length,
      lowStock: store.medicines.filter((m) => m.days_left <= 5).length,
      auditBlocks: store.custodyLogs.length,
    }),
    [store.custodyLogs.length, store.medicines, store.orders]
  );

  const handlePatientSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const created = await store.registerResident({
      headName: pName,
      villageName: pVillage,
      phone: pPhone,
      medicineName: pMed,
      condition: pCond,
      daysLeft: 10,
    });
    setSelectedResidentId(created.id);
    setShowPatientSignUp(false);
    setPName('');
    setPPhone('');
    setActiveRole('patient');
  };

  const handleCarrierSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cNameInput.trim()) return;
    setCarrierName(cNameInput.trim());
    setCarrierType(cTypeInput);
    setShowCarrierSignUp(false);
    setCNameInput('');
    setActiveRole('carrier');
  };

  const handleSubtleDemoClock = async () => {
    const triggered = await store.simulateGlobalDayPassing();
    if (triggered.length > 0) {
      setClockToast(
        `Demo Clock +1 Day: Auto-refill triggered for ${triggered
          .map((x) => `${x.residentName} (${x.order.package_code})`)
          .join(', ')}`
      );
    } else {
      setClockToast('Demo Clock +1 Day: All medication counters advanced.');
    }
    setTimeout(() => setClockToast(null), 5000);
  };

  const sidebarItems: Array<{
    id: Exclude<ActiveRole, null>;
    label: string;
    badge?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'patient',
      label: t.roles.patient.title,
      badge: counts.carrierTransit,
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      id: 'healthWorker',
      label: t.roles.healthWorker.title,
      badge: counts.lowStock,
      icon: <HeartHandshake className="h-4 w-4" />,
    },
    {
      id: 'pharmacy',
      label: t.roles.pharmacy.title,
      badge: counts.pendingRx,
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: 'carrier',
      label: t.roles.carrier.title,
      badge: counts.packedReady,
      icon: <Truck className="h-4 w-4" />,
    },
    {
      id: 'admin',
      label: t.roles.admin.title,
      badge: counts.auditBlocks,
      icon: <ShieldCheck className="h-4 w-4" />,
    },
  ];

  const roleMeta: Record<
    Exclude<ActiveRole, null>,
    { title: string; person: string; initials: string; accent: string }
  > = {
    patient: {
      title: t.roles.patient.title,
      person: activeResident?.head_name ?? 'Resident',
      initials: (activeResident?.head_name ?? 'R')
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      accent: 'bg-teal-600',
    },
    healthWorker: {
      title: t.roles.healthWorker.title,
      person: 'Community Care Coordinator',
      initials: 'CH',
      accent: 'bg-sky-600',
    },
    pharmacy: {
      title: t.roles.pharmacy.title,
      person: 'Metro Central Pharmacy',
      initials: 'MC',
      accent: 'bg-emerald-600',
    },
    carrier: {
      title: t.roles.carrier.title,
      person: carrierName,
      initials: carrierName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      accent: 'bg-amber-600',
    },
    admin: {
      title: t.roles.admin.title,
      person: 'Network Dispatch & Audit',
      initials: 'SD',
      accent: 'bg-slate-900',
    },
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#eef2f5] text-slate-900">
      {activeRole === null ? (
        /* =========================================================
           LANDING "DOOR" — CLEAN HEALTHCARE SAAS + ROLE PORTALS
           ========================================================= */
        <>
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md print:hidden">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-600 text-white shadow-sm">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                    {t.appName}
                  </h1>
                  <p className="truncate text-[11px] font-medium text-slate-500">
                    {t.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex max-w-full flex-wrap items-center gap-2">
                <LanguageSwitch lang={lang} onChange={setLang} />
                <button
                  type="button"
                  onClick={() => setEmergencyOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-500 active:scale-95"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{t.emergency911}</span>
                </button>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-6xl space-y-6 px-3 py-5 sm:px-6 sm:py-8">
            {/* Local Fallback Banner */}
            {store.isFallbackMode && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-xs">
                <div className="flex items-start gap-2.5">
                  <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <span className="font-extrabold">{t.fallbackBannerTitle}: </span>
                    <span className="text-amber-900">{t.fallbackBannerDesc}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={store.resetting}
                  onClick={() => void store.resetAndSeedDemoData()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  <RotateCcw
                    className={`h-3.5 w-3.5 ${store.resetting ? 'animate-spin' : ''}`}
                  />
                  <span>{store.resetting ? t.resetting : t.resetDemoData}</span>
                </button>
              </div>
            )}

            {/* Healthcare Hero Section (Inspired by Image 2) */}
            <section className="relative overflow-hidden rounded-[2rem] border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-cyan-50 p-5 shadow-sm sm:p-8">
              <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-bold text-teal-800 shadow-2xs">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Metro Central ↔ Pine Valley • Oakridge • Riverbend
                  </div>

                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                    {t.portalTitle}
                  </h2>
                  <p className="max-w-xl text-sm leading-relaxed text-slate-600">
                    {t.portalSubtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (store.households[0]) {
                          setSelectedResidentId(store.households[0].id);
                        }
                        setActiveRole('patient');
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800"
                    >
                      <span>Quick Enter: Patient Portal</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveRole('admin')}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50"
                    >
                      <ShieldCheck className="h-4 w-4 text-teal-700" />
                      <span>Open Dispatch &amp; Audit</span>
                    </button>
                  </div>

                  {/* Mini KPI Telemetry */}
                  <div className="grid grid-cols-3 gap-2.5 pt-2 sm:max-w-md">
                    <div className="rounded-2xl bg-white/90 p-3 ring-1 ring-slate-200/80">
                      <div className="text-[11px] font-semibold text-slate-500">Residents</div>
                      <div className="mt-0.5 text-lg font-extrabold text-slate-900">
                        {store.households.length}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/90 p-3 ring-1 ring-slate-200/80">
                      <div className="text-[11px] font-semibold text-slate-500">Active Trips</div>
                      <div className="mt-0.5 text-lg font-extrabold text-teal-700">
                        {store.routes.length}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/90 p-3 ring-1 ring-slate-200/80">
                      <div className="text-[11px] font-semibold text-slate-500">Chain Log</div>
                      <div className="mt-0.5 text-lg font-extrabold text-emerald-700">
                        {store.custodyLogs.length} ✓
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Floating Network Card Stack */}
                <div className="lg:col-span-5">
                  <div className="rounded-3xl bg-[#14171a] p-5 text-white shadow-xl">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                        <Activity className="h-4 w-4" />
                        Corridor Telemetry
                      </span>
                      <span className="rounded-full bg-[#c8f547] px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                        LIVE NETWORK
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3">
                        <div>
                          <div className="text-xs font-bold">Generic Rx Savings</div>
                          <div className="text-[11px] text-slate-300">
                            Metformin 500mg • $45 → $9
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-extrabold text-emerald-300">
                          -80%
                        </span>
                      </div>

                      <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3">
                        <div>
                          <div className="text-xs font-bold">Blind Carrier Privacy</div>
                          <div className="text-[11px] text-slate-300">
                            Zero PHI exposed on transit routes
                          </div>
                        </div>
                        <Lock className="h-4 w-4 text-amber-300" />
                      </div>

                      <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3">
                        <div>
                          <div className="text-xs font-bold">Two-Key Escrow Release</div>
                          <div className="text-[11px] text-slate-300">
                            QR Seal + 4-Digit OTP + Bag Photo
                          </div>
                        </div>
                        <CheckCircle2 className="h-4 w-4 text-[#c8f547]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Vibrant Teal Portal Strip + Role Entry Cards */}
            {store.loading ? (
              <div className="bento-card p-8 text-center text-sm font-medium text-slate-500">
                Loading MediRelay supply network…
              </div>
            ) : (
              <section className="rounded-[2rem] bg-gradient-to-br from-teal-700 via-teal-600 to-cyan-700 p-4 shadow-sm sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-white">
                  <div>
                    <h3 className="text-lg font-extrabold">Role Sign-In &amp; Onboarding</h3>
                    <p className="text-xs text-teal-100">
                      Select any stakeholder workspace below — all data syncs across portals in real time.
                    </p>
                  </div>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold ring-1 ring-white/25">
                    5 Connected Roles
                  </span>
                </div>

                <div className="space-y-3.5">
                  {/* 1. Patient / Resident Card */}
                  <div className="rounded-3xl bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-800">
                        <UserCheck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-base font-extrabold text-slate-900">
                            1. {t.roles.patient.title}
                          </h4>
                          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                            Medicines + Receiver Hand-Over
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{t.roles.patient.desc}</p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {store.households.slice(0, 3).map((hh) => (
                            <button
                              key={hh.id}
                              type="button"
                              onClick={() => {
                                setSelectedResidentId(hh.id);
                                setActiveRole('patient');
                              }}
                              className="rounded-full bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-teal-800"
                            >
                              Demo Login: {hh.head_name} ({hh.village_name})
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setShowPatientSignUp((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>
                              {showPatientSignUp ? 'Hide Sign Up' : 'Resident Sign Up'}
                            </span>
                          </button>
                        </div>

                        {showPatientSignUp && (
                          <form
                            onSubmit={(e) => void handlePatientSignUp(e)}
                            className="mt-3 grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2"
                          >
                            <input
                              type="text"
                              required
                              value={pName}
                              onChange={(e) => setPName(e.target.value)}
                              placeholder="Full Name"
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <select
                              value={pVillage}
                              onChange={(e) => setPVillage(e.target.value)}
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                            >
                              <option value="Pine Valley">Pine Valley (Zone 1)</option>
                              <option value="Oakridge">Oakridge (Zone 2)</option>
                              <option value="Riverbend">Riverbend (Zone 3)</option>
                            </select>
                            <input
                              type="text"
                              value={pPhone}
                              onChange={(e) => setPPhone(e.target.value)}
                              placeholder="Phone (+1 555-0144)"
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <select
                              value={pMed}
                              onChange={(e) => setPMed(e.target.value)}
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                            >
                              <option value="Amlodipine 5mg">Amlodipine 5mg</option>
                              <option value="Metformin 500mg">Metformin 500mg</option>
                              <option value="Levothyroxine 50mcg">Levothyroxine 50mcg</option>
                              <option value="Atorvastatin 10mg">Atorvastatin 10mg</option>
                            </select>
                            <input
                              type="text"
                              value={pCond}
                              onChange={(e) => setPCond(e.target.value)}
                              placeholder="Condition (e.g., Hypertension)"
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
                            />
                            <button
                              type="submit"
                              className="sm:col-span-2 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800"
                            >
                              Create Resident Account &amp; Enter
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 2 & 3. Health Worker & Partner Pharmacy */}
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setActiveRole('healthWorker')}
                      className="flex flex-col justify-between rounded-3xl bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-800">
                          <HeartHandshake className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-extrabold text-slate-900">
                            2. {t.roles.healthWorker.title}
                          </h4>
                          <p className="mt-1 text-xs text-slate-500">
                            {t.roles.healthWorker.desc}
                          </p>
                        </div>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full bg-sky-700 px-3.5 py-1.5 text-xs font-bold text-white">
                        <span>Enter Assisted Care Portal</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveRole('pharmacy')}
                      className="flex flex-col justify-between rounded-3xl bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-extrabold text-slate-900">
                            3. {t.roles.pharmacy.title}
                          </h4>
                          <p className="mt-1 text-xs text-slate-500">
                            {t.roles.pharmacy.desc}
                          </p>
                        </div>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white">
                        <span>Enter Metro Central Pharmacy</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </div>

                  {/* 4. Community Carrier Card */}
                  <div className="rounded-3xl bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                        <Truck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-base font-extrabold text-slate-900">
                            4. {t.roles.carrier.title}
                          </h4>
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                            Trip Posting + Blind Privacy
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{t.roles.carrier.desc}</p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCarrierName('Alex Rivera (Daily Commuter)');
                              setCarrierType('commuter');
                              setActiveRole('carrier');
                            }}
                            className="rounded-full bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
                          >
                            Demo Login: Alex Rivera (Commuter)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCarrierName('County Transit Bus #402');
                              setCarrierType('bus');
                              setActiveRole('carrier');
                            }}
                            className="rounded-full bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-slate-900"
                          >
                            Demo Login: County Transit Bus #402
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowCarrierSignUp((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>
                              {showCarrierSignUp ? 'Hide Sign Up' : 'Carrier Sign Up'}
                            </span>
                          </button>
                        </div>

                        {showCarrierSignUp && (
                          <form
                            onSubmit={handleCarrierSignUp}
                            className="mt-3 grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2"
                          >
                            <input
                              type="text"
                              required
                              value={cNameInput}
                              onChange={(e) => setCNameInput(e.target.value)}
                              placeholder="Carrier / Driver Name"
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <select
                              value={cTypeInput}
                              onChange={(e) => setCTypeInput(e.target.value as CarrierType)}
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                            >
                              <option value="commuter">Daily Commuter</option>
                              <option value="bus">Transit Bus</option>
                              <option value="van">Supply / Dairy Van</option>
                              <option value="health_worker">Rural Health Van</option>
                            </select>
                            <div className="flex items-center justify-between gap-2 sm:col-span-2">
                              <span className="text-[11px] font-semibold text-emerald-700">
                                ✓ Gov ID Verification Ready
                              </span>
                              <button
                                type="submit"
                                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                              >
                                Register &amp; Post Trip
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 5. System Dispatch & Audit Log */}
                  <button
                    type="button"
                    onClick={() => setActiveRole('admin')}
                    className="flex w-full flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#14171a] p-4 text-left text-white shadow-sm transition hover:bg-slate-900 sm:p-5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#c8f547] text-slate-950">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-base font-extrabold">
                          5. {t.roles.admin.title}
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-300">{t.roles.admin.desc}</p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#c8f547] px-4 py-2 text-xs font-extrabold text-slate-950">
                      <span>Open Admin View</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                </div>
              </section>
            )}
          </main>
        </>
      ) : (
        /* =========================================================
           BENTO WORKSPACE SHELL (DARK SIDEBAR + LIGHT BENTO CANVAS)
           ========================================================= */
        <div className="mx-auto flex min-h-screen max-w-[1440px]">
          {/* Desktop Dark Obsidian Sidebar (Image 1 aesthetic) */}
          <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#14171a] p-5 text-white lg:flex print:hidden">
            <div>
              <button
                type="button"
                onClick={() => setActiveRole(null)}
                className="flex items-center gap-2.5 text-left"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c8f547] text-slate-950">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-base font-extrabold tracking-tight">{t.appName}</div>
                  <div className="text-[10px] font-medium text-slate-400">
                    Rural Rx Network
                  </div>
                </div>
              </button>

              <nav className="mt-7 space-y-1.5" aria-label="Workspace Navigation">
                {sidebarItems.map((item) => {
                  const isActive = activeRole === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveRole(item.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-full px-3.5 py-2.5 text-xs font-bold transition ${
                        isActive
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            isActive
                              ? 'bg-[#c8f547] text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Bottom Vibrant Lime Action Card (Image 1 aesthetic) */}
            <div className="space-y-3">
              <div className="rounded-3xl bg-[#c8f547] p-4 text-slate-950">
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Sparkles className="h-4 w-4" />
                  <span>Judge Demo Controls</span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-slate-800">
                  Advance corridor time or trigger emergency protocols anytime.
                </p>
                <div className="mt-3 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSubtleDemoClock()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-slate-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-[#c8f547]" />
                    <span>+1 Day Demo Clock</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmergencyOpen(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-rose-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{t.emergency911}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveRole(null)}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.switchRole}</span>
              </button>
            </div>
          </aside>

          {/* Main Workspace Canvas */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Workspace Top Bar */}
            <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#eef2f5]/95 backdrop-blur-md print:hidden">
              <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-6">
                {/* User / Role Avatar Pill */}
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-xs ${roleMeta[activeRole].accent}`}
                  >
                    {roleMeta[activeRole].initials}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-extrabold text-slate-900">
                      {roleMeta[activeRole].person}
                    </div>
                    <div className="truncate text-[11px] font-medium text-slate-500">
                      {roleMeta[activeRole].title}
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex max-w-full flex-wrap items-center gap-1.5">
                  <LanguageSwitch lang={lang} onChange={setLang} />

                  <button
                    type="button"
                    onClick={() => void handleSubtleDemoClock()}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 lg:hidden"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-teal-700" />
                    <span>+1 Day</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveRole(null)}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{t.switchRole}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEmergencyOpen(true)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-rose-500 lg:hidden"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{t.emergency911}</span>
                  </button>
                </div>
              </div>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-3 py-4 sm:px-6 sm:py-6">
              {clockToast && (
                <div className="rounded-2xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-950 shadow-xs">
                  {clockToast}
                </div>
              )}

              {store.isFallbackMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 shadow-xs print:hidden">
                  <div className="flex items-start gap-2">
                    <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <span className="font-extrabold">{t.fallbackBannerTitle}: </span>
                      <span>{t.fallbackBannerDesc}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={store.resetting}
                    onClick={() => void store.resetAndSeedDemoData()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    <RotateCcw
                      className={`h-3.5 w-3.5 ${store.resetting ? 'animate-spin' : ''}`}
                    />
                    <span>{store.resetting ? t.resetting : t.resetDemoData}</span>
                  </button>
                </div>
              )}

              {activeRole === 'patient' && activeResident && (
                <PatientPortalView
                  t={t}
                  resident={activeResident}
                  medicines={store.medicines}
                  orders={store.orders}
                  routes={store.routes}
                  custodyLogs={store.custodyLogs}
                  onRequestRefill={(hhId, medName, rxPhotoUrl) =>
                    store.createRefillOrder({
                      householdId: hhId,
                      medicineName: medName,
                      prescriptionSource: 'Repeat Rx',
                      rxPhotoUrl,
                    })
                  }
                  onLinkTelehealth={(hhId, rxPhotoUrl) =>
                    store.linkTelehealthRx(hhId, rxPhotoUrl)
                  }
                  onReportMissingItem={store.reportMissingItemHandover}
                  onReportDamaged={(orderId) => store.reportDamagedSeal(orderId)}
                  onRateCarrier={store.rateCarrier}
                  onOpenEmergency={() => setEmergencyOpen(true)}
                />
              )}

              {activeRole === 'healthWorker' && (
                <HealthWorkerView
                  t={t}
                  households={store.households}
                  medicines={store.medicines}
                  orders={store.orders}
                  onRaiseAssistedRefill={(hhId, medName, rxPhotoUrl) =>
                    store.createRefillOrder({
                      householdId: hhId,
                      medicineName: medName,
                      prescriptionSource: 'Repeat Rx',
                      rxPhotoUrl,
                    })
                  }
                  onRegisterResident={store.registerResident}
                />
              )}

              {activeRole === 'pharmacy' && (
                <PharmacyView
                  t={t}
                  households={store.households}
                  orders={store.orders}
                  routes={store.routes}
                  recentPickupBanner={store.recentPickupBanner}
                  onDismissPickupBanner={store.dismissPickupBanner}
                  onToggleGeneric={store.toggleGenericEquivalent}
                  onRejectOrder={store.rejectOrder}
                  onPackAndSeal={store.packAndSealOrder}
                />
              )}

              {activeRole === 'carrier' && (
                <CarrierView
                  t={t}
                  carrierName={carrierName}
                  carrierType={carrierType}
                  households={store.households}
                  orders={store.orders}
                  routes={store.routes}
                  onPostTrip={store.postCarrierTrip}
                  onConfirmPickup={store.confirmCarrierPickup}
                  onMarkArrived={store.markCarrierArrived}
                  onCompleteHandoverWithOtp={store.verifyTwoKeyHandover}
                  onCompleteAlternateHandover={store.completeAlternateHandover}
                  onToggleReceiverPunctual={store.toggleReceiverPunctual}
                  onReportMissingItem={store.reportMissingItemHandover}
                />
              )}

              {activeRole === 'admin' && (
                <AdminDispatchAuditView
                  t={t}
                  households={store.households}
                  orders={store.orders}
                  routes={store.routes}
                  custodyLogs={store.custodyLogs}
                  onSimulateGlobalDay={store.simulateGlobalDayPassing}
                  onSimulateCarrierArrival={store.simulateAnyCarrierArrival}
                  onAutoAssignBestRoute={store.autoAssignBestRoute}
                  onSimulateFallback={store.simulateBatchFallback}
                  onSimulateTamper={store.simulateRecordTampering}
                />
              )}
            </main>
          </div>
        </div>
      )}

      {/* Footer with Reset & Seed Demo Data button */}
      <footer className="mx-auto max-w-6xl px-3 pb-8 pt-2 sm:px-6 print:hidden">
        <div className="bento-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span>
              MediRelay • {store.isFallbackMode ? 'Local Demo Mode' : 'Supabase Live Sync'}
            </span>
          </div>

          <button
            type="button"
            disabled={store.resetting}
            onClick={() => void store.resetAndSeedDemoData()}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${store.resetting ? 'animate-spin' : ''}`} />
            <span>{store.resetting ? t.resetting : t.resetDemoData}</span>
          </button>
        </div>
      </footer>

      {/* 911 / Local EMS Emergency Modal */}
      {emergencyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-rose-300 bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="h-6 w-6 shrink-0" />
                <h2 className="text-base font-extrabold">{t.emergencyTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEmergencyOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-700">
              {t.emergencyBody}
            </p>

            <div className="mt-4 space-y-2.5">
              <a
                href="tel:911"
                className="flex items-center justify-between rounded-2xl bg-rose-600 px-4 py-3 text-white shadow-xs transition hover:bg-rose-700"
              >
                <span className="flex items-center gap-2 text-xs font-bold">
                  <Phone className="h-4 w-4" />
                  {t.ems911Label}
                </span>
                <span className="font-mono text-base font-extrabold">911</span>
              </a>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <Hospital className="h-4 w-4 text-teal-700" />
                  {t.clinicPineLabel}
                </span>
                <span className="font-mono font-bold text-slate-900">(555) 234-0911</span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <Hospital className="h-4 w-4 text-teal-700" />
                  {t.clinicOakridgeLabel}
                </span>
                <span className="font-mono font-bold text-slate-900">(555) 391-0911</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setEmergencyOpen(false)}
              className="mt-4 w-full rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
