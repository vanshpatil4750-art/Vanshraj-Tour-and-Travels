import { useState } from 'react';
import { Lock, Mail, Phone, User, X } from 'lucide-react';
import { isValidPassengerEmail, isValidPassengerMobile, isValidPassengerPin, normalizePassengerMobile } from '../shared/passengerAuth';

interface PassengerAuthModalProps {
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  onLoginMobile: (payload: { mobile: string; pin: string }) => Promise<void>;
  onSignupMobile: (payload: {
    fullName: string;
    mobile: string;
    email?: string;
    pin: string;
  }) => Promise<void>;
}

export function PassengerAuthModal({
  initialMode = 'login',
  onClose,
  onLoginMobile,
  onSignupMobile,
}: PassengerAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanMobile = normalizePassengerMobile(mobile);

    if (!isValidPassengerMobile(cleanMobile)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isValidPassengerPin(pin)) {
      setError('Enter a 4 to 6 digit numeric PIN.');
      return;
    }

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (email.trim() && !isValidPassengerEmail(email)) {
        setError('Please enter a valid email address or leave it blank.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await onSignupMobile({
          fullName: fullName.trim(),
          mobile: cleanMobile,
          email: email.trim().toLowerCase() || undefined,
          pin: pin.trim(),
        });
      } else {
        await onLoginMobile({
          mobile: cleanMobile,
          pin: pin.trim(),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071426]/70 backdrop-blur-xs animate-vtt-in no-print">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="vtt-navy-gold-bg px-6 py-5 text-white border-b-2 border-[#d4af37] flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#f0d77b]">
              Passenger Account
            </p>
            <h2 className="font-display font-extrabold text-xl mt-0.5">
              {mode === 'signup' ? 'Create Passenger Account' : 'Log In to My Trips'}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Save bookings securely and view your ticket history anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close passenger sign-in modal"
            className="p-1.5 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Login / Sign Up Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`h-9 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#071426] shadow-xs' : 'text-slate-600 hover:text-[#071426]'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`h-9 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                mode === 'signup' ? 'bg-white text-[#071426] shadow-xs' : 'text-slate-600 hover:text-[#071426]'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Mobile Number Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm focus:border-[#d82b39] focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Mobile Number (10 digits) *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="98XXXXXXXX"
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm font-mono font-semibold tabular-nums focus:border-[#d82b39] focus:ring-2 focus:ring-red-100 outline-none placeholder:font-sans placeholder:font-normal"
                />
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Email Address (optional)
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm focus:border-[#d82b39] focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {mode === 'signup' ? 'Create 4–6 Digit PIN *' : 'Account PIN (4–6 digits) *'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 4–6 digit PIN"
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm font-mono tracking-widest focus:border-[#d82b39] focus:ring-2 focus:ring-red-100 outline-none placeholder:tracking-normal placeholder:font-sans"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl vtt-search-gradient text-white text-sm font-bold shadow-md cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? mode === 'signup'
                  ? 'Creating Account...'
                  : 'Signing In...'
                : mode === 'signup'
                  ? 'Create Account & Save Tickets'
                  : 'Log In with Mobile Number'}
            </button>
          </form>

          <p className="text-[11px] text-center text-slate-500 leading-relaxed">
            Your mobile number and PIN keep your ticket history saved securely on this server.
          </p>
        </div>
      </div>
    </div>
  );
}
