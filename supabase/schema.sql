-- MediRelay: Last-Mile Rural Medicine Supply Network
-- Run this script once in your Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS custody_logs CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS household_medicines CASCADE;
DROP TABLE IF EXISTS routes CASCADE;
DROP TABLE IF EXISTS households CASCADE;

-- 1. Residents / Households
CREATE TABLE households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_name TEXT NOT NULL,
  zone TEXT NOT NULL,
  head_name TEXT NOT NULL,
  phone TEXT NOT NULL
);

-- 2. Chronic-Care Medicines
CREATE TABLE household_medicines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  medicine_name TEXT NOT NULL,
  condition TEXT NOT NULL,
  days_left INTEGER NOT NULL DEFAULT 30,
  total_days INTEGER NOT NULL DEFAULT 30,
  prescription_id TEXT NOT NULL,
  auto_refill_enabled BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. Community & Transit Carriers
CREATE TABLE routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_name TEXT NOT NULL,
  carrier_type TEXT NOT NULL CHECK (carrier_type IN ('bus', 'commuter', 'van', 'health_worker')),
  origin_location TEXT NOT NULL DEFAULT 'Metro Central',
  village_name TEXT NOT NULL,
  eta_hours NUMERIC(4,2) NOT NULL,
  reliability_score NUMERIC(3,2) NOT NULL CHECK (reliability_score >= 0 AND reliability_score <= 1),
  max_capacity INTEGER NOT NULL,
  current_load INTEGER NOT NULL DEFAULT 0,
  base_fee_usd NUMERIC(6,2) NOT NULL DEFAULT 3.00,
  verified_id BOOLEAN NOT NULL DEFAULT TRUE
);

-- 4. Orders
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  package_code TEXT NOT NULL UNIQUE,
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  zone TEXT NOT NULL,
  medicine_name TEXT NOT NULL,
  is_generic_equivalent BOOLEAN NOT NULL DEFAULT FALSE,
  prescription_source TEXT NOT NULL CHECK (prescription_source IN ('Repeat Rx', 'Telehealth e-Rx')),
  status TEXT NOT NULL CHECK (status IN (
    'REFILL_REQUESTED',
    'PHARMACY_PACKED',
    'ASSIGNED',
    'PICKED_UP',
    'ARRIVED',
    'DELIVERED',
    'DELIVERED_WITH_ISSUE',
    'FALLBACK_COURIER',
    'DAMAGED_REFUNDED',
    'CANCELLED'
  )),
  assigned_route_id UUID REFERENCES routes(id) ON DELETE SET NULL,
  batch_id TEXT,
  qr_seal_token TEXT,
  delivery_otp TEXT,
  escrow_status TEXT NOT NULL DEFAULT 'HELD' CHECK (escrow_status IN ('HELD', 'RELEASED', 'REFUNDED')),
  fee_usd NUMERIC(6,2) NOT NULL DEFAULT 3.00,
  surge_level INTEGER NOT NULL DEFAULT 0,
  rx_photo_url TEXT,
  sealed_photo_url TEXT,
  issue_photo_url TEXT,
  issue_note TEXT,
  rejection_reason TEXT,
  arrived_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  carrier_rating INTEGER,
  receiver_punctual BOOLEAN,
  handover_mode TEXT,
  landmark_pin TEXT,
  packed_photo_timestamp TEXT,
  created_at TEXT NOT NULL
);

-- 5. Tamper-Evident Hash-Chained Custody Logs
CREATE TABLE custody_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  package_code TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'PACKED',
    'PICKED_UP',
    'ARRIVED',
    'DELIVERED',
    'DELIVERED_WITH_ISSUE',
    'DAMAGED_REFUND',
    'CANCELLED'
  )),
  actor_role TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  curr_hash TEXT NOT NULL
);

-- Disable RLS on all 5 tables so the publishable key works smoothly for the demo
ALTER TABLE households DISABLE ROW LEVEL SECURITY;
ALTER TABLE household_medicines DISABLE ROW LEVEL SECURITY;
ALTER TABLE routes DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE custody_logs DISABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE households TO anon, authenticated;
GRANT ALL ON TABLE household_medicines TO anon, authenticated;
GRANT ALL ON TABLE routes TO anon, authenticated;
GRANT ALL ON TABLE orders TO anon, authenticated;
GRANT ALL ON TABLE custody_logs TO anon, authenticated;

-- ==========================================================
-- SEED DATA: Metro Central -> Pine Valley, Oakridge, Riverbend
-- ==========================================================

