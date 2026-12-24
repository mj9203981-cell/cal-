import { FormEvent, useEffect, useState } from 'react';
import { Calculator, Check, Copy, Heart, LogOut, RefreshCw } from 'lucide-react';
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from '../utils/coupleLogic';
import {
  CoupleRoom,
  UserProfile,
  createCoupleRoom,
  joinCoupleRoom,
} from '../services/vaultService';

interface PartnerLinkingProps {
  user: UserProfile;
  existingRoom: CoupleRoom | null;
  externalError?: string | null;
  onLinked: (room: CoupleRoom, updatedUser: UserProfile) => void;
  onSignOut: () => void;
  onLock: () => void;
}

export function PartnerLinking({
  user,
  existingRoom,
  externalError,
  onLinked,
  onSignOut,
  onLock,
}: PartnerLinkingProps) {
  const [generatedCode, setGeneratedCode] = useState<string>(
    () => existingRoom?.code || generateRoomCode()
  );
  const [createdRoom, setCreatedRoom] = useState<CoupleRoom | null>(existingRoom);
  const [partnerCode, setPartnerCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Sync createdRoom & code when Firestore restores an already-created waiting room on reload
  useEffect(() => {
    if (existingRoom) {
      setCreatedRoom(existingRoom);
      setGeneratedCode(existingRoom.code);
    }
  }, [existingRoom]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy automatically. Please copy the 6-character code manually.');
    }
  };

  const handleCreateSpace = async () => {
    setError('');
    setBusy(true);
    try {
      const { room, updatedUser } = await createCoupleRoom(user, generatedCode);
      setCreatedRoom(room);
      onLinked(room, updatedUser);
    } catch (err) {
      setError((err as Error)?.message || 'Could not create space.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSpace = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const normalized = normalizeRoomCode(partnerCode);
    if (!isValidRoomCode(normalized)) {
      setError('Enter a valid 6-character code (for example, LUV492).');
      return;
    }

    setBusy(true);
    try {
      const { room, updatedUser } = await joinCoupleRoom(user, normalized);
      onLinked(room, updatedUser);
    } catch (err) {
      setError((err as Error)?.message || 'Could not join space.');
    } finally {
      setBusy(false);
    }
  };

  const visibleError = error || externalError || '';

  return (
    <div
      className="vault-scroll flex h-dvh w-full flex-col overflow-y-auto overflow-x-hidden bg-[#141118] px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top,0px))] text-[#FFF1F2]"
      data-testid="partner-linking"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[#F472B6]">
            <Heart className="h-3.5 w-3.5 fill-current" />
            <span className="text-xs font-medium">Hi, {user.displayName}</span>
          </div>
          <h1 className="mt-1 font-display text-[2rem] font-semibold leading-tight tracking-tight text-[#FFF1F2]">
            Connect With Your Partner
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed text-[#D8C7D1]">
            Link both devices permanently to the exact same private room.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#1E1926] text-[#D8C7D1] hover:text-[#FFF1F2]"
          >
            <LogOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onLock}
            aria-label="Lock vault and return to calculator"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#282133] text-[#FFF1F2] hover:bg-[#4F2039]"
            data-testid="panic-lock-button"
          >
            <Calculator className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      <div className="mt-6 flex flex-col gap-5 rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-4">
        {/* Option 1: Create a Space */}
        <section className="rounded-2xl border border-[#F472B6]/40 bg-gradient-to-br from-[#4F2039]/55 to-[#282133] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#FFECF2]">Your Couple Invite Code</span>
            <button
              type="button"
              onClick={() => {
                setGeneratedCode(generateRoomCode());
                setCreatedRoom(null);
              }}
              aria-label="Generate a new room code"
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 text-[11px] text-[#F7B3D1] hover:text-white"
            >
              <RefreshCw className="h-3 w-3" />
              New code
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <span
              className="font-mono text-2xl font-semibold tracking-[0.2em] text-[#FFF1F2] tabular-nums"
              data-testid="generated-room-code"
            >
              {generatedCode}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-[#F472B6] px-4 text-xs font-semibold text-[#3D0026] transition-transform active:scale-95"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          {createdRoom && (
            <p className="mt-2.5 text-xs leading-relaxed text-[#F7B3D1]" data-testid="waiting-partner-banner">
              Room <span className="font-mono font-semibold">{createdRoom.code}</span> is live.
              Waiting for your partner to enter this code on their phone…
            </p>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCreateSpace()}
            className="mt-4 min-h-[46px] w-full cursor-pointer rounded-full bg-[#4F2039] text-sm font-semibold text-[#FFECF2] transition-colors hover:bg-[#612746] disabled:opacity-60"
          >
            {busy
              ? 'Saving Space...'
              : createdRoom
                ? 'Save New Room Code'
                : 'Create Private Space'}
          </button>
        </section>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-[#3D2C33]" />
          <span className="text-xs text-[#D8C7D1]">or</span>
          <div className="h-px flex-1 bg-[#3D2C33]" />
        </div>

        {/* Option 2: Join a Space */}
        <form onSubmit={(e) => void handleJoinSpace(e)} className="space-y-2.5">
          <label htmlFor="partner-code-input" className="block text-xs font-medium text-[#D8C7D1]">
            Join Partner&apos;s Space
          </label>
          <div className="flex items-center gap-2.5">
            <input
              id="partner-code-input"
              type="text"
              maxLength={6}
              value={partnerCode}
              onChange={(e) => setPartnerCode(normalizeRoomCode(e.target.value))}
              placeholder="Enter 6-char code"
              className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[#544249] bg-[#282133] px-4 font-mono text-sm uppercase tracking-[0.2em] text-[#FFF1F2] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[48px] shrink-0 cursor-pointer rounded-full border border-[#544249] bg-[#282133] px-6 text-sm font-semibold text-[#FFF1F2] transition-colors hover:bg-[#4F2039] disabled:opacity-60"
            >
              Join
            </button>
          </div>
        </form>

        {visibleError && (
          <p
            className="break-words rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 font-mono text-[11px] leading-relaxed font-medium text-[#F87171]"
            role="alert"
          >
            {visibleError}
          </p>
        )}
      </div>

      <p className="mt-5 text-center text-xs text-[#D8C7D1]/70">
        Room codes sync in real time with Cloud Firestore.
      </p>
    </div>
  );
}
