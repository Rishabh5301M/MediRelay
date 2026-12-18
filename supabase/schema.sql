-- MediRelay: Last-Mile Rural Medicine Supply Network
-- Balanced Demo Dataset (2+ cases of every status, carrier type, Rx source, and edge flow)
-- Run this script once in your Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS public.order_messages CASCADE;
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

ALTER TABLE households DISABLE ROW LEVEL SECURITY;
ALTER TABLE household_medicines DISABLE ROW LEVEL SECURITY;
ALTER TABLE routes DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE custody_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_messages DISABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE households TO anon, authenticated;
GRANT ALL ON TABLE household_medicines TO anon, authenticated;
GRANT ALL ON TABLE routes TO anon, authenticated;
GRANT ALL ON TABLE orders TO anon, authenticated;
GRANT ALL ON TABLE custody_logs TO anon, authenticated;
GRANT ALL ON TABLE public.order_messages TO anon, authenticated;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
  WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.custody_logs;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
  WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
  WHEN OTHERS THEN NULL;
END $$;

-- ==========================================================
-- BALANCED SEED DATA: Metro Central -> Pine Valley, Oakridge, Riverbend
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
  ('40000000-0000-4000-8000-000000000404', '10000000-0000-4000-8000-000000000102', 'Metformin 500mg', 'Type 2 Diabetes', 22, 30, 'RX-MTR-2026-104', TRUE),
  ('40000000-0000-4000-8000-000000000405', '10000000-0000-4000-8000-000000000103', 'Metformin 500mg', 'Type 2 Diabetes', 6, 30, 'RX-MTR-2026-105', TRUE),
  ('40000000-0000-4000-8000-000000000406', '10000000-0000-4000-8000-000000000103', 'Atorvastatin 10mg', 'Cholesterol', 2, 30, 'RX-MTR-2026-106', TRUE),
  ('40000000-0000-4000-8000-000000000407', '10000000-0000-4000-8000-000000000104', 'Losartan 50mg', 'Hypertension', 14, 30, 'RX-MTR-2026-107', TRUE),
  ('40000000-0000-4000-8000-000000000408', '10000000-0000-4000-8000-000000000104', 'Glimepiride 1mg', 'Type 2 Diabetes', 4, 30, 'RX-MTR-2026-108', TRUE),
  ('40000000-0000-4000-8000-000000000409', '10000000-0000-4000-8000-000000000105', 'Metformin 500mg', 'Type 2 Diabetes', 3, 30, 'RX-MTR-2026-109', TRUE),
  ('40000000-0000-4000-8000-000000000410', '10000000-0000-4000-8000-000000000105', 'Glimepiride 1mg', 'Type 2 Diabetes', 18, 30, 'RX-MTR-2026-110', TRUE),
  ('40000000-0000-4000-8000-000000000411', '10000000-0000-4000-8000-000000000106', 'Amlodipine 5mg', 'Hypertension', 5, 30, 'RX-MTR-2026-111', TRUE),
  ('40000000-0000-4000-8000-000000000412', '10000000-0000-4000-8000-000000000106', 'Levothyroxine 50mcg', 'Hypothyroidism', 25, 30, 'RX-MTR-2026-112', TRUE);

INSERT INTO routes (id, carrier_name, carrier_type, origin_location, village_name, eta_hours, reliability_score, max_capacity, current_load, base_fee_usd, verified_id) VALUES
  ('20000000-0000-4000-8000-000000000201', 'County Transit Bus #402', 'bus', 'Metro Central', 'Pine Valley', 1.50, 0.96, 15, 3, 3.00, TRUE),
  ('20000000-0000-4000-8000-000000000202', 'Alex Rivera (Daily Commuter)', 'commuter', 'Metro Central', 'Pine Valley', 1.20, 0.92, 6, 2, 3.50, TRUE),
  ('20000000-0000-4000-8000-000000000203', 'Valley Dairy Van #14', 'van', 'Metro Central', 'Oakridge', 1.80, 0.94, 12, 3, 3.00, TRUE),
  ('20000000-0000-4000-8000-000000000206', 'Maya Patel (Oakridge Shuttle)', 'bus', 'Metro Central', 'Oakridge', 1.30, 0.91, 10, 2, 3.25, TRUE),
  ('20000000-0000-4000-8000-000000000204', 'Rural Health Van', 'health_worker', 'Metro Central', 'Riverbend', 2.20, 0.98, 8, 2, 3.00, TRUE),
  ('20000000-0000-4000-8000-000000000205', 'Jordan Lee (Regional Commuter)', 'commuter', 'Metro Central', 'Riverbend', 1.40, 0.89, 6, 1, 4.00, TRUE);

