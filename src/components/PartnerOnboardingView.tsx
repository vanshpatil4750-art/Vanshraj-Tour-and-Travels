import { useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Bus,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  Globe,
  Image as ImageIcon,
  Landmark,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Webhook,
} from 'lucide-react';
import { api } from '../api/client';
import {
  validatePartnerApplication,
  type PartnerBusLayout,
  type PartnerIntegrationMode,
} from '../shared/partnerValidation';
import type { PartnerApplicationPublicSummary } from '../shared/types';
import {
  VANSHRAJ_WHATSAPP_DISPLAY,
  VANSHRAJ_WHATSAPP_NUMBER,
  formatINR,
  formatReadableDate,
} from '../utils/formatters';

interface PartnerOnboardingViewProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
  onBrowseBuses: () => void;
}

const BUS_LAYOUT_OPTIONS: PartnerBusLayout[] = [
  'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)',
  'BharatBenz AC Sleeper (2+1)',
  'Scania Multi-Axle AC Sleeper (2+1)',
  'Non-AC Luxury Sleeper (2+1)',
];

const PORTAL_OPTIONS = ['redBus', 'MakeMyTrip', 'Paytm', 'AbhiBus', 'Goibibo'] as const;

type AttachmentKey = 'logo' | 'layout' | 'fareChart' | 'kyc';

const INITIAL_FORM = {
  operatorName: '',
  contactPerson: '',
  contactCity: 'Pune',
  mobile: '',
  email: '',
  fleetCount: '1',
  coachNumber: '',
  additionalCoachNumbers: '',
  acType: 'AC Sleeper' as 'AC Sleeper' | 'Non-AC Sleeper',
  busType: BUS_LAYOUT_OPTIONS[0] as string,
  fromCity: 'Pune',
  toCity: 'Jalgaon',
  departureTime: '09:30 PM',
  arrivalTime: '06:00 AM',
  duration: '8h 30m',
  baseFare: '1150',
  fareChartNotes: 'Lower Single ₹1,420 · Lower Double ₹1,270 · Upper Single ₹1,300 · Upper Double ₹1,150',
  boardingPointsText: 'Swargate @ 09:30 PM, Viman Nagar @ 10:00 PM',
  droppingPointsText: 'Jalgaon Bus Stand @ 06:00 AM',
  rtoPermitNumber: '',
  gstNumber: '',
  panNumber: '',
  cancellationPolicy: 'Standard',
  bankAccountHolder: '',
  bankAccountNumber: '',
  bankIfsc: '',
  integrationMode: 'dashboard' as PartnerIntegrationMode,
  apiBaseUrl: '',
  portalListings: ['redBus'] as string[],
  logoDataUrl: '',
  logoFileName: '',
  layoutDocDataUrl: '',
  layoutDocName: '',
  fareChartDataUrl: '',
  fareChartDocName: '',
  kycDocDataUrl: '',
  kycDocName: '',
  notes: '',
};

const API_ENDPOINTS = [
  { method: 'GET', path: '/api/coaches?from=Pune&to=Jalgaon', purpose: 'Live sleeper bus search & seat counts' },
  { method: 'GET', path: '/api/coaches/:id', purpose: 'Full 2+1 berth map, fares, stops & slabs' },
  { method: 'POST', path: '/api/bookings', purpose: 'Atomic berth hold, confirm booking & PNR issue' },
  { method: 'GET', path: '/api/bookings/pnr/:pnr', purpose: 'E-Ticket verification & live tracking lookup' },
];

