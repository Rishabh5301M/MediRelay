-- Dawa Saathi: Prescription-to-Village Medicine Supply Chain (Khurda / Nayagarh Corridor, Odisha)
-- Run this script once in the Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Drop existing tables cleanly if re-running
DROP TABLE IF EXISTS custody_logs CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS household_medicines CASCADE;
DROP TABLE IF EXISTS routes CASCADE;
DROP TABLE IF EXISTS households CASCADE;

-- 1. Households
CREATE TABLE households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_name TEXT NOT NULL,
  ward TEXT NOT NULL,
  head_name TEXT NOT NULL,
  phone TEXT NOT NULL
);

-- 2. Household Chronic-Care Medicines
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

-- 3. Community & Transit Routes (LAccMI Bus, Commuters, Milk Vans, ASHA Workers)
CREATE TABLE routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_name TEXT NOT NULL,
  carrier_type TEXT NOT NULL CHECK (carrier_type IN ('bus', 'commuter', 'van', 'health_worker')),
  village_name TEXT NOT NULL,
  eta_hours NUMERIC(4,2) NOT NULL,
  reliability_score NUMERIC(3,2) NOT NULL CHECK (reliability_score >= 0 AND reliability_score <= 1),
  max_capacity INTEGER NOT NULL,
  current_load INTEGER NOT NULL DEFAULT 0,
  base_fee_inr INTEGER NOT NULL,
  verified_id BOOLEAN NOT NULL DEFAULT TRUE
);

-- 4. Orders
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  package_code TEXT NOT NULL UNIQUE,
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  ward TEXT NOT NULL,
  medicine_name TEXT NOT NULL,
  is_generic_jan_aushadhi BOOLEAN NOT NULL DEFAULT FALSE,
  prescription_source TEXT NOT NULL CHECK (prescription_source IN ('Repeat Rx', 'e-Sanjeevani')),
  status TEXT NOT NULL CHECK (status IN (
    'REFILL_REQUESTED',
    'PHARMACY_PACKED',
    'ASSIGNED',
    'PICKED_UP',
    'DELIVERED',
    'FALLBACK_COURIER'
  )),
  assigned_route_id UUID REFERENCES routes(id) ON DELETE SET NULL,
  batch_id TEXT,
  qr_seal_token TEXT,
  delivery_otp TEXT,
  escrow_status TEXT NOT NULL DEFAULT 'HELD' CHECK (escrow_status IN ('HELD', 'RELEASED', 'REFUNDED')),
  fee_inr INTEGER NOT NULL DEFAULT 35,
  surge_level INTEGER NOT NULL DEFAULT 0,
  packed_photo_timestamp TEXT,
  created_at TEXT NOT NULL
);

-- 5. Tamper-Evident Hash-Chained Custody Logs
CREATE TABLE custody_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  package_code TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('PACKED', 'PICKED_UP', 'DELIVERED')),
  actor_role TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  curr_hash TEXT NOT NULL
);

-- Disable RLS on all 5 tables so the publishable key works smoothly for the hackathon demo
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

-- ==========================================
-- SEED DATA: Kuspalla Village, Khurda (Odisha)
-- ==========================================

INSERT INTO households (id, village_name, ward, head_name, phone) VALUES
  ('10000000-0000-4000-8000-000000000101', 'Kuspalla, Khurda', 'Ward 1', 'Subash Behera', '+91 94370 11201'),
  ('10000000-0000-4000-8000-000000000102', 'Kuspalla, Khurda', 'Ward 1', 'Laxmi Nayak', '+91 94370 11202'),
  ('10000000-0000-4000-8000-000000000103', 'Kuspalla, Khurda', 'Ward 2', 'Krushna Swain', '+91 94370 11203'),
  ('10000000-0000-4000-8000-000000000104', 'Kuspalla, Khurda', 'Ward 2', 'Pramila Das', '+91 94370 11204'),
  ('10000000-0000-4000-8000-000000000105', 'Kuspalla, Khurda', 'Ward 3', 'Bipin Mohanty', '+91 94370 11205'),
  ('10000000-0000-4000-8000-000000000106', 'Kuspalla, Khurda', 'Ward 3', 'Sabita Panda', '+91 94370 11206');

