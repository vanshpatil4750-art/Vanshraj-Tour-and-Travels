import type { BookingRecord, CoachRecord, DeckType, GenderType, ManifestPassenger } from './types.ts';

interface RawManifestItem {
  berthCode: string;
  name: string;
  age: number;
}

interface RawBusManifest {
  coachId: number;
  operatorName: string;
  lower: RawManifestItem[];
  upper: RawManifestItem[];
}

/**
 * Exact preloaded passenger manifests for Coach #1 through Coach #10.
 * Kept strictly separated by coachId — private to authorized operators only.
 */
const RAW_PRELOADED_MANIFESTS: RawBusManifest[] = [
  {
    coachId: 1,
    operatorName: 'Bhagyalaxmi Travels',
    lower: [
      { berthCode: 'L1', name: 'Govind Patil', age: 41 },
      { berthCode: 'L2', name: 'Jayashri Patil', age: 39 },
      { berthCode: 'L3', name: 'Mrunali Patil', age: 26 },
      { berthCode: 'L4', name: 'Harsh Jumle', age: 18 },
      { berthCode: 'L5', name: 'Shreyas Patil', age: 26 },
      { berthCode: 'L6', name: 'Revati Patil', age: 24 },
      { berthCode: 'L7', name: 'Sandhya Patil', age: 41 },
      { berthCode: 'L10', name: 'Sharad Patil', age: 45 },
      { berthCode: 'L11', name: 'Krishna Rajput', age: 14 },
      { berthCode: 'L14', name: 'Aryan Nair', age: 14 },
      { berthCode: 'L16', name: 'Ashwini Gaikwad', age: 42 },
      { berthCode: 'L17', name: 'Lalima Kanade', age: 43 },
    ],
    upper: [
      { berthCode: 'U1', name: 'Pavanajit Dhillon', age: 53 },
      { berthCode: 'U2', name: 'Laxmi Kumar', age: 56 },
      { berthCode: 'U3', name: 'Sohen Kambade', age: 14 },
      { berthCode: 'U6', name: 'Advait Venkatil', age: 14 },
      { berthCode: 'U7', name: 'Gaurav Badgujar', age: 14 },
      { berthCode: 'U8', name: 'Swarney Salgaonkar', age: 14 },
      { berthCode: 'U9', name: 'Pradnesh Dalvi', age: 14 },
      { berthCode: 'U10', name: 'Shubham Gajare', age: 14 },
      { berthCode: 'U11', name: 'Aaditya Shivde', age: 19 },
      { berthCode: 'U14', name: 'Parth Oza', age: 19 },
      { berthCode: 'U15', name: 'Rupam Patil', age: 19 },
      { berthCode: 'U16', name: 'Amukta Ramesh', age: 14 },
      { berthCode: 'U17', name: 'Anamika Shedge', age: 14 },
      { berthCode: 'U18', name: 'Anuja Tathe', age: 14 },
    ],
  },
  {
    coachId: 2,
    operatorName: 'Vanshraj Gold Line',
    lower: [
      { berthCode: 'L1', name: 'Sakshi Patil', age: 30 },
      { berthCode: 'L2', name: 'Mayur Patil', age: 35 },
      { berthCode: 'L3', name: 'Shreyas Poman', age: 14 },
      { berthCode: 'L6', name: 'Aarav Sable', age: 14 },
      { berthCode: 'L9', name: 'Maithali Rokade', age: 14 },
      { berthCode: 'L10', name: 'Rudvi Sonawane', age: 15 },
      { berthCode: 'L11', name: 'Gaurang Kadam', age: 14 },
      { berthCode: 'L13', name: 'Rajveer Jaiswal', age: 14 },
      { berthCode: 'L14', name: 'Swaraj Pawar', age: 14 },
      { berthCode: 'L15', name: 'Aagam Soni', age: 14 },
      { berthCode: 'L16', name: 'Rudra Chavan', age: 14 },
      { berthCode: 'L17', name: 'Shaurya Kadam', age: 13 },
    ],
    upper: [
      { berthCode: 'U4', name: 'Adityaraj', age: 14 },
      { berthCode: 'U5', name: 'Shlok Pawar', age: 14 },
      { berthCode: 'U7', name: 'Aditya Sutar', age: 14 },
      { berthCode: 'U8', name: 'Jay Patil', age: 14 },
      { berthCode: 'U9', name: 'Aditya Shakhapure', age: 14 },
      { berthCode: 'U11', name: 'Kartik Dhole', age: 14 },
      { berthCode: 'U12', name: 'Aayush Joshi', age: 14 },
      { berthCode: 'U13', name: 'Vihan Kulkarni', age: 14 },
      { berthCode: 'U14', name: 'Aarush Tarte', age: 14 },
      { berthCode: 'U16', name: 'Devansh Uhale', age: 14 },
      { berthCode: 'U18', name: 'Aman Attar', age: 14 },
    ],
  },
  {
    coachId: 3,
    operatorName: 'Ranish Travels',
    lower: [
      { berthCode: 'L1', name: 'Ranjana Chaudhari', age: 45 },
      { berthCode: 'L2', name: 'Sakshi Chaudhari', age: 24 },
      { berthCode: 'L4', name: 'Om Chaudhari', age: 29 },
      { berthCode: 'L5', name: 'Vinod Chaudhari', age: 54 },
      { berthCode: 'L6', name: 'Kishor Mahajan', age: 34 },
      { berthCode: 'L7', name: 'Akshay Mahajan', age: 34 },
      { berthCode: 'L8', name: 'Bhushan Mahajan', age: 32 },
      { berthCode: 'L9', name: 'Shubhangi Mahajan', age: 30 },
      { berthCode: 'L13', name: 'Pravin Mahajan', age: 68 },
      { berthCode: 'L14', name: 'Asha Mahajan', age: 45 },
    ],
    upper: [
      { berthCode: 'U1', name: 'Varsha Bhingre', age: 46 },
      { berthCode: 'U2', name: 'Vibha Shinde', age: 50 },
      { berthCode: 'U6', name: 'Pooja Chaudhari', age: 45 },
      { berthCode: 'U7', name: 'Kavita Kumar', age: 54 },
      { berthCode: 'U8', name: 'Sindhu Nair', age: 55 },
      { berthCode: 'U9', name: 'Ritivik Sawant', age: 14 },
      { berthCode: 'U10', name: 'Dipesh Borse', age: 14 },
      { berthCode: 'U12', name: 'Medha Bhakta', age: 78 },
      { berthCode: 'U13', name: 'Mahesh Cheche', age: 40 },
      { berthCode: 'U15', name: 'Shivratna Kadam', age: 14 },
      { berthCode: 'U16', name: 'Vedant Saalunke', age: 14 },
    ],
  },
  {
    coachId: 4,
    operatorName: 'Sangitam Travels',
    lower: [
      { berthCode: 'L1', name: 'Vedant Chavan', age: 19 },
      { berthCode: 'L5', name: 'Om Patil', age: 17 },
      { berthCode: 'L6', name: 'Shravani Patil', age: 14 },
      { berthCode: 'L7', name: 'Rajashri Patil', age: 36 },
      { berthCode: 'L8', name: 'Walmik Patil', age: 39 },
      { berthCode: 'L9', name: 'Ninad Kshrisagar', age: 14 },
      { berthCode: 'L10', name: 'Ayush Katigar', age: 14 },
      { berthCode: 'L11', name: 'Sharvil Hingane', age: 14 },
      { berthCode: 'L14', name: 'Kapish Bhole', age: 14 },
      { berthCode: 'L15', name: 'Viraj Kadam', age: 14 },
      { berthCode: 'L17', name: 'Megha Tungikar', age: 40 },
      { berthCode: 'L18', name: 'Rucha Tungikar', age: 14 },
    ],
    upper: [
      { berthCode: 'U1', name: 'Tushar Tungikar', age: 44 },
      { berthCode: 'U3', name: 'Vedant Tungikar', age: 16 },
      { berthCode: 'U5', name: 'Kirti Patil', age: 34 },
      { berthCode: 'U6', name: 'Swapna Thombare', age: 33 },
      { berthCode: 'U7', name: 'Piyush Vibhoote', age: 14 },
      { berthCode: 'U8', name: 'Daksh Kakanadu', age: 14 },
      { berthCode: 'U9', name: 'Shivendra Kalbhor', age: 14 },
      { berthCode: 'U10', name: 'Ritvik Meke', age: 14 },
      { berthCode: 'U12', name: 'Hardik Barbole', age: 14 },
      { berthCode: 'U13', name: 'Soham Sangpal', age: 14 },
      { berthCode: 'U14', name: 'Manav Badgujar', age: 14 },
      { berthCode: 'U15', name: 'Shlok Vani', age: 14 },
      { berthCode: 'U16', name: 'Om Phand', age: 14 },
      { berthCode: 'U17', name: 'Ashutosh Halgekar', age: 14 },
      { berthCode: 'U18', name: 'Shaurya Shinde', age: 14 },
    ],
  },
  {
    coachId: 5,
    operatorName: 'Shri Sairam Travels',
    lower: [
      { berthCode: 'L4', name: 'Rahul Chaudhari', age: 25 },
      { berthCode: 'L5', name: 'Vaishali', age: 37 },
      { berthCode: 'L8', name: 'Dipak Bhangale', age: 48 },
      { berthCode: 'L13', name: 'Bharat Baviskar', age: 44 },
      { berthCode: 'L17', name: 'Pravin Girase', age: 34 },
      { berthCode: 'L18', name: 'Sanjay Patil', age: 47 },
    ],
    upper: [
      { berthCode: 'U2', name: 'Dipak Patil', age: 41 },
      { berthCode: 'U3', name: 'Kishor Patil', age: 40 },
      { berthCode: 'U4', name: 'Sayali Patil', age: 27 },
      { berthCode: 'U8', name: 'Sheetal Patil', age: 46 },
      { berthCode: 'U11', name: 'Pravin Patil', age: 54 },
      { berthCode: 'U12', name: 'Anant Mahajan', age: 28 },
      { berthCode: 'U13', name: 'Aryan Nair', age: 14 },
      { berthCode: 'U14', name: 'Arjun Pol', age: 14 },
      { berthCode: 'U18', name: 'Soham Sangpal', age: 14 },
    ],
  },
  {
    coachId: 6,
    operatorName: 'Shree Vitthala Travels',
    lower: [
      { berthCode: 'L1', name: 'Umesh Patil', age: 36 },
      { berthCode: 'L5', name: 'Rupali Patil', age: 34 },
      { berthCode: 'L7', name: 'Pradyuman Patil', age: 19 },
      { berthCode: 'L8', name: 'Vansh Patil', age: 14 },
      { berthCode: 'L11', name: 'Suvarna Patil', age: 44 },
      { berthCode: 'L13', name: 'Dhruv Patil', age: 20 },
      { berthCode: 'L14', name: 'Govind Patil', age: 46 },
      { berthCode: 'L17', name: 'Neha Patil', age: 23 },
    ],
    upper: [
      { berthCode: 'U2', name: 'Vansh Patil', age: 14 },
      { berthCode: 'U3', name: 'Swara Jadhav', age: 15 },
      { berthCode: 'U6', name: 'Aarnav Jadhav', age: 14 },
      { berthCode: 'U7', name: 'Shrinath Bhogan', age: 14 },
      { berthCode: 'U10', name: 'Shrirang Vagh', age: 14 },
      { berthCode: 'U11', name: 'Ruchit Patil', age: 14 },
      { berthCode: 'U12', name: 'Srushti Madi', age: 14 },
      { berthCode: 'U13', name: 'Nikhil Patil', age: 19 },
      { berthCode: 'U17', name: 'Aaditya Thakur', age: 19 },
    ],
  },
  {
    coachId: 7,
    operatorName: 'Sangitam Travels (Late Night)',
    lower: [
      { berthCode: 'L1', name: 'Rohan Deshmukh', age: 21 },
      { berthCode: 'L2', name: 'Ananya Kulkarni', age: 24 },
      { berthCode: 'L3', name: 'Siddharth Joshi', age: 27 },
      { berthCode: 'L9', name: 'Priya Nair', age: 30 },
      { berthCode: 'L10', name: 'Karan Malhotra', age: 33 },
      { berthCode: 'L11', name: 'Sneha Iyer', age: 36 },
      { berthCode: 'L12', name: 'Vikramaditya Rao', age: 39 },
      { berthCode: 'L16', name: 'Pooja Chatterjee', age: 42 },
      { berthCode: 'L17', name: 'Nikhil Menon', age: 45 },
      { berthCode: 'L18', name: 'Divya Banerjee', age: 48 },
    ],
    upper: [
      { berthCode: 'U2', name: 'Aditya Sengupta', age: 23 },
      { berthCode: 'U3', name: 'Meera Krishnan', age: 26 },
      { berthCode: 'U7', name: 'Varun Kapoor', age: 29 },
      { berthCode: 'U8', name: 'Tanvi Hegde', age: 32 },
      { berthCode: 'U9', name: 'Raghavendra Bhat', age: 35 },
      { berthCode: 'U10', name: 'Shruti Mukherjee', age: 38 },
      { berthCode: 'U15', name: 'Aarav Verma', age: 41 },
      { berthCode: 'U16', name: 'Nandini Pillai', age: 44 },
      { berthCode: 'U18', name: 'Harshvardhan Tiwari', age: 47 },
    ],
  },
  {
    coachId: 8,
    operatorName: 'Asha Tours and Travels',
    lower: [
      { berthCode: 'L5', name: 'Ishaan Choudhury', age: 23 },
      { berthCode: 'L6', name: 'Kavita Subramanian', age: 28 },
      { berthCode: 'L7', name: 'Pranav Gokhale', age: 33 },
      { berthCode: 'L8', name: 'Ritu Agarwal', age: 38 },
      { berthCode: 'L10', name: 'Tarun Sekhon', age: 43 },
      { berthCode: 'L15', name: 'Bhavna Trivedi', age: 48 },
      { berthCode: 'L17', name: 'Manish Pandey', age: 24 },
      { berthCode: 'L18', name: 'Deepika Reddi', age: 29 },
    ],
    upper: [
      { berthCode: 'U1', name: 'Sandeep Gill', age: 34 },
      { berthCode: 'U2', name: 'Pallavi Das', age: 39 },
      { berthCode: 'U4', name: 'Chetan Sawant', age: 44 },
      { berthCode: 'U5', name: 'Aishwarya Bhosale', age: 49 },
      { berthCode: 'U9', name: 'Yashwant More', age: 25 },
      { berthCode: 'U14', name: 'Komal Shinde', age: 30 },
      { berthCode: 'U15', name: 'Sameer Sheikh', age: 35 },
      { berthCode: 'U17', name: 'Juhi Saxena', age: 40 },
      { berthCode: 'U18', name: 'Alok Mishra', age: 45 },
    ],
  },
  {
    coachId: 9,
    operatorName: 'Jogeshwari Travels',
    lower: [
      { berthCode: 'L1', name: 'Aabha Ajesh', age: 14 },
      { berthCode: 'L3', name: 'Abhinav Hoon', age: 19 },
      { berthCode: 'L4', name: 'Aaradhya Ware', age: 14 },
      { berthCode: 'L5', name: 'Avni Yadav', age: 14 },
      { berthCode: 'L7', name: 'Parineeti Dudhat', age: 14 },
      { berthCode: 'L8', name: 'Ishant Patil', age: 15 },
      { berthCode: 'L12', name: 'Shri Desale', age: 13 },
      { berthCode: 'L13', name: 'Kaushal Yadav', age: 15 },
      { berthCode: 'L14', name: 'Ayushi Salunke', age: 14 },
      { berthCode: 'L17', name: 'Ishwari Dixit', age: 14 },
    ],
    upper: [
      { berthCode: 'U1', name: 'Piyush Patil', age: 17 },
      { berthCode: 'U2', name: 'Om Patil', age: 14 },
      { berthCode: 'U3', name: 'Dev Patil', age: 12 },
      { berthCode: 'U6', name: 'Ajinkya Pawar', age: 29 },
      { berthCode: 'U7', name: 'Abhishek Sharma', age: 26 },
      { berthCode: 'U8', name: 'Kavya Gaikwad', age: 14 },
      { berthCode: 'U9', name: 'Vedashri Sangle', age: 14 },
      { berthCode: 'U10', name: 'Anamika Shedge', age: 14 },
      { berthCode: 'U11', name: 'Pratiksha Biradar', age: 14 },
      { berthCode: 'U12', name: 'Rudrani Joshi', age: 14 },
      { berthCode: 'U15', name: 'Sarvesha Kolte', age: 14 },
    ],
  },
  {
    coachId: 10,
    operatorName: 'Vanshraj Travels',
    lower: [
      { berthCode: 'L1', name: 'Shreeraj Nalawade', age: 14 },
      { berthCode: 'L3', name: 'Varad Mahajan', age: 14 },
      { berthCode: 'L4', name: 'Gargi Bhirud', age: 14 },
      { berthCode: 'L6', name: 'Nirali Rane', age: 14 },
      { berthCode: 'L8', name: 'Devansh Uhale', age: 14 },
      { berthCode: 'L11', name: 'Aarush Tarte', age: 14 },
      { berthCode: 'L12', name: 'Vedant Saalunke', age: 14 },
      { berthCode: 'L13', name: 'Atif Mulani', age: 14 },
      { berthCode: 'L17', name: 'Om Phand', age: 14 },
    ],
    upper: [
      { berthCode: 'U3', name: 'Sai Phand', age: 14 },
      { berthCode: 'U5', name: 'Saachi Maindargikar', age: 14 },
      { berthCode: 'U8', name: 'Sahi Maindargikar', age: 14 },
      { berthCode: 'U12', name: 'Mayank Poredi', age: 14 },
      { berthCode: 'U15', name: 'Soham Sangpal', age: 14 },
      { berthCode: 'U16', name: 'Aaradhya Sahane', age: 14 },
      { berthCode: 'U17', name: 'Janvi Dhere', age: 14 },
    ],
  },
];

