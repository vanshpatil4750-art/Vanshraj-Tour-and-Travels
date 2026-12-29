import { getPreloadedSoldBerths, PRELOADED_OPERATOR_NAMES } from './preloadedManifests.ts';
import type { Berth, CoachRecord, DeckType, PointStop } from './types.ts';

const APP_BASE_URL =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
  '/';
export const DEFAULT_HERO_BANNER = `${APP_BASE_URL}images/hero-banner.png`;

export const INDIAN_STATES = [
  'Maharashtra',
  'Gujarat',
  'Karnataka',
  'Madhya Pradesh',
  'Goa',
  'Telangana',
  'Rajasthan',
  'Delhi',
  'Tamil Nadu',
  'Uttar Pradesh',
  'Kerala',
  'West Bengal',
];

export const CITIES = [
  'Pune',
  'Jalgaon',
  'Pimpri Chinchwad',
  'Shirdi',
  'Nagpur',
  'Mumbai',
  'Nashik',
  'Chhatrapati Sambhajinagar',
  'Dhule',
  'Bhusawal',
  'Kolhapur',
  'Solapur',
  'Amravati',
  'Akola',
  'Ahmednagar',
];

export const QUICK_ROUTES = [
  { from: 'Pune', to: 'Jalgaon', label: 'Pune → Jalgaon' },
  { from: 'Pimpri Chinchwad', to: 'Shirdi', label: 'Pimpri Chinchwad → Shirdi' },
  { from: 'Pune', to: 'Nagpur', label: 'Pune → Nagpur' },
  { from: 'Mumbai', to: 'Nashik', label: 'Mumbai → Nashik' },
];

const EXTRA_OPERATORS = [
  'Vanshraj Royal Express',
  'Bhagyalaxmi Gold',
  'Sangitam Heritage',
  'Prasanna Purple Star',
  'Humsafar Luxury Line',
  'Shree Mahalaxmi Travels',
  'New Hansraj Sleeper',
  'Deccan Queen Travels',
  'Khandesh Express',
  'Sahyadri Volvo Line',
  'Rajratna Coachways',
  'Mayur Sleeperways',
  'Chintamani Luxury',
  'Shree Ganesh Express',
  'Maharaj Gold Line',
  'Patil Highway Travels',
  'Siddharth Volvo Club',
  'Sai Shraddha Express',
  'Vanshraj Premier',
  'Navkar Multi-Axle',
];

const ROUTE_PROFILES = [
  {
    fromCity: 'Pune',
    toCity: 'Jalgaon',
    duration: '8h 30m',
    stops: ['Pune', 'Viman Nagar', 'Wagholi', 'Ahmednagar', 'Chhatrapati Sambhajinagar', 'Ajanta', 'Jalgaon'],
    restStop: { name: 'Hotel Vrindavan Highway Plaza', location: 'Ahmednagar Bypass', time: '01:15 AM', duration: '25 min' },
  },
  {
    fromCity: 'Pimpri Chinchwad',
    toCity: 'Shirdi',
    duration: '4h 45m',
    stops: ['Pimpri Chinchwad', 'Nashik Phata', 'Bhosari', 'Chakan', 'Narayangaon', 'Sangamner', 'Shirdi'],
    restStop: { name: 'Hotel Sai Regency Point', location: 'Sangamner Highway', time: '12:10 AM', duration: '20 min' },
  },
  {
    fromCity: 'Pune',
    toCity: 'Nagpur',
    duration: '12h 15m',
    stops: ['Pune', 'Shikrapur', 'Ahmednagar', 'Chhatrapati Sambhajinagar', 'Jalna', 'Akola', 'Amravati', 'Nagpur'],
    restStop: { name: 'Highway Oasis Food Court', location: 'Samruddhi Plaza, Jalna', time: '02:00 AM', duration: '30 min' },
  },
  {
    fromCity: 'Mumbai',
    toCity: 'Nashik',
    duration: '4h 30m',
    stops: ['Mumbai', 'Dadar East', 'Sion', 'Thane West', 'Kasara Ghat', 'Igatpuri', 'Nashik'],
    restStop: { name: 'Hotel Food Hub Expressway', location: 'Igatpuri Toll Plaza', time: '11:45 PM', duration: '20 min' },
  },
  {
    fromCity: 'Pune',
    toCity: 'Chhatrapati Sambhajinagar',
    duration: '5h 30m',
    stops: ['Pune', 'Wagholi', 'Ranjangaon', 'Shirur', 'Ahmednagar', 'Newasa', 'Chhatrapati Sambhajinagar'],
    restStop: { name: 'Hotel Maratha Heritage', location: 'Shirur Highway', time: '12:30 AM', duration: '20 min' },
  },
  {
    fromCity: 'Pune',
    toCity: 'Bhusawal',
    duration: '9h 00m',
    stops: ['Pune', 'Chandan Nagar', 'Ahmednagar', 'Chhatrapati Sambhajinagar', 'Jalgaon', 'Bhusawal'],
    restStop: { name: 'Hotel Royal Courtyard', location: 'Ahmednagar', time: '01:05 AM', duration: '25 min' },
  },
  {
    fromCity: 'Mumbai',
    toCity: 'Jalgaon',
    duration: '9h 45m',
    stops: ['Mumbai', 'Thane', 'Nashik', 'Malegaon', 'Dhule', 'Jalgaon'],
    restStop: { name: 'Khandesh Highway Inn', location: 'Malegaon Bypass', time: '01:30 AM', duration: '25 min' },
  },
];

