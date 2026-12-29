import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, setPartnerReviewerToken } from '../api/client';
import type { PartnerApplicationRecord } from '../shared/types';
import { buildCallUrl, formatINR, formatReadableDate } from '../utils/formatters';
import { WhatsAppIcon } from './WhatsAppIcon';

interface PartnerApplicationsTabProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
  onFleetUpdated: () => Promise<void>;
  onCountChanged: (pendingCount: number) => void;
}

function formatIntegrationMode(mode: PartnerApplicationRecord['integrationMode']): string {
  if (mode === 'gds_api') return 'Existing Ticketing API';
  if (mode === 'hybrid') return 'Operator Portal & Existing Ticketing API';
  return 'Operator Portal';
}

function buildOnboardingStepsMessage(appRec: PartnerApplicationRecord): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://vanshraj-tours-travels-4750.ai.studio';
  const lines = [
    `Hello ${appRec.contactPerson} (${appRec.operatorName}),`,
    '',
    appRec.status === 'approved'
      ? `Your operator application (${appRec.referenceId}) is APPROVED and live as ${appRec.listedCoachCode || 'your new coach'} on Vanshraj Tours & Travels!`
      : `Thank you for applying to join Vanshraj Tours & Travels (Reference: ${appRec.referenceId}).`,
    `Fleet: ${appRec.fleetCount || 1} bus(es) · ${appRec.coachNumber} · ${appRec.acType || 'AC Sleeper'}`,
    `Route: ${appRec.fromCity} → ${appRec.toCity} (${appRec.departureTime} – ${appRec.arrivalTime})`,
    `Inventory Mode: ${formatIntegrationMode(appRec.integrationMode)}`,
    '',
    appRec.integrationMode === 'gds_api'
      ? 'API Onboarding Steps:\n1. Share your API sandbox/production credentials with the Partner Desk.\n2. Confirm endpoints for search, 2+1 berth map, hold/confirm booking, and PNR tracking.\n3. Verify webhook callbacks & settlement bank IFSC before going live.'
      : `Partner Portal Onboarding Steps:\n1. Open ${origin} → Menu → Operator Database.\n2. Unlock with the operator passcode shared by Vanshraj admin.\n3. Manage live berths, fares, and passenger presenty under ${appRec.listedCoachCode || appRec.coachNumber}.`,
    '',
    `Track status anytime at ${origin} (Join Operator → Track Application Status: ${appRec.referenceId})`,
    '— Team Vanshraj Tours & Travels',
  ];
  return lines.join('\n');
}

