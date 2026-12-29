export type PartnerApplicationStatus = 'pending' | 'approved' | 'rejected';

export type PartnerBusLayout =
  | 'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)'
  | 'BharatBenz AC Sleeper (2+1)'
  | 'Scania Multi-Axle AC Sleeper (2+1)'
  | 'Non-AC Luxury Sleeper (2+1)';

export type PartnerIntegrationMode = 'dashboard' | 'gds_api' | 'hybrid';

export interface PartnerApplicationInput {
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
  integrationMode: PartnerIntegrationMode;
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
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const ALLOWED_PORTALS = new Set([
  'redBus',
  'MakeMyTrip',
  'Paytm',
  'AbhiBus',
  'Goibibo',
]);

export function sanitizePlainText(value: unknown, maxLen = 120): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, '');
  if (digits.length <= 4) return digits ? `XXXX${digits}` : '';
  return `${'X'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export function parseStopList(raw: string, fallbackCity: string, defaultTime: string): { name: string; landmark: string; time: string }[] {
  const lines = raw
    .split(/[\n,;]+/)
    .map((line) => sanitizePlainText(line, 80))
    .filter(Boolean)
    .slice(0, 8);

  if (lines.length === 0) {
    return [{ name: `${fallbackCity} Main Stand`, landmark: `${fallbackCity} City Center`, time: defaultTime }];
  }

  return lines.map((line) => {
    const match = line.match(/^(.*?)\s*@\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)$/i);
    if (match && match[1].trim()) {
      return {
        name: sanitizePlainText(match[1], 60),
        landmark: `${fallbackCity} boarding zone`,
        time: sanitizePlainText(match[2].toUpperCase(), 15),
      };
    }
    return {
      name: sanitizePlainText(line, 60),
      landmark: `${fallbackCity} boarding zone`,
      time: defaultTime,
    };
  });
}

export function isValidAttachmentDataUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  if (!raw) return true;
  // Strictly allow only safe image types or PDF; reject SVG/HTML/JS schemes
  if (!/^data:(image\/(jpeg|jpg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return false;
  }
  // ~1.5 MB raw binary ≈ 2.1M base64 chars
  return raw.length <= 2_200_000;
}

export function isValidLogoDataUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  if (!raw) return true;
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return false;
  }
  return raw.length <= 2_200_000;
}

export function isSafeHttpUrl(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizePortals(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (typeof item === 'string' && ALLOWED_PORTALS.has(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

export function validatePartnerApplication(input: Partial<PartnerApplicationInput>): ValidationResult {
  const errors: Record<string, string> = {};

  const operatorName = sanitizePlainText(input.operatorName, 80);
  if (operatorName.length < 3) errors.operatorName = 'Enter your travels or operator name (min 3 characters).';

  const contactPerson = sanitizePlainText(input.contactPerson, 80);
  if (contactPerson.length < 2) errors.contactPerson = 'Enter the primary contact person name.';

  const contactCity = sanitizePlainText(input.contactCity, 60);
  if (contactCity.length < 2) errors.contactCity = 'Enter your office or base city.';

  const mobileDigits = String(input.mobile ?? '').replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(mobileDigits)) {
    errors.mobile = 'Enter a valid 10-digit Indian mobile number.';
  }

  const email = sanitizePlainText(input.email, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid business email address.';
  }

  const fleetCount = Number(input.fleetCount ?? 1);
  if (!Number.isInteger(fleetCount) || fleetCount < 1 || fleetCount > 50) {
    errors.fleetCount = 'Fleet count must be a whole number between 1 and 50.';
  }

  const coachNumber = sanitizePlainText(input.coachNumber, 30).toUpperCase();
  if (!/^[A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{3,4}$/.test(coachNumber)) {
    errors.coachNumber = 'Enter a valid registration number (e.g. MH-12-VT-9671).';
  }

  const fromCity = sanitizePlainText(input.fromCity, 50);
  const toCity = sanitizePlainText(input.toCity, 50);
  if (fromCity.length < 2) errors.fromCity = 'Enter the origin city.';
  if (toCity.length < 2) errors.toCity = 'Enter the destination city.';
  if (fromCity && toCity && fromCity.toLowerCase() === toCity.toLowerCase()) {
    errors.toCity = 'Destination city must be different from origin city.';
  }

  const fare = Number(input.baseFare);
  if (!Number.isFinite(fare) || fare < 300 || fare > 25000) {
    errors.baseFare = 'Base sleeper fare must be between ₹300 and ₹25,000.';
  }

  const rtoPermitNumber = sanitizePlainText(input.rtoPermitNumber, 40);
  if (rtoPermitNumber.length < 5) {
    errors.rtoPermitNumber = 'Provide your RTO / All-India Tourist Permit number.';
  }

  const gst = sanitizePlainText(input.gstNumber, 20).toUpperCase();
  if (gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}$/.test(gst)) {
    errors.gstNumber = 'GSTIN must be 15 valid alphanumeric characters (or leave blank).';
  }

  const pan = sanitizePlainText(input.panNumber, 15).toUpperCase();
  if (pan && !/^[A-Z]{5}\d{4}[A-Z]{1}$/.test(pan)) {
    errors.panNumber = 'PAN must follow the format ABCDE1234F (or leave blank).';
  }

  const holder = sanitizePlainText(input.bankAccountHolder, 80);
  if (holder.length < 2) errors.bankAccountHolder = 'Enter the settlement bank account holder name.';

  const accDigits = String(input.bankAccountNumber ?? '').replace(/\D/g, '');
  if (accDigits.length < 9 || accDigits.length > 18) {
    errors.bankAccountNumber = 'Bank account number must be 9 to 18 digits.';
  }

  const ifsc = sanitizePlainText(input.bankIfsc, 15).toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
    errors.bankIfsc = 'Enter a valid 11-character IFSC code (e.g. HDFC0001234).';
  }

  const apiBaseUrl = sanitizePlainText(input.apiBaseUrl, 200);
  if (input.integrationMode === 'gds_api' && !apiBaseUrl) {
    errors.apiBaseUrl = 'Enter your GDS/API endpoint URL when choosing API sync mode.';
  } else if (apiBaseUrl && !isSafeHttpUrl(apiBaseUrl)) {
    errors.apiBaseUrl = 'API URL must start with https:// or http://.';
  }

  if (input.logoDataUrl && !isValidLogoDataUrl(input.logoDataUrl)) {
    errors.logoDataUrl = 'Logo must be a JPG, PNG, or WEBP image under 1.5 MB.';
  }
  if (input.layoutDocDataUrl && !isValidAttachmentDataUrl(input.layoutDocDataUrl)) {
    errors.layoutDocDataUrl = 'Berth layout file must be a JPG, PNG, WEBP, or PDF under 1.5 MB.';
  }
  if (input.fareChartDataUrl && !isValidAttachmentDataUrl(input.fareChartDataUrl)) {
    errors.fareChartDataUrl = 'Fare chart file must be a JPG, PNG, WEBP, or PDF under 1.5 MB.';
  }
  if (input.kycDocDataUrl && !isValidAttachmentDataUrl(input.kycDocDataUrl)) {
    errors.kycDocDataUrl = 'KYC / bank file must be a JPG, PNG, WEBP, or PDF under 1.5 MB.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function buildCancellationSlabsFromPolicy(policy: string): { window: string; refund: string; deduction: string }[] {
  const lower = policy.toLowerCase();
  if (lower.includes('strict')) {
    return [
      { window: 'More than 24 hrs before departure', refund: '80% Refund', deduction: '20% Fee' },
      { window: '12 to 24 hrs before departure', refund: '50% Refund', deduction: '50% Fee' },
      { window: 'Less than 12 hrs before departure', refund: '0% Refund', deduction: '100% Fee' },
    ];
  }
  if (lower.includes('flexible')) {
    return [
      { window: 'More than 12 hrs before departure', refund: '95% Refund', deduction: '5% Fee' },
      { window: '4 to 12 hrs before departure', refund: '75% Refund', deduction: '25% Fee' },
      { window: 'Less than 4 hrs before departure', refund: '25% Refund', deduction: '75% Fee' },
    ];
  }
  return [
    { window: 'More than 24 hrs before departure', refund: '90% Refund', deduction: '10% Fee' },
    { window: '6 to 24 hrs before departure', refund: '60% Refund', deduction: '40% Fee' },
    { window: 'Less than 6 hrs before departure', refund: '0% Refund', deduction: '100% Fee' },
  ];
}
