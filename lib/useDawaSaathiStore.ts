'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createChainedCustodyLog } from './custodyHash';
import { getLandmarkPin, rankRoutesForVillage, VILLAGE_ZONE_MAP } from './routeMatch';
import { sanitizeDisplayText, sanitizeNullableText } from './sanitizeText';
import {
  buildSeedCustodyLogs,
  SEED_HOUSEHOLDS,
  SEED_MEDICINES,
  SEED_ORDER_MESSAGES,
  SEED_ORDERS,
  SEED_ROUTES,
} from './seedData';
import { supabase } from './supabase';
import type {
  CarrierType,
  CustodyLogRow,
  HouseholdMedicineRecord,
  HouseholdRecord,
  OrderMessageRecord,
  OrderRecord,
  OrderStatus,
  PrescriptionSource,
  RouteRecord,
} from './types';

function nextPackageCode(existingOrders: OrderRecord[]): string {
  let maxNum = 100;
  for (const o of existingOrders) {
    const match = /^PKG-(\d+)$/i.exec(o.package_code);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `PKG-${maxNum + 1}`;
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return (
    status === 'DELIVERED' ||
    status === 'DELIVERED_WITH_ISSUE' ||
    status === 'DAMAGED_REFUNDED' ||
    status === 'CANCELLED'
  );
}

function sanitizeHousehold(h: HouseholdRecord): HouseholdRecord {
  return {
    ...h,
    village_name: sanitizeDisplayText(h.village_name),
    zone: sanitizeDisplayText(h.zone),
    head_name: sanitizeDisplayText(h.head_name),
    phone: sanitizeDisplayText(h.phone),
  };
}

function sanitizeMedicine(m: HouseholdMedicineRecord): HouseholdMedicineRecord {
  return {
    ...m,
    medicine_name: sanitizeDisplayText(m.medicine_name),
    condition: sanitizeDisplayText(m.condition),
    prescription_id: sanitizeDisplayText(m.prescription_id),
  };
}

function sanitizeRoute(r: RouteRecord): RouteRecord {
  return {
    ...r,
    carrier_name: sanitizeDisplayText(r.carrier_name),
    origin_location: sanitizeDisplayText(r.origin_location),
    village_name: sanitizeDisplayText(r.village_name),
  };
}

function sanitizeOrder(o: OrderRecord): OrderRecord {
  return {
    ...o,
    package_code: sanitizeDisplayText(o.package_code),
    zone: sanitizeDisplayText(o.zone),
    medicine_name: sanitizeDisplayText(o.medicine_name),
    batch_id: sanitizeNullableText(o.batch_id),
    qr_seal_token: sanitizeNullableText(o.qr_seal_token),
    issue_note: sanitizeNullableText(o.issue_note),
    rejection_reason: sanitizeNullableText(o.rejection_reason),
    handover_mode: sanitizeNullableText(o.handover_mode),
    landmark_pin: sanitizeNullableText(o.landmark_pin),
  };
}

function sanitizeMessage(m: OrderMessageRecord): OrderMessageRecord {
  return {
    ...m,
    sender_label: sanitizeDisplayText(m.sender_label),
    body: sanitizeDisplayText(m.body),
  };
}

export function useDawaSaathiStore() {
  const [households, setHouseholds] = useState<HouseholdRecord[]>([]);
  const [medicines, setMedicines] = useState<HouseholdMedicineRecord[]>([]);
  const [routes, setRoutes] = useState<RouteRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [custodyLogs, setCustodyLogs] = useState<CustodyLogRow[]>([]);
  const [orderMessages, setOrderMessages] = useState<OrderMessageRecord[]>([]);

  const custodyLogsRef = useRef<CustodyLogRow[]>([]);
  useEffect(() => {
    custodyLogsRef.current = custodyLogs;
  }, [custodyLogs]);
  const isFetchingRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [isFallbackMode, setIsFallbackMode] = useState(false);
  const [messagesTableMissing, setMessagesTableMissing] = useState(false);
  const [dbMessage, setDbMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recentPickupBanner, setRecentPickupBanner] = useState<string | null>(null);

  const loadLocalSeed = useCallback(async (reason?: string) => {
    const logs = await buildSeedCustodyLogs();
    setHouseholds(SEED_HOUSEHOLDS.map(sanitizeHousehold));
    setMedicines(SEED_MEDICINES.map(sanitizeMedicine));
    setRoutes(SEED_ROUTES.map(sanitizeRoute));
    setOrders(SEED_ORDERS.map(sanitizeOrder));
    setCustodyLogs(logs);
    setOrderMessages(SEED_ORDER_MESSAGES.map(sanitizeMessage));
    setIsFallbackMode(true);
    setMessagesTableMissing(false);
    setRecentPickupBanner(null);
    if (reason) setDbMessage(reason);
  }, []);

  const fetchAll = useCallback(
    async (withSpinner = true, options?: { silentOnError?: boolean }) => {
      if (isFetchingRef.current && !withSpinner) return;
      isFetchingRef.current = true;
      if (withSpinner) setLoading(true);
      try {
        const [hhRes, medRes, routeRes, ordRes, logRes, msgRes] = await Promise.all([
          supabase.from('households').select('*').order('zone', { ascending: true }),
          supabase.from('household_medicines').select('*').order('days_left', { ascending: true }),
          supabase.from('routes').select('*').order('reliability_score', { ascending: false }),
          supabase.from('orders').select('*').order('created_at', { ascending: false }),
          supabase.from('custody_logs').select('*').order('timestamp', { ascending: true }),
          supabase.from('order_messages').select('*').order('created_at', { ascending: true }),
        ]);

        const firstError =
          hhRes.error || medRes.error || routeRes.error || ordRes.error || logRes.error;

        if (firstError) {
          if (!options?.silentOnError) {
            await loadLocalSeed(firstError.message);
          }
          return;
        }

        const hhData = ((hhRes.data ?? []) as HouseholdRecord[]).map(sanitizeHousehold);
        if (hhData.length === 0) {
          if (!options?.silentOnError) {
            await loadLocalSeed('Supabase tables are empty. Click "Reset & Seed Demo Data" to populate.');
          }
          return;
        }

        setHouseholds(hhData);
        setMedicines(((medRes.data ?? []) as HouseholdMedicineRecord[]).map(sanitizeMedicine));
        setRoutes(((routeRes.data ?? []) as RouteRecord[]).map(sanitizeRoute));
        setOrders(((ordRes.data ?? []) as OrderRecord[]).map(sanitizeOrder));
        setCustodyLogs((logRes.data ?? []) as CustodyLogRow[]);
        if (msgRes.error) {
          setMessagesTableMissing(true);
          setOrderMessages(SEED_ORDER_MESSAGES.map(sanitizeMessage));
        } else {
          setMessagesTableMissing(false);
          setOrderMessages(((msgRes.data ?? []) as OrderMessageRecord[]).map(sanitizeMessage));
        }
        setIsFallbackMode(false);
        setDbMessage(null);
      } catch (err) {
        if (!options?.silentOnError) {
          await loadLocalSeed(err instanceof Error ? err.message : 'Supabase unreachable');
        }
      } finally {
        isFetchingRef.current = false;
        setLoading(false);
      }
    },
    [loadLocalSeed]
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await fetchAll(false);
    };
    void init();
    return () => {
      active = false;
    };
  }, [fetchAll]);

  // Cross-tab Supabase Realtime (orders, custody_logs, order_messages) + 3s poll + focus/visibility refetch
  useEffect(() => {
    if (isFallbackMode) return;

    const channel = supabase
      .channel('medirelay-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          void fetchAll(false, { silentOnError: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'custody_logs' },
        () => {
          void fetchAll(false, { silentOnError: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'order_messages' },
        (payload) => {
          if (messagesTableMissing) return;
          if (payload.eventType === 'INSERT') {
            const row = sanitizeMessage(payload.new as OrderMessageRecord);
            setOrderMessages((prev) =>
              prev.some((m) => m.id === row.id) ? prev : [...prev, row]
            );
          } else if (payload.eventType === 'UPDATE') {
            const row = sanitizeMessage(payload.new as OrderMessageRecord);
            setOrderMessages((prev) =>
              prev.map((m) => (m.id === row.id ? row : m))
            );
          }
        }
      )
      .subscribe();

    const pollInterval = setInterval(() => {
      void fetchAll(false, { silentOnError: true });
    }, 3000);

    const handleFocus = () => {
      void fetchAll(false, { silentOnError: true });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchAll(false, { silentOnError: true });
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void supabase.removeChannel(channel);
    };
  }, [fetchAll, isFallbackMode, messagesTableMissing]);

  const appendCustodyLog = useCallback(
    async (params: {
      orderId: string;
      packageCode: string;
      eventType: CustodyLogRow['event_type'];
      actorRole: string;
      payload: Record<string, unknown>;
      currentLogs: CustodyLogRow[];
      useFallback: boolean;
    }): Promise<CustodyLogRow> => {
      let tipSource: Array<Pick<CustodyLogRow, 'id' | 'timestamp' | 'curr_hash'>> =
        params.currentLogs.length >= custodyLogsRef.current.length
          ? params.currentLogs
          : custodyLogsRef.current;

      if (!params.useFallback) {
        const { data, error } = await supabase
          .from('custody_logs')
          .select('id, timestamp, curr_hash');
        if (!error && data) {
          tipSource = data as Array<Pick<CustodyLogRow, 'id' | 'timestamp' | 'curr_hash'>>;
        }
      }

      const newLog = await createChainedCustodyLog({
        existingLogs: tipSource,
        orderId: params.orderId,
        packageCode: params.packageCode,
        eventType: params.eventType,
        actorRole: params.actorRole,
        payloadJson: JSON.stringify(params.payload),
      });

      if (!params.useFallback) {
        const { error } = await supabase.from('custody_logs').insert(newLog);
        if (error) {
          setActionError(`Audit log write failed: ${error.message}`);
        }
      }

      return newLog;
    },
    []
  );

  /**
   * Safely updates an order in Supabase: tries full payload first, and if optional
   * columns fail schema checks, retries with core columns only. Returns explicit error
   * status so UI never fakes local success on DB failure.
   */
  const safeOrderUpdate = useCallback(
    async (
      orderId: string,
      coreFields: Record<string, unknown>,
      optionalFields?: Record<string, unknown>
    ): Promise<{ ok: boolean; usedFallbackCore?: boolean; error?: string }> => {
      if (isFallbackMode) return { ok: true };
      const combined = optionalFields ? { ...coreFields, ...optionalFields } : coreFields;
      const { error } = await supabase.from('orders').update(combined).eq('id', orderId);
      if (!error) return { ok: true };

      if (optionalFields && Object.keys(coreFields).length > 0) {
        const retry = await supabase.from('orders').update(coreFields).eq('id', orderId);
        if (!retry.error) {
          return { ok: true, usedFallbackCore: true };
        }
        return { ok: false, error: retry.error.message };
      }

      return { ok: false, error: error.message };
    },
    [isFallbackMode]
  );

  const resetAndSeedDemoData = useCallback(async () => {
    setResetting(true);
    try {
      const seedLogs = await buildSeedCustodyLogs();

      const d1 = await supabase
        .from('custody_logs')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      if (d1.error) {
        await loadLocalSeed(d1.error.message);
        return;
      }

      await supabase
        .from('orders')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase
        .from('household_medicines')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase
        .from('routes')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase
        .from('households')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      const insHh = await supabase.from('households').insert(SEED_HOUSEHOLDS);
      if (insHh.error) throw new Error(insHh.error.message);

      const insRoutes = await supabase.from('routes').insert(SEED_ROUTES);
      if (insRoutes.error) throw new Error(insRoutes.error.message);

      const insMeds = await supabase.from('household_medicines').insert(SEED_MEDICINES);
      if (insMeds.error) throw new Error(insMeds.error.message);

      const insOrders = await supabase.from('orders').insert(SEED_ORDERS);
      if (insOrders.error) {
        // Retry without optional newest columns if user hasn't run ALTER TABLE yet
        const coreSeedOrders = SEED_ORDERS.map((o) => {
          const copy = { ...o };
          delete copy.delivered_at;
          delete copy.carrier_rating;
          delete copy.receiver_punctual;
          delete copy.handover_mode;
          delete copy.landmark_pin;
          return copy;
        });
        const retryOrders = await supabase.from('orders').insert(coreSeedOrders);
        if (retryOrders.error) throw new Error(retryOrders.error.message);
      }

      const insLogs = await supabase.from('custody_logs').insert(seedLogs);
      if (insLogs.error) throw new Error(insLogs.error.message);

      // Seed order_messages if table exists
      const delMsgs = await supabase
        .from('order_messages')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (!delMsgs.error) {
        await supabase.from('order_messages').insert(SEED_ORDER_MESSAGES);
        setMessagesTableMissing(false);
      } else {
        setMessagesTableMissing(true);
      }

      setHouseholds(SEED_HOUSEHOLDS);
      setRoutes(SEED_ROUTES);
      setMedicines(SEED_MEDICINES);
      setOrders(SEED_ORDERS);
      setCustodyLogs(seedLogs);
      setOrderMessages(SEED_ORDER_MESSAGES);
      setIsFallbackMode(false);
      setRecentPickupBanner(null);
      setDbMessage(null);
    } catch (err) {
      await loadLocalSeed(err instanceof Error ? err.message : 'Could not seed Supabase');
    } finally {
      setResetting(false);
    }
  }, [loadLocalSeed]);

  const registerResident = useCallback(
    async (params: {
      headName: string;
      villageName: string;
      phone: string;
      medicineName: string;
      condition: string;
      daysLeft?: number;
    }): Promise<HouseholdRecord> => {
      const zone = VILLAGE_ZONE_MAP[params.villageName] ?? 'Zone 1';
      const newHh: HouseholdRecord = {
        id: crypto.randomUUID(),
        village_name: params.villageName,
        zone,
        head_name: params.headName.trim(),
        phone: params.phone.trim() || '+1 (555) 019-2834',
      };

      const newMed: HouseholdMedicineRecord = {
        id: crypto.randomUUID(),
        household_id: newHh.id,
        medicine_name: params.medicineName,
        condition: params.condition.trim() || 'Chronic Care',
        days_left: params.daysLeft ?? 12,
        total_days: 30,
        prescription_id: `RX-MTR-${Math.floor(1000 + Math.random() * 9000)}`,
        auto_refill_enabled: true,
      };

      if (!isFallbackMode) {
        await supabase.from('households').insert(newHh);
        await supabase.from('household_medicines').insert(newMed);
      }

      setHouseholds((prev) => [...prev, newHh]);
      setMedicines((prev) => [...prev, newMed]);
      return newHh;
    },
    [isFallbackMode]
  );

  const createRefillOrder = useCallback(
    async (params: {
      householdId: string;
      medicineName: string;
      prescriptionSource?: PrescriptionSource;
      isGeneric?: boolean;
      rxPhotoUrl?: string | null;
    }): Promise<{ created: boolean; order: OrderRecord }> => {
      const existingActive = orders.find(
        (o) =>
          o.household_id === params.householdId &&
          o.medicine_name === params.medicineName &&
          !isTerminalOrderStatus(o.status)
      );
      if (existingActive) {
        return { created: false, order: existingActive };
      }

      const hh = households.find((h) => h.id === params.householdId);
      const landmarkPin = getLandmarkPin(hh?.village_name, hh?.zone);
      const newOrder: OrderRecord = {
        id: crypto.randomUUID(),
        package_code: nextPackageCode(orders),
        household_id: params.householdId,
        zone: hh?.zone ?? 'Zone 1',
        medicine_name: params.medicineName,
        is_generic_equivalent: params.isGeneric ?? true,
        prescription_source: params.prescriptionSource ?? 'Repeat Rx',
        status: 'REFILL_REQUESTED',
        assigned_route_id: null,
        batch_id: null,
        qr_seal_token: null,
        delivery_otp: null,
        escrow_status: 'HELD',
        fee_usd: 3.0,
        surge_level: 0,
        rx_photo_url: params.rxPhotoUrl ?? '/rx-sample.svg',
        sealed_photo_url: null,
        issue_photo_url: null,
        issue_note: null,
        rejection_reason: null,
        arrived_at: null,
        delivered_at: null,
        carrier_rating: null,
        receiver_punctual: null,
        handover_mode: null,
        landmark_pin: landmarkPin,
        packed_photo_timestamp: null,
        created_at: new Date().toISOString(),
      };

      if (!isFallbackMode) {
        const { error } = await supabase.from('orders').insert(newOrder);
        if (error) {
          // Graceful fallback if optional new columns are not yet added via ALTER TABLE
          const fallbackPayload = { ...newOrder };
          delete fallbackPayload.delivered_at;
          delete fallbackPayload.carrier_rating;
          delete fallbackPayload.receiver_punctual;
          delete fallbackPayload.handover_mode;
          delete fallbackPayload.landmark_pin;
          await supabase.from('orders').insert(fallbackPayload);
        }
      }

      setOrders((prev) => [newOrder, ...prev]);
      return { created: true, order: newOrder };
    },
    [households, isFallbackMode, orders]
  );

  const simulateGlobalDayPassing = useCallback(async (): Promise<
    Array<{ residentName: string; medicineName: string; daysLeft: number; order: OrderRecord }>
  > => {
    const updatedMeds: HouseholdMedicineRecord[] = [];
    const triggered: Array<{
      residentName: string;
      medicineName: string;
      daysLeft: number;
      order: OrderRecord;
    }> = [];
    const workingOrders = [...orders];

    for (const med of medicines) {
      const nextDays = Math.max(0, med.days_left - 1);
      updatedMeds.push({ ...med, days_left: nextDays });

      if (!isFallbackMode) {
        await supabase
          .from('household_medicines')
          .update({ days_left: nextDays })
          .eq('id', med.id);
      }

      const ratio = nextDays / (med.total_days || 30);
      if (med.auto_refill_enabled && ratio <= 0.1) {
        const alreadyActive = workingOrders.find(
          (o) =>
            o.household_id === med.household_id &&
            o.medicine_name === med.medicine_name &&
            !isTerminalOrderStatus(o.status)
        );
        if (!alreadyActive) {
          const hh = households.find((h) => h.id === med.household_id);
          const newOrder: OrderRecord = {
            id: crypto.randomUUID(),
            package_code: nextPackageCode(workingOrders),
            household_id: med.household_id,
            zone: hh?.zone ?? 'Zone 1',
            medicine_name: med.medicine_name,
            is_generic_equivalent: true,
            prescription_source: 'Repeat Rx',
            status: 'REFILL_REQUESTED',
            assigned_route_id: null,
            batch_id: null,
            qr_seal_token: null,
            delivery_otp: null,
            escrow_status: 'HELD',
            fee_usd: 3.0,
            surge_level: 0,
            rx_photo_url: '/rx-sample.svg',
            sealed_photo_url: null,
            issue_photo_url: null,
            issue_note: null,
            rejection_reason: null,
            arrived_at: null,
            packed_photo_timestamp: null,
            created_at: new Date().toISOString(),
          };
          workingOrders.unshift(newOrder);
          if (!isFallbackMode) {
            await supabase.from('orders').insert(newOrder);
          }
          triggered.push({
            residentName: hh?.head_name ?? 'Resident',
            medicineName: med.medicine_name,
            daysLeft: nextDays,
            order: newOrder,
          });
        }
      }
    }

    setMedicines(updatedMeds);
    if (triggered.length > 0) {
      setOrders(workingOrders);
    }
    return triggered;
  }, [households, isFallbackMode, medicines, orders]);

  const linkTelehealthRx = useCallback(
    async (householdId: string, rxPhotoUrl?: string | null) => {
      const hhMeds = medicines.filter((m) => m.household_id === householdId);
      const medCandidate =
        hhMeds.find(
          (m) =>
            !orders.some(
              (o) =>
                o.household_id === householdId &&
                o.medicine_name === m.medicine_name &&
                !isTerminalOrderStatus(o.status)
            )
        )?.medicine_name ?? 'Losartan 50mg';

      return createRefillOrder({
        householdId,
        medicineName: medCandidate,
        prescriptionSource: 'Telehealth e-Rx',
        isGeneric: true,
        rxPhotoUrl,
      });
    },
    [createRefillOrder, medicines, orders]
  );

  const toggleGenericEquivalent = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const nextVal = !target.is_generic_equivalent;

      if (!isFallbackMode) {
        await supabase
          .from('orders')
          .update({ is_generic_equivalent: nextVal })
          .eq('id', orderId);
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, is_generic_equivalent: nextVal } : o
        )
      );
    },
    [isFallbackMode, orders]
  );

  /**
   * Partner Pharmacy: Reject / Cancel (Invalid Rx) with reason.
   */
  const rejectOrder = useCallback(
    async (orderId: string, reason: string) => {
      setActionError(null);
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      const coreFields = {
        status: 'CANCELLED' as const,
        escrow_status: 'REFUNDED' as const,
      };
      const optionalFields = {
        rejection_reason: reason,
      };

      const res = await safeOrderUpdate(orderId, coreFields, optionalFields);
      if (!res.ok) {
        setActionError(`Could not reject order: ${res.error ?? 'Database update failed'}`);
        return;
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, ...coreFields, ...optionalFields } : o
        )
      );

      const log = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'CANCELLED',
        actorRole: 'Metro Central Partner Pharmacy',
        payload: {
          rejection_reason: reason,
          escrow_refunded: true,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, log]);
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, safeOrderUpdate]
  );

  const packAndSealOrder = useCallback(
    async (orderId: string, photoDataUrl?: string | null) => {
      setActionError(null);
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      const randomHex = Math.random().toString(16).slice(2, 6).toUpperCase();
      const pkgNum = target.package_code.replace(/\D+/g, '') || '100';
      const qrToken = `SEAL-MR-${pkgNum}-${randomHex}`;
      const otp = String(Math.floor(1000 + Math.random() * 9000));
      const packedAt = new Date().toISOString();
      const photoUrl = photoDataUrl || '/sealed-pack-sample.svg';

      const updatedFields = {
        status: 'PHARMACY_PACKED' as const,
        qr_seal_token: qrToken,
        delivery_otp: otp,
        escrow_status: 'HELD' as const,
        sealed_photo_url: photoUrl,
        packed_photo_timestamp: packedAt,
      };

      const res = await safeOrderUpdate(orderId, updatedFields);
      if (!res.ok) {
        setActionError(`Could not pack & seal order: ${res.error ?? 'Database update failed'}`);
        return;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updatedFields } : o))
      );

      const log = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'PACKED',
        actorRole: 'Metro Central Partner Pharmacy',
        payload: {
          qr_seal_token: qrToken,
          generic_equivalent: target.is_generic_equivalent,
          zone: target.zone,
          has_photo_proof: true,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, log]);
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, safeOrderUpdate]
  );

  const postCarrierTrip = useCallback(
    async (params: {
      carrierName: string;
      carrierType: CarrierType;
      originLocation: string;
      destinationVillage: string;
      etaHours: number;
      maxCapacity: number;
      baseFeeUsd?: number;
    }): Promise<{ route: RouteRecord; matchedOrderCodes: string[] }> => {
      const packedForDestination = orders.filter((o) => {
        if (o.status !== 'PHARMACY_PACKED') return false;
        const hh = households.find((h) => h.id === o.household_id);
        return (
          (hh?.village_name ?? '').toLowerCase() ===
          params.destinationVillage.toLowerCase()
        );
      });

      const matched = packedForDestination.slice(0, Math.max(1, params.maxCapacity));
      const feeUsd = params.baseFeeUsd ?? 3.0;
      const slug = params.destinationVillage.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
      const batchId = `BATCH-${slug}-${String(Date.now()).slice(-3)}`;

      const newRoute: RouteRecord = {
        id: crypto.randomUUID(),
        carrier_name: params.carrierName.trim(),
        carrier_type: params.carrierType,
        origin_location: params.originLocation.trim() || 'Metro Central',
        village_name: params.destinationVillage,
        eta_hours: params.etaHours,
        reliability_score: 0.93,
        max_capacity: params.maxCapacity,
        current_load: matched.length,
        base_fee_usd: feeUsd,
        verified_id: true,
      };

      if (!isFallbackMode) {
        await supabase.from('routes').insert(newRoute);
      }

      if (matched.length > 0) {
        const matchedIds = matched.map((m) => m.id);
        const orderUpdates = {
          status: 'ASSIGNED' as const,
          assigned_route_id: newRoute.id,
          batch_id: batchId,
          fee_usd: feeUsd,
          surge_level: 0,
        };
        if (!isFallbackMode) {
          await supabase.from('orders').update(orderUpdates).in('id', matchedIds);
        }
        setOrders((prev) =>
          prev.map((o) => (matchedIds.includes(o.id) ? { ...o, ...orderUpdates } : o))
        );
      }

      setRoutes((prev) => [newRoute, ...prev]);
      return {
        route: newRoute,
        matchedOrderCodes: matched.map((m) => m.package_code),
      };
    },
    [households, isFallbackMode, orders]
  );

  const autoAssignBestRoute = useCallback(
    async (batchId: string, villageName: string, orderIds: string[]) => {
      const ranked = rankRoutesForVillage(routes, villageName, orderIds.length);
      const best = ranked[0]?.route;
      if (!best || orderIds.length === 0) return;

      const updates = {
        status: 'ASSIGNED' as const,
        assigned_route_id: best.id,
        batch_id: batchId,
        fee_usd: best.base_fee_usd,
        surge_level: 0,
      };

      const nextLoad = Math.min(best.max_capacity, best.current_load + orderIds.length);

      if (!isFallbackMode) {
        await supabase.from('orders').update(updates).in('id', orderIds);
        await supabase
          .from('routes')
          .update({ current_load: nextLoad })
          .eq('id', best.id);
      }

      setOrders((prev) =>
        prev.map((o) => (orderIds.includes(o.id) ? { ...o, ...updates } : o))
      );
      setRoutes((prev) =>
        prev.map((r) => (r.id === best.id ? { ...r, current_load: nextLoad } : r))
      );
    },
    [isFallbackMode, routes]
  );

  const simulateBatchFallback = useCallback(
    async (batchId: string) => {
      const batchOrders = orders.filter(
        (o) => o.batch_id === batchId && o.status === 'ASSIGNED'
      );
      if (batchOrders.length === 0) return;

      const currentSurge = Math.max(...batchOrders.map((o) => o.surge_level));
      const prevRouteId = batchOrders[0].assigned_route_id;
      const orderIds = batchOrders.map((o) => o.id);
      const hh = households.find((h) => h.id === batchOrders[0].household_id);
      const village = hh?.village_name ?? 'Pine Valley';

      if (currentSurge === 0) {
        const ranked = rankRoutesForVillage(routes, village, batchOrders.length);
        const secondBest =
          ranked.find((r) => r.route.id !== prevRouteId && r.canFitBatch)?.route ??
          ranked.find((r) => r.route.id !== prevRouteId)?.route ??
          ranked[0]?.route;

        if (!secondBest) return;

        for (const ord of batchOrders) {
          const newFee = Number((ord.fee_usd + 1.5).toFixed(2));
          if (!isFallbackMode) {
            await supabase
              .from('orders')
              .update({
                assigned_route_id: secondBest.id,
                fee_usd: newFee,
                surge_level: 1,
              })
              .eq('id', ord.id);
          }
        }

        if (!isFallbackMode && prevRouteId) {
          const prevRoute = routes.find((r) => r.id === prevRouteId);
          if (prevRoute) {
            await supabase
              .from('routes')
              .update({
                current_load: Math.max(0, prevRoute.current_load - batchOrders.length),
              })
              .eq('id', prevRoute.id);
          }
          await supabase
            .from('routes')
            .update({
              current_load: Math.min(
                secondBest.max_capacity,
                secondBest.current_load + batchOrders.length
              ),
            })
            .eq('id', secondBest.id);
        }

        setOrders((prev) =>
          prev.map((o) =>
            orderIds.includes(o.id)
              ? {
                  ...o,
                  assigned_route_id: secondBest.id,
                  fee_usd: Number((o.fee_usd + 1.5).toFixed(2)),
                  surge_level: 1,
                }
              : o
          )
        );
        setRoutes((prev) =>
          prev.map((r) => {
            if (r.id === prevRouteId) {
              return { ...r, current_load: Math.max(0, r.current_load - batchOrders.length) };
            }
            if (r.id === secondBest.id) {
              return {
                ...r,
                current_load: Math.min(r.max_capacity, r.current_load + batchOrders.length),
              };
            }
            return r;
          })
        );
      } else {
        for (const ord of batchOrders) {
          const newFee = Number((ord.fee_usd + 1.5).toFixed(2));
          if (!isFallbackMode) {
            await supabase
              .from('orders')
              .update({
                status: 'FALLBACK_COURIER',
                assigned_route_id: null,
                fee_usd: newFee,
                surge_level: 2,
              })
              .eq('id', ord.id);
          }
        }

        if (!isFallbackMode && prevRouteId) {
          const prevRoute = routes.find((r) => r.id === prevRouteId);
          if (prevRoute) {
            await supabase
              .from('routes')
              .update({
                current_load: Math.max(0, prevRoute.current_load - batchOrders.length),
              })
              .eq('id', prevRoute.id);
          }
        }

        setOrders((prev) =>
          prev.map((o) =>
            orderIds.includes(o.id)
              ? {
                  ...o,
                  status: 'FALLBACK_COURIER',
                  assigned_route_id: null,
                  fee_usd: Number((o.fee_usd + 1.5).toFixed(2)),
                  surge_level: 2,
                }
              : o
          )
        );
        setRoutes((prev) =>
          prev.map((r) =>
            r.id === prevRouteId
              ? { ...r, current_load: Math.max(0, r.current_load - batchOrders.length) }
              : r
          )
        );
      }
    },
    [households, isFallbackMode, orders, routes]
  );

  /**
   * Community Carrier: Confirm pickup via QR scan -> PICKED_UP + Pharmacy Verified Handover Banner.
   */
  const confirmCarrierPickup = useCallback(
    async (orderId: string, scannedToken: string) => {
      setActionError(null);
      const target = orders.find((o) => o.id === orderId);
      if (!target || !target.qr_seal_token) return false;
      if (scannedToken !== target.qr_seal_token) return false;

      const carrier =
        routes.find((r) => r.id === target.assigned_route_id)?.carrier_name ??
        'Verified Community Carrier';

      const res = await safeOrderUpdate(orderId, { status: 'PICKED_UP' });
      if (!res.ok) {
        setActionError(`Could not confirm pickup: ${res.error ?? 'Database update failed'}`);
        return false;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'PICKED_UP' } : o))
      );

      setRecentPickupBanner(`${target.package_code} verified & picked up by ${carrier}`);

      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'PICKED_UP',
        actorRole: `Carrier: ${carrier}`,
        payload: {
          batch_id: target.batch_id,
          qr_seal_verified: scannedToken,
          blind_mode: true,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, newLog]);
      return true;
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, routes, safeOrderUpdate]
  );

  /**
   * Carrier or Admin Demo: Mark package ARRIVED at village drop-off -> notifies Patient.
   */
  const markCarrierArrived = useCallback(
    async (orderId: string) => {
      setActionError(null);
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      const arrivedAt = new Date().toISOString();
      const carrier =
        routes.find((r) => r.id === target.assigned_route_id)?.carrier_name ??
        'Verified Community Carrier';

      const res = await safeOrderUpdate(
        orderId,
        { status: 'ARRIVED' },
        { arrived_at: arrivedAt }
      );
      if (!res.ok) {
        setActionError(`Could not mark arrival: ${res.error ?? 'Database update failed'}`);
        return;
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'ARRIVED', arrived_at: arrivedAt } : o
        )
      );

      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'ARRIVED',
        actorRole: `Carrier: ${carrier}`,
        payload: {
          arrived_at: arrivedAt,
          zone: target.zone,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, newLog]);
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, routes, safeOrderUpdate]
  );

  /**
   * Admin Demo button: Simulate arrival for the first PICKED_UP order.
   */
  const simulateAnyCarrierArrival = useCallback(async () => {
    const candidate = orders.find((o) => o.status === 'PICKED_UP');
    if (!candidate) return null;
    await markCarrierArrived(candidate.id);
    return candidate.package_code;
  }, [markCarrierArrived, orders]);

  /**
   * Carrier enters Receiver's 4-digit OTP at doorstep handover -> DELIVERED, escrow RELEASED, days_left=30.
   */
  const verifyTwoKeyHandover = useCallback(
    async (orderId: string, scannedToken: string, enteredOtp: string) => {
      setActionError(null);
      const target = orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, reason: 'Order not found.' };
      if (!target.delivery_otp || enteredOtp.trim() !== target.delivery_otp) {
        return { ok: false, reason: '4-digit Delivery OTP does not match.' };
      }

      const deliveredAt = new Date().toISOString();
      const updateRes = await safeOrderUpdate(
        orderId,
        { status: 'DELIVERED', escrow_status: 'RELEASED' },
        { delivered_at: deliveredAt, handover_mode: 'Receiver OTP' }
      );
      if (!updateRes.ok) {
        const msg = `Could not complete delivery in database: ${updateRes.error ?? 'Unknown error'}`;
        setActionError(msg);
        return { ok: false, reason: msg };
      }

      if (!isFallbackMode) {
        await supabase
          .from('household_medicines')
          .update({ days_left: 30 })
          .eq('household_id', target.household_id)
          .eq('medicine_name', target.medicine_name);
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'DELIVERED',
                escrow_status: 'RELEASED',
                delivered_at: deliveredAt,
                handover_mode: 'Receiver OTP',
              }
            : o
        )
      );
      setMedicines((prev) =>
        prev.map((m) =>
          m.household_id === target.household_id &&
          m.medicine_name === target.medicine_name
            ? { ...m, days_left: 30 }
            : m
        )
      );

      const carrier =
        routes.find((r) => r.id === target.assigned_route_id)?.carrier_name ??
        'Community Carrier';
      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'DELIVERED',
        actorRole: `Handover Verified: ${carrier} -> Resident (${target.zone})`,
        payload: {
          qr_seal_verified: scannedToken,
          otp_verified: true,
          escrow_released_usd: target.fee_usd,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, newLog]);

      return { ok: true };
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, routes, safeOrderUpdate]
  );

  /**
   * Receiver Unavailable Fallback: Carrier hands over to Nominated Alternate or Local Health Worker Buffer Point.
   */
  const completeAlternateHandover = useCallback(
    async (
      orderId: string,
      handoverMode: 'Nominated Alternate (Approved OTP)' | 'Local Health Worker Buffer Point'
    ) => {
      setActionError(null);
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      const deliveredAt = new Date().toISOString();
      const updateRes = await safeOrderUpdate(
        orderId,
        { status: 'DELIVERED', escrow_status: 'RELEASED' },
        { delivered_at: deliveredAt, handover_mode: handoverMode }
      );
      if (!updateRes.ok) {
        setActionError(`Could not record alternate handover: ${updateRes.error ?? 'Database error'}`);
        return;
      }

      if (!isFallbackMode) {
        await supabase
          .from('household_medicines')
          .update({ days_left: 30 })
          .eq('household_id', target.household_id)
          .eq('medicine_name', target.medicine_name);
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'DELIVERED',
                escrow_status: 'RELEASED',
                delivered_at: deliveredAt,
                handover_mode: handoverMode,
              }
            : o
        )
      );
      setMedicines((prev) =>
        prev.map((m) =>
          m.household_id === target.household_id &&
          m.medicine_name === target.medicine_name
            ? { ...m, days_left: 30 }
            : m
        )
      );

      const carrier =
        routes.find((r) => r.id === target.assigned_route_id)?.carrier_name ??
        'Community Carrier';
      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'DELIVERED',
        actorRole: `Alternate Handover: ${carrier} -> ${handoverMode} (${target.zone})`,
        payload: {
          handover_mode: handoverMode,
          escrow_released_usd: target.fee_usd,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, newLog]);
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, routes, safeOrderUpdate]
  );

  /**
   * Patient post-delivery: Rate carrier 1-5 stars -> locks rating & gently updates route reliability_score.
   */
  const rateCarrier = useCallback(
    async (orderId: string, stars: number) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || target.carrier_rating) return;

      await safeOrderUpdate(orderId, {}, { carrier_rating: stars });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, carrier_rating: stars } : o))
      );

      if (target.assigned_route_id) {
        const route = routes.find((r) => r.id === target.assigned_route_id);
        if (route) {
          const delta = stars >= 4 ? 0.01 : stars <= 2 ? -0.02 : 0;
          const nextScore = Number(
            Math.max(0.5, Math.min(0.99, route.reliability_score + delta)).toFixed(2)
          );
          if (!isFallbackMode && delta !== 0) {
            await supabase
              .from('routes')
              .update({ reliability_score: nextScore })
              .eq('id', route.id);
          }
          if (delta !== 0) {
            setRoutes((prev) =>
              prev.map((r) =>
                r.id === route.id ? { ...r, reliability_score: nextScore } : r
              )
            );
          }
        }
      }
    },
    [isFallbackMode, orders, routes, safeOrderUpdate]
  );

  /**
   * Carrier post-delivery: Toggle "Receiver Punctual / Responsive" tag.
   */
  const toggleReceiverPunctual = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const nextVal = !Boolean(target.receiver_punctual);
      await safeOrderUpdate(orderId, {}, { receiver_punctual: nextVal });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, receiver_punctual: nextVal } : o))
      );
    },
    [orders, safeOrderUpdate]
  );

  /**
   * Missing Item / Partial Handover: snaps issue photo + note, completes handover of remaining medicine,
   * flags DELIVERED_WITH_ISSUE for Admin/Pharmacy partial refund review.
   */
  const reportMissingItemHandover = useCallback(
    async (
      orderId: string,
      issuePhotoUrl: string | null,
      issueNote: string
    ) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      setActionError(null);
      const coreFields = {
        status: 'DELIVERED_WITH_ISSUE' as const,
        escrow_status: 'HELD' as const,
      };
      const optionalFields = {
        issue_photo_url: issuePhotoUrl || '/sealed-pack-sample.svg',
        issue_note: issueNote.trim() || 'Missing strip reported at handover',
      };
      const updatedFields = { ...coreFields, ...optionalFields };

      const res = await safeOrderUpdate(orderId, coreFields, optionalFields);
      if (!res.ok) {
        setActionError(`Could not report missing item: ${res.error ?? 'Database error'}`);
        return;
      }

      if (!isFallbackMode) {
        await supabase
          .from('household_medicines')
          .update({ days_left: 30 })
          .eq('household_id', target.household_id)
          .eq('medicine_name', target.medicine_name);
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updatedFields } : o))
      );
      setMedicines((prev) =>
        prev.map((m) =>
          m.household_id === target.household_id &&
          m.medicine_name === target.medicine_name
            ? { ...m, days_left: 30 }
            : m
        )
      );

      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'DELIVERED_WITH_ISSUE',
        actorRole: `Partial Handover Flagged (${target.zone})`,
        payload: {
          issue_note: updatedFields.issue_note,
          partial_refund_review: true,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, newLog]);
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, safeOrderUpdate]
  );

  const reportDamagedSeal = useCallback(
    async (orderId: string, issuePhotoUrl?: string | null) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      setActionError(null);
      const coreFields = {
        status: 'DAMAGED_REFUNDED' as const,
        escrow_status: 'REFUNDED' as const,
      };
      const optionalFields = {
        issue_photo_url: issuePhotoUrl ?? target.issue_photo_url ?? '/sealed-pack-sample.svg',
        issue_note: 'Damaged tamper seal reported by receiver',
      };
      const updatedFields = { ...coreFields, ...optionalFields };

      const res = await safeOrderUpdate(orderId, coreFields, optionalFields);
      if (!res.ok) {
        setActionError(`Could not report damaged seal: ${res.error ?? 'Database error'}`);
        return;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updatedFields } : o))
      );

      const hh = households.find((h) => h.id === target.household_id);
      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'DAMAGED_REFUND',
        actorRole: `Resident: ${hh?.head_name ?? 'Patient'} (${target.zone})`,
        payload: {
          reason: 'Seal reported damaged on arrival',
          escrow_refunded_usd: target.fee_usd,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, newLog]);
    },
    [appendCustodyLog, custodyLogs, households, isFallbackMode, orders, safeOrderUpdate]
  );

  const simulateRecordTampering = useCallback(async () => {
    const sorted = [...custodyLogs].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    if (sorted.length === 0) return;
    const targetIndex = sorted.length >= 3 ? 1 : 0;
    const victim = sorted[targetIndex];

    const tamperedPayload = JSON.stringify({
      tampered: true,
      note: 'Unauthorized database edit: fee diverted / seal token altered',
      original_length: victim.payload_json.length,
    });
    const tamperedActor = `${victim.actor_role} [EDITED]`;

    if (!isFallbackMode) {
      await supabase
        .from('custody_logs')
        .update({
          payload_json: tamperedPayload,
          actor_role: tamperedActor,
        })
        .eq('id', victim.id);
    }

    setCustodyLogs((prev) =>
      prev.map((l) =>
        l.id === victim.id
          ? { ...l, payload_json: tamperedPayload, actor_role: tamperedActor }
          : l
      )
    );
  }, [custodyLogs, isFallbackMode]);

  const sendOrderMessage = useCallback(
    async (params: {
      orderId: string;
      senderRole: 'patient' | 'carrier' | 'system';
      senderLabel: string;
      body: string;
    }) => {
      const trimmed = params.body.trim();
      if (!trimmed) return;

      const msg: OrderMessageRecord = {
        id: crypto.randomUUID(),
        order_id: params.orderId,
        sender_role: params.senderRole,
        sender_label: params.senderLabel,
        body: trimmed,
        is_read: false,
        created_at: new Date().toISOString(),
      };

      setOrderMessages((prev) => [...prev, msg]);

      if (!isFallbackMode && !messagesTableMissing) {
        const { error } = await supabase.from('order_messages').insert(msg);
        if (error) {
          setMessagesTableMissing(true);
        }
      }
    },
    [isFallbackMode, messagesTableMissing]
  );

  const markOrderMessagesRead = useCallback(
    async (orderId: string, readerRole: 'patient' | 'carrier') => {
      const targetSenderRole = readerRole === 'patient' ? 'carrier' : 'patient';
      const unreadIds = orderMessages
        .filter(
          (m) =>
            m.order_id === orderId &&
            !m.is_read &&
            (m.sender_role === targetSenderRole || m.sender_role === 'system')
        )
        .map((m) => m.id);

      if (unreadIds.length === 0) return;

      setOrderMessages((prev) =>
        prev.map((m) => (unreadIds.includes(m.id) ? { ...m, is_read: true } : m))
      );

      if (!isFallbackMode && !messagesTableMissing) {
        await supabase
          .from('order_messages')
          .update({ is_read: true })
          .in('id', unreadIds);
      }
    },
    [isFallbackMode, messagesTableMissing, orderMessages]
  );

  return {
    households,
    medicines,
    routes,
    orders,
    custodyLogs,
    orderMessages,
    loading,
    resetting,
    isFallbackMode,
    messagesTableMissing,
    dbMessage,
    actionError,
    dismissActionError: () => setActionError(null),
    recentPickupBanner,
    dismissPickupBanner: () => setRecentPickupBanner(null),
    fetchAll,
    resetAndSeedDemoData,
    registerResident,
    createRefillOrder,
    simulateGlobalDayPassing,
    linkTelehealthRx,
    toggleGenericEquivalent,
    rejectOrder,
    packAndSealOrder,
    postCarrierTrip,
    autoAssignBestRoute,
    simulateBatchFallback,
    confirmCarrierPickup,
    markCarrierArrived,
    simulateAnyCarrierArrival,
    verifyTwoKeyHandover,
    completeAlternateHandover,
    rateCarrier,
    toggleReceiverPunctual,
    reportMissingItemHandover,
    reportDamagedSeal,
    simulateRecordTampering,
    sendOrderMessage,
    markOrderMessagesRead,
  };
}
