/**
 * LifeLink Backend - Algorithms Module
 * Implements:
 * 1. Blood group compatibility matrix
 * 2. Haversine distance formula
 * 3. 90-day donation interval calculation
 * 4. Donor streak calculation (consecutive donations within ~4-5 months of previous)
 * 5. Moving-average inventory stockout prediction (5-7 day projection)
 */

// Blood group compatibility rules
// Key = blood group the PATIENT needs, value = donor groups that are safe to transfuse
export const COMPATIBLE_DONORS = {
  'O-':  ['O-'],
  'O+':  ['O-', 'O+'],
  'A-':  ['O-', 'A-'],
  'A+':  ['O-', 'O+', 'A-', 'A+'],
  'B-':  ['O-', 'B-'],
  'B+':  ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export const ALL_BLOOD_GROUPS = Object.keys(COMPATIBLE_DONORS);
export const MIN_DAYS_BETWEEN_DONATIONS = 90;

/**
 * Calculates great-circle distance between two points on a sphere using the Haversine formula.
 * @param {number} lat1 Latitude of point 1 (in degrees)
 * @param {number} lng1 Longitude of point 1 (in degrees)
 * @param {number} lat2 Latitude of point 2 (in degrees)
 * @param {number} lng2 Longitude of point 2 (in degrees)
 * @returns {number} Distance in kilometers
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371; // Earth's mean radius in km
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculates days elapsed between a given date and a reference date (defaults to now / today)
 * @param {string|Date} dateStr ISO date string (YYYY-MM-DD)
 * @param {Date} [referenceDate] Anchor date (default: now)
 * @returns {number} Days elapsed
 */
export function getDaysSinceDate(dateStr, referenceDate = new Date()) {
  if (!dateStr) return 9999; // If never donated, eligible
  const d = new Date(dateStr);
  const diffTime = referenceDate.getTime() - d.getTime();
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Smart matching algorithm:
 * 1. Filter by blood group compatibility
 * 2. Filter by minimum 90-day cooldown (daysSinceDonation >= 90)
 * 3. Filter by Haversine distance within radiusKm
 * 4. Sort ascending by distanceKm
 * 5. Exclude sensitive phone numbers from output
 *
 * @param {Array<Object>} donors List of donor records
 * @param {Object} params Criteria { bloodGroup, lat, lng, radiusKm, referenceDate }
 * @returns {Array<Object>} Sorted list of matching eligible donors
 */
export function matchDonors(donors, { bloodGroup, lat, lng, radiusKm, referenceDate = new Date() }) {
  const allowedGroups = COMPATIBLE_DONORS[bloodGroup] || [];

  return donors
    .map((donor) => {
      const daysSinceDonation = donor.daysSinceDonation ?? getDaysSinceDate(donor.lastDonationDate || donor.last_donation_date, referenceDate);
      const donorLat = Number(donor.lat);
      const donorLng = Number(donor.lng);
      const distance = haversineDistanceKm(Number(lat), Number(lng), donorLat, donorLng);
      // Round to 1 decimal place
      const distanceKm = Math.round(distance * 10) / 10;

      return {
        donorId: donor.id ?? donor.donorId,
        name: donor.name,
        bloodGroup: donor.blood_group ?? donor.bloodGroup,
        lat: donorLat,
        lng: donorLng,
        distanceKm,
        daysSinceDonation,
      };
    })
    .filter((d) => allowedGroups.includes(d.bloodGroup))
    .filter((d) => d.daysSinceDonation >= MIN_DAYS_BETWEEN_DONATIONS)
    .filter((d) => d.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Calculates donor donation streak:
 * Streak is defined as consecutive donations where each subsequent donation
 * occurred within roughly 4 to 5 months (up to 150 days) of the previous one.
 *
 * @param {Array<Object>} history Array of donation events with `donatedOn` or `donated_on`
 * @returns {number} Streak count
 */
export function calculateDonationStreak(history) {
  if (!history || history.length === 0) return 0;

  // Sort chronologically descending (most recent first)
  const sorted = [...history].sort((a, b) => {
    const da = new Date(a.donatedOn || a.donated_on).getTime();
    const db = new Date(b.donatedOn || b.donated_on).getTime();
    return db - da;
  });

  const MAX_INTERVAL_DAYS = 150; // Regular interval threshold
  let streak = 1;

  for (let i = 0; i < sorted.length - 1; i++) {
    const current = new Date(sorted[i].donatedOn || sorted[i].donated_on).getTime();
    const previous = new Date(sorted[i + 1].donatedOn || sorted[i + 1].donated_on).getTime();
    const diffDays = Math.floor((current - previous) / (1000 * 60 * 60 * 24));

    if (diffDays <= MAX_INTERVAL_DAYS) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Moving-Average Predictive Stockout Engine
 * Calculates projected days until stockout based on an N-day Simple Moving Average (SMA)
 * of daily usage:
 *   SMA_daily_usage = (sum of daily usage over window) / windowDays
 *   daysUntilStockout = floor(currentUnits / SMA_daily_usage)
 *
 * Per requirements: project 5-to-7-day inventory stockouts per blood type.
 * If projected stockout is <= 7 days, returns integer days; otherwise null (no shortage expected).
 *
 * @param {number} currentUnits Current inventory units
 * @param {Array<number>} dailyUsageHistory Array of daily usage counts (e.g. past 7 days)
 * @param {number} [alertThresholdDays=7] Forecast window threshold (default: 7 days)
 * @returns {number|null} Estimated days until stockout, or null if no shortage expected
 */
export function predictStockoutDays(currentUnits, dailyUsageHistory, alertThresholdDays = 7) {
  if (!dailyUsageHistory || dailyUsageHistory.length === 0) return null;

  const totalUsed = dailyUsageHistory.reduce((acc, val) => acc + val, 0);
  const avgDailyUsage = totalUsed / dailyUsageHistory.length;

  if (avgDailyUsage <= 0) return null; // No consumption rate, no stockout

  const daysUntilStockout = Math.floor(currentUnits / avgDailyUsage);

  // If stockout is expected within the 7-day window, return the day count; else null
  if (daysUntilStockout <= alertThresholdDays) {
    return Math.max(0, daysUntilStockout);
  }

  return null;
}
