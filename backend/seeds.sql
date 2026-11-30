-- ============================================================================
-- LifeLink Seed Data Script
-- Populates initial test hospitals, donors, users, inventory, donation history,
-- and consumption logs for predictive moving-average stockout calculations.
-- Reference Date Anchor: 2026-10-27
-- ============================================================================

-- 1. Insert Hospitals
INSERT INTO Hospitals (id, name, email, phone, address, lat, lng, license_number)
VALUES (100, 'City General Hospital', 'hospital@demo.com', '+919876543210', 'Mall Road, Amritsar, Punjab', 31.634, 74.872, 'PB-HOSP-2024-100');

-- 2. Insert Donors
-- Lat/Lng around Amritsar / Punjab coordinates matching mock data
INSERT INTO Donors (id, name, email, phone, blood_group, lat, lng, last_donation_date, total_donations) VALUES
(1, 'Arjun Mehta', 'donor@demo.com', '+919876543201', 'O-', 31.640, 74.865, '2026-06-29', 6),
(2, 'Simran Kaur', 'simran.k@example.com', '+919876543202', 'O+', 31.628, 74.880, '2026-04-10', 5),
(3, 'Rohit Sharma', 'rohit.s@example.com', '+919876543203', 'A+', 31.650, 74.850, '2026-09-12', 3),
(4, 'Priya Verma', 'priya.v@example.com', '+919876543204', 'A-', 31.620, 74.890, '2026-07-24', 4),
(5, 'Karan Singh', 'karan.s@example.com', '+919876543205', 'B+', 31.660, 74.900, '2026-05-30', 4),
(6, 'Neha Gupta', 'neha.g@example.com', '+919876543206', 'AB+', 31.610, 74.860, '2025-12-31', 9),
(7, 'Manpreet Gill', 'manpreet.g@example.com', '+919876543207', 'O-', 31.700, 74.950, '2026-07-30', 1),
(8, 'Aman Kapoor', 'aman.k@example.com', '+919876543208', 'B-', 31.632, 74.874, '2026-07-28', 3),
(9, 'Divya Joshi', 'divya.j@example.com', '+919876543209', 'O+', 31.645, 74.870, '2026-08-28', 2),
(10, 'Harpreet Bedi', 'harpreet.b@example.com', '+919876543211', 'A+', 31.636, 74.868, '2026-04-30', 12),
(11, 'Sana Malik', 'cooldown@demo.com', '+919876543212', 'B+', 31.630, 74.870, '2026-09-17', 2),
(12, 'Harpreet Bedi Leader', 'harpreet.leader@example.com', '+919876543213', 'O+', 31.638, 74.869, '2026-06-15', 12);

