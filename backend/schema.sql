-- ============================================================================
-- LifeLink Blood Donation & Inventory Management System
-- Database Schema (PostgreSQL & SQLite compatible ANSI SQL)
-- Tables: Users, Donors, Hospitals, EmergencyRequests, DonationHistory, BloodInventory, InventoryUsageHistory
-- ============================================================================

-- Drop existing tables if re-running
DROP TABLE IF EXISTS InventoryUsageHistory;
DROP TABLE IF EXISTS DonationHistory;
DROP TABLE IF EXISTS EmergencyRequestAlerts;
DROP TABLE IF EXISTS EmergencyRequests;
DROP TABLE IF EXISTS BloodInventory;
DROP TABLE IF EXISTS Donors;
DROP TABLE IF EXISTS Hospitals;
DROP TABLE IF EXISTS Users;

-- 1. Users Table (Authentication and Authorization)
CREATE TABLE Users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('donor', 'hospital', 'admin')),
    name VARCHAR(255) NOT NULL,
    donor_id INTEGER DEFAULT NULL,
    hospital_id INTEGER DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (donor_id) REFERENCES Donors(id) ON DELETE SET NULL,
    FOREIGN KEY (hospital_id) REFERENCES Hospitals(id) ON DELETE SET NULL
);

-- Index for fast user lookup during authentication
CREATE INDEX idx_users_email ON Users(email);
CREATE INDEX idx_users_role ON Users(role);

-- 2. Hospitals Table
CREATE TABLE Hospitals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(50) NOT NULL,
    address VARCHAR(255),
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    license_number VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_hospitals_lat_lng ON Hospitals(lat, lng);

-- 3. Donors Table
CREATE TABLE Donors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(50) NOT NULL,
    blood_group VARCHAR(10) NOT NULL CHECK (blood_group IN ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+')),
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    last_donation_date DATE,
    total_donations INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_donors_blood_group ON Donors(blood_group);
CREATE INDEX idx_donors_last_donation_date ON Donors(last_donation_date);
CREATE INDEX idx_donors_lat_lng ON Donors(lat, lng);

-- 4. EmergencyRequests Table
CREATE TABLE EmergencyRequests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hospital_id INTEGER NOT NULL,
    blood_group VARCHAR(10) NOT NULL CHECK (blood_group IN ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+')),
    urgency VARCHAR(50) NOT NULL CHECK (urgency IN ('critical', 'urgent', 'planned')),
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    radius_km REAL NOT NULL,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'fulfilled', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (hospital_id) REFERENCES Hospitals(id) ON DELETE CASCADE
);

CREATE INDEX idx_emergency_requests_status ON EmergencyRequests(status);
CREATE INDEX idx_emergency_requests_created_at ON EmergencyRequests(created_at);

-- 4b. EmergencyRequestAlerts Table (Logs SMS alerts sent per request)
CREATE TABLE EmergencyRequestAlerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    donor_id INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN ('sent', 'failed', 'delivered')),
    error_message TEXT,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (request_id) REFERENCES EmergencyRequests(id) ON DELETE CASCADE,
    FOREIGN KEY (donor_id) REFERENCES Donors(id) ON DELETE CASCADE
);

CREATE INDEX idx_alerts_request_donor ON EmergencyRequestAlerts(request_id, donor_id);

-- 5. DonationHistory Table
CREATE TABLE DonationHistory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donor_id INTEGER NOT NULL,
    hospital_name VARCHAR(255) NOT NULL,
    donated_on DATE NOT NULL,
    units INTEGER DEFAULT 1,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (donor_id) REFERENCES Donors(id) ON DELETE CASCADE
);

CREATE INDEX idx_donation_history_donor_date ON DonationHistory(donor_id, donated_on DESC);

-- 6. BloodInventory Table
CREATE TABLE BloodInventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hospital_id INTEGER DEFAULT 100,
    blood_group VARCHAR(10) NOT NULL CHECK (blood_group IN ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+')),
    units INTEGER NOT NULL CHECK (units >= 0),
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(hospital_id, blood_group),
    FOREIGN KEY (hospital_id) REFERENCES Hospitals(id) ON DELETE CASCADE
);

CREATE INDEX idx_inventory_hospital_group ON BloodInventory(hospital_id, blood_group);

-- 7. InventoryUsageHistory Table (Daily consumption log for moving-average predictive stockout analytics)
CREATE TABLE InventoryUsageHistory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hospital_id INTEGER DEFAULT 100,
    blood_group VARCHAR(10) NOT NULL CHECK (blood_group IN ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+')),
    usage_date DATE NOT NULL,
    units_used INTEGER NOT NULL CHECK (units_used >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(hospital_id, blood_group, usage_date)
);

CREATE INDEX idx_usage_history_lookup ON InventoryUsageHistory(hospital_id, blood_group, usage_date DESC);