INSERT INTO household_medicines (id, household_id, medicine_name, condition, days_left, total_days, prescription_id, auto_refill_enabled) VALUES
  ('40000000-0000-4000-8000-000000000401', '10000000-0000-4000-8000-000000000101', 'Amlodipine 5mg', 'Hypertension', 3, 30, 'RX-KHD-2026-101', TRUE),
  ('40000000-0000-4000-8000-000000000402', '10000000-0000-4000-8000-000000000101', 'Atorvastatin 10mg', 'Cholesterol', 4, 30, 'RX-KHD-2026-102', TRUE),
  ('40000000-0000-4000-8000-000000000403', '10000000-0000-4000-8000-000000000102', 'Levothyroxine 50mcg', 'Hypothyroidism', 4, 30, 'RX-KHD-2026-103', TRUE),
  ('40000000-0000-4000-8000-000000000404', '10000000-0000-4000-8000-000000000103', 'Metformin 500mg', 'Type 2 Diabetes', 6, 30, 'RX-KHD-2026-104', TRUE),
  ('40000000-0000-4000-8000-000000000405', '10000000-0000-4000-8000-000000000104', 'Losartan 50mg', 'Hypertension', 14, 30, 'RX-KHD-2026-105', TRUE),
  ('40000000-0000-4000-8000-000000000406', '10000000-0000-4000-8000-000000000105', 'Metformin 500mg', 'Type 2 Diabetes', 3, 30, 'RX-KHD-2026-106', TRUE),
  ('40000000-0000-4000-8000-000000000407', '10000000-0000-4000-8000-000000000105', 'Glimepiride 1mg', 'Type 2 Diabetes', 18, 30, 'RX-KHD-2026-107', TRUE),
  ('40000000-0000-4000-8000-000000000408', '10000000-0000-4000-8000-000000000106', 'Amlodipine 5mg', 'Hypertension', 5, 30, 'RX-KHD-2026-108', TRUE);

INSERT INTO routes (id, carrier_name, carrier_type, village_name, eta_hours, reliability_score, max_capacity, current_load, base_fee_inr, verified_id) VALUES
  ('20000000-0000-4000-8000-000000000201', 'LAccMI Bus #OD-02-4412', 'bus', 'Kuspalla, Khurda', 1.50, 0.96, 15, 3, 35, TRUE),
  ('20000000-0000-4000-8000-000000000202', 'Ramesh (Daily Commuter)', 'commuter', 'Kuspalla, Khurda', 1.20, 0.91, 6, 1, 40, TRUE),
  ('20000000-0000-4000-8000-000000000203', 'Milk Van #14', 'van', 'Kuspalla, Khurda', 2.00, 0.94, 12, 4, 30, TRUE),
  ('20000000-0000-4000-8000-000000000204', 'ASHA Worker Visit (Mamata Devi)', 'health_worker', 'Kuspalla, Khurda', 2.50, 0.98, 5, 1, 35, TRUE),
  ('20000000-0000-4000-8000-000000000205', 'Suresh (Khurda-Nayagarh Auto)', 'commuter', 'Kuspalla, Khurda', 1.80, 0.86, 8, 2, 50, TRUE);

