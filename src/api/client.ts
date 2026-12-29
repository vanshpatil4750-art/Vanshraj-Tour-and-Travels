import type {
  AttendanceStatus,
  AuthStatus,
  BookingRecord,
  CoachRecord,
  FleetMedia,
  LoyaltyRecord,
  ManifestPassenger,
  PartnerApplicationPublicSummary,
  PartnerApplicationRecord,
  PassengerProfile,
  PaymentMethod,
  WhatsAppNotificationResult,
} from '../shared/types';

// Keep auth tokens strictly in JS/React memory (never localStorage/sessionStorage)
let operatorToken: string | null = null;
let siteToken: string | null = null;
let passengerToken: string | null = null;
let partnerReviewerToken: string | null = null;

export function setOperatorToken(token: string | null) {
  operatorToken = token;
  if (!token) partnerReviewerToken = null;
}

export function getOperatorToken(): string | null {
  return operatorToken;
}

export function setSiteToken(token: string | null) {
  siteToken = token;
}

export function getSiteToken(): string | null {
  return siteToken;
}

export function setPassengerToken(token: string | null) {
  passengerToken = token;
}

export function getPassengerToken(): string | null {
  return passengerToken;
}

export function setPartnerReviewerToken(token: string | null) {
  partnerReviewerToken = token;
}

