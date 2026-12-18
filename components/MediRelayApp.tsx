'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Database,
  Globe,
  HeartHandshake,
  HeartPulse,
  History,
  Hospital,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Navigation,
  Package,
  Phone,
  Pill,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdminDispatchAuditView,
  type AdminSection,
} from './AdminDispatchAuditView';
import { CarrierView, type CarrierSection } from './CarrierView';
import {
  HealthWorkerView,
  type HealthWorkerSection,
} from './HealthWorkerView';
import {
  PatientPortalView,
  type PatientSection,
} from './PatientPortalView';
import { PharmacyView, type PharmacySection } from './PharmacyView';
import { VILLAGES } from '@/lib/routeMatch';
import { TRANSLATIONS } from '@/lib/translations';
import type { CarrierType, Language } from '@/lib/types';
import { useDawaSaathiStore } from '@/lib/useDawaSaathiStore';

type ActiveRole = 'patient' | 'healthWorker' | 'pharmacy' | 'carrier' | 'admin' | null;

const JUDGE_STORAGE_KEY = 'medirelay_judge_mode';

function LanguageSwitch({
  lang,
  onChange,
}: {
  lang: Language;
  onChange: (l: Language) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-full bg-slate-100 p-0.5 ring-1 ring-slate-200">
      <Globe className="ml-2 mr-1 hidden h-3.5 w-3.5 text-teal-700 sm:block" />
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
              ? 'bg-teal-700 text-white shadow-xs'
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
  const [showJudgeDoor, setShowJudgeDoor] = useState(false);
  const [isJudgeMode, setIsJudgeMode] = useState(false);
  const [lang, setLang] = useState<Language>('en');
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  // Per-role scoped section navigation
  const [patientSection, setPatientSection] = useState<PatientSection>('medicines');
  const [hwSection, setHwSection] = useState<HealthWorkerSection>('all');
  const [pharmacySection, setPharmacySection] = useState<PharmacySection>('all');
  const [carrierSection, setCarrierSection] = useState<CarrierSection>('all');
  const [adminSection, setAdminSection] = useState<AdminSection>('all');

  // Public Sign In / Create Account state
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [signInIdentifier, setSignInIdentifier] = useState('');
  const [signInSecret, setSignInSecret] = useState('');
  const [signUpRole, setSignUpRole] = useState<'patient' | 'carrier'>('patient');
  const [signUpName, setSignUpName] = useState('');
  const [signUpContact, setSignUpContact] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpVillage, setSignUpVillage] = useState<string>(VILLAGES[0]);
  const [signUpMed, setSignUpMed] = useState('Amlodipine 5mg');
  const [signUpCarrierType, setSignUpCarrierType] = useState<CarrierType>('commuter');
  const [authError, setAuthError] = useState<string | null>(null);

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

  useEffect(() => {
    let active = true;
    const syncJudge = async () => {
      if (!active || typeof window === 'undefined') return;
      const saved = window.sessionStorage.getItem(JUDGE_STORAGE_KEY) === '1';
      if (saved) setIsJudgeMode(true);
    };
    void syncJudge();
    return () => {
      active = false;
    };
  }, []);

  const enterRole = (role: Exclude<ActiveRole, null>, judge: boolean) => {
    setIsJudgeMode(judge);
    if (typeof window !== 'undefined') {
      if (judge) {
        window.sessionStorage.setItem(JUDGE_STORAGE_KEY, '1');
      } else {
        window.sessionStorage.removeItem(JUDGE_STORAGE_KEY);
      }
    }
    setActiveRole(role);
  };

  const signOutToLanding = () => {
    setActiveRole(null);
    setShowJudgeDoor(false);
    setIsJudgeMode(false);
    setSignInIdentifier('');
    setSignInSecret('');
    setAuthError(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(JUDGE_STORAGE_KEY);
    }
  };

  const switchRoleInJudgeMode = () => {
    setActiveRole(null);
    setShowJudgeDoor(true);
  };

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

  const residentIncomingCount = useMemo(() => {
    if (!activeResident) return 0;
    return store.orders.filter(
      (o) =>
        o.household_id === activeResident.id &&
        (o.status === 'ASSIGNED' ||
          o.status === 'PICKED_UP' ||
          o.status === 'ARRIVED' ||
          o.status === 'FALLBACK_COURIER')
    ).length;
  }, [activeResident, store.orders]);

  const residentUnreadMsgs = useMemo(() => {
    if (!activeResident) return 0;
    const myOrderIds = new Set(
      store.orders.filter((o) => o.household_id === activeResident.id).map((o) => o.id)
    );
    return store.orderMessages.filter(
      (m) => myOrderIds.has(m.order_id) && !m.is_read && m.sender_role === 'carrier'
    ).length;
  }, [activeResident, store.orderMessages, store.orders]);

  const carrierUnreadMsgs = useMemo(
    () =>
      store.orderMessages.filter((m) => !m.is_read && m.sender_role === 'patient')
        .length,
    [store.orderMessages]
  );

  const handleStandardSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const idQuery = signInIdentifier.trim().toLowerCase();
    if (!idQuery || !signInSecret.trim()) {
      setAuthError('Please enter your email or phone and password/OTP.');
      return;
    }

    // Match carrier if email/name mentions a carrier
    const matchedCarrier = store.routes.find((r) =>
      r.carrier_name.toLowerCase().includes(idQuery)
    );
    if (matchedCarrier || idQuery.includes('carrier') || idQuery.includes('alex')) {
      setCarrierName(matchedCarrier?.carrier_name ?? 'Alex Rivera (Daily Commuter)');
      setCarrierType(matchedCarrier?.carrier_type ?? 'commuter');
      setCarrierSection('all');
      enterRole('carrier', false);
      return;
    }

    // Match resident by name/phone or default to first resident
    const matchedHh =
      store.households.find(
        (h) =>
          h.head_name.toLowerCase().includes(idQuery) ||
          h.phone.toLowerCase().includes(idQuery)
      ) ?? store.households[0];

    if (matchedHh) {
      setSelectedResidentId(matchedHh.id);
    }
    setPatientSection('medicines');
    enterRole('patient', false);
  };

  const handleStandardSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!signUpName.trim() || !signUpContact.trim() || !signUpPassword.trim()) {
      setAuthError('Please fill in your name, contact info, and password.');
      return;
    }

    if (signUpRole === 'patient') {
      const created = await store.registerResident({
        headName: signUpName,
        villageName: signUpVillage,
        phone: signUpContact,
        medicineName: signUpMed,
        condition: 'Chronic Care',
        daysLeft: 12,
      });
      setSelectedResidentId(created.id);
      setPatientSection('medicines');
      enterRole('patient', false);
    } else {
      setCarrierName(signUpName.trim());
      setCarrierType(signUpCarrierType);
      setCarrierSection('all');
      enterRole('carrier', false);
    }
  };

  const handleJudgePatientSignUp = async (e: React.FormEvent) => {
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
    setPatientSection('medicines');
    enterRole('patient', true);
  };

  const handleJudgeCarrierSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cNameInput.trim()) return;
    setCarrierName(cNameInput.trim());
    setCarrierType(cTypeInput);
    setShowCarrierSignUp(false);
    setCNameInput('');
    setCarrierSection('all');
    enterRole('carrier', true);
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

  // Strictly role-scoped sidebar items (short labels so nothing truncates with ...)
  const scopedNavItems = useMemo(() => {
    if (activeRole === 'patient') {
      return [
        {
          id: 'medicines',
          label: 'My Medicines',
          badge: undefined as number | undefined,
          icon: <Pill className="h-4 w-4 shrink-0" />,
          active: patientSection === 'medicines',
          onSelect: () => setPatientSection('medicines'),
        },
        {
          id: 'deliveries',
          label: 'Incoming',
          badge: residentIncomingCount > 0 ? residentIncomingCount : undefined,
          icon: <Package className="h-4 w-4 shrink-0" />,
          active: patientSection === 'deliveries',
          onSelect: () => setPatientSection('deliveries'),
        },
        {
          id: 'messages',
          label: 'Messages',
          badge: residentUnreadMsgs > 0 ? residentUnreadMsgs : undefined,
          icon: <MessageSquare className="h-4 w-4 shrink-0" />,
          active: patientSection === 'messages',
          onSelect: () => setPatientSection('messages'),
        },
        {
          id: 'history',
          label: 'Order History',
          badge: undefined as number | undefined,
          icon: <History className="h-4 w-4 shrink-0" />,
          active: patientSection === 'history',
          onSelect: () => setPatientSection('history'),
        },
      ];
    }

    if (activeRole === 'healthWorker') {
      return [
        {
          id: 'all',
          label: 'Overview',
          badge: undefined,
          icon: <HeartHandshake className="h-4 w-4 shrink-0" />,
          active: hwSection === 'all',
          onSelect: () => setHwSection('all'),
        },
        {
          id: 'roster',
          label: 'Care Roster',
          badge: store.households.length,
          icon: <UserCheck className="h-4 w-4 shrink-0" />,
          active: hwSection === 'roster',
          onSelect: () => setHwSection('roster'),
        },
        {
          id: 'register',
          label: 'Add Resident',
          badge: undefined,
          icon: <UserPlus className="h-4 w-4 shrink-0" />,
          active: hwSection === 'register',
          onSelect: () => setHwSection('register'),
        },
        {
          id: 'demand',
          label: 'Zone Demand',
          badge: counts.lowStock,
          icon: <Activity className="h-4 w-4 shrink-0" />,
          active: hwSection === 'demand',
          onSelect: () => setHwSection('demand'),
        },
      ];
    }

    if (activeRole === 'pharmacy') {
      return [
        {
          id: 'all',
          label: 'Fulfillment',
          badge: undefined,
          icon: <Building2 className="h-4 w-4 shrink-0" />,
          active: pharmacySection === 'all',
          onSelect: () => setPharmacySection('all'),
        },
        {
          id: 'pending',
          label: 'Pending Rx',
          badge: counts.pendingRx,
          icon: <Pill className="h-4 w-4 shrink-0" />,
          active: pharmacySection === 'pending',
          onSelect: () => setPharmacySection('pending'),
        },
        {
          id: 'shelf',
          label: 'Active Shelf',
          badge: store.orders.filter(
            (o) => o.status === 'PHARMACY_PACKED' || o.status === 'ASSIGNED'
          ).length,
          icon: <Package className="h-4 w-4 shrink-0" />,
          active: pharmacySection === 'shelf',
          onSelect: () => setPharmacySection('shelf'),
        },
        {
          id: 'history',
          label: 'Dispatched',
          badge: undefined,
          icon: <History className="h-4 w-4 shrink-0" />,
          active: pharmacySection === 'history',
          onSelect: () => setPharmacySection('history'),
        },
      ];
    }

    if (activeRole === 'carrier') {
      return [
        {
          id: 'all',
          label: 'Dashboard',
          badge: undefined,
          icon: <Truck className="h-4 w-4 shrink-0" />,
          active: carrierSection === 'all',
          onSelect: () => setCarrierSection('all'),
        },
        {
          id: 'wallet',
          label: 'Wallet',
          badge: undefined,
          icon: <Wallet className="h-4 w-4 shrink-0" />,
          active: carrierSection === 'wallet',
          onSelect: () => setCarrierSection('wallet'),
        },
        {
          id: 'postTrip',
          label: 'Post Trip',
          badge: undefined,
          icon: <Navigation className="h-4 w-4 shrink-0" />,
          active: carrierSection === 'postTrip',
          onSelect: () => setCarrierSection('postTrip'),
        },
        {
          id: 'deliveries',
          label: 'Deliveries',
          badge: counts.carrierTransit,
          icon: <Package className="h-4 w-4 shrink-0" />,
          active: carrierSection === 'deliveries',
          onSelect: () => setCarrierSection('deliveries'),
        },
        {
          id: 'messages',
          label: 'Messages',
          badge: carrierUnreadMsgs > 0 ? carrierUnreadMsgs : undefined,
          icon: <MessageSquare className="h-4 w-4 shrink-0" />,
          active: carrierSection === 'messages',
          onSelect: () => setCarrierSection('messages'),
        },
      ];
    }

    // Admin sees full system sections
    return [
      {
        id: 'all',
        label: 'All Operations',
        badge: undefined,
        icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
        active: adminSection === 'all',
        onSelect: () => setAdminSection('all'),
      },
      {
        id: 'telemetry',
        label: 'STEM Telemetry',
        badge: undefined,
        icon: <Activity className="h-4 w-4 shrink-0" />,
        active: adminSection === 'telemetry',
        onSelect: () => setAdminSection('telemetry'),
      },
      {
        id: 'dispatch',
        label: 'Route Match',
        badge: counts.packedReady,
        icon: <Truck className="h-4 w-4 shrink-0" />,
        active: adminSection === 'dispatch',
        onSelect: () => setAdminSection('dispatch'),
      },
      {
        id: 'evidence',
        label: 'Photo Evidence',
        badge: undefined,
        icon: <Camera className="h-4 w-4 shrink-0" />,
        active: adminSection === 'evidence',
        onSelect: () => setAdminSection('evidence'),
      },
      {
        id: 'audit',
        label: 'Audit Ledger',
        badge: counts.auditBlocks,
        icon: <Lock className="h-4 w-4 shrink-0" />,
        active: adminSection === 'audit',
        onSelect: () => setAdminSection('audit'),
      },
    ];
  }, [
    activeRole,
    adminSection,
    carrierSection,
    carrierUnreadMsgs,
    counts.auditBlocks,
    counts.carrierTransit,
    counts.lowStock,
    counts.packedReady,
    counts.pendingRx,
    hwSection,
    patientSection,
    pharmacySection,
    residentIncomingCount,
    residentUnreadMsgs,
    store.households.length,
    store.orders,
  ]);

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
           PUBLIC LANDING PAGE (SIGN IN / SIGN UP) + JUDGE ACCESS DOOR
           ========================================================= */
        <>
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md print:hidden">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-6">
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

          <main className="mx-auto max-w-5xl space-y-5 px-3 py-6 sm:px-6 sm:py-10">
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

            {!showJudgeDoor ? (
              /* CLEAN PUBLIC SIGN IN / CREATE ACCOUNT CARD */
              <div className="mx-auto max-w-md space-y-4">
                <section className="bento-card overflow-hidden p-6 sm:p-7">
                  <div className="text-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800 ring-1 ring-teal-200">
                      Pine Valley &bull; Oakridge &bull; Riverbend
                    </span>
                    <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
                      Welcome to {t.appName}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Sign in to track chronic prescriptions, verify sealed deliveries, or post rural transit trips.
                    </p>
                  </div>

                  {/* Sign In / Create Account Tabs */}
                  <div className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('signin');
                        setAuthError(null);
                      }}
                      className={`rounded-full py-2 text-xs font-bold transition ${
                        authTab === 'signin'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('signup');
                        setAuthError(null);
                      }}
                      className={`rounded-full py-2 text-xs font-bold transition ${
                        authTab === 'signup'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>

                  {authError && (
                    <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">
                      {authError}
                    </p>
                  )}

                  {authTab === 'signin' ? (
                    <form onSubmit={handleStandardSignIn} className="mt-4 space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Email or Phone
                        </label>
                        <input
                          type="text"
                          required
                          value={signInIdentifier}
                          onChange={(e) => setSignInIdentifier(e.target.value)}
                          placeholder="e.g., elena@pinevalley.org or +1 555-234-8910"
                          className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Password or Demo OTP
                        </label>
                        <input
                          type="password"
                          required
                          value={signInSecret}
                          onChange={(e) => setSignInSecret(e.target.value)}
                          placeholder="Enter password or 4-digit OTP"
                          className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-teal-700 px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-teal-800"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>Sign In to MediRelay</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={(e) => void handleStandardSignUp(e)} className="mt-4 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSignUpRole('patient')}
                          className={`rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                            signUpRole === 'patient'
                              ? 'border-teal-600 bg-teal-50 text-teal-900'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          Resident / Patient
                        </button>
                        <button
                          type="button"
                          onClick={() => setSignUpRole('carrier')}
                          className={`rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                            signUpRole === 'carrier'
                              ? 'border-amber-500 bg-amber-50 text-amber-950'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          Community Carrier
                        </button>
                      </div>

                      <input
                        type="text"
                        required
                        value={signUpName}
                        onChange={(e) => setSignUpName(e.target.value)}
                        placeholder="Full Name"
                        className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900"
                      />
                      <input
                        type="text"
                        required
                        value={signUpContact}
                        onChange={(e) => setSignUpContact(e.target.value)}
                        placeholder="Email or Phone (+1 555-0199)"
                        className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900"
                      />
                      <input
                        type="password"
                        required
                        value={signUpPassword}
                        onChange={(e) => setSignUpPassword(e.target.value)}
                        placeholder="Create Password"
                        className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900"
                      />

                      {signUpRole === 'patient' ? (
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={signUpVillage}
                            onChange={(e) => setSignUpVillage(e.target.value)}
                            className="rounded-2xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold"
                          >
                            <option value="Pine Valley">Pine Valley (Zone 1)</option>
                            <option value="Oakridge">Oakridge (Zone 2)</option>
                            <option value="Riverbend">Riverbend (Zone 3)</option>
                          </select>
                          <select
                            value={signUpMed}
                            onChange={(e) => setSignUpMed(e.target.value)}
                            className="rounded-2xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold"
                          >
                            <option value="Amlodipine 5mg">Amlodipine 5mg</option>
                            <option value="Metformin 500mg">Metformin 500mg</option>
                            <option value="Levothyroxine 50mcg">Levothyroxine 50mcg</option>
                            <option value="Atorvastatin 10mg">Atorvastatin 10mg</option>
                          </select>
                        </div>
                      ) : (
                        <select
                          value={signUpCarrierType}
                          onChange={(e) => setSignUpCarrierType(e.target.value as CarrierType)}
                          className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold"
                        >
                          <option value="commuter">Daily Commuter</option>
                          <option value="bus">Transit Bus</option>
                          <option value="van">Supply / Dairy Van</option>
                          <option value="health_worker">Rural Health Van</option>
                        </select>
                      )}

                      <button
                        type="submit"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-slate-800"
                      >
                        <UserPlus className="h-4 w-4 text-[#c8f547]" />
                        <span>Create Account &amp; Continue</span>
                      </button>
                    </form>
                  )}
                </section>

                {/* Subtle Secondary Judge Demo Access Button */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setShowJudgeDoor(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-950"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-teal-700" />
                    <span>Judge Demo Access</span>
                  </button>
                </div>
              </div>
            ) : (
              /* JUDGE DEMO ACCESS PANEL (ALL 5 ROLE PORTALS + BACK TO SIGN IN) */
              <section className="rounded-[2rem] bg-gradient-to-br from-teal-700 via-teal-600 to-cyan-700 p-4 shadow-sm sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-white">
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowJudgeDoor(false)}
                      className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/25 hover:bg-white/25"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back to Sign In</span>
                    </button>
                    <h3 className="text-lg font-extrabold">
                      Judge Demo Access &mdash; Role Sign-In &amp; Onboarding
                    </h3>
                    <p className="text-xs text-teal-100">
                      Select any stakeholder workspace below &mdash; all data syncs across portals in real time.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#c8f547] px-3 py-1 text-[11px] font-extrabold text-slate-950">
                    Judge Mode Active
                  </span>
                </div>

                {store.loading ? (
                  <div className="bento-card p-8 text-center text-sm font-medium text-slate-500">
                    Loading MediRelay workspaces...
                  </div>
                ) : (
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
                                  setPatientSection('medicines');
                                  enterRole('patient', true);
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
                              onSubmit={(e) => void handleJudgePatientSignUp(e)}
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
                        onClick={() => {
                          setHwSection('all');
                          enterRole('healthWorker', true);
                        }}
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
                        onClick={() => {
                          setPharmacySection('all');
                          enterRole('pharmacy', true);
                        }}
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
                                setCarrierSection('all');
                                enterRole('carrier', true);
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
                                setCarrierSection('all');
                                enterRole('carrier', true);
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
                              onSubmit={handleJudgeCarrierSignUp}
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
                                  &#10003; Gov ID Verification Ready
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
                      onClick={() => {
                        setAdminSection('all');
                        enterRole('admin', true);
                      }}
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
                )}
              </section>
            )}
          </main>
        </>
      ) : (
        /* =========================================================
           ROLE-SCOPED WORKSPACE SHELL
           ========================================================= */
        <div className="mx-auto flex min-h-screen max-w-[1440px]">
          {/* Desktop Role-Scoped Dark Sidebar */}
          <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#14171a] p-5 text-white lg:flex print:hidden">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#c8f547] text-slate-950">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-base font-extrabold tracking-tight">{t.appName}</div>
                  <div className="text-[10px] font-medium text-slate-400">
                    {roleMeta[activeRole].title}
                  </div>
                </div>
              </div>

              {/* Strictly Role-Scoped Navigation Items (Zero cross-role leaks) */}
              <nav className="mt-7 space-y-1.5" aria-label="Role Navigation">
                {scopedNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onSelect}
                    className={`flex w-full items-center justify-between gap-2 rounded-full px-3.5 py-2.5 text-xs font-bold transition ${
                      item.active
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          item.active
                            ? 'bg-[#c8f547] text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>

            {/* Bottom Sidebar Controls */}
            <div className="space-y-2.5">
              {/* ONLY Admin sees Demo Clock & Cross-Role Telemetry Controls */}
              {activeRole === 'admin' && (
                <div className="rounded-3xl bg-[#c8f547] p-4 text-slate-950">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    <Sparkles className="h-4 w-4" />
                    <span>Admin Demo Clock</span>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-slate-800">
                    Advance corridor time or simulate arrival across the network.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSubtleDemoClock()}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-slate-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-[#c8f547]" />
                    <span>+1 Day Demo Clock</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setEmergencyOpen(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-rose-600 px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-500"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{t.emergency911}</span>
              </button>

              {isJudgeMode && (
                <button
                  type="button"
                  onClick={switchRoleInJudgeMode}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-700 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Switch Role (Judge Mode)</span>
                </button>
              )}

              <button
                type="button"
                onClick={signOutToLanding}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Workspace Canvas */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Workspace Top Bar */}
            <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#eef2f5]/95 backdrop-blur-md print:hidden">
              <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-6">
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

                <div className="flex max-w-full flex-wrap items-center gap-1.5">
                  <LanguageSwitch lang={lang} onChange={setLang} />

                  {isJudgeMode && (
                    <button
                      type="button"
                      onClick={switchRoleInJudgeMode}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Switch Role (Judge Mode)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={signOutToLanding}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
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

              {/* Mobile Role-Scoped Pill Bar (<lg) */}
              <div className="mx-auto flex max-w-5xl gap-1.5 overflow-x-auto px-3 pb-2.5 lg:hidden no-scrollbar">
                {scopedNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onSelect}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      item.active
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                          item.active
                            ? 'bg-[#c8f547] text-slate-950'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-3 py-4 sm:px-6 sm:py-6">
              {clockToast && (
                <div className="rounded-2xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-950 shadow-xs">
                  {clockToast}
                </div>
              )}

              {store.actionError && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-950 shadow-xs">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" />
                    <span>{store.actionError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={store.dismissActionError}
                    className="rounded-full p-1 text-rose-700 hover:bg-rose-100"
                    aria-label="Dismiss error"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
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

              {!store.isFallbackMode && store.messagesTableMissing && (
                <div className="flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-semibold text-sky-950">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-700" />
                  <span>
                    Live Messaging is running locally because <code>order_messages</code> table has not been created in Supabase yet. Run the updated <code>supabase/schema.sql</code> to enable Realtime sync across devices.
                  </span>
                </div>
              )}

              {activeRole === 'patient' && activeResident && (
                <PatientPortalView
                  t={t}
                  activeSection={patientSection}
                  onSectionChange={setPatientSection}
                  resident={activeResident}
                  medicines={store.medicines}
                  orders={store.orders}
                  routes={store.routes}
                  custodyLogs={store.custodyLogs}
                  orderMessages={store.orderMessages}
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
                  onSendMessage={store.sendOrderMessage}
                  onMarkMessagesRead={store.markOrderMessagesRead}
                  onOpenEmergency={() => setEmergencyOpen(true)}
                />
              )}

              {activeRole === 'healthWorker' && (
                <HealthWorkerView
                  t={t}
                  activeSection={hwSection}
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
                  activeSection={pharmacySection}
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
                  activeSection={carrierSection}
                  carrierName={carrierName}
                  carrierType={carrierType}
                  households={store.households}
                  orders={store.orders}
                  routes={store.routes}
                  orderMessages={store.orderMessages}
                  onPostTrip={store.postCarrierTrip}
                  onConfirmPickup={store.confirmCarrierPickup}
                  onMarkArrived={store.markCarrierArrived}
                  onCompleteHandoverWithOtp={store.verifyTwoKeyHandover}
                  onCompleteAlternateHandover={store.completeAlternateHandover}
                  onToggleReceiverPunctual={store.toggleReceiverPunctual}
                  onReportMissingItem={store.reportMissingItemHandover}
                  onSendMessage={store.sendOrderMessage}
                  onMarkMessagesRead={store.markOrderMessagesRead}
                />
              )}

              {activeRole === 'admin' && (
                <AdminDispatchAuditView
                  t={t}
                  activeSection={adminSection}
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
              MediRelay &bull; {store.isFallbackMode ? 'Local Demo Mode' : 'Supabase Live Sync'}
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
