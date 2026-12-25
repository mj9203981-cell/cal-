import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthOnboarding } from './components/AuthOnboarding';
import { CalculatorShell } from './components/CalculatorShell';
import { PartnerLinking } from './components/PartnerLinking';
import { PrivateVault } from './components/PrivateVault';
import {
  CoupleRoom,
  UserProfile,
  addRoomMedia,
  addRoomMoment,
  clearRoomMessages,
  deleteRoomMedia,
  deleteRoomMessage,
  deleteRoomMoment,
  markMessagesSeen,
  removeSpecialDay,
  sendRoomMessage,
  signOutAccount,
  subscribeAuthUser,
  subscribeCoupleRoom,
  subscribeRoomMedia,
  subscribeRoomMembers,
  subscribeRoomMessages,
  subscribeRoomMoments,
  subscribeSpecialDays,
  toggleRoomMomentLike,
  updateMemberPresence,
  updatePinnedNote,
  updateRoomAnniversary,
  updateUserPin,
  upsertSpecialDay,
} from './services/vaultService';
import {
  CalculatorState,
  Operator,
  backspace,
  clearAll,
  createInitialState,
  inputDecimal,
  inputDigit,
  inputEquals,
  inputOperator,
  inputPercent,
  toggleSign,
} from './utils/calculatorEngine';
import type { ChatMessage, MemberPresence } from './utils/chatLogic';
import type { SpecialDay } from './utils/coupleLogic';
import type { MediaItem } from './utils/memoriesLogic';
import type { MomentCheckIn } from './utils/momentsLogic';
import {
  loadAutoLockEnabled,
  loadSecretPin,
  saveAutoLockEnabled,
  saveSecretPin,
} from './utils/vaultStorage';

