'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Database,
  Globe,
  HeartPulse,
  Hospital,
  Phone,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { HealthWorkerView } from './HealthWorkerView';
import { PharmacyView } from './PharmacyView';
import { ReceiverAuditView } from './ReceiverAuditView';
import { SaathiView } from './SaathiView';
import { VillagerView } from './VillagerView';
import { TRANSLATIONS } from '@/lib/translations';
import type { Language } from '@/lib/types';
import { useDawaSaathiStore } from '@/lib/useDawaSaathiStore';

type RoleTab = 'villager' | 'healthWorker' | 'pharmacy' | 'saathi' | 'receiver';

export function DawaSaathiApp() {
  const [activeTab, setActiveTab] = useState<RoleTab>('villager');
  const [lang, setLang] = useState<Language>('en');
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  const store = useDawaSaathiStore();
  const t = TRANSLATIONS[lang];

  const roleTabs: Array<{ id: RoleTab; label: string }> = [
    { id: 'villager', label: t.tabs.villager },
    { id: 'healthWorker', label: t.tabs.healthWorker },
    { id: 'pharmacy', label: t.tabs.pharmacy },
    { id: 'saathi', label: t.tabs.saathi },
    { id: 'receiver', label: t.tabs.receiver },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Sticky Mobile-First Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-teal-800/20 bg-teal-800 text-white shadow-sm">
        <div className="mx-auto max-w-4xl px-3 py-2.5 sm:px-4">
          {/* Top Row: Brand + Language + 108 Emergency */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <HeartPulse className="h-5 w-5 text-amber-300" />
              </div>
              <div>
                <h1 className="text-base font-extrabold leading-tight tracking-tight sm:text-lg">
                  {t.appName}
                </h1>
                <p className="text-[11px] font-medium text-teal-100">
                  {t.corridorBadge}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Language Switcher */}
              <div className="inline-flex items-center rounded-xl bg-teal-900/80 p-0.5 ring-1 ring-white/15">
                <Globe className="ml-1.5 mr-1 hidden h-3.5 w-3.5 text-teal-200 sm:block" />
                {(
                  [
                    { code: 'en', label: 'EN' },
                    { code: 'hi', label: 'हिन्दी' },
                    { code: 'or', label: 'ଓଡ଼ିଆ' },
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

              {/* Always-Visible Red 108 Emergency Button */}
              <button
                type="button"
                onClick={() => setEmergencyOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-sm ring-1 ring-rose-300/60 transition hover:bg-rose-500 active:scale-95"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{t.emergency108}</span>
              </button>
            </div>
          </div>

          {/* Role Switcher Tabs (Horizontally scrollable on 390px mobile) */}
          <nav
            aria-label="Role Views"
            className="-mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-1 no-scrollbar"
          >
            {roleTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow-xs'
                      : 'bg-teal-900/60 text-teal-100 hover:bg-teal-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-4xl space-y-4 px-3 py-4 sm:px-4">
        {/* Graceful Local-State Fallback Banner */}
        {store.isFallbackMode && (
          <div className="flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 shadow-xs">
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
            Loading Dawa Saathi supply chain state…
          </div>
        ) : (
          <>
            {activeTab === 'villager' && (
              <VillagerView
                t={t}
                households={store.households}
                medicines={store.medicines}
                orders={store.orders}
                onSimulateDay={store.simulateDayPassing}
                onLinkESanjeevani={store.linkESanjeevaniRx}
                onIvrRequestRefill={(hhId, medName) =>
                  store.createRefillOrder({
                    householdId: hhId,
                    medicineName: medName,
                    prescriptionSource: 'Repeat Rx',
                  })
                }
                onOpenEmergency={() => setEmergencyOpen(true)}
              />
            )}

            {activeTab === 'healthWorker' && (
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
              />
            )}

            {activeTab === 'pharmacy' && (
              <PharmacyView
                t={t}
                households={store.households}
                orders={store.orders}
                routes={store.routes}
                onToggleJanAushadhi={store.toggleJanAushadhi}
                onPackAndSeal={store.packAndSealOrder}
                onAutoAssignBestRoute={store.autoAssignBestRoute}
                onSimulateFallback={store.simulateBatchFallback}
              />
            )}

            {activeTab === 'saathi' && (
              <SaathiView
                t={t}
                households={store.households}
                orders={store.orders}
                routes={store.routes}
                onConfirmPickup={store.confirmSaathiPickup}
              />
            )}

            {activeTab === 'receiver' && (
              <ReceiverAuditView
                t={t}
                households={store.households}
                orders={store.orders}
                custodyLogs={store.custodyLogs}
                onVerifyHandover={store.verifyTwoKeyHandover}
                onSimulateTamper={store.simulateRecordTampering}
              />
            )}
          </>
        )}
      </main>

      {/* Footer with Reset & Seed Demo Data button */}
      <footer className="mx-auto max-w-4xl px-3 pb-8 pt-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span>
              Dawa Saathi • {store.isFallbackMode ? 'Local Demo Mode' : 'Supabase Live Sync'}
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

      {/* 108 Emergency Modal */}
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
                href="tel:108"
                className="flex items-center justify-between rounded-xl bg-rose-600 px-4 py-3 text-white shadow-xs transition hover:bg-rose-700"
              >
                <span className="flex items-center gap-2 text-xs font-bold">
                  <Phone className="h-4 w-4" />
                  {t.ambulanceLabel}
                </span>
                <span className="font-mono text-base font-extrabold">108</span>
              </a>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <Hospital className="h-4 w-4 text-teal-700" />
                  {t.phcKhurdaLabel}
                </span>
                <span className="font-mono font-bold text-slate-900">06755-220108</span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <Hospital className="h-4 w-4 text-teal-700" />
                  {t.phcNayagarhLabel}
                </span>
                <span className="font-mono font-bold text-slate-900">06753-252104</span>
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