export function getPartnerReviewerToken(): string | null {
  return partnerReviewerToken;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  authScope: 'operator' | 'passenger' | 'none' = 'operator'
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authScope === 'operator' && operatorToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${operatorToken}`;
  } else if (authScope === 'passenger' && passengerToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${passengerToken}`;
  }
  if (siteToken) headers['X-Site-Token'] = siteToken;
  if (authScope === 'operator' && partnerReviewerToken) {
    headers['X-Partner-Token'] = partnerReviewerToken;
  }

  const fullUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const res = await fetch(fullUrl, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Request failed (${res.status})`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => apiFetch<AuthStatus>('/api/auth/status'),
  setupOperator: (password: string) =>
    apiFetch<{ token: string; status: AuthStatus }>('/api/auth/operator/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  loginOperator: (password: string) =>
    apiFetch<{ token: string }>('/api/auth/operator/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  setupOperatorPin: (pin: string) =>
    apiFetch<{ token: string }>('/api/auth/operator/pin/setup', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  loginOperatorWithPin: (pin: string) =>
    apiFetch<{ token: string }>('/api/auth/operator/pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  logoutOperator: () =>
    apiFetch<{ ok: boolean }>('/api/auth/operator/logout', {
      method: 'POST',
    }),
  setupSite: (password: string) =>
    apiFetch<{ token: string; siteLocked: boolean }>('/api/auth/site/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  unlockSite: (password: string) =>
    apiFetch<{ token: string }>('/api/auth/site/unlock', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  toggleSiteLock: (enabled: boolean) =>
    apiFetch<{ siteLocked: boolean }>('/api/auth/site/toggle', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),

  getMedia: () => apiFetch<FleetMedia>('/api/media'),
  updateBanner: (imageUrl: string | null) =>
    apiFetch<{ heroBanner: string }>('/api/media/banner', {
      method: 'POST',
      body: JSON.stringify({ imageUrl }),
    }),
  updateLogo: (imageUrl: string | null) =>
    apiFetch<{ appLogo: string }>('/api/media/logo', {
      method: 'POST',
      body: JSON.stringify({ imageUrl }),
    }),

  getCoaches: (params?: { from?: string; to?: string; q?: string; sort?: string; scope?: string }) => {
    const sp = new URLSearchParams();
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    if (params?.q) sp.set('q', params.q);
    if (params?.sort) sp.set('sort', params.sort);
    if (params?.scope) sp.set('scope', params.scope);
    const qs = sp.toString();
    return apiFetch<{ coaches: CoachRecord[]; totalFleet: number }>(`/api/coaches${qs ? `?${qs}` : ''}`);
  },
  getCoach: (id: number) => apiFetch<{ coach: CoachRecord }>(`/api/coaches/${id}`),
  uploadCoachImage: (id: number, type: 'coach' | 'cabin', imageUrl: string) =>
    apiFetch<{ coach: CoachRecord }>(`/api/coaches/${id}/images`, {
      method: 'POST',
      body: JSON.stringify({ type, imageUrl }),
    }),
  deleteCoachImage: (id: number, type: 'coach' | 'cabin', index: number) =>
    apiFetch<{ coach: CoachRecord }>(`/api/coaches/${id}/images`, {
      method: 'DELETE',
      body: JSON.stringify({ type, index }),
    }),

  createBooking: (payload: {
    coachId: number;
    journeyDate: string;
    boardingPoint: string;
    boardingTime: string;
    droppingPoint: string;
    droppingTime: string;
    countryCode: string;
    mobile: string;
    email: string;
    stateOfResidence: string;
    whatsappUpdates: boolean;
    couponCode?: string;
    freeCancellation?: boolean;
    tripAssurance?: boolean;
    paymentMethod?: PaymentMethod;
    passengers: { berthCode: string; fullName: string; age: number; gender: string }[];
  }) =>
    apiFetch<{
      booking: BookingRecord;
      coach: CoachRecord;
      whatsappNotification?: WhatsAppNotificationResult;
      emailNotification?: {
        requested: boolean;
        sent: boolean;
        mode: 'gmail_sent' | 'not_configured' | 'failed';
        recipient: string;
      };
    }>(
      '/api/bookings',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'passenger'
    ),

  getBookingByPnr: (pnr: string) =>
    apiFetch<{ booking: BookingRecord }>(`/api/bookings/pnr/${encodeURIComponent(pnr)}`, {}, 'none'),

  // Passenger account & ticket history routes
  signupPassenger: (payload: {
    fullName: string;
    mobile: string;
    email?: string;
    pin: string;
  }) =>
    apiFetch<{ token: string; passenger: PassengerProfile }>(
      '/api/passenger/signup',
      { method: 'POST', body: JSON.stringify(payload) },
      'none'
    ),

  loginPassenger: (payload: { mobile: string; pin: string }) =>
    apiFetch<{ token: string; passenger: PassengerProfile }>(
      '/api/passenger/login',
      { method: 'POST', body: JSON.stringify(payload) },
      'none'
    ),

  getPassengerMe: () =>
    apiFetch<{ passenger: PassengerProfile }>('/api/passenger/me', {}, 'passenger'),

  updatePassengerProfile: (payload: { fullName?: string; mobile?: string }) =>
    apiFetch<{ passenger: PassengerProfile }>(
      '/api/passenger/profile',
      { method: 'PATCH', body: JSON.stringify(payload) },
      'passenger'
    ),

  logoutPassenger: () =>
    apiFetch<{ ok: boolean }>('/api/passenger/logout', { method: 'POST' }, 'passenger'),

  getPassengerTickets: () =>
    apiFetch<{ tickets: BookingRecord[] }>('/api/passenger/tickets', {}, 'passenger'),

  cancelPassengerTicket: (pnr: string) =>
    apiFetch<{ booking: BookingRecord }>(
      `/api/passenger/tickets/${encodeURIComponent(pnr)}/cancel`,
      { method: 'POST' },
      'passenger'
    ),

  // Operator-only routes
  getOperatorOverview: () =>
    apiFetch<{
      coaches: CoachRecord[];
      bookings: BookingRecord[];
      loyalty: LoyaltyRecord[];
      manifestCounts: Record<number, number>;
      pendingPartnerCount?: number;
      siteLockEnabled: boolean;
    }>('/api/operator/overview'),

  // Partner Operator Onboarding routes
  submitPartnerApplication: (payload: {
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
    bankAccountNumber: string;
    bankIfsc: string;
    integrationMode: 'dashboard' | 'gds_api' | 'hybrid';
    apiBaseUrl?: string;
    portalListings?: string[];
    logoDataUrl?: string;
    logoFileName?: string;
    layoutDocDataUrl?: string;
    layoutDocName?: string;
    fareChartDataUrl?: string;
    fareChartDocName?: string;
    kycDocDataUrl?: string;
    kycDocName?: string;
    notes?: string;
  }) =>
    apiFetch<{ application: PartnerApplicationPublicSummary }>('/api/partner-applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPartnerApplicationStatus: (referenceId: string) =>
    apiFetch<{ application: PartnerApplicationPublicSummary }>(
      `/api/partner-applications/status/${encodeURIComponent(referenceId)}`
    ),

  getPartnerAuthStatus: () =>
    apiFetch<{ configured: boolean; authenticated: boolean; envManaged: boolean; email?: string }>(
      '/api/operator/partner-auth/status'
    ),

  setupPartnerAuth: (email: string, pin: string) =>
    apiFetch<{ token: string; email: string }>('/api/operator/partner-auth/setup', {
      method: 'POST',
      body: JSON.stringify({ email, pin }),
    }),

  unlockPartnerAuth: (email: string, pin: string) =>
    apiFetch<{ token: string; email: string }>('/api/operator/partner-auth/unlock', {
      method: 'POST',
      body: JSON.stringify({ email, pin }),
    }),

  lockPartnerAuth: () =>
    apiFetch<{ ok: boolean }>('/api/operator/partner-auth/lock', {
      method: 'POST',
    }),

  getPartnerApplications: () =>
    apiFetch<{ applications: PartnerApplicationRecord[] }>('/api/operator/partner-applications'),

  approvePartnerApplication: (id: string, reviewNote?: string) =>
    apiFetch<{ application: PartnerApplicationRecord; coach: CoachRecord }>(
      `/api/operator/partner-applications/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({ reviewNote }) }
    ),

  rejectPartnerApplication: (id: string, reviewNote?: string) =>
    apiFetch<{ application: PartnerApplicationRecord }>(
      `/api/operator/partner-applications/${encodeURIComponent(id)}/reject`,
      { method: 'POST', body: JSON.stringify({ reviewNote }) }
    ),

  getManifest: (coachId: number) =>
    apiFetch<{ coach: CoachRecord; passengers: ManifestPassenger[] }>(
      `/api/operator/manifests/${coachId}`
    ),
  saveManifestPassenger: (
    coachId: number,
    payload: {
      berthCode: string;
      passengerName: string;
      age: number;
      gender: string;
      mobile?: string;
      journeyDate: string;
    }
  ) =>
    apiFetch<{ passenger: ManifestPassenger; coach: CoachRecord }>(
      `/api/operator/manifests/${coachId}`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  updateAttendance: (coachId: number, entryId: string, attendance: AttendanceStatus) =>
    apiFetch<{ passenger: ManifestPassenger }>(
      `/api/operator/manifests/${coachId}/${encodeURIComponent(entryId)}/attendance`,
      { method: 'PATCH', body: JSON.stringify({ attendance }) }
    ),
  removeManifestPassenger: (coachId: number, entryId: string) =>
    apiFetch<{ coach: CoachRecord }>(
      `/api/operator/manifests/${coachId}/${encodeURIComponent(entryId)}`,
      { method: 'DELETE' }
    ),

  updateCoachBerths: (
    coachId: number,
    updates: { code: string; fare?: number; status?: 'available' | 'sold' }[]
  ) =>
    apiFetch<{ coach: CoachRecord }>(`/api/operator/coaches/${coachId}/berths`, {
      method: 'PATCH',
      body: JSON.stringify({ updates }),
    }),
  createCoach: (payload: {
    operatorName: string;
    coachNumber: string;
    busType: string;
    fromCity: string;
    toCity: string;
    departureTime: string;
    arrivalTime: string;
    duration: string;
    baseFare: number;
  }) =>
    apiFetch<{ coach: CoachRecord }>('/api/operator/coaches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCoach: (id: number, payload: Partial<CoachRecord>) =>
    apiFetch<{ coach: CoachRecord }>(`/api/operator/coaches/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  cancelBooking: (pnr: string) =>
    apiFetch<{ booking: BookingRecord }>(`/api/operator/bookings/${encodeURIComponent(pnr)}/cancel`, {
      method: 'POST',
    }),
  deleteBooking: (pnr: string) =>
    apiFetch<{ ok: boolean; pnr: string }>(`/api/operator/bookings/${encodeURIComponent(pnr)}`, {
      method: 'DELETE',
    }),
  saveLoyalty: (payload: {
    mobile?: string;
    entryKey?: string;
    berthCode?: string;
    passengerName: string;
    paidTrips: number;
    notes?: string;
  }) =>
    apiFetch<{ loyalty: LoyaltyRecord[] }>('/api/operator/loyalty', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadBackup: async () => {
    const res = await fetch(`${API_BASE}/api/operator/backup`, {
      headers: operatorToken ? { Authorization: `Bearer ${operatorToken}` } : {},
    });
    if (!res.ok) throw new Error('Unable to download backup. Please unlock Database Lock.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vanshraj-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },
  resetDemo: () =>
    apiFetch<{ ok: boolean }>('/api/operator/reset', {
      method: 'POST',
    }),
};