export const PRELOADED_OPERATOR_NAMES: Record<number, string> = RAW_PRELOADED_MANIFESTS.reduce(
  (acc, item) => {
    acc[item.coachId] = item.operatorName;
    return acc;
  },
  {} as Record<number, string>
);

export function getPreloadedSoldBerths(coachId: number): Set<string> {
  const manifest = RAW_PRELOADED_MANIFESTS.find((m) => m.coachId === coachId);
  if (!manifest) return new Set();
  return new Set([
    ...manifest.lower.map((p) => p.berthCode),
    ...manifest.upper.map((p) => p.berthCode),
  ]);
}

export function buildInitialManifestMap(defaultDate: string): Record<number, ManifestPassenger[]> {
  const map: Record<number, ManifestPassenger[]> = {};
  for (let id = 1; id <= 70; id++) {
    map[id] = [];
  }

  for (const bus of RAW_PRELOADED_MANIFESTS) {
    const pushDeck = (items: RawManifestItem[], deck: DeckType) => {
      for (const p of items) {
        map[bus.coachId].push({
          id: `PRE-${bus.coachId}-${p.berthCode}`,
          coachId: bus.coachId,
          berthCode: p.berthCode,
          deck,
          passengerName: p.name,
          age: p.age,
          gender: 'Not specified',
          journeyDate: defaultDate,
          source: 'preloaded',
          attendance: 'pending',
        });
      }
    };
    pushDeck(bus.lower, 'lower');
    pushDeck(bus.upper, 'upper');
  }
  return map;
}

