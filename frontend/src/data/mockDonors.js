// TEMPORARY MOCK DATA.
// Member 1's backend will return real donors from the database later.
// Keep these field names identical to the API contract so swapping is easy.

export const mockDonors = [
  { donorId: 1, name: 'Arjun Mehta',   bloodGroup: 'O-',  lat: 31.640, lng: 74.865, daysSinceDonation: 120 },
  { donorId: 2, name: 'Simran Kaur',   bloodGroup: 'O+',  lat: 31.628, lng: 74.880, daysSinceDonation: 200 },
  { donorId: 3, name: 'Rohit Sharma',  bloodGroup: 'A+',  lat: 31.650, lng: 74.850, daysSinceDonation: 45  },
  { donorId: 4, name: 'Priya Verma',   bloodGroup: 'A-',  lat: 31.620, lng: 74.890, daysSinceDonation: 95  },
  { donorId: 5, name: 'Karan Singh',   bloodGroup: 'B+',  lat: 31.660, lng: 74.900, daysSinceDonation: 150 },
  { donorId: 6, name: 'Neha Gupta',    bloodGroup: 'AB+', lat: 31.610, lng: 74.860, daysSinceDonation: 300 },
  { donorId: 7, name: 'Manpreet Gill', bloodGroup: 'O-',  lat: 31.700, lng: 74.950, daysSinceDonation: 89  },
  { donorId: 8, name: 'Aman Kapoor',   bloodGroup: 'B-',  lat: 31.632, lng: 74.874, daysSinceDonation: 91  },
  { donorId: 9, name: 'Divya Joshi',   bloodGroup: 'O+',  lat: 31.645, lng: 74.870, daysSinceDonation: 60  },
  { donorId: 10, name: 'Harpreet Bedi', bloodGroup: 'A+', lat: 31.636, lng: 74.868, daysSinceDonation: 180 },
]

// Default hospital position on the map (the person raising the request).
export const defaultHospital = { name: 'City General Hospital', lat: 31.634, lng: 74.872 }