INSERT INTO households (id, village_name, zone, head_name, phone) VALUES
  ('10000000-0000-4000-8000-000000000101', 'Pine Valley', 'Zone 1', 'Elena Vance', '+1 (555) 234-8910'),
  ('10000000-0000-4000-8000-000000000102', 'Pine Valley', 'Zone 1', 'Marcus Cole', '+1 (555) 234-8911'),
  ('10000000-0000-4000-8000-000000000103', 'Oakridge', 'Zone 2', 'Clara Chen', '+1 (555) 391-4402'),
  ('10000000-0000-4000-8000-000000000104', 'Oakridge', 'Zone 2', 'Samuel Brooks', '+1 (555) 391-4403'),
  ('10000000-0000-4000-8000-000000000105', 'Riverbend', 'Zone 3', 'Priya Nair', '+1 (555) 482-7714'),
  ('10000000-0000-4000-8000-000000000106', 'Riverbend', 'Zone 3', 'Arthur Pendelton', '+1 (555) 482-7715');

INSERT INTO household_medicines (id, household_id, medicine_name, condition, days_left, total_days, prescription_id, auto_refill_enabled) VALUES
  ('40000000-0000-4000-8000-000000000401', '10000000-0000-4000-8000-000000000101', 'Amlodipine 5mg', 'Hypertension', 3, 30, 'RX-MTR-2026-101', TRUE),
  ('40000000-0000-4000-8000-000000000402', '10000000-0000-4000-8000-000000000101', 'Atorvastatin 10mg', 'Cholesterol', 4, 30, 'RX-MTR-2026-102', TRUE),
  ('40000000-0000-4000-8000-000000000403', '10000000-0000-4000-8000-000000000102', 'Levothyroxine 50mcg', 'Hypothyroidism', 4, 30, 'RX-MTR-2026-103', TRUE),
  ('40000000-0000-4000-8000-000000000404', '10000000-0000-4000-8000-000000000103', 'Metformin 500mg', 'Type 2 Diabetes', 6, 30, 'RX-MTR-2026-104', TRUE),
  ('40000000-0000-4000-8000-000000000405', '10000000-0000-4000-8000-000000000104', 'Losartan 50mg', 'Hypertension', 14, 30, 'RX-MTR-2026-105', TRUE),
  ('40000000-0000-4000-8000-000000000406', '10000000-0000-4000-8000-000000000105', 'Metformin 500mg', 'Type 2 Diabetes', 3, 30, 'RX-MTR-2026-106', TRUE),
  ('40000000-0000-4000-8000-000000000407', '10000000-0000-4000-8000-000000000105', 'Glimepiride 1mg', 'Type 2 Diabetes', 18, 30, 'RX-MTR-2026-107', TRUE),
  ('40000000-0000-4000-8000-000000000408', '10000000-0000-4000-8000-000000000106', 'Amlodipine 5mg', 'Hypertension', 5, 30, 'RX-MTR-2026-108', TRUE);

INSERT INTO routes (id, carrier_name, carrier_type, origin_location, village_name, eta_hours, reliability_score, max_capacity, current_load, base_fee_usd, verified_id) VALUES
  ('20000000-0000-4000-8000-000000000201', 'County Transit Bus #402', 'bus', 'Metro Central', 'Pine Valley', 1.50, 0.96, 15, 3, 3.00, TRUE),
  ('20000000-0000-4000-8000-000000000202', 'Alex Rivera (Daily Commuter)', 'commuter', 'Metro Central', 'Pine Valley', 1.20, 0.92, 6, 1, 3.50, TRUE),
  ('20000000-0000-4000-8000-000000000203', 'Valley Dairy Van #14', 'van', 'Metro Central', 'Oakridge', 2.00, 0.94, 12, 4, 3.00, TRUE),
  ('20000000-0000-4000-8000-000000000204', 'Rural Health Van', 'health_worker', 'Metro Central', 'Riverbend', 2.20, 0.98, 8, 2, 3.00, TRUE),
  ('20000000-0000-4000-8000-000000000205', 'Jordan Lee (Regional Commuter)', 'commuter', 'Metro Central', 'Riverbend', 1.40, 0.89, 6, 1, 4.00, TRUE);

