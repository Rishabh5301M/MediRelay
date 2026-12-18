'use client';

import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  PackageCheck,
  Printer,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { getMedicinePricing } from '@/lib/routeMatch';
import { CameraCaptureModal } from './CameraCaptureModal';
import type { TranslationPack } from '@/lib/translations';
import type { HouseholdRecord, OrderRecord, RouteRecord } from '@/lib/types';

export type PharmacySection = 'all' | 'pending' | 'shelf' | 'history';

interface PharmacyViewProps {
  t: TranslationPack;
  activeSection?: PharmacySection;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  routes: RouteRecord[];
  recentPickupBanner: string | null;
  onDismissPickupBanner: () => void;
  onToggleGeneric: (orderId: string) => Promise<void>;
  onRejectOrder: (orderId: string, reason: string) => Promise<void>;
  onPackAndSeal: (orderId: string, photoDataUrl?: string | null) => Promise<void>;
}

const REJECTION_REASONS = [
  'Unverified / Fake Rx',
  'Expired Rx',
  'Out of Stock',
  'Unclear / Blurry Rx Photo',
] as const;

export function PharmacyView({
  t,
  activeSection = 'all',
  households,
  orders,
  routes,
  recentPickupBanner,
  onDismissPickupBanner,
  onToggleGeneric,
  onRejectOrder,
  onPackAndSeal,
}: PharmacyViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [photoByOrder, setPhotoByOrder] = useState<Record<string, string>>({});
  const [cameraOrderId, setCameraOrderId] = useState<string | null>(null);
  const [rejectReasonByOrder, setRejectReasonByOrder] = useState<Record<string, string>>({});
  const [printableOrder, setPrintableOrder] = useState<OrderRecord | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string } | null>(
    null
  );
  const [showHistory, setShowHistory] = useState(false);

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

  // Active Sealed Shelf: ONLY packages waiting for pickup (PHARMACY_PACKED or ASSIGNED)
  const activeSealedShelf = useMemo(
    () =>
      orders.filter(
        (o) => o.status === 'PHARMACY_PACKED' || o.status === 'ASSIGNED'
      ),
    [orders]
  );

  // Handed Over / Dispatched History (PICKED_UP, ARRIVED, DELIVERED, DELIVERED_WITH_ISSUE, DAMAGED_REFUNDED, CANCELLED)
  const dispatchedHistory = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'PICKED_UP' ||
          o.status === 'ARRIVED' ||
          o.status === 'DELIVERED' ||
          o.status === 'DELIVERED_WITH_ISSUE' ||
          o.status === 'DAMAGED_REFUNDED' ||
          o.status === 'CANCELLED'
      ),
    [orders]
  );

  const totalGenericSavings = useMemo(
    () =>
      orders.reduce(
        (sum, o) =>
          sum + getMedicinePricing(o.medicine_name, o.is_generic_equivalent).savings,
        0
      ),
    [orders]
  );

  return (
    <div className="space-y-4">
      {/* Prominent Green Verified Handover Banner when Carrier Picks Up */}
      {recentPickupBanner && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-400 bg-[#c8f547] px-4 py-3 text-xs font-extrabold text-slate-950 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-slate-950" />
            <span>{recentPickupBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissPickupBanner}
            className="rounded-full p-1 hover:bg-black/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header + Fulfillment Bento KPIs */}
      <section className="bento-card p-5">
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {t.pharmacy.title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">{t.pharmacy.subtitle}</p>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-100">
            <div className="text-[11px] font-bold text-amber-800">Pending Rx</div>
            <div className="mt-0.5 text-xl font-black text-amber-950">
              {pendingOrders.length}
            </div>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
            <div className="text-[11px] font-bold text-emerald-800">Active Shelf</div>
            <div className="mt-0.5 text-xl font-black text-emerald-950">
              {activeSealedShelf.length}
            </div>
          </div>
          <div className="rounded-2xl bg-[#f5f3ff] p-3 ring-1 ring-violet-100">
            <div className="text-[11px] font-bold text-violet-900/70">Generic Saved</div>
            <div className="mt-0.5 text-xl font-black text-slate-900">
              ${totalGenericSavings.toFixed(0)}
            </div>
          </div>
        </div>
      </section>

      {/* Pending Refill Requests (Rx Photo + Generic Discount + Camera Seal + Reject/Cancel) */}
      {(activeSection === 'all' || activeSection === 'pending') && (
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">{t.pharmacy.pendingTitle}</h3>
          <span className="rounded-full bg-[#c8f547] px-3 py-0.5 text-xs font-extrabold text-slate-950">
            {pendingOrders.length}
          </span>
        </div>

        {pendingOrders.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-500">
            All refill requests are processed.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingOrders.map((ord) => {
              const hh = householdById.get(ord.household_id);
              const pricing = getMedicinePricing(
                ord.medicine_name,
                ord.is_generic_equivalent
              );
              const isBusy = busyId === ord.id;
              const uploadedSealPhoto = photoByOrder[ord.id];
              const rxPhoto = ord.rx_photo_url || '/rx-sample.svg';
              const rejectReason =
                rejectReasonByOrder[ord.id] ?? REJECTION_REASONS[0];

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                          {ord.package_code}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">
                          {ord.medicine_name}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {hh?.head_name ?? 'Resident'} &bull; {hh?.village_name ?? 'Pine Valley'} (
                        {ord.zone}) &bull;{' '}
                        <span className="font-bold text-indigo-700">
                          {ord.prescription_source}
                        </span>
                      </p>
                    </div>

                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      {t.statuses[ord.status]}
                    </span>
                  </div>

                  {/* Patient's Uploaded Rx Photo */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-white p-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            title: `${ord.package_code} \u2014 Patient Prescription (Rx)`,
                            url: rxPhoto,
                          })
                        }
                        className="shrink-0 overflow-hidden rounded-xl border border-slate-200 transition hover:ring-2 hover:ring-teal-500"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={rxPhoto}
                          alt={`Rx for ${ord.package_code}`}
                          className="h-14 w-20 bg-slate-50 object-contain p-0.5"
                        />
                      </button>
                      <div className="text-xs">
                        <div className="flex items-center gap-1 font-bold text-slate-800">
                          <FileText className="h-3.5 w-3.5 text-indigo-700" />
                          <span>Patient Prescription (Rx)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewPhoto({
                              title: `${ord.package_code} \u2014 Patient Prescription (Rx)`,
                              url: rxPhoto,
                            })
                          }
                          className="mt-0.5 text-[11px] font-bold text-teal-700 underline"
                        >
                          Inspect Full Rx Image
                        </button>
                      </div>
                    </div>

                    {/* Reject / Cancel Controls */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={rejectReason}
                        onChange={(e) =>
                          setRejectReasonByOrder((prev) => ({
                            ...prev,
                            [ord.id]: e.target.value,
                          }))
                        }
                        className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-900"
                      >
                        {REJECTION_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(ord.id);
                          try {
                            await onRejectOrder(ord.id, rejectReason);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject / Cancel (Invalid Rx)</span>
                      </button>
                    </div>
                  </div>

                  {/* Generic Rx Discount Toggle (USD) */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-white p-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={ord.is_generic_equivalent}
                        onChange={() => void onToggleGeneric(ord.id)}
                        className="h-4 w-4 accent-emerald-600"
                      />
                      <span>{t.pharmacy.genericToggle}</span>
                    </label>

                    <div className="text-right text-xs">
                      {ord.is_generic_equivalent ? (
                        <span className="font-extrabold text-emerald-700">
                          <span className="mr-1.5 text-slate-400 line-through">
                            ${pricing.brandedPrice.toFixed(2)}
                          </span>
                          ${pricing.genericPrice.toFixed(2)} &bull; {t.pharmacy.savingsLabel}: $
                          {pricing.savings.toFixed(2)}
                        </span>
                      ) : (
                        <span className="font-bold text-slate-700">
                          Branded Rx: ${pricing.brandedPrice.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* In-App Compressed Camera for Sealed Bag Photo */}
                  <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Camera className="h-3.5 w-3.5 text-teal-700" />
                        {t.pharmacy.uploadPhotoLabel}
                      </span>

                      <button
                        type="button"
                        onClick={() => setCameraOrderId(ord.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-teal-300 bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>{uploadedSealPhoto ? 'Retake Photo' : 'Open Camera'}</span>
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={uploadedSealPhoto || '/sealed-pack-sample.svg'}
                        alt="Sealed bag preview"
                        className="h-16 w-24 rounded-xl border border-slate-200 bg-slate-50 object-contain p-1"
                      />
                      <span className="text-[11px] text-slate-500">
                        {uploadedSealPhoto
                          ? 'Compressed 720px bag photo attached \u2014 patient will inspect this on arrival.'
                          : 'Optional: click Open Camera to snap in-app photo, or use verified demo pouch.'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setBusyId(ord.id);
                      try {
                        await onPackAndSeal(ord.id, uploadedSealPhoto ?? null);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    <PackageCheck className="h-4 w-4 text-[#c8f547]" />
                    <span>{t.pharmacy.packSealBtn}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Active Sealed Shelf (ONLY PHARMACY_PACKED or ASSIGNED waiting for pickup) */}
      {(activeSection === 'all' || activeSection === 'shelf') && (
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Active Sealed Shelf &mdash; Awaiting Pickup ({activeSealedShelf.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Hand package only to the assigned carrier listed below after QR scan.
            </p>
          </div>
        </div>

        {activeSealedShelf.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-500">
            Active shelf is clear &mdash; all sealed packages have been picked up.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {activeSealedShelf.map((ord) => {
              const hh = householdById.get(ord.household_id);
              const assignedRoute = ord.assigned_route_id
                ? routeById.get(ord.assigned_route_id)
                : undefined;
              const carrierIdShort = assignedRoute
                ? `ID #${assignedRoute.id.slice(-3).toUpperCase()}`
                : null;

              return (
                <div
                  key={ord.id}
                  className="flex flex-col justify-between gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-1.5">
                      <QRCodeSVG value={ord.qr_seal_token ?? ord.package_code} size={64} />
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-extrabold text-slate-900">
                          {ord.package_code}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          {t.statuses[ord.status]}
                        </span>
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {hh?.village_name ?? 'Pine Valley'} &bull; {ord.zone}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-teal-900">
                        <Truck className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {assignedRoute
                            ? `${assignedRoute.carrier_name} (${carrierIdShort})`
                            : 'Awaiting Carrier Match'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPrintableOrder(ord)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                  >
                    <Printer className="h-3.5 w-3.5 text-teal-700" />
                    <span>{t.pharmacy.printLabelBtn}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Collapsed Handed Over / Dispatched History Toggle */}
      {(activeSection === 'all' || activeSection === 'history') && (
      <section className="bento-card p-4">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="flex w-full items-center justify-between text-left text-xs font-extrabold text-slate-800"
        >
          <span>Handed Over / Dispatched History ({dispatchedHistory.length})</span>
          {showHistory || activeSection === 'history' ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {(showHistory || activeSection === 'history') && (
          <div className="mt-3 space-y-2">
            {dispatchedHistory.length === 0 ? (
              <p className="text-xs text-slate-500">No dispatched packages yet.</p>
            ) : (
              dispatchedHistory.map((ord) => {
                const route = ord.assigned_route_id
                  ? routeById.get(ord.assigned_route_id)
                  : undefined;
                return (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-slate-900">
                        {ord.package_code}
                      </span>{' '}
                      &bull; {ord.medicine_name}{' '}
                      {route && (
                        <span className="text-slate-500">&bull; {route.carrier_name}</span>
                      )}
                      {ord.issue_note && (
                        <span className="ml-2 font-bold text-amber-800">
                          [Issue: {ord.issue_note}]
                        </span>
                      )}
                      {ord.rejection_reason && (
                        <span className="ml-2 font-bold text-rose-700">
                          [Rejected: {ord.rejection_reason}]
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-slate-800 ring-1 ring-slate-200">
                      {t.statuses[ord.status]}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>
      )}

      {/* In-App Camera Modal for Sealed Bag Photo */}
      <CameraCaptureModal
        isOpen={cameraOrderId !== null}
        title="Snap Sealed Medicine Bag Photo"
        onClose={() => setCameraOrderId(null)}
        onCapture={(dataUrl) => {
          if (cameraOrderId) {
            setPhotoByOrder((prev) => ({ ...prev, [cameraOrderId]: dataUrl }));
          }
        }}
      />

      {/* Rx Fullscreen Lightbox */}
      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-extrabold text-slate-900">
                {previewPhoto.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewPhoto.url}
              alt={previewPhoto.title}
              className="mt-3 max-h-[70vh] w-full rounded-2xl bg-slate-50 object-contain"
            />
          </div>
        </div>
      )}

      {/* Printable QR Seal Label Modal */}
      {printableOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs print:bg-white print:p-0"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-slate-900 bg-white p-5 shadow-2xl print:border print:shadow-none">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2 print:hidden">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Printable Pharmacy Bag Sticker
              </span>
              <button
                type="button"
                onClick={() => setPrintableOrder(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-400 p-4 text-center">
              <div className="text-xs font-extrabold uppercase tracking-widest text-teal-800">
                MEDIRELAY TAMPER SEAL
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-slate-950">
                {printableOrder.package_code}
              </div>
              <div className="text-xs font-bold text-slate-700">
                {householdById.get(printableOrder.household_id)?.village_name ?? 'Pine Valley'} &bull;{' '}
                {printableOrder.zone}
              </div>

              <div className="my-3 rounded-2xl border border-slate-200 bg-white p-2">
                <QRCodeSVG
                  value={printableOrder.qr_seal_token ?? printableOrder.package_code}
                  size={156}
                />
              </div>

              <div className="font-mono text-xs font-bold text-slate-700">
                {printableOrder.qr_seal_token}
              </div>
              <div className="mt-1 text-[10px] text-slate-500">
                Metro Central Partner Pharmacy &bull; Do Not Open During Transit
              </div>
            </div>

            <div className="mt-4 flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                <span>Print Label</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintableOrder(null)}
                className="rounded-full border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
