export type Language = 'en' | 'es' | 'hi';

export type CarrierType = 'bus' | 'commuter' | 'van' | 'health_worker';

export type OrderStatus =
  | 'REFILL_REQUESTED'
  | 'PHARMACY_PACKED'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'ARRIVED'
  | 'DELIVERED'
  | 'DELIVERED_WITH_ISSUE'
  | 'FALLBACK_COURIER'
  | 'DAMAGED_REFUNDED'
  | 'CANCELLED';

export type EscrowStatus = 'HELD' | 'RELEASED' | 'REFUNDED';

export type PrescriptionSource = 'Repeat Rx' | 'Telehealth e-Rx';

export interface HouseholdRecord {
  id: string;
  village_name: string;
  zone: string;
  head_name: string;
  phone: string;
}

export interface HouseholdMedicineRecord {
  id: string;
  household_id: string;
  medicine_name: string;
  condition: string;
  days_left: number;
  total_days: number;
  prescription_id: string;
  auto_refill_enabled: boolean;
}

export interface RouteRecord {
  id: string;
  carrier_name: string;
  carrier_type: CarrierType;
  origin_location: string;
  village_name: string;
  eta_hours: number;
  reliability_score: number;
  max_capacity: number;
  current_load: number;
  base_fee_usd: number;
  verified_id: boolean;
}

export interface OrderRecord {
  id: string;
  package_code: string;
  household_id: string;
  zone: string;
  medicine_name: string;
  is_generic_equivalent: boolean;
  prescription_source: PrescriptionSource;
  status: OrderStatus;
  assigned_route_id: string | null;
  batch_id: string | null;
  qr_seal_token: string | null;
  delivery_otp: string | null;
  escrow_status: EscrowStatus;
  fee_usd: number;
  surge_level: number;
  rx_photo_url: string | null;
  sealed_photo_url: string | null;
  issue_photo_url: string | null;
  issue_note: string | null;
  rejection_reason: string | null;
  arrived_at: string | null;
  delivered_at?: string | null;
  carrier_rating?: number | null;
  receiver_punctual?: boolean | null;
  handover_mode?: string | null;
  landmark_pin?: string | null;
  packed_photo_timestamp: string | null;
  created_at: string;
}

export interface CustodyLogRow {
  id: string;
  order_id: string;
  package_code: string;
  event_type:
    | 'PACKED'
    | 'PICKED_UP'
    | 'ARRIVED'
    | 'DELIVERED'
    | 'DELIVERED_WITH_ISSUE'
    | 'DAMAGED_REFUND'
    | 'CANCELLED';
  actor_role: string;
  timestamp: string;
  payload_json: string;
  prev_hash: string;
  curr_hash: string;
}

export interface OrderMessageRecord {
  id: string;
  order_id: string;
  sender_role: 'patient' | 'carrier' | 'system';
  sender_label: string;
  body: string;
  is_read: boolean;
  created_at: string;
}
