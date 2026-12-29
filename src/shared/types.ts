export type DeckType = 'lower' | 'upper';
export type BerthType = 'single' | 'double';
export type BerthStatus = 'available' | 'sold';
export type GenderType = 'Male' | 'Female' | 'Other';
export type AttendanceStatus = 'present' | 'absent' | 'pending';
export type ActiveView = 'home' | 'catalog' | 'booking' | 'ticket' | 'history' | 'database' | 'partner';
export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'boarding';

export interface Berth {
  code: string; // L1-L18 or U1-U18
  deck: DeckType;
  berthType: BerthType;
  row: number; // 0..5 (6 rows per deck)
  col: number; // 0 = single window, 1 = aisle double, 2 = window double
  fare: number;
  status: BerthStatus;
}

export interface PointStop {
  id: string;
  name: string;
  landmark: string;
  time: string;
}

export interface CoachReview {
  id: string;
  author: string;
  rating: number;
  date: string;
  comment: string;
  route: string;
}

export interface CoachRecord {
  id: number; // 1..70+
  coachCode: string; // e.g. "Coach #1"
  operatorName: string;
  coachNumber: string; // e.g. "MH-12-VT-9601"
  busType: string;
  fromCity: string;
  toCity: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  baseFare: number;
  rating: number;
  reviewCount: number;
  amenities: string[];
  restStop: {
    name: string;
    location: string;
    time: string;
    duration: string;
  };
  boardingPoints: PointStop[];
  droppingPoints: PointStop[];
  routeStops: string[];
  highlights: string[];
  policies: { emoji: string; title: string; detail: string }[];
  cancellationSlabs: { window: string; refund: string; deduction: string }[];
  reviews: CoachReview[];
  coachImages: string[];
  cabinImages: string[];
  berths: Berth[];
  availableCount?: number;
  soldCount?: number;
}

export interface PassengerEntry {
  berthCode: string;
  fullName: string;
  age: number;
  gender: GenderType;
  fare: number;
}

export interface BookingRecord {
  id: string;
  pnr: string;
  coachId: number;
  coachCode: string;
  operatorName: string;
  coachNumber: string;
  busType: string;
  journeyDate: string;
  fromCity: string;
  toCity: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  boardingPoint: string;
  boardingTime: string;
  droppingPoint: string;
  droppingTime: string;
  countryCode: string;
  mobile: string;
  email: string;
  stateOfResidence: string;
  whatsappUpdates: boolean;
  passengers: PassengerEntry[];
  baseFare?: number;
  discountAmount?: number;
  couponCode?: string;
  addonTotal?: number;
  freeCancellation?: boolean;
  tripAssurance?: boolean;
  paymentMethod?: PaymentMethod;
  passengerUid?: string;
  totalFare: number;
  status: 'confirmed' | 'cancelled';
  recordSource?: 'booking' | 'manifest';
  createdAt: string;
}

export interface PassengerProfile {
  uid: string;
  fullName: string;
  mobile: string;
  email: string;
  authProvider: 'google' | 'mobile';
  createdAt: string;
  updatedAt?: string;
}

export interface ManifestPassenger {
  id: string;
  coachId: number;
  berthCode: string;
  deck: DeckType;
  passengerName: string;
  age: number;
  gender: string;
  mobile?: string;
  pnr?: string;
  journeyDate: string;
  source: 'preloaded' | 'booking' | 'manual';
  attendance: AttendanceStatus;
}

export interface LoyaltyRecord {
  mobile: string;
  entryKey?: string;
  passengerName: string;
  coachId?: number;
  operatorName?: string;
  berthCode?: string;
  pnr?: string;
  age?: number;
  gender?: string;
  attendance?: AttendanceStatus;
  source?: 'preloaded' | 'booking' | 'manual';
  offerStatus?: string;
  paidTrips: number;
  freeTripsEarned: number;
  lastTripDate: string;
  notes?: string;
}

export interface AuthStatus {
  siteLocked: boolean;
  siteConfigured: boolean;
  siteEnvOverride?: boolean;
  operatorConfigured: boolean;
  operatorPinConfigured?: boolean;
  operatorEnvOverride?: boolean;
  operatorAuthenticated: boolean;
  operatorEmail?: string;
  siteAuthenticated: boolean;
}

export interface FleetMedia {
  heroBanner: string;
  defaultHeroBanner: string;
  appLogo?: string;
}

export interface WhatsAppNotificationResult {
  requested: boolean;
  sent: boolean;
  senderNumber: string;
  recipient: string;
  mode: 'cloud_api' | 'manual_link' | 'disabled';
  error?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface PartnerApplicationRecord {
  id: string;
  referenceId: string;
  status: 'pending' | 'approved' | 'rejected';
  operatorName: string;
  contactPerson: string;
  contactCity: string;
  mobile: string;
  email: string;
  fleetCount: number;
  coachNumber: string;
  additionalCoachNumbers?: string;
  acType: 'AC Sleeper' | 'Non-AC Sleeper';
  busType: string;
  fromCity: string;
  toCity: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  baseFare: number;
  fareChartNotes?: string;
  boardingPointsText: string;
  droppingPointsText: string;
  rtoPermitNumber: string;
  gstNumber?: string;
  panNumber?: string;
  cancellationPolicy: string;
  bankAccountHolder: string;
  bankAccountMasked: string;
  bankIfsc: string;
  integrationMode: 'dashboard' | 'gds_api' | 'hybrid';
  apiBaseUrl?: string;
  portalListings: string[];
  logoDataUrl?: string;
  logoFileName?: string;
  layoutDocDataUrl?: string;
  layoutDocName?: string;
  fareChartDataUrl?: string;
  fareChartDocName?: string;
  kycDocDataUrl?: string;
  kycDocName?: string;
  notes?: string;
  reviewNote?: string;
  listedCoachId?: number;
  listedCoachCode?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface PartnerApplicationPublicSummary {
  referenceId: string;
  status: 'pending' | 'approved' | 'rejected';
  operatorName: string;
  contactCity: string;
  fleetCount: number;
  acType: 'AC Sleeper' | 'Non-AC Sleeper';
  coachNumber: string;
  busType: string;
  fromCity: string;
  toCity: string;
  baseFare: number;
  integrationMode: 'dashboard' | 'gds_api' | 'hybrid';
  portalListings: string[];
  attachmentNames: string[];
  reviewNote?: string;
  listedCoachCode?: string;
  createdAt: string;
  reviewedAt?: string;
}