const BUS_TYPES = [
  'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)',
  'Volvo 9600S B11R AC Sleeper (2+1)',
  'Scania Metrolink HD Multi-Axle Sleeper (2+1)',
  'BharatBenz Glider AC Sleeper (2+1)',
  'Volvo 9600 SLX Gold Lounge Sleeper (2+1)',
];

const DEFAULT_AMENITIES = [
  'Live GPS Tracking',
  'USB-C & 230V Charging',
  'Fresh Linen & Blanket',
  'Reading Lamp',
  'Mineral Water Bottle',
  'Emergency Exit Hammer',
  'CCTV Cabin Security',
  'Central AC Climate Control',
];

const DEFAULT_POLICIES = [
  { emoji: '🧳', title: 'Luggage Allowance', detail: 'Up to 15 kg per passenger in the under-chassis bay plus one small cabin bag.' },
  { emoji: '👶', title: 'Child Policy', detail: 'Children above 5 years require a dedicated sleeper berth ticket.' },
  { emoji: '🆔', title: 'Valid Photo ID', detail: 'Carry Aadhaar, PAN, Driving License, or Passport matching the E-Ticket name.' },
  { emoji: '⏱️', title: 'Reporting Time', detail: 'Arrive at the selected boarding point at least 20 minutes before departure.' },
  { emoji: '🐾', title: 'Pets & Restricted Items', detail: 'Pets, flammable liquids, and pungent cargo are strictly prohibited inside the cabin.' },
  { emoji: '🚭', title: 'No Smoking / Alcohol', detail: 'Smoking, vaping, and alcohol consumption are strictly prohibited on all coaches.' },
  { emoji: '👩', title: 'Women Safety Seat Policy', detail: 'Adjacent single or lady-booked double berths are prioritized for solo female travelers.' },
  { emoji: '🔄', title: 'Boarding Point Change', detail: 'Boarding point updates are accepted up to 4 hours prior to departure via support.' },
];

const DEFAULT_CANCELLATION = [
  { window: 'More than 24 hours before departure', refund: '90% Refund', deduction: '10% Cancellation Fee' },
  { window: '12 to 24 hours before departure', refund: '75% Refund', deduction: '25% Cancellation Fee' },
  { window: '6 to 12 hours before departure', refund: '50% Refund', deduction: '50% Cancellation Fee' },
  { window: 'Less than 6 hours / No-Show', refund: '0% Refund', deduction: '100% Non-Refundable' },
];

const BOARDING_BY_CITY: Record<string, { name: string; landmark: string }[]> = {
  Pune: [
    { name: 'Swargate Express Stand', landmark: 'Near Jedhe Chowk Gate 2' },
    { name: 'Wakdewadi New Bus Bay', landmark: 'Old Mumbai-Pune Highway' },
    { name: 'Viman Nagar Phoenix Point', landmark: 'Opposite Tata Showroom' },
    { name: 'Wagholi Kesnand Phata', landmark: 'Highway Toll Arch' },
  ],
  'Pimpri Chinchwad': [
    { name: 'Pimpri Finolex Chowk', landmark: 'Near Metro Station Pillar 44' },
    { name: 'Chinchwad Station Road', landmark: 'Opposite Aditya Birla Gate' },
    { name: 'Nashik Phata Flyover', landmark: 'Highway Service Lane' },
    { name: 'Bhosari Landewadi Stop', landmark: 'Opp. HP Petrol Pump' },
  ],
  Mumbai: [
    { name: 'Dadar East Asiad Plaza', landmark: 'Near Pritam Hotel' },
    { name: 'Sion Circle Flyover', landmark: 'Bus Bay Lane 3' },
    { name: 'Thane West Majiwada', landmark: 'Below Eastern Express Bridge' },
    { name: 'Kalyan Bypass Point', landmark: 'Near Durgadi Chowk' },
  ],
  Jalgaon: [
    { name: 'Ajanta Chowk Highway Bay', landmark: 'Near Vanshraj Counter' },
    { name: 'Akashwani Chowk', landmark: 'Opp. City Pride Hotel' },
    { name: 'Iccha Devi Mandir Stop', landmark: 'NH-6 Service Road' },
  ],
  Shirdi: [
    { name: 'Sai Ashram Main Gate', landmark: 'Nagar-Manmad Highway' },
    { name: 'Temple Gate 3 Pickup', landmark: 'Near Prasadalaya Road' },
    { name: 'Hotel Sun-n-Sand Point', landmark: 'Main Highway Bay' },
  ],
  Nagpur: [
    { name: 'Ganeshpeth Luxury Terminal', landmark: 'Platform 12 Bay' },
    { name: 'Dharampeth Metro Point', landmark: 'West High Court Road' },
    { name: 'Chinchbhavan Square', landmark: 'Wardha Road Flyover' },
  ],
  Nashik: [
    { name: 'Dwarka Circle Express Bay', landmark: 'Mumbai-Agra Highway' },
    { name: 'Mumbai Naka Bus Stop', landmark: 'Opp. Mahamarg Stand' },
    { name: 'Nashik Road Station', landmark: 'Near Bytco Point' },
  ],
  'Chhatrapati Sambhajinagar': [
    { name: 'CIDCO Cannaught Point', landmark: 'Near Bus Stand Gate' },
    { name: 'Baba Petrol Pump', landmark: 'Central Bus Bay' },
    { name: 'Waluj MIDC Stop', landmark: 'Main Highway Signal' },
  ],
  Bhusawal: [
    { name: 'Bhusawal Nahata College', landmark: 'NH-6 Express Stop' },
    { name: 'Railway Station Road', landmark: 'Near City Police Stand' },
  ],
};