-- 3. Insert Users
-- Standard password hash for 'secret' and 'demo' (bcrypt hash format)
INSERT INTO Users (id, email, password_hash, role, name, donor_id, hospital_id) VALUES
(100, 'hospital@demo.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'hospital', 'City General Hospital', NULL, 100),
(101, 'admin@demo.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'admin', 'LifeLink Admin', NULL, NULL),
(1, 'donor@demo.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'donor', 'Arjun Mehta', 1, NULL),
(11, 'cooldown@demo.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'donor', 'Sana Malik', 11, NULL);

-- 4. Insert BloodInventory for City General Hospital (id: 100)
INSERT INTO BloodInventory (hospital_id, blood_group, units) VALUES
(100, 'O-', 4),
(100, 'O+', 22),
(100, 'A-', 7),
(100, 'A+', 18),
(100, 'B-', 3),
(100, 'B+', 15),
(100, 'AB-', 9),
(100, 'AB+', 12);

-- 5. Insert DonationHistory
-- Arjun Mehta (Donor 1) - 6 donations, streak of 4
INSERT INTO DonationHistory (donor_id, hospital_name, donated_on, units) VALUES
(1, 'City General Hospital', '2026-06-29', 1),
(1, 'Red Cross Camp', '2026-02-19', 1),
(1, 'City General Hospital', '2025-10-02', 1),
(1, 'Civil Hospital Amritsar', '2025-06-15', 1),
(1, 'Rotary Blood Bank', '2024-11-20', 1),
(1, 'Red Cross Camp', '2024-05-10', 1);

-- Sana Malik (Donor 11) - 2 donations, streak of 2
INSERT INTO DonationHistory (donor_id, hospital_name, donated_on, units) VALUES
(11, 'Community Blood Drive', '2026-09-17', 1),
(11, 'City General Hospital', '2026-04-10', 1);

-- Harpreet Bedi (Donor 10) - 12 donations, streak of 9
INSERT INTO DonationHistory (donor_id, hospital_name, donated_on, units) VALUES
(10, 'City General Hospital', '2026-04-30', 1),
(10, 'Civil Hospital Amritsar', '2026-01-15', 1),
(10, 'Red Cross Camp', '2025-10-01', 1),
(10, 'Rotary Blood Bank', '2025-06-15', 1),
(10, 'City General Hospital', '2025-02-28', 1),
(10, 'Civil Hospital Amritsar', '2024-11-10', 1),
(10, 'Red Cross Camp', '2024-07-25', 1),
(10, 'Rotary Blood Bank', '2024-04-10', 1),
(10, 'City General Hospital', '2023-12-20', 1),
(10, 'Civil Hospital Amritsar', '2023-06-15', 1),
(10, 'Red Cross Camp', '2022-12-01', 1),
(10, 'City General Hospital', '2022-05-10', 1);

-- Harpreet Bedi Leader (Donor 12) - 12 donations, streak of 9
INSERT INTO DonationHistory (donor_id, hospital_name, donated_on, units) VALUES
(12, 'City General Hospital', '2026-06-15', 1),
(12, 'Civil Hospital Amritsar', '2026-03-01', 1),
(12, 'Red Cross Camp', '2025-11-15', 1),
(12, 'Rotary Blood Bank', '2025-08-01', 1),
(12, 'City General Hospital', '2025-04-15', 1),
(12, 'Civil Hospital Amritsar', '2025-01-01', 1),
(12, 'Red Cross Camp', '2024-09-15', 1),
(12, 'Rotary Blood Bank', '2024-06-01', 1),
(12, 'City General Hospital', '2024-02-15', 1),
(12, 'Civil Hospital Amritsar', '2023-08-10', 1),
(12, 'Red Cross Camp', '2023-01-20', 1),
(12, 'City General Hospital', '2022-06-05', 1);

-- Priya Verma (Donor 4) - 4 donations, streak of 3
INSERT INTO DonationHistory (donor_id, hospital_name, donated_on, units) VALUES
(4, 'City General Hospital', '2026-07-24', 1),
(4, 'Civil Hospital Amritsar', '2026-04-01', 1),
(4, 'Red Cross Camp', '2025-12-10', 1),
(4, 'Rotary Blood Bank', '2025-04-05', 1);

-- Neha Gupta (Donor 6) - 9 donations, streak of 6
INSERT INTO DonationHistory (donor_id, hospital_name, donated_on, units) VALUES
(6, 'City General Hospital', '2025-12-31', 1),
(6, 'Red Cross Camp', '2025-09-15', 1),
(6, 'Civil Hospital Amritsar', '2025-06-01', 1),
(6, 'Rotary Blood Bank', '2025-02-15', 1),
(6, 'City General Hospital', '2024-11-01', 1),
(6, 'Red Cross Camp', '2024-07-15', 1),
(6, 'Civil Hospital Amritsar', '2023-12-01', 1),
(6, 'Rotary Blood Bank', '2023-05-10', 1),
(6, 'City General Hospital', '2022-10-01', 1);

-- 6. Insert Historical Daily Usage for Moving-Average Projections (Past 7 Days: 2026-10-20 to 2026-10-26)
-- O-: current units = 4. 7-day usage: 1, 2, 1, 1, 2, 1, 1 (total = 9, avg = 1.285 units/day) -> 4 / 1.285 = 3.11 -> 3 days!
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'O-', '2026-10-20', 1),
(100, 'O-', '2026-10-21', 2),
(100, 'O-', '2026-10-22', 1),
(100, 'O-', '2026-10-23', 1),
(100, 'O-', '2026-10-24', 2),
(100, 'O-', '2026-10-25', 1),
(100, 'O-', '2026-10-26', 1);

-- B-: current units = 3. 7-day usage: 1, 2, 1, 2, 1, 2, 1 (total = 10, avg = 1.428 units/day) -> 3 / 1.428 = 2.1 -> 2 days!
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'B-', '2026-10-20', 1),
(100, 'B-', '2026-10-21', 2),
(100, 'B-', '2026-10-22', 1),
(100, 'B-', '2026-10-23', 2),
(100, 'B-', '2026-10-24', 1),
(100, 'B-', '2026-10-25', 2),
(100, 'B-', '2026-10-26', 1);

-- A-: current units = 7. 7-day usage: 1, 1, 1, 2, 1, 1, 1 (total = 8, avg = 1.142 units/day) -> 7 / 1.142 = 6.12 -> 6 days!
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'A-', '2026-10-20', 1),
(100, 'A-', '2026-10-21', 1),
(100, 'A-', '2026-10-22', 1),
(100, 'A-', '2026-10-23', 2),
(100, 'A-', '2026-10-24', 1),
(100, 'A-', '2026-10-25', 1),
(100, 'A-', '2026-10-26', 1);

-- O+: current units = 22. 7-day usage: 1, 1, 1, 1, 1, 1, 1 (total = 7, avg = 1.0 unit/day) -> 22 / 1.0 = 22 days (>7 -> null)
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'O+', '2026-10-20', 1),
(100, 'O+', '2026-10-21', 1),
(100, 'O+', '2026-10-22', 1),
(100, 'O+', '2026-10-23', 1),
(100, 'O+', '2026-10-24', 1),
(100, 'O+', '2026-10-25', 1),
(100, 'O+', '2026-10-26', 1);

