/**
 * LifeLink Backend - Database Interface Module
 * Provides unified access to SQLite3 via db_helper.py with in-memory fast cache
 * for ultra-low latency and ACID persistence.
 */

import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { calculateDonationStreak, ALL_BLOOD_GROUPS } from './algorithms.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_HELPER_PATH = path.join(__dirname, 'db_helper.py');

class DatabaseStore {
  constructor() {
    this.tables = {
      Users: [],
      Donors: [],
      Hospitals: [],
      EmergencyRequests: [],
      EmergencyRequestAlerts: [],
      DonationHistory: [],
      BloodInventory: [],
      InventoryUsageHistory: [],
    };
    this.nextRequestId = 1;
    this.initialized = false;
  }

  init() {
    try {
      execFileSync('python3', [DB_HELPER_PATH, '--init'], { encoding: 'utf8' });
      this.reload();
      this.initialized = true;
    } catch (err) {
      console.error('Failed to initialize database:', err);
      throw err;
    }
  }

  reload() {
    try {
      const output = execFileSync('python3', [DB_HELPER_PATH, '--dump'], { encoding: 'utf8' });
      this.tables = JSON.parse(output);
      const maxReqId = this.tables.EmergencyRequests.reduce((max, r) => Math.max(max, r.id || 0), 0);
      this.nextRequestId = maxReqId + 1;
    } catch (err) {
      console.error('Failed to reload database dump:', err);
      throw err;
    }
  }

  execSql(sql, params = []) {
    try {
      const input = JSON.stringify({ sql, params });
      const output = execFileSync('python3', [DB_HELPER_PATH, '--exec'], {
        input,
        encoding: 'utf8',
      });
      return JSON.parse(output);
    } catch (err) {
      console.error('SQL Execution error:', err);
      throw err;
    }
  }

  // User queries
  getUserByEmail(email) {
    if (!email) return null;
    const cleanEmail = email.trim().toLowerCase();
    return this.tables.Users.find((u) => u.email.toLowerCase() === cleanEmail) || null;
  }

  getUserById(id) {
    return this.tables.Users.find((u) => u.id === Number(id)) || null;
  }

  // Hospital queries
  getHospitalById(id) {
    return this.tables.Hospitals.find((h) => h.id === Number(id)) || this.tables.Hospitals[0] || null;
  }

  // Donor queries
  getAllDonors() {
    return this.tables.Donors.map((d) => ({
      id: d.id,
      donorId: d.id,
      name: d.name,
      email: d.email,
      phone: d.phone,
      bloodGroup: d.blood_group,
      blood_group: d.blood_group,
      lat: d.lat,
      lng: d.lng,
      lastDonationDate: d.last_donation_date,
      last_donation_date: d.last_donation_date,
      totalDonations: d.total_donations,
    }));
  }

  getDonorById(donorId) {
    const id = Number(donorId);
    const donor = this.tables.Donors.find((d) => d.id === id);
    if (!donor) return null;
    return {
      id: donor.id,
      donorId: donor.id,
      name: donor.name,
      email: donor.email,
      phone: donor.phone,
      bloodGroup: donor.blood_group,
      blood_group: donor.blood_group,
      lat: donor.lat,
      lng: donor.lng,
      lastDonationDate: donor.last_donation_date,
      totalDonations: donor.total_donations,
    };
  }

  getDonationHistoryForDonor(donorId) {
    const id = Number(donorId);
    return this.tables.DonationHistory
      .filter((dh) => dh.donor_id === id)
      .sort((a, b) => new Date(b.donated_on).getTime() - new Date(a.donated_on).getTime())
      .map((dh) => ({
        donatedOn: dh.donated_on,
        location: dh.hospital_name,
        units: dh.units,
      }));
  }

  getDonorProfile(donorId) {
    const donor = this.getDonorById(donorId);
    if (!donor) return null;

    const history = this.getDonationHistoryForDonor(donorId);
    const streak = calculateDonationStreak(history);

    return {
      donorId: donor.id,
      name: donor.name,
      bloodGroup: donor.bloodGroup,
      lastDonationDate: donor.lastDonationDate,
      totalDonations: donor.totalDonations,
      streak,
      history,
    };
  }

