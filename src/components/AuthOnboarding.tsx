import { FormEvent, KeyboardEvent, useRef, useState } from 'react';
import { Calculator, Heart, Lock, Mail, User } from 'lucide-react';
import { validatePin } from '../utils/calculatorEngine';
import { validateDisplayName, validateEmail, validatePassword } from '../utils/coupleLogic';
import {
  UserProfile,
  signInAccount,
  signUpAccount,
} from '../services/vaultService';

interface AuthOnboardingProps {
  initialPin: string;
  externalError?: string | null;
  onAuthenticated: (user: UserProfile) => void;
  onLock: () => void;
}

export function AuthOnboarding({
  initialPin,
  externalError,
  onAuthenticated,
  onLock,
}: AuthOnboardingProps) {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pinDigits, setPinDigits] = useState<string[]>(() =>
    validatePin(initialPin) ? initialPin.split('') : ['1', '4', '0', '2']
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pinRefs = useRef<Array<HTMLInputElement | null>>([]);

  const handlePinChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1);
    setPinDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 3) {
      pinRefs.current[index + 1]?.focus();
    }
  };

  const handlePinKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      const nameErr = validateDisplayName(displayName);
      if (nameErr) {
        setError(nameErr);
        return;
      }
    }
    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    const pwdErr = validatePassword(password);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }

    const pin = pinDigits.join('');
    if (!validatePin(pin)) {
      setError('Please enter a 4-digit Calculator PIN (0-9).');
      return;
    }

    setSubmitting(true);
    try {
      const user =
        mode === 'signup'
          ? await signUpAccount({
              email,
              password,
              displayName,
              calculatorPin: pin,
            })
          : await signInAccount({
              email,
              password,
              calculatorPin: pin,
            });
      onAuthenticated(user);
    } catch (err) {
      setError((err as Error)?.message || 'Unable to continue. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleError = error || externalError || '';

  return (
    <div
      className="vault-scroll flex h-dvh w-full flex-col overflow-y-auto overflow-x-hidden bg-[#141118] px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top,0px))] text-[#FFF1F2]"
      data-testid="auth-onboarding"
    >
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[#F472B6]">
            <Heart className="h-3.5 w-3.5 fill-current" />
            <span className="text-xs font-medium tracking-wide">Calc+ Private Vault</span>
          </div>
          <h1 className="mt-1 font-display text-[2rem] font-semibold leading-tight tracking-tight text-[#FFF1F2]">
            Set Up Your Space
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed text-[#D8C7D1]">
            Sign in and set your calculator PIN so only you two can open your shared space.
          </p>
        </div>

        <button
          type="button"
          onClick={onLock}
          aria-label="Lock vault and return to calculator"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#282133] text-[#FFF1F2] transition-colors hover:bg-[#4F2039]"
          data-testid="panic-lock-button"
        >
          <Calculator className="h-4.5 w-4.5" />
        </button>
      </header>

      {/* Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 flex flex-1 flex-col gap-4">
        {/* Account Card */}
        <section className="rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-4">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-[#282133] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`min-h-[40px] cursor-pointer rounded-full text-xs font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-[#F472B6] text-[#3D0026]'
                  : 'text-[#D8C7D1] hover:text-[#FFF1F2]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className={`min-h-[40px] cursor-pointer rounded-full text-xs font-semibold transition-colors ${
                mode === 'signin'
                  ? 'bg-[#F472B6] text-[#3D0026]'
                  : 'text-[#D8C7D1] hover:text-[#FFF1F2]'
              }`}
            >
              Sign In
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {mode === 'signup' && (
              <label className="block">
                <span className="text-xs font-medium text-[#D8C7D1]">Your Name</span>
                <div className="relative mt-1 flex items-center">
                  <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#D8C7D1]" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your first name"
                    autoComplete="name"
                    className="min-h-[46px] w-full rounded-xl border border-[#544249] bg-[#282133] pl-10 pr-4 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="text-xs font-medium text-[#D8C7D1]">Email</span>
              <div className="relative mt-1 flex items-center">
                <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#D8C7D1]" />
                <input
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="min-h-[46px] w-full rounded-xl border border-[#544249] bg-[#282133] pl-10 pr-4 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#D8C7D1]">Password</span>
              <div className="relative mt-1 flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#D8C7D1]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="min-h-[46px] w-full rounded-xl border border-[#544249] bg-[#282133] pl-10 pr-4 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
                />
              </div>
            </label>
          </div>
        </section>

        {/* Secret Calculator PIN Card */}
        <section className="rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-4">
          <h2 className="text-[15px] font-semibold text-[#FFF1F2]">
            Set Your Secret Calculator PIN
          </h2>
          <p className="mt-0.5 text-xs text-[#D8C7D1]">
            Type these 4 digits + <span className="font-mono font-semibold text-[#F472B6]">=</span>{' '}
            on the calculator to unlock.
          </p>

          <div className="mt-3 grid grid-cols-4 gap-3">
            {pinDigits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  pinRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                aria-label={`PIN digit ${index + 1}`}
                value={digit}
                onChange={(e) => handlePinChange(index, e.target.value)}
                onKeyDown={(e) => handlePinKeyDown(index, e)}
                className="h-14 w-full rounded-2xl border border-[#F472B6]/80 bg-[#282133] text-center font-mono text-xl font-semibold text-[#FFF1F2] tabular-nums focus:border-[#F472B6] focus:outline-none focus:ring-2 focus:ring-[#F472B6]/40"
              />
            ))}
          </div>
        </section>

        {visibleError && (
          <p
            className="rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 px-3.5 py-2.5 text-xs font-medium text-[#F87171]"
            role="alert"
          >
            {visibleError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#F472B6] text-sm font-semibold text-[#3D0026] transition-transform duration-100 hover:bg-[#F7B3D1] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? 'Opening Space...'
            : mode === 'signup'
              ? 'Create Account & Continue'
              : 'Sign In & Unlock'}
        </button>
      </form>
    </div>
  );
}