INSERT INTO orders (id, package_code, household_id, zone, medicine_name, is_generic_equivalent, prescription_source, status, assigned_route_id, batch_id, qr_seal_token, delivery_otp, escrow_status, fee_usd, surge_level, rx_photo_url, sealed_photo_url, issue_photo_url, issue_note, rejection_reason, arrived_at, delivered_at, carrier_rating, receiver_punctual, handover_mode, landmark_pin, packed_photo_timestamp, created_at) VALUES
  ('30000000-0000-4000-8000-000000000301', 'PKG-101', '10000000-0000-4000-8000-000000000101', 'Zone 1', 'Amlodipine 5mg', FALSE, 'Repeat Rx', 'REFILL_REQUESTED', NULL, NULL, NULL, NULL, 'HELD', 3.00, 0, '/rx-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pine Valley - Zone 1 - Near Community Well', NULL, '2026-12-16T06:15:00.000Z'),
  ('30000000-0000-4000-8000-000000000302', 'PKG-102', '10000000-0000-4000-8000-000000000105', 'Zone 3', 'Metformin 500mg', TRUE, 'Telehealth e-Rx', 'REFILL_REQUESTED', NULL, NULL, NULL, NULL, 'HELD', 3.00, 0, '/rx-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Riverbend - Zone 3 - Valley Clinic Gate', NULL, '2026-12-16T06:25:00.000Z'),
  ('30000000-0000-4000-8000-000000000303', 'PKG-103', '10000000-0000-4000-8000-000000000103', 'Zone 2', 'Metformin 500mg', TRUE, 'Repeat Rx', 'PHARMACY_PACKED', NULL, NULL, 'SEAL-MR-103-9A7C', '3914', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Oakridge - Zone 2 - Old Mill Bus Stop', '2026-12-16T07:05:00.000Z', '2026-12-16T06:40:00.000Z'),
  ('30000000-0000-4000-8000-000000000304', 'PKG-104', '10000000-0000-4000-8000-000000000102', 'Zone 1', 'Levothyroxine 50mcg', FALSE, 'Telehealth e-Rx', 'PHARMACY_PACKED', NULL, NULL, 'SEAL-MR-104-6D2B', '6182', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pine Valley - Zone 1 - Near Community Well', '2026-12-16T07:10:00.000Z', '2026-12-16T06:45:00.000Z'),
  ('30000000-0000-4000-8000-000000000305', 'PKG-105', '10000000-0000-4000-8000-000000000106', 'Zone 3', 'Amlodipine 5mg', TRUE, 'Telehealth e-Rx', 'ASSIGNED', '20000000-0000-4000-8000-000000000204', 'BATCH-RVB-01', 'SEAL-MR-105-4F2E', '7261', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Riverbend - Zone 3 - Valley Clinic Gate', '2026-12-16T07:15:00.000Z', '2026-12-16T06:50:00.000Z'),
  ('30000000-0000-4000-8000-000000000306', 'PKG-106', '10000000-0000-4000-8000-000000000104', 'Zone 2', 'Losartan 50mg', TRUE, 'Repeat Rx', 'ASSIGNED', '20000000-0000-4000-8000-000000000203', 'BATCH-OAK-01', 'SEAL-MR-106-3C9A', '5504', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Oakridge - Zone 2 - Old Mill Bus Stop', '2026-12-16T07:20:00.000Z', '2026-12-16T06:55:00.000Z'),
  ('30000000-0000-4000-8000-000000000307', 'PKG-107', '10000000-0000-4000-8000-000000000101', 'Zone 1', 'Atorvastatin 10mg', TRUE, 'Repeat Rx', 'PICKED_UP', '20000000-0000-4000-8000-000000000202', 'BATCH-PNV-00', 'SEAL-MR-107-8B1D', '4829', 'HELD', 3.50, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pine Valley - Zone 1 - Near Community Well', '2026-12-16T07:25:00.000Z', '2026-12-16T07:00:00.000Z'),
  ('30000000-0000-4000-8000-000000000308', 'PKG-108', '10000000-0000-4000-8000-000000000105', 'Zone 3', 'Glimepiride 1mg', FALSE, 'Repeat Rx', 'PICKED_UP', '20000000-0000-4000-8000-000000000205', 'BATCH-RVB-02', 'SEAL-MR-108-7E4F', '9137', 'HELD', 4.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Riverbend - Zone 3 - Valley Clinic Gate', '2026-12-16T07:30:00.000Z', '2026-12-16T07:05:00.000Z'),
  ('30000000-0000-4000-8000-000000000309', 'PKG-109', '10000000-0000-4000-8000-000000000102', 'Zone 1', 'Metformin 500mg', TRUE, 'Repeat Rx', 'ARRIVED', '20000000-0000-4000-8000-000000000201', 'BATCH-PNV-01', 'SEAL-MR-109-2A8C', '2468', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, '2026-12-16T08:15:00.000Z', NULL, NULL, NULL, NULL, 'Pine Valley - Zone 1 - Near Community Well', '2026-12-16T07:35:00.000Z', '2026-12-16T07:10:00.000Z'),
  ('30000000-0000-4000-8000-000000000310', 'PKG-110', '10000000-0000-4000-8000-000000000103', 'Zone 2', 'Atorvastatin 10mg', TRUE, 'Telehealth e-Rx', 'ARRIVED', '20000000-0000-4000-8000-000000000206', 'BATCH-OAK-02', 'SEAL-MR-110-5B3D', '8351', 'HELD', 3.25, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, '2026-12-16T08:25:00.000Z', NULL, NULL, NULL, NULL, 'Oakridge - Zone 2 - Old Mill Bus Stop', '2026-12-16T07:40:00.000Z', '2026-12-16T07:15:00.000Z'),
  ('30000000-0000-4000-8000-000000000311', 'PKG-111', '10000000-0000-4000-8000-000000000104', 'Zone 2', 'Glimepiride 1mg', TRUE, 'Repeat Rx', 'DELIVERED', '20000000-0000-4000-8000-000000000203', 'BATCH-OAK-00', 'SEAL-MR-111-1C7E', '1942', 'RELEASED', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, '2026-12-16T05:50:00.000Z', '2026-12-16T06:00:00.000Z', 5, TRUE, 'Receiver OTP', 'Oakridge - Zone 2 - Old Mill Bus Stop', '2026-12-16T05:10:00.000Z', '2026-12-16T05:00:00.000Z'),
  ('30000000-0000-4000-8000-000000000312', 'PKG-112', '10000000-0000-4000-8000-000000000101', 'Zone 1', 'Metformin 500mg', TRUE, 'Repeat Rx', 'DELIVERED', '20000000-0000-4000-8000-000000000202', 'BATCH-PNV-00B', 'SEAL-MR-112-9F4A', '3075', 'RELEASED', 3.50, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', NULL, NULL, NULL, '2026-12-16T06:20:00.000Z', '2026-12-16T06:30:00.000Z', NULL, FALSE, 'Nominated Alternate (Approved OTP)', 'Pine Valley - Zone 1 - Near Community Well', '2026-12-16T05:30:00.000Z', '2026-12-16T05:20:00.000Z'),
  ('30000000-0000-4000-8000-000000000313', 'PKG-113', '10000000-0000-4000-8000-000000000101', 'Zone 1', 'Losartan 50mg', FALSE, 'Repeat Rx', 'DELIVERED_WITH_ISSUE', '20000000-0000-4000-8000-000000000201', 'BATCH-PNV-00C', 'SEAL-MR-113-4E2B', '6621', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', '/sealed-pack-sample.svg', '1 blister strip missing from pack', NULL, '2026-12-16T05:40:00.000Z', NULL, NULL, NULL, 'Partial Handover', 'Pine Valley - Zone 1 - Near Community Well', '2026-12-16T05:05:00.000Z', '2026-12-16T04:50:00.000Z'),
  ('30000000-0000-4000-8000-000000000314', 'PKG-114', '10000000-0000-4000-8000-000000000105', 'Zone 3', 'Amlodipine 5mg', TRUE, 'Telehealth e-Rx', 'DELIVERED_WITH_ISSUE', '20000000-0000-4000-8000-000000000204', 'BATCH-RVB-00', 'SEAL-MR-114-7A1C', '8810', 'HELD', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', '/sealed-pack-sample.svg', 'Outer box crushed, 2 tablets damaged', NULL, '2026-12-16T05:55:00.000Z', NULL, NULL, NULL, 'Partial Handover', 'Riverbend - Zone 3 - Valley Clinic Gate', '2026-12-16T05:15:00.000Z', '2026-12-16T04:55:00.000Z'),
  ('30000000-0000-4000-8000-000000000315', 'PKG-115', '10000000-0000-4000-8000-000000000102', 'Zone 1', 'Glimepiride 1mg', FALSE, 'Repeat Rx', 'CANCELLED', NULL, NULL, NULL, NULL, 'REFUNDED', 3.00, 0, '/rx-sample.svg', NULL, NULL, NULL, 'Expired Rx', NULL, NULL, NULL, NULL, NULL, 'Pine Valley - Zone 1 - Near Community Well', NULL, '2026-12-16T04:30:00.000Z'),
  ('30000000-0000-4000-8000-000000000316', 'PKG-116', '10000000-0000-4000-8000-000000000103', 'Zone 2', 'Levothyroxine 50mcg', TRUE, 'Telehealth e-Rx', 'CANCELLED', NULL, NULL, NULL, NULL, 'REFUNDED', 3.00, 0, '/rx-sample.svg', NULL, NULL, NULL, 'Unclear / Blurry Rx Photo', NULL, NULL, NULL, NULL, NULL, 'Oakridge - Zone 2 - Old Mill Bus Stop', NULL, '2026-12-16T04:35:00.000Z'),
  ('30000000-0000-4000-8000-000000000317', 'PKG-117', '10000000-0000-4000-8000-000000000104', 'Zone 2', 'Atorvastatin 10mg', TRUE, 'Repeat Rx', 'DAMAGED_REFUNDED', '20000000-0000-4000-8000-000000000203', 'BATCH-OAK-00B', 'SEAL-MR-117-2D9E', '4490', 'REFUNDED', 3.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', '/sealed-pack-sample.svg', 'Tamper tape broken on arrival', NULL, '2026-12-16T05:25:00.000Z', NULL, NULL, NULL, NULL, 'Oakridge - Zone 2 - Old Mill Bus Stop', '2026-12-16T04:40:00.000Z', '2026-12-16T04:20:00.000Z'),
  ('30000000-0000-4000-8000-000000000318', 'PKG-118', '10000000-0000-4000-8000-000000000106', 'Zone 3', 'Levothyroxine 50mcg', FALSE, 'Repeat Rx', 'DAMAGED_REFUNDED', '20000000-0000-4000-8000-000000000205', 'BATCH-RVB-00B', 'SEAL-MR-118-8C3A', '7723', 'REFUNDED', 4.00, 0, '/rx-sample.svg', '/sealed-pack-sample.svg', '/sealed-pack-sample.svg', 'Seal torn during transit', NULL, '2026-12-16T05:35:00.000Z', NULL, NULL, NULL, NULL, 'Riverbend - Zone 3 - Valley Clinic Gate', '2026-12-16T04:45:00.000Z', '2026-12-16T04:25:00.000Z');

INSERT INTO custody_logs (id, order_id, package_code, event_type, actor_role, timestamp, payload_json, prev_hash, curr_hash) VALUES
  ('50000000-0000-4000-8000-000000000501', '30000000-0000-4000-8000-000000000303', 'PKG-103', 'PACKED', 'Metro Central Partner Pharmacy', '2026-12-16T07:05:00.000Z', '{"qr_seal_token":"SEAL-MR-103-9A7C","generic_equivalent":true,"zone":"Zone 2"}', '0000000000000000000000000000000000000000000000000000000000000000', '33cd42614e107a209c613ec5e9be580a6ab736433ec6d07d1a909e239231e58f'),
  ('50000000-0000-4000-8000-000000000502', '30000000-0000-4000-8000-000000000305', 'PKG-105', 'PACKED', 'Metro Central Partner Pharmacy', '2026-12-16T07:15:00.000Z', '{"qr_seal_token":"SEAL-MR-105-4F2E","generic_equivalent":true,"zone":"Zone 3"}', '33cd42614e107a209c613ec5e9be580a6ab736433ec6d07d1a909e239231e58f', '4a645446be4b37624e8bb10487f944efd8e161598042f86495ee5e91378adfe4'),
  ('50000000-0000-4000-8000-000000000503', '30000000-0000-4000-8000-000000000307', 'PKG-107', 'PACKED', 'Metro Central Partner Pharmacy', '2026-12-16T07:25:00.000Z', '{"qr_seal_token":"SEAL-MR-107-8B1D","generic_equivalent":true,"zone":"Zone 1"}', '4a645446be4b37624e8bb10487f944efd8e161598042f86495ee5e91378adfe4', '1833649954a0ca565d86e555c97f70f987bfc3d5bd8d5bda84cbe2c54c5ee6ed'),
  ('50000000-0000-4000-8000-000000000504', '30000000-0000-4000-8000-000000000307', 'PKG-107', 'PICKED_UP', 'Carrier: Alex Rivera (Daily Commuter)', '2026-12-16T07:45:00.000Z', '{"batch_id":"BATCH-PNV-00","qr_seal_verified":"SEAL-MR-107-8B1D","blind_mode":true}', '1833649954a0ca565d86e555c97f70f987bfc3d5bd8d5bda84cbe2c54c5ee6ed', '9180ee91f61675d4b8da0e40e713033f7ae9559fa36c39c6a2d2ec132787a746'),
  ('50000000-0000-4000-8000-000000000505', '30000000-0000-4000-8000-000000000309', 'PKG-109', 'ARRIVED', 'Carrier: County Transit Bus #402', '2026-12-16T08:15:00.000Z', '{"arrived_at":"2026-12-16T08:15:00.000Z","zone":"Zone 1"}', '9180ee91f61675d4b8da0e40e713033f7ae9559fa36c39c6a2d2ec132787a746', '3455e612ae8aedfbbea6c35c2ecc23306bc8244e990910f69e493a4cd3e16aa6'),
  ('50000000-0000-4000-8000-000000000506', '30000000-0000-4000-8000-000000000311', 'PKG-111', 'DELIVERED', 'Handover Verified: Valley Dairy Van #14 -> Resident (Zone 2)', '2026-12-16T08:20:00.000Z', '{"qr_seal_verified":"SEAL-MR-111-1C7E","otp_verified":true,"escrow_released_usd":3}', '3455e612ae8aedfbbea6c35c2ecc23306bc8244e990910f69e493a4cd3e16aa6', '44124d6f677bbec32a8a9601c0f4923cabc8263c4ba41fd47812cf8e6bf1ce44'),
  ('50000000-0000-4000-8000-000000000507', '30000000-0000-4000-8000-000000000313', 'PKG-113', 'DELIVERED_WITH_ISSUE', 'Partial Handover Flagged (Zone 1)', '2026-12-16T08:25:00.000Z', '{"issue_note":"1 blister strip missing from pack","partial_refund_review":true}', '44124d6f677bbec32a8a9601c0f4923cabc8263c4ba41fd47812cf8e6bf1ce44', '01001921de132e7bf7e6264fcae2eb745b5d7e038ea392c8f40210dc055fa86f'),
  ('50000000-0000-4000-8000-000000000508', '30000000-0000-4000-8000-000000000315', 'PKG-115', 'CANCELLED', 'Metro Central Partner Pharmacy', '2026-12-16T08:30:00.000Z', '{"rejection_reason":"Expired Rx","escrow_refunded":true}', '01001921de132e7bf7e6264fcae2eb745b5d7e038ea392c8f40210dc055fa86f', '755415aa76a999fe1eb86ea7725e52e9c3046041b153bafe22ad0b81c5700ed4'),
  ('50000000-0000-4000-8000-000000000509', '30000000-0000-4000-8000-000000000317', 'PKG-117', 'DAMAGED_REFUND', 'Resident: Samuel Brooks (Zone 2)', '2026-12-16T08:35:00.000Z', '{"reason":"Seal reported damaged on arrival","escrow_refunded_usd":3}', '755415aa76a999fe1eb86ea7725e52e9c3046041b153bafe22ad0b81c5700ed4', 'ec63782c5c67e4955bc09cccb717b4fc6408b8d858c06df4da8c377771cc8a5b');

INSERT INTO public.order_messages (id, order_id, sender_role, sender_label, body, is_read, created_at) VALUES
  ('60000000-0000-4000-8000-000000000601', '30000000-0000-4000-8000-000000000307', 'carrier', 'Alex Rivera (Daily Commuter)', 'Picked up your sealed pouch from Metro Central. Departing toward Pine Valley now.', FALSE, '2026-12-16T07:48:00.000Z'),
  ('60000000-0000-4000-8000-000000000602', '30000000-0000-4000-8000-000000000307', 'patient', 'Elena Vance (Zone 1)', 'Thank you! Please ping when you reach the Community Well.', FALSE, '2026-12-16T07:50:00.000Z'),
  ('60000000-0000-4000-8000-000000000603', '30000000-0000-4000-8000-000000000309', 'carrier', 'County Transit Bus #402', 'At landmark now - waiting near Pine Valley Community Well.', FALSE, '2026-12-16T08:16:00.000Z'),
  ('60000000-0000-4000-8000-000000000604', '30000000-0000-4000-8000-000000000308', 'patient', 'Priya Nair (Zone 3)', 'Checking ETA - will meet you at Valley Clinic Gate.', FALSE, '2026-12-16T08:18:00.000Z');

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