  getLeaderboard() {
    // Sort all donors by total_donations descending
    const sorted = [...this.tables.Donors]
      .sort((a, b) => b.total_donations - a.total_donations)
      .slice(0, 10);

    return sorted.map((d, index) => {
      const history = this.getDonationHistoryForDonor(d.id);
      const streak = calculateDonationStreak(history);
      return {
        rank: index + 1,
        donorId: d.id,
        name: d.name,
        totalDonations: d.total_donations,
        streak,
      };
    });
  }

  // Emergency Requests
  createEmergencyRequest({ hospitalId = 100, bloodGroup, urgency, lat, lng, radiusKm }) {
    const id = this.nextRequestId++;
    const now = new Date().toISOString();
    const newReq = {
      id,
      hospital_id: hospitalId,
      blood_group: bloodGroup,
      urgency,
      lat,
      lng,
      radius_km: radiusKm,
      status: 'active',
      created_at: now,
    };
    this.tables.EmergencyRequests.push(newReq);

    // Persist to SQLite
    this.execSql(
      'INSERT INTO EmergencyRequests (id, hospital_id, blood_group, urgency, lat, lng, radius_km, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, hospitalId, bloodGroup, urgency, lat, lng, radiusKm, 'active']
    );

    return id;
  }

  getRequestById(id) {
    return this.tables.EmergencyRequests.find((r) => r.id === Number(id)) || null;
  }

  recordAlerts(requestId, alerts) {
    for (const a of alerts) {
      this.execSql(
        'INSERT INTO EmergencyRequestAlerts (request_id, donor_id, status, error_message) VALUES (?, ?, ?, ?)',
        [requestId, a.donorId, a.status, a.error || null]
      );
      this.tables.EmergencyRequestAlerts.push({
        request_id: requestId,
        donor_id: a.donorId,
        status: a.status,
        error_message: a.error || null,
        sent_at: new Date().toISOString(),
      });
    }
  }

  // Inventory
  getInventory(hospitalId = 100) {
    const items = this.tables.BloodInventory.filter((b) => b.hospital_id === hospitalId);
    // Ensure all 8 groups are represented in consistent order
    return ALL_BLOOD_GROUPS.map((bg) => {
      const found = items.find((i) => i.blood_group === bg);
      return {
        bloodGroup: bg,
        units: found ? found.units : 0,
      };
    });
  }

  updateInventory(hospitalId = 100, bloodGroup, units) {
    const existing = this.tables.BloodInventory.find(
      (b) => b.hospital_id === hospitalId && b.blood_group === bloodGroup
    );

    if (existing) {
      existing.units = units;
      existing.last_updated = new Date().toISOString();
    } else {
      this.tables.BloodInventory.push({
        id: this.tables.BloodInventory.length + 1,
        hospital_id: hospitalId,
        blood_group: bloodGroup,
        units,
        last_updated: new Date().toISOString(),
      });
    }

    // Persist to SQLite
    this.execSql(
      `INSERT INTO BloodInventory (hospital_id, blood_group, units, last_updated)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(hospital_id, blood_group) DO UPDATE SET units = excluded.units, last_updated = CURRENT_TIMESTAMP`,
      [hospitalId, bloodGroup, units]
    );

    return { bloodGroup, units };
  }

  // Inventory usage history for predictions
  getUsageHistoryByBloodGroup(hospitalId = 100) {
    const historyMap = {};
    for (const bg of ALL_BLOOD_GROUPS) {
      historyMap[bg] = [];
    }

    for (const row of this.tables.InventoryUsageHistory) {
      if (row.hospital_id === hospitalId && historyMap[row.blood_group]) {
        historyMap[row.blood_group].push(row.units_used);
      }
    }

    return historyMap;
  }
}

export const db = new DatabaseStore();