INSERT INTO orders (id, package_code, household_id, ward, medicine_name, is_generic_jan_aushadhi, prescription_source, status, assigned_route_id, batch_id, qr_seal_token, delivery_otp, escrow_status, fee_inr, surge_level, packed_photo_timestamp, created_at) VALUES
  ('30000000-0000-4000-8000-000000000301', 'PKG-101', '10000000-0000-4000-8000-000000000101', 'Ward 1', 'Amlodipine 5mg', FALSE, 'Repeat Rx', 'REFILL_REQUESTED', NULL, NULL, NULL, NULL, 'HELD', 35, 0, NULL, '2026-12-15T06:15:00.000Z'),
  ('30000000-0000-4000-8000-000000000302', 'PKG-102', '10000000-0000-4000-8000-000000000105', 'Ward 3', 'Metformin 500mg', TRUE, 'Repeat Rx', 'REFILL_REQUESTED', NULL, NULL, NULL, NULL, 'HELD', 35, 0, NULL, '2026-12-15T06:25:00.000Z'),
  ('30000000-0000-4000-8000-000000000303', 'PKG-103', '10000000-0000-4000-8000-000000000103', 'Ward 2', 'Metformin 500mg', TRUE, 'Repeat Rx', 'PHARMACY_PACKED', NULL, NULL, 'SEAL-KSP-103-9A7C', '3914', 'HELD', 35, 0, '2026-12-15T07:05:00.000Z', '2026-12-15T06:40:00.000Z'),
  ('30000000-0000-4000-8000-000000000304', 'PKG-104', '10000000-0000-4000-8000-000000000106', 'Ward 3', 'Amlodipine 5mg', TRUE, 'e-Sanjeevani', 'ASSIGNED', '20000000-0000-4000-8000-000000000201', 'BATCH-KSP-01', 'SEAL-KSP-104-4F2E', '7261', 'HELD', 35, 0, '2026-12-15T07:15:00.000Z', '2026-12-15T06:50:00.000Z'),
  ('30000000-0000-4000-8000-000000000305', 'PKG-105', '10000000-0000-4000-8000-000000000102', 'Ward 1', 'Levothyroxine 50mcg', FALSE, 'Repeat Rx', 'PICKED_UP', '20000000-0000-4000-8000-000000000202', 'BATCH-KSP-00', 'SEAL-KSP-105-8B1D', '4829', 'HELD', 40, 0, '2026-12-15T07:25:00.000Z', '2026-12-15T07:00:00.000Z');

INSERT INTO custody_logs (id, order_id, package_code, event_type, actor_role, timestamp, payload_json, prev_hash, curr_hash) VALUES
  (
    '50000000-0000-4000-8000-000000000501',
    '30000000-0000-4000-8000-000000000303',
    'PKG-103',
    'PACKED',
    'Khurda Jan Aushadhi Pharmacist',
    '2026-12-15T07:05:00.000Z',
    '{"qr_seal_token":"SEAL-KSP-103-9A7C","generic_jan_aushadhi":true,"ward":"Ward 2"}',
    '0000000000000000000000000000000000000000000000000000000000000000',
    '1fd17da92177cf84d264025bf26838835362a6d0de87d828ad6d72fc13322b43'
  ),
  (
    '50000000-0000-4000-8000-000000000502',
    '30000000-0000-4000-8000-000000000304',
    'PKG-104',
    'PACKED',
    'Khurda Jan Aushadhi Pharmacist',
    '2026-12-15T07:15:00.000Z',
    '{"qr_seal_token":"SEAL-KSP-104-4F2E","generic_jan_aushadhi":true,"ward":"Ward 3"}',
    '1fd17da92177cf84d264025bf26838835362a6d0de87d828ad6d72fc13322b43',
    '241103348f58b8c75da5d9b3021691367653dd452445ffedf96c9722b98105fc'
  ),
  (
    '50000000-0000-4000-8000-000000000503',
    '30000000-0000-4000-8000-000000000305',
    'PKG-105',
    'PACKED',
    'Khurda Jan Aushadhi Pharmacist',
    '2026-12-15T07:25:00.000Z',
    '{"qr_seal_token":"SEAL-KSP-105-8B1D","generic_jan_aushadhi":false,"ward":"Ward 1"}',
    '241103348f58b8c75da5d9b3021691367653dd452445ffedf96c9722b98105fc',
    '8a1aab07f63912e4f34f0bb08d28131dd359ae51e704ad908326bfee6a140100'
  ),
  (
    '50000000-0000-4000-8000-000000000504',
    '30000000-0000-4000-8000-000000000305',
    'PKG-105',
    'PICKED_UP',
    'Saathi: Ramesh (Daily Commuter)',
    '2026-12-15T07:45:00.000Z',
    '{"batch_id":"BATCH-KSP-00","qr_seal_verified":"SEAL-KSP-105-8B1D","blind_mode":true}',
    '8a1aab07f63912e4f34f0bb08d28131dd359ae51e704ad908326bfee6a140100',
    '4c79fadd3cbded2bfdb57b68c5421c27cb6c35c1c5cc6a96ffd1c57757a5d74c'
  );