-- A+: current units = 18. 7-day usage: 1, 1, 1, 1, 1, 1, 1 (total = 7, avg = 1.0 unit/day) -> 18 / 1.0 = 18 days (>7 -> null)
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'A+', '2026-10-20', 1),
(100, 'A+', '2026-10-21', 1),
(100, 'A+', '2026-10-22', 1),
(100, 'A+', '2026-10-23', 1),
(100, 'A+', '2026-10-24', 1),
(100, 'A+', '2026-10-25', 1),
(100, 'A+', '2026-10-26', 1);

-- B+: current units = 15. 7-day usage: 1, 1, 1, 1, 1, 1, 1 (total = 7, avg = 1.0 unit/day) -> 15 / 1.0 = 15 days (>7 -> null)
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'B+', '2026-10-20', 1),
(100, 'B+', '2026-10-21', 1),
(100, 'B+', '2026-10-22', 1),
(100, 'B+', '2026-10-23', 1),
(100, 'B+', '2026-10-24', 1),
(100, 'B+', '2026-10-25', 1),
(100, 'B+', '2026-10-26', 1);

-- AB-: current units = 9. 7-day usage: 0, 1, 0, 1, 0, 1, 0 (total = 3, avg = 0.428 unit/day) -> 9 / 0.428 = 21 days (>7 -> null)
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'AB-', '2026-10-20', 0),
(100, 'AB-', '2026-10-21', 1),
(100, 'AB-', '2026-10-22', 0),
(100, 'AB-', '2026-10-23', 1),
(100, 'AB-', '2026-10-24', 0),
(100, 'AB-', '2026-10-25', 1),
(100, 'AB-', '2026-10-26', 0);

-- AB+: current units = 12. 7-day usage: 0, 1, 0, 1, 0, 1, 0 (total = 3, avg = 0.428 unit/day) -> 12 / 0.428 = 28 days (>7 -> null)
INSERT INTO InventoryUsageHistory (hospital_id, blood_group, usage_date, units_used) VALUES
(100, 'AB+', '2026-10-20', 0),
(100, 'AB+', '2026-10-21', 1),
(100, 'AB+', '2026-10-22', 0),
(100, 'AB+', '2026-10-23', 1),
(100, 'AB+', '2026-10-24', 0),
(100, 'AB+', '2026-10-25', 1),
(100, 'AB+', '2026-10-26', 0);