function readAttachmentFile(file: File, allowPdf: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowed = allowPdf
      ? ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
      : ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(
        new Error(
          allowPdf
            ? 'Please upload a JPG, PNG, WEBP image or PDF file.'
            : 'Please upload a JPG, PNG, or WEBP logo image.'
        )
      );
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      reject(new Error('File size must be under 1.5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function buildPartnerSummaryText(app: PartnerApplicationPublicSummary): string {
  const modeLabel =
    app.integrationMode === 'gds_api'
      ? 'Existing Ticketing API'
      : app.integrationMode === 'hybrid'
        ? 'Operator Portal & Existing Ticketing API'
        : 'Operator Portal';

  const attached =
    app.attachmentNames.length > 0
      ? app.attachmentNames.join(', ')
      : 'logo, sleeper berth layout, fare chart, and KYC/bank details (to follow)';

  return [
    `Partner Onboarding Application (${app.referenceId})`,
    `• Operator Name: ${app.operatorName}`,
    `• City: ${app.contactCity}`,
    `• Fleet: ${app.fleetCount} bus(es) · ${app.coachNumber} · ${app.acType}`,
    `• Key Route: ${app.fromCity} to ${app.toCity} (Base fare ${formatINR(app.baseFare)})`,
    `• Inventory Mode: ${modeLabel}`,
    `Attached: ${attached}. Please share the partner login or API onboarding steps.`,
  ].join('\n');
}

export function PartnerOnboardingView({ onNotify, onBrowseBuses }: PartnerOnboardingViewProps) {
  const formRef = useRef<HTMLDivElement | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<PartnerApplicationPublicSummary | null>(null);

  const [lookupRef, setLookupRef] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<PartnerApplicationPublicSummary | null>(null);
  const [lookupError, setLookupError] = useState('');

  const [copiedKey, setCopiedKey] = useState('');

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
      onNotify('info', 'Copied to clipboard');
    } catch {
      onNotify('error', 'Could not copy text');
    }
  };

  const togglePortal = (portal: string) => {
    setForm((prev) => ({
      ...prev,
      portalListings: prev.portalListings.includes(portal)
        ? prev.portalListings.filter((p) => p !== portal)
        : [...prev.portalListings, portal],
    }));
  };

  const handleFileChange = async (key: AttachmentKey, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readAttachmentFile(file, key !== 'logo');
      if (key === 'logo') {
        setForm((prev) => ({ ...prev, logoDataUrl: dataUrl, logoFileName: file.name }));
      } else if (key === 'layout') {
        setForm((prev) => ({ ...prev, layoutDocDataUrl: dataUrl, layoutDocName: file.name }));
      } else if (key === 'fareChart') {
        setForm((prev) => ({ ...prev, fareChartDataUrl: dataUrl, fareChartDocName: file.name }));
      } else {
        setForm((prev) => ({ ...prev, kycDocDataUrl: dataUrl, kycDocName: file.name }));
      }
      onNotify('success', 'Attachment added', file.name);
    } catch (err) {
      onNotify('error', 'Upload rejected', err instanceof Error ? err.message : undefined);
    }
  };

  const clearAttachment = (key: AttachmentKey) => {
    if (key === 'logo') {
      setForm((prev) => ({ ...prev, logoDataUrl: '', logoFileName: '' }));
    } else if (key === 'layout') {
      setForm((prev) => ({ ...prev, layoutDocDataUrl: '', layoutDocName: '' }));
    } else if (key === 'fareChart') {
      setForm((prev) => ({ ...prev, fareChartDataUrl: '', fareChartDocName: '' }));
    } else {
      setForm((prev) => ({ ...prev, kycDocDataUrl: '', kycDocName: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericFare = Number(form.baseFare);
    const numericFleet = Number(form.fleetCount);
    const validation = validatePartnerApplication({
      ...form,
      baseFare: numericFare,
      fleetCount: numericFleet,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      onNotify('error', 'Please review the highlighted fields', Object.values(validation.errors)[0]);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await api.submitPartnerApplication({
        ...form,
        baseFare: numericFare,
        fleetCount: numericFleet,
      });
      setSubmittedApp(res.application);
      setLookupRef(res.application.referenceId);
      setLookupResult(res.application);
      setLookupError('');
      onNotify(
        'success',
        'Partner application submitted',
        `Reference ${res.application.referenceId} is now pending review.`
      );
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      onNotify('error', 'Submission failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = lookupRef.trim().toUpperCase();
    if (!ref) {
      setLookupError('Enter your application reference ID (e.g. VTP-ABC123).');
      return;
    }
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await api.getPartnerApplicationStatus(ref);
      setLookupResult(res.application);
    } catch (err) {
      setLookupResult(null);
      setLookupError(err instanceof Error ? err.message : 'Application not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  const statusText: Record<PartnerApplicationPublicSummary['status'], { label: string; tone: string }> = {
    pending: { label: 'Pending Operator Review', tone: 'text-amber-700' },
    approved: { label: 'Approved & Listed Live', tone: 'text-emerald-700' },
    rejected: { label: 'Action Required', tone: 'text-red-700' },
  };

  const inputClass = (field: string) =>
    `w-full h-11 px-3.5 rounded-xl border text-sm bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-[#071426]/15 ${
      errors[field] ? 'border-red-500 bg-red-50/30' : 'border-slate-300 focus:border-[#071426]'
    }`;

  const attachmentSlots: {
    key: AttachmentKey;
    label: string;
    hint: string;
    accept: string;
    dataUrl: string;
    fileName: string;
    isLogo?: boolean;
  }[] = [
    {
      key: 'logo',
      label: 'Operator Logo',
      hint: 'JPG, PNG, or WEBP (max 1.5 MB)',
      accept: 'image/png,image/jpeg,image/webp',
      dataUrl: form.logoDataUrl,
      fileName: form.logoFileName,
      isLogo: true,
    },
    {
      key: 'layout',
      label: 'Sleeper Berth Layout',
      hint: 'Image or PDF (max 1.5 MB)',
      accept: 'image/png,image/jpeg,image/webp,application/pdf',
      dataUrl: form.layoutDocDataUrl,
      fileName: form.layoutDocName,
    },
    {
      key: 'fareChart',
      label: 'Fare Chart',
      hint: 'Image or PDF (max 1.5 MB)',
      accept: 'image/png,image/jpeg,image/webp,application/pdf',
      dataUrl: form.fareChartDataUrl,
      fileName: form.fareChartDocName,
    },
    {
      key: 'kyc',
      label: 'KYC / Bank Details Proof',
      hint: 'Permit, GST, cancelled cheque or PDF',
      accept: 'image/png,image/jpeg,image/webp,application/pdf',
      dataUrl: form.kycDocDataUrl,
      fileName: form.kycDocName,
    },
  ];

  return (
    <div className="animate-vtt-in">
      {/* Hero Banner */}
      <section className="vtt-navy-gold-bg text-white border-b-2 border-[#d4af37]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <p className="text-xs font-semibold tracking-wider text-[#f0d77b]">
              Partner Onboarding · Sleeper Fleet Network
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl leading-[1.08] tracking-tight text-balance">
              Attach your sleeper buses to Vanshraj Tours &amp; Travels
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              Onboard your 2+1 Volvo, BharatBenz, or Scania sleeper coaches into our live booking
              platform—sync berth maps, boarding points, PNR e-tickets, settlements, and portal
              listings from one verified workflow.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="px-6 py-3 rounded-xl vtt-search-gradient text-white text-sm font-bold inline-flex items-center gap-2 shadow-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                Apply to List Your Bus
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onBrowseBuses}
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bus className="w-4 h-4" />
                View Live Fleet
              </button>
            </div>
            <div className="pt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
              <span>2+1 Berth Layout Ready</span>
              <span aria-hidden="true">·</span>
              <span>Atomic PNR &amp; Manifest Isolation</span>
              <span aria-hidden="true">·</span>
              <span>Partner Desk: {VANSHRAJ_WHATSAPP_DISPLAY}</span>
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden min-h-[240px] border border-[#d4af37]/35 vtt-navy-gold-bg flex flex-col justify-between p-6">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-white/10 border border-[#d4af37]/40 text-[#f0d77b] flex items-center justify-center shrink-0">
                <Bus className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#f0d77b]">
                  Partner Fleet Program
                </p>
                <p className="font-display font-bold text-white text-base">
                  Vanshraj Tours &amp; Travels
                </p>
              </div>
            </div>
            <div className="text-sm pt-6">
              <p className="font-display font-bold text-white">Direct Listing After Review</p>
              <p className="text-xs text-slate-200 mt-1">
                Approved coaches publish immediately with 36 individual sleeper berths and private presenty sheets.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Pillar Onboarding & API Guide */}
      <section className="bg-white border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-14 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#d82b39]">Step-by-step onboarding</p>
              <h2 className="font-display font-extrabold text-2xl text-[#071426] mt-1 tracking-tight">
                01. List Sleeper Buses &amp; Travel Portals
              </h2>
            </div>
            <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
              <div className="py-4 flex items-start gap-3.5">
                <Building2 className="w-5 h-5 text-[#071426] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm text-[#071426]">Apply as a verified operator</h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Submit your travels profile directly below and optionally flag existing listings
                    on redBus, MakeMyTrip, Paytm, AbhiBus, or Goibibo so we align schedules cleanly.
                  </p>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3.5">
                <FileCheck2 className="w-5 h-5 text-[#071426] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm text-[#071426]">Attach logo, berth layout, fare chart &amp; KYC</h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Upload your operator logo, sleeper berth layout, fare chart, and RTO/KYC bank proof
                    so the fleet admin can inspect details side by side before clicking Approve.
                  </p>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3.5">
                <Landmark className="w-5 h-5 text-[#071426] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm text-[#071426]">Receive partner login or API onboarding</h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Once approved, your bus goes live and you receive ready-to-use Operator Portal
                    access or REST API onboarding steps with bank settlement details masked on storage.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#071426]">Technical &amp; compliance readiness</p>
              <h2 className="font-display font-extrabold text-2xl text-[#071426] mt-1 tracking-tight">
                02. Connect API Inventory &amp; Compliance
              </h2>
            </div>
            <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
              <div className="py-4 flex items-start gap-3.5">
                <Webhook className="w-5 h-5 text-[#071426] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-sm text-[#071426]">GDS / Aggregator API endpoints</h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Connect your existing reservation system or use Vanshraj&apos;s built-in REST API
                    for live route search, berth maps, atomic PNR booking, and tracking lookups.
                  </p>
                  <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50">
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-200/80">
                        {API_ENDPOINTS.map((ep) => (
                          <tr key={ep.path} className="hover:bg-white">
                            <td className="py-2 px-3 font-mono font-bold text-[#071426] whitespace-nowrap">
                              {ep.method}
                            </td>
                            <td className="py-2 px-2 font-mono text-slate-800 whitespace-nowrap">
                              {ep.path}
                            </td>
                            <td className="py-2 px-2 text-slate-500 hidden sm:table-cell">
                              {ep.purpose}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => copyText(ep.path, ep.path)}
                                className="p-1 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                                aria-label={`Copy ${ep.path}`}
                              >
                                {copiedKey === ep.path ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3.5">
                <ShieldCheck className="w-5 h-5 text-[#071426] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm text-[#071426]">Compliance, GST &amp; helpline</h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Verify GSTIN/PAN for invoicing, publish clear cancellation refund slabs, connect
                    your payment webhooks, and route passenger queries to the support helpline at{' '}
                    <span className="font-mono font-semibold text-[#071426]">{VANSHRAJ_WHATSAPP_DISPLAY}</span>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Workspace: Application Form + Status Tracker */}
      <section ref={formRef} className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 vtt-card-shadow">
          {submittedApp ? (
            <div className="space-y-6">
              <div className="flex items-start gap-3.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display font-extrabold text-2xl text-[#071426]">
                    Application received
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Our fleet team will inspect your submitted documents and contact details before
                    approving <strong>{submittedApp.operatorName}</strong> and sharing partner login or API onboarding steps.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Application Reference ID</p>
                  <p className="font-mono font-extrabold text-2xl text-[#071426] mt-0.5 tracking-wide">
                    {submittedApp.referenceId}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    {submittedApp.fromCity} → {submittedApp.toCity} · {submittedApp.fleetCount} bus(es) · {submittedApp.acType} · {statusText[submittedApp.status].label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('ref', submittedApp.referenceId)}
                  className="px-4 py-2.5 rounded-xl bg-[#071426] hover:bg-[#102747] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'ref' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  Copy Reference
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#071426]">Formatted Partner Summary</p>
                  <button
                    type="button"
                    onClick={() => copyText('summary', buildPartnerSummaryText(submittedApp))}
                    className="text-xs font-semibold text-[#071426] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'summary' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy Summary
                  </button>
                </div>
                <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed bg-slate-50 rounded-lg p-3 border border-slate-100">
                  {buildPartnerSummaryText(submittedApp)}
                </pre>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`https://wa.me/${VANSHRAJ_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    buildPartnerSummaryText(submittedApp)
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Phone className="w-4 h-4" />
                  Send on Partner WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedApp(null);
                    setForm(INITIAL_FORM);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Submit Another Operator
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-8">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-[#071426] tracking-tight">
                  Operator Onboarding Application
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Fill out your operator profile, fleet &amp; routes, inventory mode, and attach your
                  logo, sleeper berth layout, fare chart, and KYC/bank details for approval.
                </p>
              </div>

              {/* Group 1: Operator Name & Contact (Name, Phone, Email, City) */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#071426] border-b border-slate-200 pb-2">
                  1. Operator Name &amp; Contact (Name, Phone, Email, City)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="partner-operator" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Operator Name (Your Travels Name) *
                    </label>
                    <input
                      id="partner-operator"
                      value={form.operatorName}
                      onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
                      placeholder="e.g. Sahyadri Luxury Sleeper"
                      className={inputClass('operatorName')}
                    />
                    {errors.operatorName && <p className="text-xs text-red-600 mt-1">{errors.operatorName}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-contact" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Contact Person Name *
                    </label>
                    <input
                      id="partner-contact"
                      value={form.contactPerson}
                      onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                      placeholder="Full name"
                      className={inputClass('contactPerson')}
                    />
                    {errors.contactPerson && <p className="text-xs text-red-600 mt-1">{errors.contactPerson}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-city" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      City *
                    </label>
                    <input
                      id="partner-city"
                      value={form.contactCity}
                      onChange={(e) => setForm({ ...form, contactCity: e.target.value })}
                      placeholder="e.g. Pune"
                      className={inputClass('contactCity')}
                    />
                    {errors.contactCity && <p className="text-xs text-red-600 mt-1">{errors.contactCity}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-mobile" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Phone Number (10 digits) *
                    </label>
                    <input
                      id="partner-mobile"
                      type="tel"
                      value={form.mobile}
                      onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                      placeholder="9822334455"
                      className={inputClass('mobile')}
                    />
                    {errors.mobile && <p className="text-xs text-red-600 mt-1">{errors.mobile}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Business Email *
                    </label>
                    <input
                      id="partner-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="ops@yourtravels.in"
                      className={inputClass('email')}
                    />
                    {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
                  </div>
                </div>
              </div>

              {/* Group 2: Fleet (Count, Registration Numbers, AC/Non-AC Sleeper) */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#071426] border-b border-slate-200 pb-2">
                  2. Fleet (Count, Registration Numbers, AC/Non-AC Sleeper)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="partner-fleet-count" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Fleet Count (Buses) *
                    </label>
                    <input
                      id="partner-fleet-count"
                      type="number"
                      min={1}
                      max={50}
                      value={form.fleetCount}
                      onChange={(e) => setForm({ ...form, fleetCount: e.target.value })}
                      className={`${inputClass('fleetCount')} tabular-nums`}
                    />
                    {errors.fleetCount && <p className="text-xs text-red-600 mt-1">{errors.fleetCount}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <p className="block text-xs font-semibold text-slate-700 mb-1.5">
                      AC / Non-AC Sleeper *
                    </p>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="AC or Non-AC Sleeper">
                      {(['AC Sleeper', 'Non-AC Sleeper'] as const).map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              acType: type,
                              busType:
                                type === 'Non-AC Sleeper'
                                  ? 'Non-AC Luxury Sleeper (2+1)'
                                  : BUS_LAYOUT_OPTIONS[0],
                            })
                          }
                          className={`h-11 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            form.acType === type
                              ? 'bg-[#071426] text-white border-[#071426]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="partner-coach-no" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Primary Registration Number *
                    </label>
                    <input
                      id="partner-coach-no"
                      value={form.coachNumber}
                      onChange={(e) => setForm({ ...form, coachNumber: e.target.value.toUpperCase() })}
                      placeholder="MH-12-VT-9971"
                      className={`${inputClass('coachNumber')} font-mono uppercase`}
                    />
                    {errors.coachNumber && <p className="text-xs text-red-600 mt-1">{errors.coachNumber}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-bus-type" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Coach Model &amp; Berth Layout
                    </label>
                    <select
                      id="partner-bus-type"
                      value={form.busType}
                      onChange={(e) => setForm({ ...form, busType: e.target.value })}
                      className={inputClass('busType')}
                    >
                      {BUS_LAYOUT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="partner-add-coaches" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Additional Registration Numbers (comma separated, optional)
                    </label>
                    <input
                      id="partner-add-coaches"
                      value={form.additionalCoachNumbers}
                      onChange={(e) => setForm({ ...form, additionalCoachNumbers: e.target.value.toUpperCase() })}
                      placeholder="MH-12-VT-9972, MH-12-VT-9973"
                      className={`${inputClass('additionalCoachNumbers')} font-mono uppercase`}
                    />
                  </div>
                </div>
              </div>

              {/* Group 3: Key Routes */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#071426] border-b border-slate-200 pb-2">
                  3. Key Routes (City A to City B, Timings, Boarding/Dropping Points)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="partner-from" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      From City (City A) *
                    </label>
                    <input
                      id="partner-from"
                      value={form.fromCity}
                      onChange={(e) => setForm({ ...form, fromCity: e.target.value })}
                      className={inputClass('fromCity')}
                    />
                    {errors.fromCity && <p className="text-xs text-red-600 mt-1">{errors.fromCity}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-to" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      To City (City B) *
                    </label>
                    <input
                      id="partner-to"
                      value={form.toCity}
                      onChange={(e) => setForm({ ...form, toCity: e.target.value })}
                      className={inputClass('toCity')}
                    />
                    {errors.toCity && <p className="text-xs text-red-600 mt-1">{errors.toCity}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label htmlFor="partner-dep" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Departure
                    </label>
                    <input
                      id="partner-dep"
                      value={form.departureTime}
                      onChange={(e) => setForm({ ...form, departureTime: e.target.value })}
                      className={inputClass('departureTime')}
                    />
                  </div>
                  <div>
                    <label htmlFor="partner-arr" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Arrival
                    </label>
                    <input
                      id="partner-arr"
                      value={form.arrivalTime}
                      onChange={(e) => setForm({ ...form, arrivalTime: e.target.value })}
                      className={inputClass('arrivalTime')}
                    />
                  </div>
                  <div>
                    <label htmlFor="partner-dur" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Duration
                    </label>
                    <input
                      id="partner-dur"
                      value={form.duration}
                      onChange={(e) => setForm({ ...form, duration: e.target.value })}
                      className={inputClass('duration')}
                    />
                  </div>
                  <div>
                    <label htmlFor="partner-fare" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Base Fare (₹) *
                    </label>
                    <input
                      id="partner-fare"
                      type="number"
                      min={300}
                      max={25000}
                      value={form.baseFare}
                      onChange={(e) => setForm({ ...form, baseFare: e.target.value })}
                      className={`${inputClass('baseFare')} tabular-nums`}
                    />
                    {errors.baseFare && <p className="text-xs text-red-600 mt-1">{errors.baseFare}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="partner-boarding" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Boarding Points (comma separated)
                    </label>
                    <textarea
                      id="partner-boarding"
                      rows={2}
                      value={form.boardingPointsText}
                      onChange={(e) => setForm({ ...form, boardingPointsText: e.target.value })}
                      placeholder="Swargate @ 09:30 PM, Viman Nagar @ 10:00 PM"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#071426]/15 focus:border-[#071426]"
                    />
                  </div>
                  <div>
                    <label htmlFor="partner-dropping" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Dropping Points (comma separated)
                    </label>
                    <textarea
                      id="partner-dropping"
                      rows={2}
                      value={form.droppingPointsText}
                      onChange={(e) => setForm({ ...form, droppingPointsText: e.target.value })}
                      placeholder="Jalgaon Bus Stand @ 06:00 AM"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#071426]/15 focus:border-[#071426]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="partner-fare-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Fare Chart Breakdown (optional)
                  </label>
                  <input
                    id="partner-fare-notes"
                    value={form.fareChartNotes}
                    onChange={(e) => setForm({ ...form, fareChartNotes: e.target.value })}
                    placeholder="Lower Single ₹1,420 · Lower Double ₹1,270 · Upper Single ₹1,300 · Upper Double ₹1,150"
                    className={inputClass('fareChartNotes')}
                  />
                </div>
              </div>

              {/* Group 4: Inventory Mode & Travel Portals */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#071426] border-b border-slate-200 pb-2">
                  4. Inventory Mode (Operator Portal / Existing Ticketing API)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Inventory mode">
                  {([
                    { id: 'dashboard', title: 'Operator Portal', sub: 'Manage berths & fares directly here' },
                    { id: 'gds_api', title: 'Existing Ticketing API', sub: 'Sync via your current API/GDS' },
                    { id: 'hybrid', title: 'Both (Hybrid)', sub: 'Portal control + API sync' },
                  ] as const).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setForm({ ...form, integrationMode: mode.id })}
                      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        form.integrationMode === mode.id
                          ? 'border-[#071426] bg-[#071426] text-white'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <p className="text-xs font-bold">{mode.title}</p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          form.integrationMode === mode.id ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {mode.sub}
                      </p>
                    </button>
                  ))}
                </div>

                {(form.integrationMode === 'gds_api' || form.integrationMode === 'hybrid') && (
                  <div>
                    <label htmlFor="partner-api-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Existing Ticketing API Base URL {form.integrationMode === 'gds_api' ? '*' : '(optional)'}
                    </label>
                    <input
                      id="partner-api-url"
                      type="url"
                      value={form.apiBaseUrl}
                      onChange={(e) => setForm({ ...form, apiBaseUrl: e.target.value })}
                      placeholder="https://api.yourbussoftware.com/v1"
                      className={`${inputClass('apiBaseUrl')} font-mono`}
                    />
                    {errors.apiBaseUrl && <p className="text-xs text-red-600 mt-1">{errors.apiBaseUrl}</p>}
                  </div>
                )}

                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    Also listed on travel portals (optional)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {PORTAL_OPTIONS.map((portal) => {
                      const active = form.portalListings.includes(portal);
                      return (
                        <button
                          key={portal}
                          type="button"
                          onClick={() => togglePortal(portal)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#071426] text-white border-[#071426]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {portal}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Group 5: KYC, Permits & Settlement Bank Details */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#071426] border-b border-slate-200 pb-2">
                  5. Permits, GST / PAN &amp; Settlement Bank Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="partner-rto" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      RTO / Tourist Permit Number *
                    </label>
                    <input
                      id="partner-rto"
                      value={form.rtoPermitNumber}
                      onChange={(e) => setForm({ ...form, rtoPermitNumber: e.target.value.toUpperCase() })}
                      placeholder="MH-AITP-2026-4455"
                      className={`${inputClass('rtoPermitNumber')} font-mono uppercase`}
                    />
                    {errors.rtoPermitNumber && <p className="text-xs text-red-600 mt-1">{errors.rtoPermitNumber}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-cancel" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Cancellation Policy Slab
                    </label>
                    <select
                      id="partner-cancel"
                      value={form.cancellationPolicy}
                      onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value })}
                      className={inputClass('cancellationPolicy')}
                    >
                      <option value="Standard">Standard (90% / 60% / 0% refund)</option>
                      <option value="Flexible">Flexible (95% / 75% / 25% refund)</option>
                      <option value="Strict">Strict (80% / 50% / 0% refund)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="partner-gst" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      GSTIN (optional)
                    </label>
                    <input
                      id="partner-gst"
                      value={form.gstNumber}
                      onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                      placeholder="27ABCDE1234F1Z5"
                      className={`${inputClass('gstNumber')} font-mono uppercase`}
                    />
                    {errors.gstNumber && <p className="text-xs text-red-600 mt-1">{errors.gstNumber}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-pan" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Business PAN (optional)
                    </label>
                    <input
                      id="partner-pan"
                      value={form.panNumber}
                      onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                      placeholder="ABCDE1234F"
                      className={`${inputClass('panNumber')} font-mono uppercase`}
                    />
                    {errors.panNumber && <p className="text-xs text-red-600 mt-1">{errors.panNumber}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="partner-bank-holder" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Account Holder Name *
                    </label>
                    <input
                      id="partner-bank-holder"
                      value={form.bankAccountHolder}
                      onChange={(e) => setForm({ ...form, bankAccountHolder: e.target.value })}
                      placeholder="Company or owner name"
                      className={inputClass('bankAccountHolder')}
                    />
                    {errors.bankAccountHolder && <p className="text-xs text-red-600 mt-1">{errors.bankAccountHolder}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-bank-acc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Account Number *
                    </label>
                    <input
                      id="partner-bank-acc"
                      inputMode="numeric"
                      value={form.bankAccountNumber}
                      onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
                      placeholder="Saved masked (last 4 digits)"
                      className={`${inputClass('bankAccountNumber')} font-mono`}
                    />
                    {errors.bankAccountNumber && <p className="text-xs text-red-600 mt-1">{errors.bankAccountNumber}</p>}
                  </div>
                  <div>
                    <label htmlFor="partner-ifsc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      IFSC Code *
                    </label>
                    <input
                      id="partner-ifsc"
                      value={form.bankIfsc}
                      onChange={(e) => setForm({ ...form, bankIfsc: e.target.value.toUpperCase() })}
                      placeholder="HDFC0001234"
                      className={`${inputClass('bankIfsc')} font-mono uppercase`}
                    />
                    {errors.bankIfsc && <p className="text-xs text-red-600 mt-1">{errors.bankIfsc}</p>}
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  For security, only the masked last 4 digits of your bank account are stored after validation.
                </p>
              </div>

              {/* Group 6: Attachments (Logo, Sleeper Berth Layout, Fare Chart, KYC/Bank) */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[#071426] border-b border-slate-200 pb-2">
                    6. Attach Logo, Sleeper Berth Layout, Fare Chart &amp; KYC / Bank Details
                  </h3>
                  <p className="text-xs text-slate-500 mt-2">
                    Attach your files below so our admin can view them directly before approval.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {attachmentSlots.map((slot) => (
                    <div
                      key={slot.key}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {slot.dataUrl && slot.isLogo ? (
                          <img
                            src={slot.dataUrl}
                            alt="Uploaded operator logo preview"
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                          />
                        ) : (
                          <span className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                            {slot.isLogo ? (
                              <ImageIcon className="w-4 h-4 text-slate-500" />
                            ) : (
                              <FileText className="w-4 h-4 text-slate-500" />
                            )}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#071426] truncate">{slot.label}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {slot.fileName || slot.hint}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {slot.dataUrl && (
                          <button
                            type="button"
                            onClick={() => clearAttachment(slot.key)}
                            className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                            aria-label={`Remove ${slot.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#071426] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          {slot.dataUrl ? 'Change' : 'Upload'}
                          <input
                            type="file"
                            accept={slot.accept}
                            onChange={(e) => handleFileChange(slot.key, e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label htmlFor="partner-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Message / Request for Partner Login or API Onboarding (optional)
                  </label>
                  <textarea
                    id="partner-notes"
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Attached are our logo, sleeper berth layout, fare chart, and KYC/bank details. Please share the partner login or API onboarding steps."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#071426]/15 focus:border-[#071426]"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200">
                <p className="text-xs text-slate-500">
                  Submitting sends your bus and attachments to the protected Operator Approval Queue.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-7 py-3 rounded-xl vtt-search-gradient text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Submitting...' : 'Submit Partner Application'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right Sidebar: Status Tracker + Compliance Checklist */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 vtt-card-shadow space-y-4">
            <div>
              <h3 className="font-display font-bold text-lg text-[#071426]">Track Application Status</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Check approval progress using your reference ID.
              </p>
            </div>
            <form onSubmit={handleLookup} className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={lookupRef}
                  onChange={(e) => setLookupRef(e.target.value.toUpperCase())}
                  placeholder="VTP-ABC123"
                  aria-label="Application reference ID"
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 font-mono text-xs uppercase focus:outline-none focus:border-[#071426]"
                />
              </div>
              <button
                type="submit"
                disabled={lookupLoading}
                className="px-4 h-10 rounded-xl bg-[#071426] hover:bg-[#102747] text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {lookupLoading ? '...' : 'Check'}
              </button>
            </form>

            {lookupError && <p className="text-xs text-red-600">{lookupError}</p>}

            {lookupResult && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#071426]">{lookupResult.referenceId}</span>
                  <span className={`font-bold ${statusText[lookupResult.status].tone}`}>
                    {statusText[lookupResult.status].label}
                  </span>
                </div>
                <p className="font-semibold text-slate-900">{lookupResult.operatorName}</p>
                <p className="text-slate-600">
                  {lookupResult.fleetCount} bus(es) · {lookupResult.acType} · {lookupResult.coachNumber}
                </p>
                <p className="text-slate-600">
                  {lookupResult.fromCity} → {lookupResult.toCity} · {lookupResult.contactCity}
                </p>
                <p className="text-slate-500">
                  Submitted {formatReadableDate(lookupResult.createdAt.slice(0, 10))}
                  {lookupResult.listedCoachCode ? ` · Listed as ${lookupResult.listedCoachCode}` : ''}
                </p>
                {lookupResult.reviewNote && (
                  <p className="pt-2 border-t border-slate-200 text-slate-700">{lookupResult.reviewNote}</p>
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#071426]">
              <Globe className="w-4 h-4" />
              <h3 className="font-display font-bold text-base">Go-Live Checklist</h3>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Operator logo, sleeper berth layout &amp; fare chart attached</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Valid RTO / All-India Tourist Permit &amp; insurance on file</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>GST/PAN &amp; settlement bank IFSC confirmed for payouts</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Partner login or API onboarding steps sent after approval</span>
              </li>
            </ul>
          </div>
        </aside>
      </section>
    </div>
  );
}