INSERT INTO orders (id, package_code, household_id, zone, medicine_name, is_generic_equivalent, prescription_source, status, assigned_route_id, batch_id, qr_seal_token, delivery_otp, escrow_status, fee_usd, surge_level, rx_photo_url, sealed_photo_url, packed_photo_timestamp, created_at) VALUES
  ('30000000-0000-4000-8000-000000000301', 'PKG-101', '10000000-0000-4000-8000-000000000101', 'Zone 1', 'Amlodipine 5mg', FALSE, 'Repeat Rx', 'REFILL_REQUESTED', NULL, NULL, NULL, NULL, 'HELD', 3.00, 0, '/rx-sample.svg', NULL, NULL, '2026-12-16T06:15:00.000Z'),
  ('30000000-0000-4000-8000-000000000302', 'PKG-102', '10000000-0000-4000-8000-000000000105', 'Zone 3', 'Metformin 500mg', TRUE, 'Repeat Rx', 'REFILL_REQUESTED', NULL, NULL, NULL, NULL, 'HELD', 3.00, 0, '/rx-sample.svg', NULL, NULL, '2026-12-16T06:25:00.000Z'),
  ('30000000-0000-4000-8000-000000000303', 'PKG-103', '10000000-0000-4000-8000-000000000103', 'Zone 2', 'Metformin 500mg', TRUE, 'Repeat Rx', 'PHARMACY_PACKED', NULL, NULL, 'SEAL-MR-103-9A7C', '3914', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', '2026-12-16T07:05:00.000Z', '2026-12-16T06:40:00.000Z'),
  ('30000000-0000-4000-8000-000000000304', 'PKG-104', '10000000-0000-4000-8000-000000000106', 'Zone 3', 'Amlodipine 5mg', TRUE, 'Telehealth e-Rx', 'ASSIGNED', '20000000-0000-4000-8000-000000000204', 'BATCH-RVB-01', 'SEAL-MR-104-4F2E', '7261', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', '2026-12-16T07:15:00.000Z', '2026-12-16T06:50:00.000Z'),
  ('30000000-0000-4000-8000-000000000305', 'PKG-105', '10000000-0000-4000-8000-000000000101', 'Zone 1', 'Atorvastatin 10mg', TRUE, 'Repeat Rx', 'PICKED_UP', '20000000-0000-4000-8000-000000000202', 'BATCH-PNV-00', 'SEAL-MR-105-8B1D', '4829', 'HELD', 3.50, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', '2026-12-16T07:25:00.000Z', '2026-12-16T07:00:00.000Z');

INSERT INTO custody_logs (id, order_id, package_code, event_type, actor_role, timestamp, payload_json, prev_hash, curr_hash) VALUES
  (
    '50000000-0000-4000-8000-000000000501',
    '30000000-0000-4000-8000-000000000303',
    'PKG-103',
    'PACKED',
    'Metro Central Partner Pharmacy',
    '2026-12-16T07:05:00.000Z',
    '{"qr_seal_token":"SEAL-MR-103-9A7C","generic_equivalent":true,"zone":"Zone 2"}',
    '0000000000000000000000000000000000000000000000000000000000000000',
    '33cd42614e107a209c613ec5e9be580a6ab736433ec6d07d1a909e239231e58f'
  ),
  (
    '50000000-0000-4000-8000-000000000502',
    '30000000-0000-4000-8000-000000000304',
    'PKG-104',
    'PACKED',
    'Metro Central Partner Pharmacy',
    '2026-12-16T07:15:00.000Z',
    '{"qr_seal_token":"SEAL-MR-104-4F2E","generic_equivalent":true,"zone":"Zone 3"}',
    '33cd42614e107a209c613ec5e9be580a6ab736433ec6d07d1a909e239231e58f',
    '33b488bf2106f26f9527c08b3357d177b4715ef6679eecbf98a479891c1b88a2'
  ),
  (
    '50000000-0000-4000-8000-000000000503',
    '30000000-0000-4000-8000-000000000305',
    'PKG-105',
    'PACKED',
    'Metro Central Partner Pharmacy',
    '2026-12-16T07:25:00.000Z',
    '{"qr_seal_token":"SEAL-MR-105-8B1D","generic_equivalent":true,"zone":"Zone 1"}',
    '33b488bf2106f26f9527c08b3357d177b4715ef6679eecbf98a479891c1b88a2',
    '596c3e99ee30e8dbe635c66e7d0e478475aa835e5a18b0ca0f31220bd5dbe171'
  ),
  (
    '50000000-0000-4000-8000-000000000504',
    '30000000-0000-4000-8000-000000000305',
    'PKG-105',
    'PICKED_UP',
    'Carrier: Alex Rivera (Daily Commuter)',
    '2026-12-16T07:45:00.000Z',
    '{"batch_id":"BATCH-PNV-00","qr_seal_verified":"SEAL-MR-105-8B1D","blind_mode":true}',
    '596c3e99ee30e8dbe635c66e7d0e478475aa835e5a18b0ca0f31220bd5dbe171',
    'a0f0c90996c98ca2090b38860bfcc0679c4da00c967a96aa10f0ac1f4b2bb9ff'
  );

-- Safe upgrade statements for existing databases
ALTER TABLE orders ADD COLUMN IF NOT EXISTS rx_photo_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS issue_photo_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS issue_note TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS carrier_rating INTEGER;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS receiver_punctual BOOLEAN;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS handover_mode TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS landmark_pin TEXT;

-- 6. Live In-App Order Messaging (Supabase Free Tier Realtime)
CREATE TABLE IF NOT EXISTS public.order_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('patient', 'carrier', 'system')),
  sender_label TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.order_messages DISABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.order_messages TO anon, authenticated;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
  WHEN OTHERS THEN NULL;
END $$;
