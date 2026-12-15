import type { HouseholdRecord, OrderRecord, RouteRecord } from './types';

export interface RankedRoute {
  route: RouteRecord;
  score: number;
  reliabilityPoints: number;
  speedPoints: number;
  capacityPoints: number;
  availableCapacity: number;
  canFitBatch: boolean;
}

export interface VillageBatch {
  batchId: string;
  villageName: string;
  orders: OrderRecord[];
  packageCount: number;
  estimatedEarningsInr: number;
}

/**
 * Route Match Engine scoring function:
 * score = (reliability_score * 40) + ((1 / eta_hours) * 35) + (((max_capacity - current_load) / max_capacity) * 25)
 */
export function scoreRoute(route: RouteRecord, neededSlots = 1): RankedRoute {
  const safeEta = route.eta_hours > 0 ? route.eta_hours : 0.5;
  const safeMaxCap = route.max_capacity > 0 ? route.max_capacity : 1;
  const availableCapacity = Math.max(0, route.max_capacity - route.current_load);

  const reliabilityPoints = route.reliability_score * 40;
  const speedPoints = (1 / safeEta) * 35;
  const capacityPoints = (availableCapacity / safeMaxCap) * 25;
  const score = reliabilityPoints + speedPoints + capacityPoints;

  return {
    route,
    score: Number(score.toFixed(2)),
    reliabilityPoints: Number(reliabilityPoints.toFixed(2)),
    speedPoints: Number(speedPoints.toFixed(2)),
    capacityPoints: Number(capacityPoints.toFixed(2)),
    availableCapacity,
    canFitBatch: availableCapacity >= neededSlots,
  };
}

/**
 * Ranks available routes for a target village by descending score.
 * Routes that can fit the batch are prioritized ahead of saturated routes.
 */
export function rankRoutesForVillage(
  routes: RouteRecord[],
  villageName: string,
  neededSlots = 1
): RankedRoute[] {
  const matching = routes.filter(
    (r) => r.village_name.toLowerCase() === villageName.toLowerCase()
  );
  const pool = matching.length > 0 ? matching : routes;

  return pool
    .map((r) => scoreRoute(r, neededSlots))
    .sort((a, b) => {
      if (a.canFitBatch !== b.canFitBatch) {
        return a.canFitBatch ? -1 : 1;
      }
      return b.score - a.score;
    });
}

/**
 * Automatically groups all PHARMACY_PACKED orders headed to the same village into a single batch.
 */
export function batchPackedOrdersByVillage(
  orders: OrderRecord[],
  households: HouseholdRecord[],
  bestRouteFeeInr = 40
): VillageBatch[] {
  const householdById = new Map(households.map((h) => [h.id, h]));
  const packed = orders.filter((o) => o.status === 'PHARMACY_PACKED');

  const byVillage = new Map<string, OrderRecord[]>();
  for (const order of packed) {
    const village = householdById.get(order.household_id)?.village_name ?? 'Kuspalla, Khurda';
    const existing = byVillage.get(village) ?? [];
    existing.push(order);
    byVillage.set(village, existing);
  }

  const batches: VillageBatch[] = [];
  let index = 1;
  for (const [villageName, villageOrders] of byVillage.entries()) {
    const slug = villageName
      .split(',')[0]
      .trim()
      .slice(0, 3)
      .toUpperCase()
      .replace(/[^A-Z]/g, 'X');
    const existingBatchId = villageOrders.find((o) => o.batch_id)?.batch_id;
    const batchId =
      existingBatchId ??
      `BATCH-${slug}-${String(Date.now()).slice(-3)}${index}`;
    const totalFee = villageOrders.reduce(
      (sum, o) => sum + (o.fee_inr > 0 ? o.fee_inr : bestRouteFeeInr),
      0
    );

    batches.push({
      batchId,
      villageName,
      orders: villageOrders,
      packageCount: villageOrders.length,
      estimatedEarningsInr: totalFee,
    });
    index++;
  }

  return batches;
}

/**
 * Pricing helper for Jan Aushadhi generic toggle.
 */
export function getMedicinePricing(medicineName: string, isGeneric: boolean) {
  const catalog: Record<string, { branded: number; generic: number }> = {
    'Amlodipine 5mg': { branded: 145, generic: 28 },
    'Metformin 500mg': { branded: 180, generic: 45 },
    'Levothyroxine 50mcg': { branded: 195, generic: 52 },
    'Atorvastatin 10mg': { branded: 210, generic: 48 },
    'Losartan 50mg': { branded: 165, generic: 38 },
    'Glimepiride 1mg': { branded: 155, generic: 34 },
  };
  const entry = catalog[medicineName] ?? { branded: 180, generic: 45 };
  return {
    brandedPrice: entry.branded,
    genericPrice: entry.generic,
    activePrice: isGeneric ? entry.generic : entry.branded,
    savings: isGeneric ? entry.branded - entry.generic : 0,
  };
}
