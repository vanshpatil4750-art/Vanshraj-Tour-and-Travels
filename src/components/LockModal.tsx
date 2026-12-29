import { useState } from 'react';
import { Eye, EyeOff, Lock, Shield, X } from 'lucide-react';

interface LockModalProps {
  mode: 'operator' | 'site';
  isFirstRunSetup: boolean;
  operatorPinConfigured?: boolean;
  siteCurrentlyLocked?: boolean;
  operatorAuthenticated?: boolean;
  onClose?: () => void;
  onSubmit: (password: string) => Promise<void>;
  onPinSubmit?: (pin: string) => Promise<void>;
  onToggleSiteLock?: (enabled: boolean) => Promise<void>;
  allowDismiss?: boolean;
}

export function LockModal({
  mode,
  isFirstRunSetup,
  operatorPinConfigured = false,
  siteCurrentlyLocked,
  operatorAuthenticated,
  onClose,
  onSubmit,
  onPinSubmit,
  onToggleSiteLock,
  allowDismiss = true,
}: LockModalProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authTab, setAuthTab] = useState<'password' | 'pin'>('pin');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const isOperator = mode === 'operator';
  const hasDualOperatorMethods = isOperator && Boolean(onPinSubmit);
  const usePinAuth = isOperator && Boolean(onPinSubmit) && authTab === 'pin';

  const title = isOperator
    ? 'Sign In Operator'
    : isFirstRunSetup
      ? 'Set Up Site Lock Passcode'
      : 'Site Lock Enabled';

  const subtitle = usePinAuth
    ? operatorPinConfigured
      ? 'Enter your numeric Operator PIN (4–8 digits) to unlock operator controls.'
      : 'Set up your Operator PIN (4–8 digits). Stored as a salted hash on the server — never hardcoded.'
    : isOperator
      ? isFirstRunSetup
        ? 'Create your operator password (min. 6 characters). Stored as a salted hash on the server — never hardcoded.'
        : 'Authorized operator access only. Enter your password to continue.'
      : isFirstRunSetup
        ? 'Choose a passcode (min. 4 characters) to lock site access. You can toggle Site Lock anytime after signing in as operator.'
        : 'Enter the site passcode to continue to Vanshraj Tours & Travels.';

  const handlePinFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPinSubmit) return;
    setErr(null);
    const cleanPin = pin.trim();
    if (!/^\d{4,8}$/.test(cleanPin)) {
      setErr('Enter a numeric PIN of 4 to 8 digits.');
      return;
    }
    if (!operatorPinConfigured && cleanPin !== pinConfirm.trim()) {
      setErr('PIN entries do not match.');
      return;
    }
    setBusy(true);
    try {
      await onPinSubmit(cleanPin);
      setPin('');
      setPinConfirm('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'PIN sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (isFirstRunSetup) {
      const minLen = isOperator ? 6 : 4;
      if (password.trim().length < minLen) {
        setErr(`Passcode must be at least ${minLen} characters.`);
        return;
      }
      if (password !== confirm) {
        setErr('Passcodes do not match.');
        return;
      }
    } else if (!password.trim()) {
      setErr('Please enter your passcode.');
      return;
    }

    setBusy(true);
    try {
      await onSubmit(password);
      setPassword('');
      setConfirm('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/80 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-vtt-in">
        <div className="vtt-navy-gold-bg px-6 py-5 text-white flex items-start justify-between gap-4 border-b-2 border-[#D4AF37]">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              {isOperator ? (
                <Lock className="w-5 h-5 text-[#E8C864]" />
              ) : (
                <Shield className="w-5 h-5 text-[#E8C864]" />
              )}
            </span>
            <div>
              <h3 className="font-display font-bold text-lg leading-tight">{title}</h3>
              <p className="text-xs text-slate-300 mt-0.5">Server-Verified Authentication</p>
            </div>
          </div>
          {allowDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Close lock dialog"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {hasDualOperatorMethods && (
          <div
            role="tablist"
            aria-label="Operator sign-in method"
            className="px-6 pt-4 pb-0 flex gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'pin'}
              onClick={() => {
                setAuthTab('pin');
                setErr(null);
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                authTab === 'pin'
                  ? 'bg-[#071426] text-white border-[#071426]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Operator PIN
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'password'}
              onClick={() => {
                setAuthTab('password');
                setErr(null);
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                authTab === 'password'
                  ? 'bg-[#071426] text-white border-[#071426]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Password
            </button>
          </div>
        )}

        {usePinAuth ? (
          <form onSubmit={handlePinFormSubmit} className="p-6 space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed">{subtitle}</p>

            <div>
              <label
                htmlFor="vtt-operator-pin"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {operatorPinConfigured ? 'Operator PIN' : 'Create Operator PIN (4–8 digits)'}
              </label>
              <div className="relative">
                <input
                  id="vtt-operator-pin"
                  type={showPassword ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{4,8}"
                  maxLength={8}
                  autoComplete={operatorPinConfigured ? 'one-time-code' : 'new-password'}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Enter 4–8 digit PIN"
                  autoFocus
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-300 text-base font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:font-sans placeholder:text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide PIN' : 'Show PIN'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!operatorPinConfigured && (
              <div>
                <label
                  htmlFor="vtt-operator-pin-confirm"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Confirm Operator PIN
                </label>
                <input
                  id="vtt-operator-pin-confirm"
                  type={showPassword ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{4,8}"
                  maxLength={8}
                  autoComplete="new-password"
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Re-enter PIN"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-base font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:font-sans placeholder:text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
              </div>
            )}

            {err && (
              <p
                role="alert"
                className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {err}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl vtt-search-gradient text-white text-sm font-bold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {busy
                ? 'Verifying PIN...'
                : operatorPinConfigured
                  ? 'Sign In with PIN'
                  : 'Save PIN & Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed">{subtitle}</p>

            {!isOperator && !isFirstRunSetup && operatorAuthenticated && onToggleSiteLock && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-semibold text-slate-700">
                  Site Lock is currently <strong>{siteCurrentlyLocked ? 'ON' : 'OFF'}</strong>
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(true);
                    setErr(null);
                    try {
                      await onToggleSiteLock(!siteCurrentlyLocked);
                    } catch (error) {
                      setErr(error instanceof Error ? error.message : 'Unable to toggle Site Lock.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    siteCurrentlyLocked
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
                >
                  {siteCurrentlyLocked ? 'Disable Site Lock' : 'Enable Site Lock'}
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="vtt-lock-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {isFirstRunSetup
                  ? isOperator
                    ? 'Create Operator Password'
                    : 'Create Passcode'
                  : isOperator
                    ? 'Operator Password'
                    : 'Enter Passcode'}
              </label>
              <div className="relative">
                <input
                  id="vtt-lock-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isOperator ? 'Enter operator password' : '••••••••'}
                  autoFocus
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-300 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isFirstRunSetup && (
              <div>
                <label
                  htmlFor="vtt-lock-confirm"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Confirm {isOperator ? 'Password' : 'Passcode'}
                </label>
                <input
                  id="vtt-lock-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder={isOperator ? 'Re-enter operator password' : 'Re-enter passcode'}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
              </div>
            )}

            {err && (
              <p
                role="alert"
                className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {err}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl vtt-search-gradient text-white text-sm font-bold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {busy
                ? 'Signing in...'
                : isOperator
                  ? isFirstRunSetup
                    ? 'Save & Sign In Operator'
                    : 'Sign In Operator'
                  : isFirstRunSetup
                    ? 'Save Passcode & Unlock'
                    : 'Verify & Unlock'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
