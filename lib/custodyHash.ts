export const GENESIS_HASH = '0'.repeat(64);

export type CustodyEventType =
  | 'PACKED'
  | 'PICKED_UP'
  | 'ARRIVED'
  | 'DELIVERED'
  | 'DELIVERED_WITH_ISSUE'
  | 'DAMAGED_REFUND'
  | 'CANCELLED';

export interface CustodyLogInput {
  prev_hash: string;
  order_id: string;
  event_type: CustodyEventType;
  actor_role: string;
  timestamp: string;
  payload_json: string;
}

export interface CustodyLogRecord extends CustodyLogInput {
  id: string;
  package_code: string;
  curr_hash: string;
}

export type BlockVerificationStatus = 'VALID' | 'TAMPERED' | 'BROKEN_DOWNSTREAM';

export interface VerifiedCustodyBlock {
  log: CustodyLogRecord;
  index: number;
  status: BlockVerificationStatus;
  expectedCurrHash: string;
  expectedPrevHash: string;
  reason?: string;
}

export interface ChainVerificationResult {
  isValid: boolean;
  totalRecords: number;
  tamperedCount: number;
  brokenLinkCount: number;
  blocks: VerifiedCustodyBlock[];
}

/**
 * Computes SHA-256 hex digest using native Web Crypto API (crypto.subtle).
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Canonical string serializer shared by hashing and verification so every
 * custody block is computed and validated identically.
 */
export function canonicalizeCustodyInput(input: CustodyLogInput): string {
  return (
    String(input.prev_hash ?? '').trim() +
    String(input.order_id ?? '').trim() +
    String(input.event_type ?? '').trim() +
    String(input.actor_role ?? '') +
    String(input.timestamp ?? '').trim() +
    String(input.payload_json ?? '')
  );
}

/**
 * Deterministic chronological sort shared by block creation and chain verification.
 */
export function sortCustodyLogs<T extends Pick<CustodyLogRecord, 'timestamp' | 'id'>>(
  logs: T[]
): T[] {
  return [...logs].sort((a, b) => {
    const msA = Date.parse(a.timestamp);
    const msB = Date.parse(b.timestamp);
    if (Number.isFinite(msA) && Number.isFinite(msB) && msA !== msB) {
      return msA - msB;
    }
    const timeDiff = a.timestamp.localeCompare(b.timestamp);
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Computes curr_hash = SHA256(prev_hash + order_id + event_type + actor_role + timestamp + payload_json)
 */
export async function computeCustodyHash(input: CustodyLogInput): Promise<string> {
  return sha256Hex(canonicalizeCustodyInput(input));
}

/**
 * Single deterministic builder used for both seeded and runtime custody blocks.
 * Guarantees monotonic timestamps and exact prev_hash linkage to the current tip.
 */
export async function createChainedCustodyLog(params: {
  existingLogs: Array<Pick<CustodyLogRecord, 'id' | 'timestamp' | 'curr_hash'>>;
  orderId: string;
  packageCode: string;
  eventType: CustodyEventType;
  actorRole: string;
  payloadJson: string;
  id?: string;
  timestamp?: string;
}): Promise<CustodyLogRecord> {
  const sorted = sortCustodyLogs(params.existingLogs);
  const lastLog = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const prevHash = lastLog ? lastLog.curr_hash : GENESIS_HASH;

  let timestamp = params.timestamp;
  if (!timestamp) {
    let nextMs = Date.now();
    if (lastLog) {
      const lastMs = Date.parse(lastLog.timestamp);
      if (Number.isFinite(lastMs) && nextMs <= lastMs) {
        nextMs = lastMs + 1;
      }
    }
    timestamp = new Date(nextMs).toISOString();
  }

  const input: CustodyLogInput = {
    prev_hash: prevHash,
    order_id: params.orderId,
    event_type: params.eventType,
    actor_role: params.actorRole,
    timestamp,
    payload_json: params.payloadJson,
  };

  const currHash = await computeCustodyHash(input);

  return {
    id: params.id ?? crypto.randomUUID(),
    order_id: input.order_id,
    package_code: params.packageCode,
    event_type: input.event_type,
    actor_role: input.actor_role,
    timestamp: input.timestamp,
    payload_json: input.payload_json,
    prev_hash: input.prev_hash,
    curr_hash: currHash,
  };
}

/**
 * Verifies the entire custody_logs hash chain in chronological order.
 * Detects directly tampered records (payload/actor/metadata altered without updating hash)
 * as well as every downstream block whose chain ancestry is broken.
 */
export async function verifyCustodyChain(
  logs: CustodyLogRecord[]
): Promise<ChainVerificationResult> {
  const sorted = sortCustodyLogs(logs);

  const blocks: VerifiedCustodyBlock[] = [];
  let expectedPrevHash = GENESIS_HASH;
  let chainCompromised = false;
  let tamperedCount = 0;
  let brokenLinkCount = 0;

  for (let i = 0; i < sorted.length; i++) {
    const log = sorted[i];

    // Check if the record's stored contents match its stored curr_hash
    const localRecomputedHash = await computeCustodyHash({
      prev_hash: log.prev_hash,
      order_id: log.order_id,
      event_type: log.event_type,
      actor_role: log.actor_role,
      timestamp: log.timestamp,
      payload_json: log.payload_json,
    });

    // Propagated hash computed using the true expectedPrevHash from upstream
    const propagatedHash = await computeCustodyHash({
      prev_hash: expectedPrevHash,
      order_id: log.order_id,
      event_type: log.event_type,
      actor_role: log.actor_role,
      timestamp: log.timestamp,
      payload_json: log.payload_json,
    });

    const contentMatchesStored = localRecomputedHash === log.curr_hash;
    const prevLinkMatches = log.prev_hash === expectedPrevHash;

    let status: BlockVerificationStatus = 'VALID';
    let reason: string | undefined;

    if (!contentMatchesStored) {
      status = 'TAMPERED';
      tamperedCount++;
      chainCompromised = true;
      reason = 'Content hash mismatch: payload or actor metadata was altered without valid signature.';
    } else if (!prevLinkMatches || chainCompromised) {
      status = 'BROKEN_DOWNSTREAM';
      brokenLinkCount++;
      chainCompromised = true;
      reason = !prevLinkMatches
        ? `Previous hash pointer mismatch (expected ${expectedPrevHash.slice(0, 12)}..., got ${log.prev_hash.slice(0, 12)}...).`
        : 'Upstream block was tampered, invalidating downstream chain ancestry.';
    }

    blocks.push({
      log,
      index: i,
      status,
      expectedCurrHash: localRecomputedHash,
      expectedPrevHash,
      reason,
    });

    expectedPrevHash = propagatedHash;
  }

  return {
    isValid: tamperedCount === 0 && brokenLinkCount === 0,
    totalRecords: sorted.length,
    tamperedCount,
    brokenLinkCount,
    blocks,
  };
}