export function buildManifestPnr(coachId: number, berthCode: string): string {
  const paddedCoach = String(coachId).padStart(2, '0');
  return `MFT-C${paddedCoach}-${berthCode.toUpperCase()}`;
}

export function parseManifestPnr(
  pnr: string
): { coachId: number; berthCode: string } | null {
  const match = /^MFT-C(\d+)-([LU]\d{1,2})$/i.exec(pnr.trim());
  if (!match) return null;
  const coachId = Number(match[1]);
  if (!Number.isInteger(coachId) || coachId < 1) return null;
  return { coachId, berthCode: match[2].toUpperCase() };
}

function sortBerthCode(a: string, b: string): number {
  const aDeck = a[0] === 'L' ? 0 : 1;
  const bDeck = b[0] === 'L' ? 0 : 1;
  if (aDeck !== bDeck) return aDeck - bDeck;
  return parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10);
}

/**
 * Converts manifest passengers (preloaded + manual) into operator-only
 * BookingRecord entries so every passenger across Coach #1-#10 appears in
 * Bookings & PNRs without duplicating live website bookings.
 */
export function buildManifestBookingEntries(input: {
  coaches: CoachRecord[];
  manifests: Record<number, ManifestPassenger[]>;
  bookings: BookingRecord[];
}): BookingRecord[] {
  const { coaches, manifests, bookings } = input;
  const existingPnrs = new Set((bookings || []).map((b) => b.pnr.toUpperCase()));
  const coachById = new Map(coaches.map((c) => [c.id, c]));

  const coachIds = Object.keys(manifests || {})
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
    .sort((a, b) => a - b);

  const entries: BookingRecord[] = [];
  for (const coachId of coachIds) {
    const coach = coachById.get(coachId);
    if (!coach) continue;
    const rows = (manifests[coachId] || [])
      .slice()
      .sort((a, b) => sortBerthCode(a.berthCode, b.berthCode));
    const boarding = coach.boardingPoints?.[0];
    const dropping = coach.droppingPoints?.[coach.droppingPoints.length - 1];

    for (const m of rows) {
      if (m.pnr && existingPnrs.has(m.pnr.toUpperCase())) continue;
      if (m.source === 'booking' && m.pnr) continue;
      const berth = coach.berths.find((b) => b.code === m.berthCode);
      const fare = berth?.fare ?? coach.baseFare;
      const pnr = m.pnr || buildManifestPnr(coachId, m.berthCode);
      entries.push({
        id: m.id,
        pnr,
        coachId: coach.id,
        coachCode: coach.coachCode,
        operatorName: coach.operatorName,
        coachNumber: coach.coachNumber,
        busType: coach.busType,
        journeyDate: m.journeyDate,
        fromCity: coach.fromCity,
        toCity: coach.toCity,
        departureTime: coach.departureTime,
        arrivalTime: coach.arrivalTime,
        duration: coach.duration,
        boardingPoint: boarding?.name || coach.fromCity,
        boardingTime: boarding?.time || coach.departureTime,
        droppingPoint: dropping?.name || coach.toCity,
        droppingTime: dropping?.time || coach.arrivalTime,
        countryCode: '+91',
        mobile: m.mobile || '',
        email: '',
        stateOfResidence: 'Maharashtra',
        whatsappUpdates: false,
        passengers: [
          {
            berthCode: m.berthCode,
            fullName: m.passengerName,
            age: m.age,
            gender: (m.gender === 'Male' || m.gender === 'Female' || m.gender === 'Other'
              ? m.gender
              : 'Other') as GenderType,
            fare,
          },
        ],
        baseFare: fare,
        totalFare: fare,
        status: 'confirmed',
        recordSource: 'manifest',
        createdAt: `${m.journeyDate}T00:00:00.000Z`,
      });
    }
  }
  return entries;
}
