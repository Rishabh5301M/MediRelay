'use client';

import { useCallback, useEffect, useState } from 'react';
import { computeCustodyHash, GENESIS_HASH } from './custodyHash';
import { rankRoutesForVillage } from './routeMatch';
import {
  buildSeedCustodyLogs,
  SEED_HOUSEHOLDS,
  SEED_MEDICINES,
  SEED_ORDERS,
  SEED_ROUTES,
} from './seedData';
import { supabase } from './supabase';
import type {
  CustodyLogRow,
  HouseholdMedicineRecord,
  HouseholdRecord,
  OrderRecord,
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

export function useDawaSaathiStore() {
  const [households, setHouseholds] = useState<HouseholdRecord[]>([]);
  const [medicines, setMedicines] = useState<HouseholdMedicineRecord[]>([]);
  const [routes, setRoutes] = useState<RouteRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [custodyLogs, setCustodyLogs] = useState<CustodyLogRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [isFallbackMode, setIsFallbackMode] = useState(false);
  const [dbMessage, setDbMessage] = useState<string | null>(null);

  const loadLocalSeed = useCallback(async (reason?: string) => {
    const logs = await buildSeedCustodyLogs();
    setHouseholds(SEED_HOUSEHOLDS);
    setMedicines(SEED_MEDICINES);
    setRoutes(SEED_ROUTES);
    setOrders(SEED_ORDERS);
    setCustodyLogs(logs);
    setIsFallbackMode(true);
    if (reason) setDbMessage(reason);
  }, []);

  const fetchAll = useCallback(async (withSpinner = true) => {
    if (withSpinner) setLoading(true);
    try {
      const [hhRes, medRes, routeRes, ordRes, logRes] = await Promise.all([
        supabase.from('households').select('*').order('ward', { ascending: true }),
        supabase.from('household_medicines').select('*').order('days_left', { ascending: true }),
        supabase.from('routes').select('*').order('reliability_score', { ascending: false }),
        supabase.from('orders').select('*').order('created_at', { ascending: false }),
        supabase.from('custody_logs').select('*').order('timestamp', { ascending: true }),
      ]);

      const firstError =
        hhRes.error || medRes.error || routeRes.error || ordRes.error || logRes.error;

      if (firstError) {
        await loadLocalSeed(firstError.message);
        return;
      }

      // If tables exist but are completely empty, load local seed OR keep empty until user seeds
      const hhData = (hhRes.data ?? []) as HouseholdRecord[];
      if (hhData.length === 0) {
        await loadLocalSeed('Supabase tables are empty. Click "Reset & Seed Demo Data" to populate.');
        return;
      }

      setHouseholds(hhData);
      setMedicines((medRes.data ?? []) as HouseholdMedicineRecord[]);
      setRoutes((routeRes.data ?? []) as RouteRecord[]);
      setOrders((ordRes.data ?? []) as OrderRecord[]);
      setCustodyLogs((logRes.data ?? []) as CustodyLogRow[]);
      setIsFallbackMode(false);
      setDbMessage(null);
    } catch (err) {
      await loadLocalSeed(err instanceof Error ? err.message : 'Supabase unreachable');
    } finally {
      setLoading(false);
    }
  }, [loadLocalSeed]);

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

  const appendCustodyLog = useCallback(
    async (params: {
      orderId: string;
      packageCode: string;
      eventType: 'PACKED' | 'PICKED_UP' | 'DELIVERED';
      actorRole: string;
      payload: Record<string, unknown>;
      currentLogs: CustodyLogRow[];
      useFallback: boolean;
    }): Promise<CustodyLogRow> => {
      const sorted = [...params.currentLogs].sort((a, b) =>
        a.timestamp.localeCompare(b.timestamp)
      );
      const prevHash = sorted.length > 0 ? sorted[sorted.length - 1].curr_hash : GENESIS_HASH;
      const timestamp = new Date().toISOString();
      const payloadJson = JSON.stringify(params.payload);
      const currHash = await computeCustodyHash({
        prev_hash: prevHash,
        order_id: params.orderId,
        event_type: params.eventType,
        actor_role: params.actorRole,
        timestamp,
        payload_json: payloadJson,
      });

      const newLog: CustodyLogRow = {
        id: crypto.randomUUID(),
        order_id: params.orderId,
        package_code: params.packageCode,
        event_type: params.eventType,
        actor_role: params.actorRole,
        timestamp,
        payload_json: payloadJson,
        prev_hash: prevHash,
        curr_hash: currHash,
      };

      if (!params.useFallback) {
        const { error } = await supabase.from('custody_logs').insert(newLog);
        if (error) {
          console.error('Failed to insert custody_log:', error.message);
        }
      }

      return newLog;
    },
    []
  );

  /**
   * Clears and re-seeds all 5 Supabase tables (or resets local demo state if schema not applied).
   */
  const resetAndSeedDemoData = useCallback(async () => {
    setResetting(true);
    try {
      const seedLogs = await buildSeedCustodyLogs();

      // Delete in dependency order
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

      // Insert in parent-first order
      const insHh = await supabase.from('households').insert(SEED_HOUSEHOLDS);
      if (insHh.error) throw new Error(insHh.error.message);

      const insRoutes = await supabase.from('routes').insert(SEED_ROUTES);
      if (insRoutes.error) throw new Error(insRoutes.error.message);

      const insMeds = await supabase.from('household_medicines').insert(SEED_MEDICINES);
      if (insMeds.error) throw new Error(insMeds.error.message);

      const insOrders = await supabase.from('orders').insert(SEED_ORDERS);
      if (insOrders.error) throw new Error(insOrders.error.message);

      const insLogs = await supabase.from('custody_logs').insert(seedLogs);
      if (insLogs.error) throw new Error(insLogs.error.message);

      setHouseholds(SEED_HOUSEHOLDS);
      setRoutes(SEED_ROUTES);
      setMedicines(SEED_MEDICINES);
      setOrders(SEED_ORDERS);
      setCustodyLogs(seedLogs);
      setIsFallbackMode(false);
      setDbMessage(null);
    } catch (err) {
      await loadLocalSeed(err instanceof Error ? err.message : 'Could not seed Supabase');
    } finally {
      setResetting(false);
    }
  }, [loadLocalSeed]);

  /**
   * Tab 1: Creates a refill order (preventing duplicate active orders for same household + medicine).
   */
  const createRefillOrder = useCallback(
    async (params: {
      householdId: string;
      medicineName: string;
      prescriptionSource?: PrescriptionSource;
      isGeneric?: boolean;
    }): Promise<{ created: boolean; order: OrderRecord }> => {
      const existingActive = orders.find(
        (o) =>
          o.household_id === params.householdId &&
          o.medicine_name === params.medicineName &&
          o.status !== 'DELIVERED'
      );
      if (existingActive) {
        return { created: false, order: existingActive };
      }

      const hh = households.find((h) => h.id === params.householdId);
      const newOrder: OrderRecord = {
        id: crypto.randomUUID(),
        package_code: nextPackageCode(orders),
        household_id: params.householdId,
        ward: hh?.ward ?? 'Ward 1',
        medicine_name: params.medicineName,
        is_generic_jan_aushadhi: params.isGeneric ?? true,
        prescription_source: params.prescriptionSource ?? 'Repeat Rx',
        status: 'REFILL_REQUESTED',
        assigned_route_id: null,
        batch_id: null,
        qr_seal_token: null,
        delivery_otp: null,
        escrow_status: 'HELD',
        fee_inr: 35,
        surge_level: 0,
        packed_photo_timestamp: null,
        created_at: new Date().toISOString(),
      };

      if (!isFallbackMode) {
        const { error } = await supabase.from('orders').insert(newOrder);
        if (error) {
          console.error('Insert order failed:', error.message);
        }
      }

      setOrders((prev) => [newOrder, ...prev]);
      return { created: true, order: newOrder };
    },
    [households, isFallbackMode, orders]
  );

  /**
   * Tab 1: Simulate 1 day passing (-1 day) for a household's medicines and auto-trigger refill when <= 10%.
   */
  const simulateDayPassing = useCallback(
    async (
      householdId: string
    ): Promise<Array<{ medicineName: string; daysLeft: number; order: OrderRecord }>> => {
      const targetMeds = medicines.filter((m) => m.household_id === householdId);
      const updatedMeds: HouseholdMedicineRecord[] = [];
      const triggered: Array<{ medicineName: string; daysLeft: number; order: OrderRecord }> = [];
      const workingOrders = [...orders];

      for (const med of targetMeds) {
        const nextDays = Math.max(0, med.days_left - 1);
        const updated = { ...med, days_left: nextDays };
        updatedMeds.push(updated);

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
              o.household_id === householdId &&
              o.medicine_name === med.medicine_name &&
              o.status !== 'DELIVERED'
          );
          if (!alreadyActive) {
            const hh = households.find((h) => h.id === householdId);
            const newOrder: OrderRecord = {
              id: crypto.randomUUID(),
              package_code: nextPackageCode(workingOrders),
              household_id: householdId,
              ward: hh?.ward ?? 'Ward 1',
              medicine_name: med.medicine_name,
              is_generic_jan_aushadhi: true,
              prescription_source: 'Repeat Rx',
              status: 'REFILL_REQUESTED',
              assigned_route_id: null,
              batch_id: null,
              qr_seal_token: null,
              delivery_otp: null,
              escrow_status: 'HELD',
              fee_inr: 35,
              surge_level: 0,
              packed_photo_timestamp: null,
              created_at: new Date().toISOString(),
            };
            workingOrders.unshift(newOrder);
            if (!isFallbackMode) {
              await supabase.from('orders').insert(newOrder);
            }
            triggered.push({
              medicineName: med.medicine_name,
              daysLeft: nextDays,
              order: newOrder,
            });
          }
        }
      }

      setMedicines((prev) =>
        prev.map((m) => updatedMeds.find((u) => u.id === m.id) ?? m)
      );
      if (triggered.length > 0) {
        setOrders(workingOrders);
      }
      return triggered;
    },
    [households, isFallbackMode, medicines, orders]
  );

  /**
   * Tab 1: Link e-Sanjeevani doctor prescription into the refill queue.
   */
  const linkESanjeevaniRx = useCallback(
    async (householdId: string) => {
      const hhMeds = medicines.filter((m) => m.household_id === householdId);
      const medCandidate =
        hhMeds.find(
          (m) =>
            !orders.some(
              (o) =>
                o.household_id === householdId &&
                o.medicine_name === m.medicine_name &&
                o.status !== 'DELIVERED'
            )
        )?.medicine_name ?? 'Losartan 50mg';

      return createRefillOrder({
        householdId,
        medicineName: medCandidate,
        prescriptionSource: 'e-Sanjeevani',
        isGeneric: true,
      });
    },
    [createRefillOrder, medicines, orders]
  );

  /**
   * Tab 3: Toggle Jan Aushadhi generic equivalent on an order.
   */
  const toggleJanAushadhi = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const nextVal = !target.is_generic_jan_aushadhi;

      if (!isFallbackMode) {
        await supabase
          .from('orders')
          .update({ is_generic_jan_aushadhi: nextVal })
          .eq('id', orderId);
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, is_generic_jan_aushadhi: nextVal } : o
        )
      );
    },
    [isFallbackMode, orders]
  );

  /**
   * Tab 3: Verify Rx, Pack & Generate QR Seal + write genesis/chained PACKED custody log.
   */
  const packAndSealOrder = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      const randomHex = Math.random().toString(16).slice(2, 6).toUpperCase();
      const pkgNum = target.package_code.replace(/\D+/g, '') || '100';
      const qrToken = `SEAL-KSP-${pkgNum}-${randomHex}`;
      const otp = String(Math.floor(1000 + Math.random() * 9000));
      const packedAt = new Date().toISOString();

      const updatedFields = {
        status: 'PHARMACY_PACKED' as const,
        qr_seal_token: qrToken,
        delivery_otp: otp,
        escrow_status: 'HELD' as const,
        packed_photo_timestamp: packedAt,
      };

      if (!isFallbackMode) {
        await supabase.from('orders').update(updatedFields).eq('id', orderId);
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updatedFields } : o))
      );

      const log = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'PACKED',
        actorRole: 'Khurda Jan Aushadhi Pharmacist',
        payload: {
          qr_seal_token: qrToken,
          generic_jan_aushadhi: target.is_generic_jan_aushadhi,
          ward: target.ward,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, log]);
    },
    [appendCustodyLog, custodyLogs, isFallbackMode, orders]
  );

  /**
   * Tab 3: Auto-assign a village batch of PHARMACY_PACKED orders to the best ranked route.
   */
  const autoAssignBestRoute = useCallback(
    async (batchId: string, villageName: string, orderIds: string[]) => {
      const ranked = rankRoutesForVillage(routes, villageName, orderIds.length);
      const best = ranked[0]?.route;
      if (!best || orderIds.length === 0) return;

      const updates = {
        status: 'ASSIGNED' as const,
        assigned_route_id: best.id,
        batch_id: batchId,
        fee_inr: best.base_fee_inr,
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

  /**
   * Tab 3: Fallback Ladder — Simulate Traveller Reject / Timeout on an ASSIGNED batch.
   * Step 1 (surge 0 -> 1): Raises fee by +₹15 and auto-assigns 2nd-best route.
   * Step 2 (surge >= 1 -> 2): Escalates to FALLBACK_COURIER / Sub-Centre Buffer Stock.
   */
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
      const village = hh?.village_name ?? 'Kuspalla, Khurda';

      if (currentSurge === 0) {
        const ranked = rankRoutesForVillage(routes, village, batchOrders.length);
        const secondBest =
          ranked.find((r) => r.route.id !== prevRouteId && r.canFitBatch)?.route ??
          ranked.find((r) => r.route.id !== prevRouteId)?.route ??
          ranked[0]?.route;

        if (!secondBest) return;

        for (const ord of batchOrders) {
          const newFee = ord.fee_inr + 15;
          if (!isFallbackMode) {
            await supabase
              .from('orders')
              .update({
                assigned_route_id: secondBest.id,
                fee_inr: newFee,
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
              .update({ current_load: Math.max(0, prevRoute.current_load - batchOrders.length) })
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
                  fee_inr: o.fee_inr + 15,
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
        // Step 2: Escalate to FALLBACK_COURIER / Sub-Centre Buffer Stock
        for (const ord of batchOrders) {
          const newFee = ord.fee_inr + 15;
          if (!isFallbackMode) {
            await supabase
              .from('orders')
              .update({
                status: 'FALLBACK_COURIER',
                assigned_route_id: null,
                fee_inr: newFee,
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
              .update({ current_load: Math.max(0, prevRoute.current_load - batchOrders.length) })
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
                  fee_inr: o.fee_inr + 15,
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
   * Tab 4: Saathi confirms QR pickup -> PICKED_UP + chained custody_logs entry.
   */
  const confirmSaathiPickup = useCallback(
    async (orderId: string, scannedToken: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || !target.qr_seal_token) return false;
      if (scannedToken !== target.qr_seal_token) return false;

      const carrier =
        routes.find((r) => r.id === target.assigned_route_id)?.carrier_name ??
        'Verified Saathi Carrier';

      if (!isFallbackMode) {
        await supabase.from('orders').update({ status: 'PICKED_UP' }).eq('id', orderId);
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'PICKED_UP' } : o))
      );

      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'PICKED_UP',
        actorRole: `Saathi: ${carrier}`,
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
    [appendCustodyLog, custodyLogs, isFallbackMode, orders, routes]
  );

  /**
   * Tab 5: Two-Key Hand-Over (QR Seal + 4-digit OTP) -> DELIVERED, escrow RELEASED, reset days_left=30, append DELIVERED hash log.
   */
  const verifyTwoKeyHandover = useCallback(
    async (orderId: string, scannedToken: string, enteredOtp: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, reason: 'Order not found.' };
      if (!target.qr_seal_token || scannedToken !== target.qr_seal_token) {
        return { ok: false, reason: 'QR seal does not match this package.' };
      }
      if (!target.delivery_otp || enteredOtp.trim() !== target.delivery_otp) {
        return { ok: false, reason: '4-digit Delivery OTP does not match.' };
      }

      if (!isFallbackMode) {
        await supabase
          .from('orders')
          .update({ status: 'DELIVERED', escrow_status: 'RELEASED' })
          .eq('id', orderId);

        await supabase
          .from('household_medicines')
          .update({ days_left: 30 })
          .eq('household_id', target.household_id)
          .eq('medicine_name', target.medicine_name);
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, status: 'DELIVERED', escrow_status: 'RELEASED' }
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

      const hh = households.find((h) => h.id === target.household_id);
      const newLog = await appendCustodyLog({
        orderId: target.id,
        packageCode: target.package_code,
        eventType: 'DELIVERED',
        actorRole: `Receiver: ${hh?.head_name ?? 'Household Receiver'} (${target.ward})`,
        payload: {
          qr_seal_verified: scannedToken,
          otp_verified: true,
          escrow_released_inr: target.fee_inr,
        },
        currentLogs: custodyLogs,
        useFallback: isFallbackMode,
      });
      setCustodyLogs((prev) => [...prev, newLog]);

      return { ok: true };
    },
    [appendCustodyLog, custodyLogs, households, isFallbackMode, orders]
  );

  /**
   * Tab 5: Directly mutates an older custody_logs row's payload_json & actor_role without recalculating hashes.
   */
  const simulateRecordTampering = useCallback(async () => {
    const sorted = [...custodyLogs].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    if (sorted.length === 0) return;
    // Pick an older row (index 0 or 1 if >= 2 rows) so downstream broken links are also clearly visible!
    const targetIndex = sorted.length >= 3 ? 1 : 0;
    const victim = sorted[targetIndex];

    const tamperedPayload = JSON.stringify({
      tampered: true,
      note: 'Unauthorized offline edit: fee diverted / generic swapped',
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

  return {
    households,
    medicines,
    routes,
    orders,
    custodyLogs,
    loading,
    resetting,
    isFallbackMode,
    dbMessage,
    fetchAll,
    resetAndSeedDemoData,
    createRefillOrder,
    simulateDayPassing,
    linkESanjeevaniRx,
    toggleJanAushadhi,
    packAndSealOrder,
    autoAssignBestRoute,
    simulateBatchFallback,
    confirmSaathiPickup,
    verifyTwoKeyHandover,
    simulateRecordTampering,
  };
}