function addMinutesToClock(timeStr: string, deltaMinutes: number): string {
  const [hm, ampm] = timeStr.split(' ');
  const [hStr, mStr] = hm.split(':');
  let hours = parseInt(hStr, 10) % 12;
  if (ampm === 'PM') hours += 12;
  const total = (hours * 60 + parseInt(mStr, 10) + deltaMinutes + 1440) % 1440;
  const outH = Math.floor(total / 60);
  const outM = total % 60;
  const suffix = outH >= 12 ? 'PM' : 'AM';
  const displayH = outH % 12 === 0 ? 12 : outH % 12;
  return `${String(displayH).padStart(2, '0')}:${String(outM).padStart(2, '0')} ${suffix}`;
}

function buildBoardingPoints(city: string, depTime: string): PointStop[] {
  const list = BOARDING_BY_CITY[city] || [
    { name: `${city} Central Bus Terminal`, landmark: 'Platform 1' },
    { name: `${city} Highway Bypass`, landmark: 'Main Toll Plaza' },
    { name: `${city} Station Road`, landmark: 'Near City Plaza' },
  ];
  return list.map((p, idx) => ({
    id: `BP-${idx + 1}`,
    name: p.name,
    landmark: p.landmark,
    time: addMinutesToClock(depTime, idx * 20),
  }));
}

function buildDroppingPoints(city: string, arrTime: string): PointStop[] {
  const list = BOARDING_BY_CITY[city] || [
    { name: `${city} Bypass Highway Stop`, landmark: 'Ring Road Circle' },
    { name: `${city} Central Stand`, landmark: 'Main Arrival Bay' },
  ];
  return list.map((p, idx) => ({
    id: `DP-${idx + 1}`,
    name: p.name,
    landmark: p.landmark,
    time: addMinutesToClock(arrTime, -((list.length - 1 - idx) * 18)),
  }));
}

function generate36Berths(coachId: number, baseFare: number): Berth[] {
  const preloadedSold = getPreloadedSoldBerths(coachId);
  const berths: Berth[] = [];

  // Deterministic pseudo-random sold pattern for Coaches #11-#70 so every coach looks distinct & realistic
  const buildDeck = (deck: DeckType, prefix: 'L' | 'U') => {
    let idx = 1;
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 3; col++) {
        const code = `${prefix}${idx}`;
        const berthType = col === 0 ? 'single' : 'double';
        const fareOffset =
          (deck === 'lower' ? 120 : 0) +
          (berthType === 'single' ? 150 : 0) +
          (row === 0 ? 50 : row === 5 ? -50 : 0);
        const fare = Math.max(450, Math.round((baseFare + fareOffset) / 10) * 10);

        let isSold = false;
        if (coachId <= 10) {
          isSold = preloadedSold.has(code);
        } else {
          // Light realistic booking fill (4–10 sold berths per coach) for catalog browsing
          const hash = (coachId * 37 + idx * 17 + (deck === 'upper' ? 13 : 5)) % 19;
          isSold = hash < 3;
        }

        berths.push({
          code,
          deck,
          berthType,
          row,
          col,
          fare,
          status: isSold ? 'sold' : 'available',
        });
        idx++;
      }
    }
  };

  buildDeck('lower', 'L');
  buildDeck('upper', 'U');
  return berths;
}

