'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarPlus,
  Database,
  Globe,
  HeartHandshake,
  HeartPulse,
  Hospital,
  LogOut,
  Phone,
  RotateCcw,
  ShieldCheck,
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

  // Subtle Demo Clock toast
  const [clockToast, setClockToast] = useState<string | null>(null);

  const store = useDawaSaathiStore();
  const t = TRANSLATIONS[lang];

  const activeResident =
    store.households.find((h) => h.id === selectedResidentId) ?? store.households[0];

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

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-teal-800/20 bg-teal-800 text-white shadow-sm print:hidden">
        <div className="mx-auto max-w-4xl px-3 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveRole(null)}
              className="flex min-w-0 items-center gap-2 text-left"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <HeartPulse className="h-5 w-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-extrabold leading-tight tracking-tight sm:text-lg">
                  {t.appName}
                </h1>
                <p className="truncate text-[11px] font-medium text-teal-100">{t.subtitle}</p>
              </div>
            </button>

            <div className="flex max-w-full flex-wrap items-center gap-1.5">
              {/* Language Switcher: English | Español | हिन्दी */}
              <div className="inline-flex items-center rounded-xl bg-teal-900/80 p-0.5 ring-1 ring-white/15">
                <Globe className="ml-1.5 mr-1 hidden h-3.5 w-3.5 text-teal-200 sm:block" />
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
                    onClick={() => setLang(item.code)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      lang === item.code
                        ? 'bg-white text-teal-900 shadow-xs'
                        : 'text-teal-100 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Emergency 911 / Local EMS */}
              <button
                type="button"
                onClick={() => setEmergencyOpen(true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-sm ring-1 ring-rose-300/60 transition hover:bg-rose-500 active:scale-95"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{t.emergency911}</span>
              </button>
            </div>
          </div>

          {/* Quick Judge / Role Switch Bar when signed into a role */}
          {activeRole !== null && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-teal-700/70 pt-2">
              <button
                type="button"
                onClick={() => setActiveRole(null)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.switchRole}</span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleSubtleDemoClock()}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-900/80 px-2.5 py-1 text-[11px] font-bold text-teal-100 ring-1 ring-white/15 transition hover:bg-teal-900"
                >
                  <CalendarPlus className="h-3 w-3 text-amber-300" />
                  <span>+1 Day Clock</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl space-y-4 px-3 py-4 sm:px-4">
        {clockToast && (
          <div className="rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2.5 text-xs font-bold text-indigo-950 shadow-xs">
            {clockToast}
          </div>
        )}

        {/* Graceful Local Fallback Banner */}
        {store.isFallbackMode && (
          <div className="flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 shadow-xs print:hidden">
            <div className="flex items-start gap-2">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <div className="font-extrabold">{t.fallbackBannerTitle}</div>
                <p className="mt-0.5 text-amber-900">{t.fallbackBannerDesc}</p>
              </div>
            </div>
            <button
              type="button"
              disabled={store.resetting}
              onClick={() => void store.resetAndSeedDemoData()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${store.resetting ? 'animate-spin' : ''}`} />
              <span>{store.resetting ? t.resetting : t.resetDemoData}</span>
            </button>
          </div>
        )}

        {store.loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-medium text-slate-500">
            Loading MediRelay supply network…
          </div>
        ) : activeRole === null ? (
          /* LANDING "DOOR" PORTAL */
          <div className="space-y-4">
            <section className="rounded-2xl border border-teal-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">{t.portalTitle}</h2>
                  <p className="mt-1 text-xs text-slate-600">{t.portalSubtitle}</p>
                </div>
                <span className="rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800 ring-1 ring-teal-200">
                  Metro Central ↔ Pine Valley • Oakridge • Riverbend
                </span>
              </div>
            </section>

            {/* 1. Patient / Resident Card (Demo Login OR Sign Up) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-800">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-900">
                    1. {t.roles.patient.title}
                  </h3>
                  <p className="text-xs text-slate-500">{t.roles.patient.desc}</p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {store.households.slice(0, 3).map((hh) => (
                      <button
                        key={hh.id}
                        type="button"
                        onClick={() => {
                          setSelectedResidentId(hh.id);
                          setActiveRole('patient');
                        }}
                        className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-teal-800"
                      >
                        Demo Login: {hh.head_name} ({hh.village_name})
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowPatientSignUp((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{showPatientSignUp ? 'Hide Sign Up' : 'Resident Sign Up'}</span>
                    </button>
                  </div>

                  {showPatientSignUp && (
                    <form
                      onSubmit={(e) => void handlePatientSignUp(e)}
                      className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2"
                    >
                      <input
                        type="text"
                        required
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        placeholder="Full Name"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <select
                        value={pVillage}
                        onChange={(e) => setPVillage(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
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
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <select
                        value={pMed}
                        onChange={(e) => setPMed(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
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
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs sm:col-span-2"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-2 rounded-lg bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        Create Resident Account & Enter
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </section>

            {/* 2 & 3. Health Worker & Partner Pharmacy */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setActiveRole('healthWorker')}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-teal-400 hover:shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                    <HeartHandshake className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      2. {t.roles.healthWorker.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {t.roles.healthWorker.desc}
                    </p>
                  </div>
                </div>
                <span className="mt-3 inline-flex self-start rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-bold text-white">
                  Enter Assisted Care Portal →
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveRole('pharmacy')}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-teal-400 hover:shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      3. {t.roles.pharmacy.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">{t.roles.pharmacy.desc}</p>
                  </div>
                </div>
                <span className="mt-3 inline-flex self-start rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white">
                  Enter Metro Central Pharmacy →
                </span>
              </button>
            </div>

            {/* 4. Community Carrier Card (Demo Login OR Sign Up) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <Truck className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-900">
                    4. {t.roles.carrier.title}
                  </h3>
                  <p className="text-xs text-slate-500">{t.roles.carrier.desc}</p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCarrierName('Alex Rivera (Daily Commuter)');
                        setCarrierType('commuter');
                        setActiveRole('carrier');
                      }}
                      className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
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
                      className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-900"
                    >
                      Demo Login: County Transit Bus #402
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCarrierSignUp((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{showCarrierSignUp ? 'Hide Sign Up' : 'Carrier Sign Up'}</span>
                    </button>
                  </div>

                  {showCarrierSignUp && (
                    <form
                      onSubmit={handleCarrierSignUp}
                      className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2"
                    >
                      <input
                        type="text"
                        required
                        value={cNameInput}
                        onChange={(e) => setCNameInput(e.target.value)}
                        placeholder="Carrier / Driver Name"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <select
                        value={cTypeInput}
                        onChange={(e) => setCTypeInput(e.target.value as CarrierType)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
                      >
                        <option value="commuter">Daily Commuter</option>
                        <option value="bus">Transit Bus</option>
                        <option value="van">Supply / Dairy Van</option>
                        <option value="health_worker">Rural Health Van</option>
                      </select>
                      <div className="sm:col-span-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-emerald-700">
                          ✓ Gov ID Verification Ready
                        </span>
                        <button
                          type="submit"
                          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          Register & Post Trip
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </section>

            {/* 5. System Dispatch & Audit Log (Admin / Judge View) */}
            <button
              type="button"
              onClick={() => setActiveRole('admin')}
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-900 bg-slate-900 p-4 text-left text-white shadow-xs transition hover:bg-slate-800"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold">5. {t.roles.admin.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-300">{t.roles.admin.desc}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950">
                Open Admin View →
              </span>
            </button>
          </div>
        ) : (
          /* ACTIVE ROLE PORTAL */
          <>
            {activeRole === 'patient' && activeResident && (
              <PatientPortalView
                t={t}
                resident={activeResident}
                medicines={store.medicines}
                orders={store.orders}
                custodyLogs={store.custodyLogs}
                onRequestRefill={(hhId, medName) =>
                  store.createRefillOrder({
                    householdId: hhId,
                    medicineName: medName,
                    prescriptionSource: 'Repeat Rx',
                  })
                }
                onLinkTelehealth={store.linkTelehealthRx}
                onVerifyHandover={store.verifyTwoKeyHandover}
                onReportDamaged={store.reportDamagedSeal}
                onOpenEmergency={() => setEmergencyOpen(true)}
              />
            )}

            {activeRole === 'healthWorker' && (
              <HealthWorkerView
                t={t}
                households={store.households}
                medicines={store.medicines}
                orders={store.orders}
                onRaiseAssistedRefill={(hhId, medName) =>
                  store.createRefillOrder({
                    householdId: hhId,
                    medicineName: medName,
                    prescriptionSource: 'Repeat Rx',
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
                onToggleGeneric={store.toggleGenericEquivalent}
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
                onAutoAssignBestRoute={store.autoAssignBestRoute}
                onSimulateFallback={store.simulateBatchFallback}
                onSimulateTamper={store.simulateRecordTampering}
              />
            )}
          </>
        )}
      </main>

      {/* Footer with Reset & Seed Demo Data button */}
      <footer className="mx-auto max-w-4xl px-3 pb-8 pt-2 sm:px-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-300 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="h-6 w-6 shrink-0" />
                <h2 className="text-base font-extrabold">{t.emergencyTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEmergencyOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
                className="flex items-center justify-between rounded-xl bg-rose-600 px-4 py-3 text-white shadow-xs transition hover:bg-rose-700"
              >
                <span className="flex items-center gap-2 text-xs font-bold">
                  <Phone className="h-4 w-4" />
                  {t.ems911Label}
                </span>
                <span className="font-mono text-base font-extrabold">911</span>
              </a>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <Hospital className="h-4 w-4 text-teal-700" />
                  {t.clinicPineLabel}
                </span>
                <span className="font-mono font-bold text-slate-900">(555) 234-0911</span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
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
              className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