export default function App() {
  const [calcState, setCalcState] = useState<CalculatorState>(() => createInitialState());
  const calcStateRef = useRef<CalculatorState>(calcState);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [vaultEntered, setVaultEntered] = useState(false);

  const [secretPin, setSecretPin] = useState<string>(() => loadSecretPin());
  const [autoLockEnabled, setAutoLockEnabled] = useState<boolean>(() => loadAutoLockEnabled());

  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [room, setRoom] = useState<CoupleRoom | null>(null);
  const [specialDays, setSpecialDays] = useState<SpecialDay[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [moments, setMoments] = useState<MomentCheckIn[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [roomMembers, setRoomMembers] = useState<MemberPresence[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const suspendAutoLockUntilRef = useRef<number>(0);

  // Temporarily pauses auto-lock while native mobile file picker or camera prompt is active
  const suspendAutoLock = useCallback(() => {
    suspendAutoLockUntilRef.current = Date.now() + 45_000;
  }, []);

  const reportError = useCallback((err: unknown, fallback: string) => {
    const msg = err instanceof Error && err.message ? err.message : fallback;
    setErrorBanner(msg);
  }, []);

  // Subscribe to live Firebase Auth + Firestore users/{uid}
  useEffect(() => {
    const unsub = subscribeAuthUser(
      (nextUser) => {
        setUser(nextUser);
        setAuthLoading(false);
        if (nextUser?.calculatorPin) {
          setSecretPin(nextUser.calculatorPin);
        }
        if (!nextUser) {
          setRoom(null);
          setSpecialDays([]);
          setMediaItems([]);
          setMoments([]);
          setChatMessages([]);
          setRoomMembers([]);
        }
      },
      (message) => {
        setAuthLoading(false);
        setErrorBanner(message);
      }
    );
    return unsub;
  }, []);

  // Subscribe to live CoupleRoom, specialDays, photos, moments, chat messages, and member presence
  useEffect(() => {
    if (!user?.roomId) {
      setRoom(null);
      setSpecialDays([]);
      setMediaItems([]);
      setMoments([]);
      setChatMessages([]);
      setRoomMembers([]);
      return;
    }
    const roomId = user.roomId;
    const handleSubError = (message: string) => setErrorBanner(message);

    const unsubRoom = subscribeCoupleRoom(
      roomId,
      (nextRoom) => {
        setRoom(nextRoom);
      },
      handleSubError
    );
    const unsubDays = subscribeSpecialDays(
      roomId,
      (days) => {
        setSpecialDays(days);
      },
      handleSubError
    );
    const unsubMedia = subscribeRoomMedia(
      roomId,
      (items) => {
        setMediaItems(items);
      },
      handleSubError
    );
    const unsubMoments = subscribeRoomMoments(
      roomId,
      (items) => {
        setMoments(items);
      },
      handleSubError
    );
    const unsubMessages = subscribeRoomMessages(
      roomId,
      (items) => {
        setChatMessages(items);
      },
      handleSubError
    );
    const unsubMembers = subscribeRoomMembers(
      roomId,
      (members) => {
        setRoomMembers(members);
      },
      handleSubError
    );

    return () => {
      unsubRoom();
      unsubDays();
      unsubMedia();
      unsubMoments();
      unsubMessages();
      unsubMembers();
    };
  }, [user?.uid, user?.roomId]);

  // Derive partner identity from user doc OR live room memberUids/memberNames for instant linking
  const effectiveUser = useMemo<UserProfile | null>(() => {
    if (!user) return null;
    if (!room) return user;
    const allMembers = Array.from(
      new Set([
        ...(Array.isArray(room.members) ? room.members : []),
        ...(Array.isArray(room.memberUids) ? room.memberUids : []),
      ])
    );
    const otherUid =
      user.partnerUid || allMembers.find((uid) => uid !== user.uid) || null;
    const otherName =
      user.partnerName ||
      (otherUid && room.memberNames?.[otherUid]) ||
      roomMembers.find((m) => m.uid === otherUid)?.displayName ||
      room.partnerName ||
      null;
    if (otherUid === user.partnerUid && otherName === user.partnerName) {
      return user;
    }
    return {
      ...user,
      partnerUid: otherUid,
      partnerName: otherName,
    };
  }, [user, room, roomMembers]);

  const isLinked = Boolean(effectiveUser?.partnerUid && effectiveUser?.roomId && room);

  // Instant panic lock: resets calculator to 0, clears presence, and hides vault immediately
  const lockVault = useCallback(() => {
    if (effectiveUser && room) {
      void updateMemberPresence(effectiveUser, room.roomId, {
        online: false,
        typing: false,
      });
    }
    setIsUnlocked(false);
    setVaultEntered(false);
    const reset = createInitialState();
    calcStateRef.current = reset;
    setCalcState(reset);
  }, [effectiveUser, room]);

  // Presence heartbeat while vault is unlocked and visible
  useEffect(() => {
    if (!isUnlocked || !effectiveUser || !room || !effectiveUser.partnerUid) return;
    const roomId = room.roomId;

    void updateMemberPresence(effectiveUser, roomId, { online: true, typing: false });
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void updateMemberPresence(effectiveUser, roomId, { online: true, typing: false });
      }
    }, 45_000);

    const handleBeforeUnload = () => {
      void updateMemberPresence(effectiveUser, roomId, { online: false, typing: false });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      void updateMemberPresence(effectiveUser, roomId, { online: false, typing: false });
    };
  }, [isUnlocked, effectiveUser?.uid, room?.roomId, effectiveUser?.partnerUid]);

  // Auto-lock whenever the tab/app loses visibility
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (effectiveUser && room) {
          void updateMemberPresence(effectiveUser, room.roomId, {
            online: false,
            typing: false,
          });
        }
        if (autoLockEnabled && isUnlocked && Date.now() > suspendAutoLockUntilRef.current) {
          lockVault();
        }
      } else {
        // Clear any pending file-picker grace period shortly after returning
        if (suspendAutoLockUntilRef.current > Date.now()) {
          suspendAutoLockUntilRef.current = Date.now() + 1500;
        }
        if (isUnlocked && effectiveUser && room && effectiveUser.partnerUid) {
          void updateMemberPresence(effectiveUser, room.roomId, {
            online: true,
            typing: false,
          });
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [autoLockEnabled, isUnlocked, lockVault, effectiveUser, room]);

  // Smooth compositor fade-in when entering the unlocked vault
  useEffect(() => {
    if (!isUnlocked) return;
    const frame = requestAnimationFrame(() => setVaultEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [isUnlocked]);

  const applyCalcUpdate = useCallback((updater: (prev: CalculatorState) => CalculatorState) => {
    const next = updater(calcStateRef.current);
    calcStateRef.current = next;
    setCalcState(next);
  }, []);

  const handleDigit = useCallback((digit: string) => {
    applyCalcUpdate((prev) => inputDigit(prev, digit));
  }, [applyCalcUpdate]);

  const handleDecimal = useCallback(() => {
    applyCalcUpdate((prev) => inputDecimal(prev));
  }, [applyCalcUpdate]);

  const handleToggleSign = useCallback(() => {
    applyCalcUpdate((prev) => toggleSign(prev));
  }, [applyCalcUpdate]);

  const handlePercent = useCallback(() => {
    applyCalcUpdate((prev) => inputPercent(prev));
  }, [applyCalcUpdate]);

  const handleOperator = useCallback((operator: Operator) => {
    applyCalcUpdate((prev) => inputOperator(prev, operator));
  }, [applyCalcUpdate]);

  const handleClear = useCallback(() => {
    applyCalcUpdate(() => clearAll());
  }, [applyCalcUpdate]);

  const handleBackspace = useCallback(() => {
    applyCalcUpdate((prev) => backspace(prev));
  }, [applyCalcUpdate]);

  const handleEquals = useCallback(() => {
    const result = inputEquals(calcStateRef.current, secretPin);
    calcStateRef.current = result.state;
    setCalcState(result.state);
    if (result.shouldUnlock) {
      setIsUnlocked(true);
    }
  }, [secretPin]);

  const handleAuthenticated = useCallback((nextUser: UserProfile) => {
    setErrorBanner(null);
    setUser(nextUser);
    setSecretPin(nextUser.calculatorPin);
    saveSecretPin(nextUser.calculatorPin);
  }, []);

  const handleLinked = useCallback((linkedRoom: CoupleRoom, updatedUser: UserProfile) => {
    setErrorBanner(null);
    setRoom(linkedRoom);
    setUser(updatedUser);
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      if (effectiveUser && room) {
        await updateMemberPresence(effectiveUser, room.roomId, {
          online: false,
          typing: false,
        });
      }
      await signOutAccount();
      setUser(null);
      setRoom(null);
      setSpecialDays([]);
      setMediaItems([]);
      setMoments([]);
      setChatMessages([]);
      setRoomMembers([]);
      setErrorBanner(null);
    } catch (err) {
      reportError(err, 'Could not sign out right now.');
    }
  }, [effectiveUser, room, reportError]);

  const handleChangePin = useCallback(
    async (newPin: string): Promise<void> => {
      if (!effectiveUser) {
        throw new Error('Sign in before changing your calculator PIN.');
      }
      try {
        await updateUserPin(effectiveUser, newPin);
        setSecretPin(newPin);
        setUser((prev) => (prev ? { ...prev, calculatorPin: newPin } : null));
      } catch (err) {
        reportError(err, 'Could not update calculator PIN.');
        throw err;
      }
    },
    [effectiveUser, reportError]
  );

  const handleToggleAutoLock = useCallback((enabled: boolean) => {
    saveAutoLockEnabled(enabled);
    setAutoLockEnabled(enabled);
  }, []);

  const handleUpdateAnniversary = useCallback(
    async (isoDate: string) => {
      if (!room) return;
      try {
        await updateRoomAnniversary(room.roomId, isoDate);
      } catch (err) {
        reportError(err, 'Could not update anniversary date.');
        throw err;
      }
    },
    [room, reportError]
  );

  const handleUpdatePinnedNote = useCallback(
    async (text: string) => {
      if (!effectiveUser || !room) return;
      try {
        await updatePinnedNote(effectiveUser, room.roomId, text);
      } catch (err) {
        reportError(err, 'Could not save pinned note.');
        throw err;
      }
    },
    [effectiveUser, room, reportError]
  );

  const handleSaveSpecialDay = useCallback(
    async (day: SpecialDay) => {
      if (!effectiveUser || !room) return;
      try {
        await upsertSpecialDay(effectiveUser, room.roomId, day);
      } catch (err) {
        reportError(err, 'Could not save special day.');
        throw err;
      }
    },
    [effectiveUser, room, reportError]
  );

  const handleDeleteSpecialDay = useCallback(
    async (id: string) => {
      if (!room) return;
      try {
        await removeSpecialDay(room.roomId, id);
      } catch (err) {
        reportError(err, 'Could not delete special day.');
      }
    },
    [room, reportError]
  );

  const handleSendMessage = useCallback(
    async (payload: Omit<ChatMessage, 'id' | 'senderUid' | 'senderName' | 'createdAt'>) => {
      if (!effectiveUser || !room) {
        throw new Error('Link your couple space before sending messages.');
      }
      try {
        await sendRoomMessage(effectiveUser, room.roomId, payload);
      } catch (err) {
        reportError(err, 'Could not send message. Check your connection.');
        throw err;
      }
    },
    [effectiveUser, room, reportError]
  );

  const handleDeleteMessage = useCallback(
    async (id: string) => {
      if (!room) return;
      try {
        await deleteRoomMessage(room.roomId, id);
      } catch (err) {
        reportError(err, 'Could not delete message.');
        throw err;
      }
    },
    [room, reportError]
  );

  const handleMarkSeen = useCallback(
    (messageIds: string[]) => {
      if (!room || messageIds.length === 0) return;
      void markMessagesSeen(room.roomId, messageIds);
    },
    [room]
  );

  const handleTypingChange = useCallback(
    (typing: boolean) => {
      if (!effectiveUser || !room) return;
      void updateMemberPresence(effectiveUser, room.roomId, { online: true, typing });
    },
    [effectiveUser, room]
  );

  const handleClearNotes = useCallback(() => {
    if (!room) return;
    void clearRoomMessages(
      room.roomId,
      chatMessages.map((m) => m.id)
    ).catch((err) => reportError(err, 'Could not clear chat messages.'));
  }, [room, chatMessages, reportError]);

  const handleAddMedia = useCallback(
    async (item: Omit<MediaItem, 'id'>): Promise<MediaItem> => {
      if (!effectiveUser || !room) {
        throw new Error('Link your couple space before uploading photos.');
      }
      try {
        return await addRoomMedia(effectiveUser, room.roomId, item);
      } catch (err) {
        reportError(err, 'Could not save uploaded photo to your room.');
        throw err;
      }
    },
    [effectiveUser, room, reportError]
  );

  const handleDeleteMedia = useCallback(
    async (id: string): Promise<void> => {
      if (!room) return;
      try {
        await deleteRoomMedia(room.roomId, id);
      } catch (err) {
        reportError(err, 'Could not delete photo.');
        throw err;
      }
    },
    [room, reportError]
  );

  const handleAddMoment = useCallback(
    async (item: Omit<MomentCheckIn, 'id'>): Promise<MomentCheckIn> => {
      if (!effectiveUser || !room) {
        throw new Error('Link your couple space before posting moments.');
      }
      try {
        return await addRoomMoment(effectiveUser, room.roomId, item);
      } catch (err) {
        reportError(err, 'Could not save moment check-in.');
        throw err;
      }
    },
    [effectiveUser, room, reportError]
  );

  const handleToggleMomentLike = useCallback(
    async (moment: MomentCheckIn): Promise<void> => {
      if (!effectiveUser || !room) return;
      try {
        await toggleRoomMomentLike(effectiveUser, room.roomId, moment);
      } catch (err) {
        reportError(err, 'Could not update reaction.');
      }
    },
    [effectiveUser, room, reportError]
  );

  const handleDeleteMoment = useCallback(
    async (id: string): Promise<void> => {
      if (!room) return;
      try {
        await deleteRoomMoment(room.roomId, id);
      } catch (err) {
        reportError(err, 'Could not delete moment.');
      }
    },
    [room, reportError]
  );

  const partnerPresence = roomMembers.find((m) => m.uid !== effectiveUser?.uid) || null;

  return (
    <div className="min-h-dvh w-full overflow-hidden bg-[#0D0D0F]">
      {/* Strict centered mobile phone shell on larger screens */}
      <div
        className={`relative mx-auto h-dvh w-full max-w-[430px] overflow-hidden shadow-2xl ${
          isUnlocked ? 'bg-[#141118]' : 'bg-[#0D0D0F]'
        }`}
      >
        {!isUnlocked ? (
          <CalculatorShell
            state={calcState}
            onDigit={handleDigit}
            onDecimal={handleDecimal}
            onToggleSign={handleToggleSign}
            onPercent={handlePercent}
            onOperator={handleOperator}
            onEquals={handleEquals}
            onClear={handleClear}
            onBackspace={handleBackspace}
          />
        ) : (
          <div
            className={`h-full w-full transition-[opacity,transform] duration-200 ease-out ${
              vaultEntered ? 'scale-100 opacity-100' : 'scale-[0.985] opacity-0'
            }`}
          >
            {authLoading ? (
              <div className="flex h-dvh w-full flex-col items-center justify-center gap-3 bg-[#141118] text-[#D8C7D1]">
                <Loader2 className="h-6 w-6 animate-spin text-[#F472B6]" />
                <p className="text-xs">Connecting to your private vault…</p>
              </div>
            ) : !effectiveUser ? (
              <AuthOnboarding
                initialPin={secretPin}
                externalError={errorBanner}
                onAuthenticated={handleAuthenticated}
                onLock={lockVault}
              />
            ) : !isLinked || !room ? (
              <PartnerLinking
                user={effectiveUser}
                existingRoom={room}
                externalError={errorBanner}
                onLinked={handleLinked}
                onSignOut={() => void handleSignOut()}
                onLock={lockVault}
              />
            ) : (
              <PrivateVault
                user={effectiveUser}
                room={room}
                specialDays={specialDays}
                secretPin={secretPin}
                autoLockEnabled={autoLockEnabled}
                messages={chatMessages}
                partnerPresence={partnerPresence}
                mediaItems={mediaItems}
                moments={moments}
                errorBanner={errorBanner}
                onDismissError={() => setErrorBanner(null)}
                onSendMessage={handleSendMessage}
                onDeleteMessage={handleDeleteMessage}
                onMarkSeen={handleMarkSeen}
                onSuspendAutoLock={suspendAutoLock}
                onTypingChange={handleTypingChange}
                onClearNotes={handleClearNotes}
                onUpdateAnniversary={handleUpdateAnniversary}
                onUpdatePinnedNote={handleUpdatePinnedNote}
                onSaveSpecialDay={handleSaveSpecialDay}
                onDeleteSpecialDay={handleDeleteSpecialDay}
                onAddMedia={handleAddMedia}
                onDeleteMedia={handleDeleteMedia}
                onAddMoment={handleAddMoment}
                onToggleMomentLike={handleToggleMomentLike}
                onDeleteMoment={handleDeleteMoment}
                onChangePin={handleChangePin}
                onToggleAutoLock={handleToggleAutoLock}
                onSignOut={() => void handleSignOut()}
                onLock={lockVault}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
