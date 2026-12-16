'use client';

import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  CheckCircle2,
  PackageCheck,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { getMedicinePricing } from '@/lib/routeMatch';
import type { TranslationPack } from '@/lib/translations';
import type { HouseholdRecord, OrderRecord } from '@/lib/types';

interface PharmacyViewProps {
  t: TranslationPack;
  households: HouseholdRecord[];
  orders: OrderRecord[];
  onToggleGeneric: (orderId: string) => Promise<void>;
  onPackAndSeal: (orderId: string, photoDataUrl?: string | null) => Promise<void>;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read photo'));
    reader.readAsDataURL(file);
  });
}

export function PharmacyView({
  t,
  households,
  orders,
  onToggleGeneric,
  onPackAndSeal,
}: PharmacyViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [photoByOrder, setPhotoByOrder] = useState<Record<string, string>>({});
  const [printableOrder, setPrintableOrder] = useState<OrderRecord | null>(null);

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'REFILL_REQUESTED'),
    [orders]
  );

  const sealedOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'PHARMACY_PACKED' ||
          o.status === 'ASSIGNED' ||
          o.status === 'PICKED_UP'
      ),
    [orders]
  );

  const handlePhotoUpload = async (orderId: string, file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoByOrder((prev) => ({ ...prev, [orderId]: compressed }));
    } catch {
      // Ignore invalid image files
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">{t.pharmacy.title}</h2>
        <p className="text-xs text-slate-500">{t.pharmacy.subtitle}</p>
      </section>

      {/* Pending Refill Requests */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">{t.pharmacy.pendingTitle}</h3>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
            {pendingOrders.length}
          </span>
        </div>

        {pendingOrders.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            All refill requests are packed and ready for System Dispatch or Community Carriers.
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
              const uploadedPhoto = photoByOrder[ord.id];

              return (
                <div
                  key={ord.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                          {ord.package_code}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {ord.medicine_name}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {hh?.head_name ?? 'Resident'} • {hh?.village_name ?? 'Pine Valley'} ({ord.zone}) •{' '}
                        <span className="font-semibold text-indigo-700">
                          {ord.prescription_source}
                        </span>
                      </p>
                    </div>

                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      {t.statuses[ord.status]}
                    </span>
                  </div>

                  {/* Generic Rx Discount Toggle (USD) */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white p-2.5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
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
                        <span className="font-bold text-emerald-700">
                          <span className="mr-1.5 text-slate-400 line-through">
                            ${pricing.brandedPrice.toFixed(2)}
                          </span>
                          ${pricing.genericPrice.toFixed(2)} • {t.pharmacy.savingsLabel}: $
                          {pricing.savings.toFixed(2)}
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-700">
                          Branded Rx: ${pricing.brandedPrice.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Real Camera / Photo Upload */}
                  <div className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <Camera className="h-3.5 w-3.5 text-teal-700" />
                        {t.pharmacy.uploadPhotoLabel}
                      </span>

                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadedPhoto ? 'Change Photo' : 'Snap / Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={(e) =>
                            void handlePhotoUpload(ord.id, e.target.files?.[0])
                          }
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="mt-2 flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={uploadedPhoto || '/sealed-pack-sample.svg'}
                        alt="Sealed bag preview"
                        className="h-16 w-24 rounded-lg border border-slate-200 object-contain bg-slate-50 p-1"
                      />
                      <span className="text-[11px] text-slate-500">
                        {uploadedPhoto
                          ? 'Custom pharmacy bag photo attached — patient will inspect this upon delivery.'
                          : 'Optional: upload a real camera photo, or use the verified demo sealed pouch photo.'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setBusyId(ord.id);
                      try {
                        await onPackAndSeal(ord.id, uploadedPhoto ?? null);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
                  >
                    <PackageCheck className="h-4 w-4" />
                    <span>{t.pharmacy.packSealBtn}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Sealed Packages & Printable QR Seal Labels */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          {t.pharmacy.packedTitle} ({sealedOrders.length})
        </h3>

        {sealedOrders.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No sealed packages yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {sealedOrders.map((ord) => {
              const hh = householdById.get(ord.household_id);
              return (
                <div
                  key={ord.id}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5">
                      <QRCodeSVG value={ord.qr_seal_token ?? ord.package_code} size={64} />
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-extrabold text-slate-900">
                          {ord.package_code}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          {t.statuses[ord.status]}
                        </span>
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {hh?.village_name ?? 'Pine Valley'} • {ord.zone}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-slate-600">
                        {ord.qr_seal_token}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPrintableOrder(ord)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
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

      {/* Printable QR Seal Label Modal */}
      {printableOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 print:bg-white print:p-0"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-slate-900 bg-white p-5 shadow-xl print:border print:shadow-none">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2 print:hidden">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Printable Pharmacy Bag Sticker
              </span>
              <button
                type="button"
                onClick={() => setPrintableOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-col items-center rounded-xl border-2 border-dashed border-slate-400 p-4 text-center">
              <div className="text-xs font-extrabold uppercase tracking-widest text-teal-800">
                MEDIRELAY TAMPER SEAL
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-slate-950">
                {printableOrder.package_code}
              </div>
              <div className="text-xs font-bold text-slate-700">
                {householdById.get(printableOrder.household_id)?.village_name ?? 'Pine Valley'} •{' '}
                {printableOrder.zone}
              </div>

              <div className="my-3 rounded-xl border border-slate-200 bg-white p-2">
                <QRCodeSVG
                  value={printableOrder.qr_seal_token ?? printableOrder.package_code}
                  size={156}
                />
              </div>

              <div className="font-mono text-xs font-bold text-slate-700">
                {printableOrder.qr_seal_token}
              </div>
              <div className="mt-1 text-[10px] text-slate-500">
                Metro Central Partner Pharmacy • Do Not Open During Transit
              </div>
            </div>

            <div className="mt-4 flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                <span>Print Label</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintableOrder(null)}
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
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