function isSafeDocDataUrl(url?: string): boolean {
  if (!url) return false;
  return /^data:(image\/(jpeg|jpg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function PartnerApplicationsTab({
  onNotify,
  onFleetUpdated,
  onCountChanged,
}: PartnerApplicationsTabProps) {
  const [authChecking, setAuthChecking] = useState(true);
  const [partnerConfigured, setPartnerConfigured] = useState(true);
  const [partnerUnlocked, setPartnerUnlocked] = useState(false);
  const [unlockedEmail, setUnlockedEmail] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [applications, setApplications] = useState<PartnerApplicationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [search, setSearch] = useState('');
  const [actingId, setActingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [selectedApp, setSelectedApp] = useState<PartnerApplicationRecord | null>(null);
  const [copiedSteps, setCopiedSteps] = useState(false);

  const resetToLocked = useCallback((message?: string) => {
    setPartnerReviewerToken(null);
    setPartnerUnlocked(false);
    setUnlockedEmail('');
    setApplications([]);
    setSelectedApp(null);
    if (message) setAuthError(message);
  }, []);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPartnerApplications();
      setApplications(res.applications);
      setSelectedApp((prev) =>
        prev ? res.applications.find((a) => a.id === prev.id) ?? null : null
      );
      onCountChanged(res.applications.filter((a) => a.status === 'pending').length);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 403) {
        resetToLocked(err instanceof Error ? err.message : 'Session locked. Please verify again.');
      } else {
        onNotify('error', 'Failed to load partner requests', err instanceof Error ? err.message : undefined);
      }
    } finally {
      setLoading(false);
    }
  }, [onNotify, onCountChanged, resetToLocked]);

  useEffect(() => {
    let active = true;
    const checkAuth = async () => {
      setAuthChecking(true);
      try {
        const status = await api.getPartnerAuthStatus();
        if (!active) return;
        setPartnerConfigured(status.configured);
        setPartnerUnlocked(status.authenticated);
        setUnlockedEmail(status.email || '');
        if (status.authenticated) {
          await loadApplications();
        }
      } catch (err) {
        if (!active) return;
        setPartnerUnlocked(false);
        setAuthError(err instanceof Error ? err.message : 'Unable to check lock status.');
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    checkAuth();
    return () => {
      active = false;
    };
  }, [loadApplications]);

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const email = emailInput.trim().toLowerCase();
    const pin = pinInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthError('Enter a valid authorized email address.');
      return;
    }
    if (!/^\d{4,8}$/.test(pin)) {
      setAuthError('Enter a valid numeric PIN (4 to 8 digits).');
      return;
    }
    setUnlocking(true);
    try {
      const res = partnerConfigured
        ? await api.unlockPartnerAuth(email, pin)
        : await api.setupPartnerAuth(email, pin);
      setPartnerReviewerToken(res.token);
      setPartnerConfigured(true);
      setPartnerUnlocked(true);
      setUnlockedEmail(res.email);
      setPinInput('');
      setAuthError('');
      await loadApplications();
      onNotify(
        'success',
        partnerConfigured ? 'Partner Requests unlocked' : 'Partner Requests lock configured'
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleLockPartners = async () => {
    try {
      await api.lockPartnerAuth();
    } catch {
      // Clear local session even if token already expired
    }
    resetToLocked();
    setPinInput('');
    setEmailInput('');
    onNotify('info', 'Partner Requests locked');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((a) => {
      if (filter !== 'all' && a.status !== filter) return false;
      if (!q) return true;
      return (
        a.referenceId.toLowerCase().includes(q) ||
        a.operatorName.toLowerCase().includes(q) ||
        (a.contactCity || '').toLowerCase().includes(q) ||
        a.coachNumber.toLowerCase().includes(q) ||
        a.fromCity.toLowerCase().includes(q) ||
        a.toCity.toLowerCase().includes(q) ||
        a.mobile.includes(q)
      );
    });
  }, [applications, filter, search]);

  const handleApprove = async (appRec: PartnerApplicationRecord) => {
    setActingId(appRec.id);
    try {
      const res = await api.approvePartnerApplication(appRec.id, reviewNotes[appRec.id]);
      await onFleetUpdated();
      await loadApplications();
      setSelectedApp(res.application);
      onNotify(
        'success',
        `Approved & listed as ${res.coach.coachCode}`,
        `${appRec.operatorName} (${appRec.coachNumber}) is now live for booking.`
      );
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 403) {
        resetToLocked(err instanceof Error ? err.message : 'Session locked. Please verify again.');
      } else {
        onNotify('error', 'Approval failed', err instanceof Error ? err.message : undefined);
      }
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (appRec: PartnerApplicationRecord) => {
    setActingId(appRec.id);
    try {
      const res = await api.rejectPartnerApplication(appRec.id, reviewNotes[appRec.id]);
      await loadApplications();
      setSelectedApp(res.application);
      onNotify('info', `Application ${appRec.referenceId} rejected`);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 403) {
        resetToLocked(err instanceof Error ? err.message : 'Session locked. Please verify again.');
      } else {
        onNotify('error', 'Action failed', err instanceof Error ? err.message : undefined);
      }
    } finally {
      setActingId(null);
    }
  };

  const handleCopyOnboarding = async (appRec: PartnerApplicationRecord) => {
    try {
      await navigator.clipboard.writeText(buildOnboardingStepsMessage(appRec));
      setCopiedSteps(true);
      setTimeout(() => setCopiedSteps(false), 1800);
      onNotify('info', 'Onboarding steps copied');
    } catch {
      onNotify('error', 'Could not copy message');
    }
  };

  const pendingCount = applications.filter((a) => a.status === 'pending').length;

  if (authChecking) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500 shadow-xs">
        Checking Partner Requests access...
      </div>
    );
  }

  if (!partnerUnlocked) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="max-w-md mx-auto space-y-5">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl vtt-navy-gold-bg text-[#f0d77b] flex items-center justify-center border border-[#D4AF37]/60 shadow-sm">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-xl text-[#0B192C]">
                {partnerConfigured ? 'Partner Requests Locked' : 'Set Up Partner Requests Lock'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {partnerConfigured
                  ? 'Enter the authorized email and PIN to view, approve, or reject operator partner applications.'
                  : 'Create the authorized email and 4–8 digit PIN required to access Partner Requests.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="partner-auth-email"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                Authorized Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="partner-auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter authorized email"
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm text-[#0B192C] focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="partner-auth-pin"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                Partner Review PIN
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="partner-auth-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,8}"
                  maxLength={8}
                  required
                  autoComplete="off"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Enter 4–8 digit PIN"
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm font-mono tracking-[0.25em] text-[#0B192C] focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={unlocking}
              className="w-full h-11 rounded-xl bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4 text-[#f0d77b]" />
              {unlocking
                ? 'Verifying...'
                : partnerConfigured
                  ? 'Unlock Partner Requests'
                  : 'Save & Unlock Partner Requests'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-display font-bold text-lg text-[#0B192C]">
            Operator Partner Requests ({applications.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {pendingCount} pending review
            {unlockedEmail ? ` · Verified as ${unlockedEmail}` : ''} · Click <strong>View Details</strong> beside <strong>Approve</strong> to inspect fleet, routes, and attached KYC/logo documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilter(status)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === status ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadApplications}
            className="px-3 h-9 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleLockPartners}
            className="px-3 h-9 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Partner Requests
          </button>
        </div>
      </div>

      <div className="relative w-full sm:w-96">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reference, operator, city, coach number..."
          className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
        />
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading partner applications...</div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
          No partner operator applications match this view yet.
          <br />
          Share the <strong>Join Operator</strong> page so partner travels can apply to list sleeper buses.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((appRec) => {
            const isActing = actingId === appRec.id;
            const statusTone =
              appRec.status === 'approved'
                ? 'text-emerald-700'
                : appRec.status === 'rejected'
                  ? 'text-red-700'
                  : 'text-amber-700';
            const docCount = [
              appRec.logoDataUrl,
              appRec.layoutDocDataUrl,
              appRec.fareChartDataUrl,
              appRec.kycDocDataUrl,
            ].filter(Boolean).length;

            return (
              <div
                key={appRec.id}
                className="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3 hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {isSafeDocDataUrl(appRec.logoDataUrl) && (
                      <img
                        src={appRec.logoDataUrl}
                        alt={`${appRec.operatorName} logo`}
                        className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                      />
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-mono font-bold text-[#0B192C]">{appRec.referenceId}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-bold uppercase ${statusTone}`}>{appRec.status}</span>
                        {appRec.listedCoachCode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-emerald-700">
                              Listed as {appRec.listedCoachCode}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500">{formatReadableDate(appRec.createdAt.slice(0, 10))}</span>
                      </div>
                      <h4 className="font-display font-bold text-base text-[#0B192C] truncate">
                        {appRec.operatorName}
                      </h4>
                      <p className="text-xs text-slate-600">
                        {appRec.fleetCount || 1} bus(es) · {appRec.acType || 'AC Sleeper'} ·{' '}
                        <span className="font-mono font-semibold text-slate-800">{appRec.coachNumber}</span>
                        {' · '}
                        {appRec.fromCity} → {appRec.toCity} ({formatINR(appRec.baseFare)})
                        {docCount > 0 ? ` · ${docCount} attachment${docCount === 1 ? '' : 's'}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Side-by-side View Details + Approve / Reject Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedApp(appRec)}
                      className="px-3.5 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0B192C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Details
                    </button>

                    {appRec.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={isActing}
                          onClick={() => handleApprove(appRec)}
                          className="px-4 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {isActing ? 'Saving...' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          disabled={isActing}
                          onClick={() => handleReject(appRec)}
                          className="px-3 h-9 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Operator Application Full Details Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col animate-vtt-in">
            {/* Modal Header */}
            <div className="vtt-navy-gold-bg text-white px-6 py-4 flex items-center justify-between gap-4 border-b border-[#D4AF37]/60 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {isSafeDocDataUrl(selectedApp.logoDataUrl) && (
                  <img
                    src={selectedApp.logoDataUrl}
                    alt={`${selectedApp.operatorName} logo`}
                    className="w-11 h-11 rounded-lg object-cover border border-white/20 bg-white shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-mono text-[#f0d77b]">
                    {selectedApp.referenceId} · {selectedApp.status.toUpperCase()}
                    {selectedApp.listedCoachCode ? ` · ${selectedApp.listedCoachCode}` : ''}
                  </p>
                  <h4 className="font-display font-extrabold text-lg truncate">
                    {selectedApp.operatorName}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer shrink-0"
                aria-label="Close operator details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-[#0B192C] text-sm">Contact Details</p>
                  <p><span className="text-slate-500">Name:</span> <strong>{selectedApp.contactPerson}</strong></p>
                  <p className="flex flex-wrap items-center gap-2">
                    <span>
                      <span className="text-slate-500">Phone:</span>{' '}
                      <span className="font-mono font-semibold">{selectedApp.mobile}</span>
                    </span>
                    {buildCallUrl(selectedApp.mobile) && (
                      <a
                        href={buildCallUrl(selectedApp.mobile)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[#0B192C] font-semibold"
                      >
                        <Phone className="w-3 h-3" />
                        Call
                      </a>
                    )}
                  </p>
                  <p><span className="text-slate-500">Email:</span> {selectedApp.email}</p>
                  <p><span className="text-slate-500">City:</span> {selectedApp.contactCity || selectedApp.fromCity}</p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-[#0B192C] text-sm">Fleet Details</p>
                  <p><span className="text-slate-500">Count:</span> <strong>{selectedApp.fleetCount || 1} bus(es)</strong></p>
                  <p><span className="text-slate-500">Type:</span> {selectedApp.acType || 'AC Sleeper'} · {selectedApp.busType}</p>
                  <p><span className="text-slate-500">Primary Reg.:</span> <span className="font-mono font-semibold">{selectedApp.coachNumber}</span></p>
                  {selectedApp.additionalCoachNumbers && (
                    <p><span className="text-slate-500">Additional Reg.:</span> <span className="font-mono">{selectedApp.additionalCoachNumbers}</span></p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-[#0B192C] text-sm">Key Route &amp; Fares</p>
                  <p>
                    <span className="text-slate-500">Route:</span>{' '}
                    <strong>{selectedApp.fromCity} → {selectedApp.toCity}</strong>
                  </p>
                  <p><span className="text-slate-500">Timings:</span> {selectedApp.departureTime} – {selectedApp.arrivalTime} ({selectedApp.duration})</p>
                  <p><span className="text-slate-500">Base Fare:</span> <strong className="tabular-nums">{formatINR(selectedApp.baseFare)}</strong> ({selectedApp.cancellationPolicy} policy)</p>
                  {selectedApp.fareChartNotes && (
                    <p className="text-slate-600">{selectedApp.fareChartNotes}</p>
                  )}
                  {selectedApp.boardingPointsText && (
                    <p><span className="text-slate-500">Boarding:</span> {selectedApp.boardingPointsText}</p>
                  )}
                  {selectedApp.droppingPointsText && (
                    <p><span className="text-slate-500">Dropping:</span> {selectedApp.droppingPointsText}</p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-[#0B192C] text-sm">KYC, Bank &amp; Inventory Mode</p>
                  <p><span className="text-slate-500">Inventory Mode:</span> <strong>{formatIntegrationMode(selectedApp.integrationMode)}</strong></p>
                  {selectedApp.apiBaseUrl && (
                    <p className="font-mono break-all"><span className="font-sans text-slate-500">API URL:</span> {selectedApp.apiBaseUrl}</p>
                  )}
                  {selectedApp.portalListings.length > 0 && (
                    <p><span className="text-slate-500">Portals:</span> {selectedApp.portalListings.join(', ')}</p>
                  )}
                  <p className="font-mono"><span className="font-sans text-slate-500">RTO Permit:</span> {selectedApp.rtoPermitNumber}</p>
                  {selectedApp.gstNumber && <p className="font-mono"><span className="font-sans text-slate-500">GST:</span> {selectedApp.gstNumber}</p>}
                  {selectedApp.panNumber && <p className="font-mono"><span className="font-sans text-slate-500">PAN:</span> {selectedApp.panNumber}</p>}
                  <p>
                    <span className="text-slate-500">Bank:</span> {selectedApp.bankAccountHolder} ·{' '}
                    <span className="font-mono">{selectedApp.bankAccountMasked}</span> ·{' '}
                    <span className="font-mono">{selectedApp.bankIfsc}</span>
                  </p>
                </div>
              </div>

              {/* Attached Documents */}
              <div className="space-y-2.5">
                <p className="font-bold text-sm text-[#0B192C]">Attached Documents</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([
                    { label: 'Operator Logo', dataUrl: selectedApp.logoDataUrl, fileName: selectedApp.logoFileName },
                    { label: 'Sleeper Berth Layout', dataUrl: selectedApp.layoutDocDataUrl, fileName: selectedApp.layoutDocName },
                    { label: 'Fare Chart', dataUrl: selectedApp.fareChartDataUrl, fileName: selectedApp.fareChartDocName },
                    { label: 'KYC / Bank Details', dataUrl: selectedApp.kycDocDataUrl, fileName: selectedApp.kycDocName },
                  ]).map((doc) => {
                    const valid = isSafeDocDataUrl(doc.dataUrl);
                    const isImage = valid && doc.dataUrl!.startsWith('data:image/');
                    return (
                      <div
                        key={doc.label}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isImage ? (
                            <img
                              src={doc.dataUrl}
                              alt={doc.label}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                            />
                          ) : (
                            <span className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4 text-slate-500" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0B192C] truncate">{doc.label}</p>
                            <p className="text-slate-500 truncate">{valid ? doc.fileName || 'Attached' : 'Not attached'}</p>
                          </div>
                        </div>
                        {valid && (
                          <a
                            href={doc.dataUrl}
                            download={doc.fileName || doc.label.toLowerCase().replace(/\s+/g, '-')}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[#0B192C] font-semibold inline-flex items-center gap-1 shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Save
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {selectedApp.notes && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <span className="font-bold text-[#0B192C]">Applicant Note:</span> {selectedApp.notes}
                </div>
              )}

              {/* Ready-to-Share Partner Login / API Onboarding Steps */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0B192C]">
                    Partner Login / API Onboarding Steps
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyOnboarding(selectedApp)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#0B192C] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedSteps ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Steps
                    </button>
                    {buildCallUrl(selectedApp.mobile) && (
                      <a
                        href={buildCallUrl(selectedApp.mobile)}
                        className="px-3 py-1.5 rounded-lg bg-[#0B192C] hover:bg-[#142a46] text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call Partner
                      </a>
                    )}
                    <a
                      href={`https://wa.me/91${selectedApp.mobile.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                        buildOnboardingStepsMessage(selectedApp)
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5" />
                      WhatsApp Message
                    </a>
                  </div>
                </div>
                <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                  {buildOnboardingStepsMessage(selectedApp)}
                </pre>
              </div>
            </div>

            {/* Modal Footer: Approval / Rejection Controls */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
              {selectedApp.status === 'pending' ? (
                <>
                  <input
                    type="text"
                    value={reviewNotes[selectedApp.id] || ''}
                    onChange={(e) =>
                      setReviewNotes((prev) => ({ ...prev, [selectedApp.id]: e.target.value }))
                    }
                    placeholder="Optional note shown to the operator (e.g. login/API details sent)"
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#0B192C]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={actingId === selectedApp.id}
                      onClick={() => handleReject(selectedApp)}
                      className="px-4 h-10 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <X className="w-4 h-4" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={actingId === selectedApp.id}
                      onClick={() => handleApprove(selectedApp)}
                      className="px-5 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-4 h-4" />
                      {actingId === selectedApp.id ? 'Approving...' : 'Approve & List Bus'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-600">
                    Status: <strong className="uppercase">{selectedApp.status}</strong>
                    {selectedApp.reviewNote ? ` · ${selectedApp.reviewNote}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedApp(null)}
                    className="px-4 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
