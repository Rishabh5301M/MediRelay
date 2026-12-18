import type { HouseholdRecord, OrderRecord, RouteRecord } from './types';

export const VILLAGE_ZONE_MAP: Record<string, string> = {
  'Pine Valley': 'Zone 1',
  Oakridge: 'Zone 2',
  Riverbend: 'Zone 3',
};

export const VILLAGE_LANDMARK_MAP: Record<string, string> = {
  'Pine Valley': 'Pine Valley \u2022 Zone 1 - Near Community Well',
  Oakridge: 'Oakridge \u2022 Zone 2 - Old Mill Bus Stop',
  Riverbend: 'Riverbend \u2022 Zone 3 - Valley Clinic Gate',
};

export function getLandmarkPin(villageName?: string | null, zone?: string | null): string {
  if (villageName && VILLAGE_LANDMARK_MAP[villageName]) {
    return VILLAGE_LANDMARK_MAP[villageName];
  }
  const v = villageName || 'Pine Valley';
  const z = zone || VILLAGE_ZONE_MAP[v] || 'Zone 1';
  return `${v} \u2022 ${z} - Rural Drop-Off Landmark`;
}

export const VILLAGES = ['Pine Valley', 'Oakridge', 'Riverbend'] as const;

export interface RankedRoute {
  route: RouteRecord;
  score: number;
  reliabilityPoints: number;
  speedPoints: number;
  capacityPoints: number;
  availableCapacity: number;
  canFitBatch: boolean;
  isDirectDestination: boolean;
}

export interface VillageBatch {
  batchId: string;
  villageName: string;
  orders: OrderRecord[];
  packageCount: number;
  estimatedEarningsUsd: number;
}

/**
 * Route Match Engine scoring function:
 * score = (reliability_score * 40) + ((1 / eta_hours) * 35) + (((max_capacity - current_load) / max_capacity) * 25)
 */
export function scoreRoute(
  route: RouteRecord,
  neededSlots = 1,
  targetVillage?: string
): RankedRoute {
  const safeEta = route.eta_hours > 0 ? route.eta_hours : 0.5;
  const safeMaxCap = route.max_capacity > 0 ? route.max_capacity : 1;
  const availableCapacity = Math.max(0, route.max_capacity - route.current_load);

  const reliabilityPoints = route.reliability_score * 40;
  const speedPoints = (1 / safeEta) * 35;
  const capacityPoints = (availableCapacity / safeMaxCap) * 25;
  const score = reliabilityPoints + speedPoints + capacityPoints;
  const isDirectDestination = targetVillage
    ? route.village_name.toLowerCase() === targetVillage.toLowerCase()
    : true;

  return {
    route,
    score: Number(score.toFixed(2)),
    reliabilityPoints: Number(reliabilityPoints.toFixed(2)),
    speedPoints: Number(speedPoints.toFixed(2)),
    capacityPoints: Number(capacityPoints.toFixed(2)),
    availableCapacity,
    canFitBatch: availableCapacity >= neededSlots,
    isDirectDestination,
  };
}

/**
 * Ranks available routes for a target destination village by capacity fit, direct destination match, and score.
 */
export function rankRoutesForVillage(
  routes: RouteRecord[],
  villageName: string,
  neededSlots = 1
): RankedRoute[] {
  return routes
    .map((r) => scoreRoute(r, neededSlots, villageName))
    .sort((a, b) => {
      if (a.canFitBatch !== b.canFitBatch) {
        return a.canFitBatch ? -1 : 1;
      }
      if (a.isDirectDestination !== b.isDirectDestination) {
        return a.isDirectDestination ? -1 : 1;
      }
      return b.score - a.score;
    });
}

/**
 * Automatically groups all PHARMACY_PACKED orders headed to the same destination into a single batch.
 */
export function batchPackedOrdersByVillage(
  orders: OrderRecord[],
  households: HouseholdRecord[],
  bestRouteFeeUsd = 3.0
): VillageBatch[] {
  const householdById = new Map(households.map((h) => [h.id, h]));
  const packed = orders.filter((o) => o.status === 'PHARMACY_PACKED');

  const byVillage = new Map<string, OrderRecord[]>();
  for (const order of packed) {
    const village = householdById.get(order.household_id)?.village_name ?? 'Pine Valley';
    const existing = byVillage.get(village) ?? [];
    existing.push(order);
    byVillage.set(village, existing);
  }

  const batches: VillageBatch[] = [];
  let index = 1;
  for (const [villageName, villageOrders] of byVillage.entries()) {
    const slug = villageName
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase();
    const existingBatchId = villageOrders.find((o) => o.batch_id)?.batch_id;
    const batchId =
      existingBatchId ??
      `BATCH-${slug}-${String(Date.now()).slice(-3)}${index}`;
    const totalFee = villageOrders.reduce(
      (sum, o) => sum + (o.fee_usd > 0 ? o.fee_usd : bestRouteFeeUsd),
      0
    );

    batches.push({
      batchId,
      villageName,
      orders: villageOrders,
      packageCount: villageOrders.length,
      estimatedEarningsUsd: Number(totalFee.toFixed(2)),
    });
    index++;
  }

  return batches;
}

/**
 * USD pricing helper for Generic Rx Discount comparison.
 */
export function getMedicinePricing(medicineName: string, isGeneric: boolean) {
  const catalog: Record<string, { branded: number; generic: number }> = {
    'Amlodipine 5mg': { branded: 36, generic: 7 },
    'Metformin 500mg': { branded: 45, generic: 9 },
    'Levothyroxine 50mcg': { branded: 48, generic: 11 },
    'Atorvastatin 10mg': { branded: 52, generic: 12 },
    'Losartan 50mg': { branded: 42, generic: 8 },
    'Glimepiride 1mg': { branded: 38, generic: 8 },
  };
  const entry = catalog[medicineName] ?? { branded: 45, generic: 9 };
  return {
    brandedPrice: entry.branded,
    genericPrice: entry.generic,
    activePrice: isGeneric ? entry.generic : entry.branded,
    savings: isGeneric ? entry.branded - entry.generic : 0,
  };
}