const DEPARTURE_SLOTS = [
  { dep: '06:30 PM', arr: '03:00 AM' },
  { dep: '07:15 PM', arr: '03:45 AM' },
  { dep: '08:00 PM', arr: '04:30 AM' },
  { dep: '08:30 PM', arr: '05:00 AM' },
  { dep: '09:00 PM', arr: '05:30 AM' },
  { dep: '09:30 PM', arr: '06:00 AM' },
  { dep: '10:00 PM', arr: '06:30 AM' },
  { dep: '10:30 PM', arr: '07:00 AM' },
  { dep: '11:00 PM', arr: '07:30 AM' },
  { dep: '11:30 PM', arr: '08:00 AM' },
];

export function buildInitialFleet(): CoachRecord[] {
  const coaches: CoachRecord[] = [];
  for (let id = 1; id <= 70; id++) {
    // First 10 coaches use exact user-specified operator names and default Pune -> Jalgaon route
    const route =
      id <= 10
        ? ROUTE_PROFILES[0]
        : ROUTE_PROFILES[(id - 11) % ROUTE_PROFILES.length];

    const operatorName =
      PRELOADED_OPERATOR_NAMES[id] ||
      `${EXTRA_OPERATORS[(id - 11) % EXTRA_OPERATORS.length]}${id > 30 ? ` ${Math.ceil(id / 20)}` : ''}`;

    const slot = DEPARTURE_SLOTS[(id - 1) % DEPARTURE_SLOTS.length];
    const depTime = slot.dep;
    const durMinutes =
      route.duration === '4h 30m'
        ? 270
        : route.duration === '4h 45m'
          ? 285
          : route.duration === '5h 30m'
            ? 330
            : route.duration === '8h 30m'
              ? 510
              : route.duration === '9h 00m'
                ? 540
                : route.duration === '9h 45m'
                  ? 585
                  : 735;
    const arrTime = addMinutesToClock(depTime, durMinutes);

    const baseFare =
      route.toCity === 'Shirdi' || route.toCity === 'Nashik'
        ? 790 + ((id * 30) % 240)
        : route.toCity === 'Nagpur'
          ? 1450 + ((id * 40) % 360)
          : 920 + ((id * 35) % 420);

    const regionCode = route.fromCity === 'Mumbai' ? 'MH-01' : route.fromCity === 'Pimpri Chinchwad' ? 'MH-14' : 'MH-12';
    const coachNumber = `${regionCode}-VT-${9600 + id}`;
    const busType = BUS_TYPES[(id - 1) % BUS_TYPES.length];
    const rating = Number((4.4 + ((id * 3) % 6) * 0.1).toFixed(1));
    const reviewCount = 96 + ((id * 29) % 420);

    const berths = generate36Berths(id, baseFare);
    const availableCount = berths.filter((b) => b.status === 'available').length;

    coaches.push({
      id,
      coachCode: `Coach #${id}`,
      operatorName,
      coachNumber,
      busType,
      fromCity: route.fromCity,
      toCity: route.toCity,
      departureTime: depTime,
      arrivalTime: arrTime,
      duration: route.duration,
      baseFare,
      rating,
      reviewCount,
      amenities: DEFAULT_AMENITIES,
      restStop: route.restStop,
      boardingPoints: buildBoardingPoints(route.fromCity, depTime),
      droppingPoints: buildDroppingPoints(route.toCity, arrTime),
      routeStops: route.stops,
      highlights: [
        'Authentic 2+1 luxury sleeper berths with extra legroom and full privacy curtains.',
        'Dual-zone air suspension multi-axle chassis for silent overnight highway cruising.',
        'Verified crew with two rotating highway captains and dedicated coach attendant.',
        'Live GPS coach tracking link shared via WhatsApp upon booking confirmation.',
        'Sanitized cotton pillows, blankets, and sealed mineral water at every berth.',
      ],
      policies: DEFAULT_POLICIES,
      cancellationSlabs: DEFAULT_CANCELLATION,
      reviews: [
        {
          id: `REV-${id}-1`,
          author: 'Rohan Kulkarni',
          rating: 5,
          date: '12 Dec 2026',
          route: `${route.fromCity} → ${route.toCity}`,
          comment: 'Clean sheets, punctual boarding, and smooth Volvo suspension through the ghat section.',
        },
        {
          id: `REV-${id}-2`,
          author: 'Snehal Deshmukh',
          rating: 4.5,
          date: '04 Dec 2026',
          route: `${route.fromCity} → ${route.toCity}`,
          comment: 'Safe rest stop with clean washrooms and responsive attendant staff.',
        },
      ],
      coachImages: [],
      cabinImages: [],
      berths,
      availableCount,
      soldCount: 36 - availableCount,
    });
  }
  return coaches;
}
