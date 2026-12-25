import { FormEvent, useState } from 'react';
import {
  Calculator,
  Check,
  Copy,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { validatePin } from '../utils/calculatorEngine';
import type { CoupleRoom, UserProfile } from '../services/vaultService';
import { PWAInstallButton } from './PWAInstallButton';

interface VaultSettingsPanelProps {
  user: UserProfile;
  room: CoupleRoom;
  secretPin: string;
  autoLockEnabled: boolean;
  messageCount: number;
  onChangePin: (newPin: string) => Promise<void>;
  onToggleAutoLock: (enabled: boolean) => void;
  onClearNotes: () => void;
  onSignOut: () => void;
  onLock: () => void;
  onClose?: () => void;
  isSheet?: boolean;
}

export function VaultSettingsPanel({
  user,
  room,
  secretPin,
  autoLockEnabled,
  messageCount,
  onChangePin,
  onToggleAutoLock,
  onClearNotes,
  onSignOut,
  onLock,
  onClose,
  isSheet = false,
}: VaultSettingsPanelProps) {
  const [revealPin, setRevealPin] = useState(true);
  const [isEditingPin, setIsEditingPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSaved, setPinSaved] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const formattedPin = secretPin.split('').join(' ');
  const partnerLabel = user.partnerName || room.partnerName || 'Partner';
  const coupleHeading = `${user.displayName} & ${partnerLabel}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    setPinError('');
    setPinSaved(false);

    if (!validatePin(newPin)) {
      setPinError('Enter exactly 4 digits (0-9).');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('PIN entries do not match.');
      return;
    }

    setSavingPin(true);
    try {
      await onChangePin(newPin);
      setNewPin('');
      setConfirmPin('');
      setIsEditingPin(false);
      setPinSaved(true);
    } catch (err) {
      setPinError((err as Error)?.message || 'Could not update calculator PIN.');
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <div
      className={
        isSheet
          ? 'w-full rounded-t-[2rem] border-t border-[#3D2C33] bg-[#1E1926] px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom,0px))]'
          : 'flex h-full flex-col justify-between px-6 py-6'
      }
    >
      <div>
        {isSheet && (
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#544249]" aria-hidden="true" />
        )}

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#FFF1F2]">
              Vault Settings
            </h2>
            <p className="mt-1 text-xs text-[#D8C7D1]">
              Room linking, stealth PIN &amp; cloud sync controls
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close vault settings"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#282133] text-[#FFF1F2] transition-colors hover:bg-[#4F2039]"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          )}
        </div>

        <div className="mt-5 space-y-3">
          {/* Partner Link Status Card */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#3D2C33] bg-[#282133] p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex shrink-0 items-center">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4F2039] font-display text-sm font-semibold text-[#F7B3D1] ring-2 ring-[#282133]">
                  {(user.displayName[0] || 'Y').toUpperCase()}
                </span>
                <span className="-ml-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#F472B6] font-display text-sm font-semibold text-[#3D0026] ring-2 ring-[#282133]">
                  {(partnerLabel[0] || 'P').toUpperCase()}
                </span>
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#FFF1F2]">{coupleHeading}</p>
                <p className="text-xs text-[#D8C7D1]">Cloud vault linked</p>
              </div>
            </div>
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-medium text-[#4ADE80]">
              Synced
            </span>
          </div>

          {/* Current Room Code */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F472B6]/35 bg-[#282133] p-4">
            <div>
              <p className="text-xs font-medium text-[#D8C7D1]">Current Room Code</p>
              <p className="mt-0.5 font-mono text-xl font-semibold tracking-[0.2em] text-[#FFF1F2] tabular-nums">
                {room.code}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#F472B6] px-4 text-xs font-semibold text-[#3D0026] active:scale-95"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? 'Copied' : 'Copy'}
            </button>
          </div>

          {/* Secret Calculator PIN card */}
          <div className="rounded-2xl border border-[#3D2C33] bg-[#282133] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#FFF1F2]">Secret Calculator PIN</p>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className="font-mono text-lg font-medium tracking-wider text-[#F472B6] tabular-nums"
                    data-testid="current-pin-display"
                  >
                    {revealPin ? formattedPin : '• • • •'}
                  </span>
                  <button
                    type="button"
                    aria-label={revealPin ? 'Hide secret PIN' : 'Show secret PIN'}
                    onClick={() => setRevealPin((prev) => !prev)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#D8C7D1] hover:bg-[#1E1926] hover:text-[#FFF1F2]"
                  >
                    {revealPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              {!isEditingPin && (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingPin(true);
                    setPinSaved(false);
                    setPinError('');
                  }}
                  className="min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-[#544249] bg-[#1E1926] px-4 text-xs font-medium text-[#FFF1F2] hover:bg-[#4F2039]"
                >
                  Change PIN
                </button>
              )}
            </div>

            {pinSaved && !isEditingPin && (
              <p className="mt-2 text-xs font-medium text-[#4ADE80]">
                PIN updated and synced to your calculator lock.
              </p>
            )}

            {isEditingPin && (
              <form onSubmit={(e) => void handleSavePin(e)} className="mt-3.5 space-y-2.5 border-t border-[#3D2C33] pt-3.5">
                <input
                  id="new-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  disabled={savingPin}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="New 4-digit PIN"
                  aria-label="New 4-digit PIN"
                  className="min-h-[44px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 font-mono text-sm tracking-[0.2em] text-[#FFF1F2] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none disabled:opacity-60"
                />
                <input
                  id="confirm-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  disabled={savingPin}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Confirm 4-digit PIN"
                  aria-label="Confirm 4-digit PIN"
                  className="min-h-[44px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 font-mono text-sm tracking-[0.2em] text-[#FFF1F2] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none disabled:opacity-60"
                />

                {pinError && (
                  <p className="text-xs font-medium text-[#F87171]" role="alert">
                    {pinError}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="submit"
                    disabled={savingPin}
                    className="min-h-[42px] flex-1 cursor-pointer rounded-full bg-[#F472B6] px-4 text-xs font-semibold text-[#3D0026] disabled:opacity-60"
                  >
                    {savingPin ? 'Saving...' : 'Save PIN'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingPin(false);
                      setNewPin('');
                      setConfirmPin('');
                      setPinError('');
                    }}
                    className="min-h-[42px] cursor-pointer rounded-full border border-[#544249] px-4 text-xs font-medium text-[#D8C7D1]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Auto-lock switch */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#3D2C33] bg-[#282133] p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#4ADE80]" />
              <div>
                <p className="text-sm font-semibold text-[#FFF1F2]">Auto-lock on tab switch</p>
                <p className="mt-0.5 text-xs text-[#D8C7D1]">Lock automatically when hidden</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoLockEnabled}
              aria-label="Auto-lock on tab switch"
              onClick={() => onToggleAutoLock(!autoLockEnabled)}
              className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full transition-colors ${
                autoLockEnabled ? 'bg-[#F472B6]' : 'bg-[#3D2C33]'
              }`}
            >
              <span
                className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-transform duration-150 ${
                  autoLockEnabled ? 'left-7' : 'left-1'
                }`}
              />
            </button>
          </div>

          {/* PWA Install prompt */}
          <PWAInstallButton />

          {/* Clear chat notes */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#3D2C33] bg-[#282133] p-4">
            <div className="flex items-center gap-3">
              <Trash2 className="h-5 w-5 shrink-0 text-[#F87171]" />
              <div>
                <p className="text-sm font-medium text-[#FFF1F2]">Clear Chat Notes</p>
                <p className="text-xs text-[#D8C7D1]">Remove {messageCount} saved messages</p>
              </div>
            </div>
            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearNotes();
                    setConfirmClear(false);
                  }}
                  className="min-h-[38px] cursor-pointer rounded-full bg-[#F87171] px-3 text-xs font-semibold text-[#450A0A]"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[38px] cursor-pointer px-2 text-xs text-[#D8C7D1]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={messageCount === 0}
                onClick={() => setConfirmClear(true)}
                className="min-h-[40px] shrink-0 cursor-pointer rounded-full border border-[#544249] px-3.5 text-xs font-medium text-[#FFF1F2] disabled:opacity-40"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom actions: Sign Out & Lock */}
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onSignOut}
          className="flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#544249] bg-[#282133] px-3 text-xs font-semibold text-[#F87171] hover:bg-[#F87171]/15"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
        <button
          type="button"
          onClick={onLock}
          className="flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#4F2039] px-3 text-xs font-semibold text-[#FFECF2] hover:bg-[#612746]"
        >
          <Calculator className="h-4 w-4" />
          Lock Vault
        </button>
      </div>
    </div>
  );
}
