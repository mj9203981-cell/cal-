import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, firebaseInitError } from '../firebase.js';
import { validatePin } from '../utils/calculatorEngine';
import {
  ChatMessage,
  MemberPresence,
  sortMessagesChronologically,
} from '../utils/chatLogic';
import {
  SpecialDay,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
} from '../utils/coupleLogic';
import type { MediaItem } from '../utils/memoriesLogic';
import {
  MomentCheckIn,
  getLocalDateKey,
  sortMomentsNewestFirst,
  toggleMomentLike,
} from '../utils/momentsLogic';
import { saveSecretPin } from '../utils/vaultStorage';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  calculatorPin: string;
  roomId: string | null;
  partnerUid: string | null;
  partnerName: string | null;
  mode: 'firebase';
}

export interface PinnedNote {
  text: string;
  authorName: string;
  updatedAt: string;
}

export interface CoupleRoom {
  roomId: string;
  code: string;
  createdBy: string;
  members?: string[];
  memberUids: string[];
  memberNames?: Record<string, string>;
  anniversaryDate: string; // YYYY-MM-DD
  pinnedNote: PinnedNote;
  partnerName?: string;
}

function requireFirebase() {
  if (!auth || !db) {
    throw new Error(
      firebaseInitError ||
        'Firebase is unavailable right now. Check your connection and reload the app.'
    );
  }
  return { firebaseAuth: auth, firestore: db };
}

function readableAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'That email is already registered. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Authentication yet.';
    default:
      return (error as Error)?.message || 'Authentication failed. Please try again.';
  }
}

export function readableFirestoreError(error: unknown, action: string): string {
  const code = (error as { code?: string })?.code || 'unknown';
  const rawMessage =
    (error as { message?: string })?.message ||
    (typeof error === 'string' ? error : 'Unknown Firestore error');
  return `[${code}] (${action}): ${rawMessage}`;
}

export function isLiveFirebaseAvailable(): boolean {
  return Boolean(auth && db);
}

/* ---------- Auth & Profile (Persisted via Firebase Auth + Firestore users/{uid}) ---------- */

export function subscribeAuthUser(
  onUser: (user: UserProfile | null) => void,
  onError?: (message: string) => void
): () => void {
  if (!auth || !db) {
    onError?.(
      firebaseInitError ||
        'Unable to connect to Firebase Authentication. Check your connection and reload.'
    );
    onUser(null);
    return () => {};
  }

  const firebaseAuth = auth;
  const firestore = db;
  let unsubProfile: (() => void) | null = null;

  void setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {
    // Firebase falls back cleanly to default persistence if storage is restricted
  });

  const unsubAuth = onAuthStateChanged(
    firebaseAuth,
    (fbUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (!fbUser) {
        onUser(null);
        return;
      }
      const userRef = doc(firestore, 'users', fbUser.uid);
      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<UserProfile>;
            const pin =
              data.calculatorPin && validatePin(data.calculatorPin)
                ? data.calculatorPin
                : '1402';
            saveSecretPin(pin);
            onUser({
              uid: fbUser.uid,
              email: data.email || fbUser.email || '',
              displayName: data.displayName || fbUser.email?.split('@')[0] || 'You',
              calculatorPin: pin,
              roomId: data.roomId ?? null,
              partnerUid: data.partnerUid ?? null,
              partnerName: data.partnerName ?? null,
              mode: 'firebase',
            });
          } else {
            onUser({
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: fbUser.email?.split('@')[0] || 'You',
              calculatorPin: '1402',
              roomId: null,
              partnerUid: null,
              partnerName: null,
              mode: 'firebase',
            });
          }
        },
        (err) => {
          console.warn('Unable to sync user profile:', err);
          onError?.(readableFirestoreError(err, 'loading your profile'));
        }
      );
    },
    (err) => {
      onError?.(readableAuthError(err));
      onUser(null);
    }
  );

  return () => {
    if (unsubProfile) unsubProfile();
    unsubAuth();
  };
}

export async function signUpAccount(params: {
  email: string;
  password: string;
  displayName: string;
  calculatorPin: string;
}): Promise<UserProfile> {
  const { firebaseAuth, firestore } = requireFirebase();
  const safePin = validatePin(params.calculatorPin) ? params.calculatorPin : '1402';
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName.trim() || cleanEmail.split('@')[0] || 'You';

  try {
    await setPersistence(firebaseAuth, browserLocalPersistence);
    const cred = await createUserWithEmailAndPassword(
      firebaseAuth,
      cleanEmail,
      params.password
    );
    const nowIso = new Date().toISOString();
    const profile: UserProfile = {
      uid: cred.user.uid,
      email: cleanEmail,
      displayName: cleanName,
      calculatorPin: safePin,
      roomId: null,
      partnerUid: null,
      partnerName: null,
      mode: 'firebase',
    };
    await setDoc(doc(firestore, 'users', cred.user.uid), {
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName,
      calculatorPin: profile.calculatorPin,
      roomId: null,
      partnerUid: null,
      partnerName: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    saveSecretPin(safePin);
    return profile;
  } catch (error) {
    throw new Error(readableAuthError(error));
  }
}

export async function signInAccount(params: {
  email: string;
  password: string;
  calculatorPin?: string;
}): Promise<UserProfile> {
  const { firebaseAuth, firestore } = requireFirebase();
  const cleanEmail = params.email.trim().toLowerCase();

  try {
    await setPersistence(firebaseAuth, browserLocalPersistence);
    const cred = await signInWithEmailAndPassword(
      firebaseAuth,
      cleanEmail,
      params.password
    );
    const userRef = doc(firestore, 'users', cred.user.uid);
    const userSnap = await getDoc(userRef);
    const data = userSnap.exists() ? (userSnap.data() as Partial<UserProfile>) : {};
    const hasCustomPin = Boolean(params.calculatorPin && validatePin(params.calculatorPin));
    const pin = hasCustomPin
      ? (params.calculatorPin as string)
      : data.calculatorPin && validatePin(data.calculatorPin)
        ? data.calculatorPin
        : '1402';

    const nowIso = new Date().toISOString();
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: cred.user.uid,
        email: cred.user.email || cleanEmail,
        displayName: cleanEmail.split('@')[0] || 'You',
        calculatorPin: pin,
        roomId: null,
        partnerUid: null,
        partnerName: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    } else if (hasCustomPin) {
      await setDoc(userRef, { calculatorPin: pin, updatedAt: nowIso }, { merge: true });
    }

    saveSecretPin(pin);
    return {
      uid: cred.user.uid,
      email: data.email || cred.user.email || cleanEmail,
      displayName: data.displayName || cleanEmail.split('@')[0] || 'You',
      calculatorPin: pin,
      roomId: data.roomId ?? null,
      partnerUid: data.partnerUid ?? null,
      partnerName: data.partnerName ?? null,
      mode: 'firebase',
    };
  } catch (error) {
    throw new Error(readableAuthError(error));
  }
}

export async function signOutAccount(): Promise<void> {
  const { firebaseAuth } = requireFirebase();
  await firebaseSignOut(firebaseAuth);
}

export async function updateUserPin(user: UserProfile, newPin: string): Promise<void> {
  if (!validatePin(newPin)) {
    throw new Error('PIN must be exactly 4 digits.');
  }
  const { firestore } = requireFirebase();
  try {
    await setDoc(
      doc(firestore, 'users', user.uid),
      {
        calculatorPin: newPin,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    saveSecretPin(newPin);
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'updating your calculator PIN'));
  }
}

/* ---------- Couple Room Linking (Live Firestore rooms/{roomId}) ---------- */

export async function createCoupleRoom(
  user: UserProfile,
  preferredCode?: string
): Promise<{ room: CoupleRoom; updatedUser: UserProfile }> {
  const { firestore } = requireFirebase();
  const code =
    preferredCode && isValidRoomCode(normalizeRoomCode(preferredCode))
      ? normalizeRoomCode(preferredCode)
      : generateRoomCode();
  const roomId = code;
  const nowIso = new Date().toISOString();

  const newRoom: CoupleRoom = {
    roomId,
    code,
    createdBy: user.uid,
    members: [user.uid],
    memberUids: [user.uid],
    memberNames: {
      [user.uid]: user.displayName || 'You',
    },
    anniversaryDate: getLocalDateKey(),
    pinnedNote: { text: '', authorName: '', updatedAt: '' },
  };

  // Step 1: Write parent rooms/{roomId} doc FIRST with members: [user.uid]
  // (No prior getDoc so rules requiring uid in resource.data.members don't block creation)
  try {
    await setDoc(doc(firestore, 'rooms', roomId), {
      ...newRoom,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(readableFirestoreError(error, `setDoc rooms/${roomId}`));
  }

  // Step 2: Update users/{uid} AFTER parent room doc exists
  try {
    await setDoc(
      doc(firestore, 'users', user.uid),
      {
        roomId,
        partnerUid: null,
        partnerName: null,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    throw new Error(readableFirestoreError(error, `setDoc users/${user.uid}`));
  }

  // Step 3: Write rooms/{roomId}/members/{uid} subcollection AFTER parent room doc exists
  try {
    await setDoc(doc(firestore, 'rooms', roomId, 'members', user.uid), {
      uid: user.uid,
      displayName: user.displayName || 'You',
      online: true,
      typing: false,
      lastSeen: nowIso,
    });
  } catch (error) {
    throw new Error(
      readableFirestoreError(error, `setDoc rooms/${roomId}/members/${user.uid}`)
    );
  }

  return {
    room: newRoom,
    updatedUser: { ...user, roomId, partnerUid: null, partnerName: null },
  };
}

export async function joinCoupleRoom(
  user: UserProfile,
  rawCode: string
): Promise<{ room: CoupleRoom; updatedUser: UserProfile }> {
  const { firestore } = requireFirebase();
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(code)) {
    throw new Error('Enter a valid 6-character room code (for example, LUV492).');
  }

  const roomRef = doc(firestore, 'rooms', code);
  const nowIso = new Date().toISOString();

  // Step 1: Add uid to parent rooms/{roomId} doc FIRST via arrayUnion
  // (No prior getDoc so rules checking request.auth.uid in resource.data.members won't reject pre-join reads)
  try {
    await updateDoc(roomRef, {
      members: arrayUnion(user.uid),
      memberUids: arrayUnion(user.uid),
      [`memberNames.${user.uid}`]: user.displayName || 'You',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const errCode = (error as { code?: string })?.code;
    if (errCode === 'not-found') {
      throw new Error(
        `[not-found] (updateDoc rooms/${code}): No room found with code ${code}. Double-check with your partner.`
      );
    }
    throw new Error(readableFirestoreError(error, `updateDoc rooms/${code}`));
  }

  // Step 2: Read the room document now that user.uid is in members
  let existing: CoupleRoom;
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) {
      throw new Error(
        `[not-found] (getDoc rooms/${code}): Room ${code} no longer exists.`
      );
    }
    existing = snap.data() as CoupleRoom;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('[not-found]')) {
      throw error;
    }
    throw new Error(readableFirestoreError(error, `getDoc rooms/${code}`));
  }

  const mergedMembers = Array.from(
    new Set([
      ...(Array.isArray(existing.members) ? existing.members : []),
      ...(Array.isArray(existing.memberUids) ? existing.memberUids : []),
      user.uid,
    ])
  );

  if (mergedMembers.length > 2) {
    throw new Error('This couple space already has two linked partners.');
  }

  const partnerUid =
    existing.createdBy && existing.createdBy !== user.uid
      ? existing.createdBy
      : mergedMembers.find((uid) => uid !== user.uid) || null;

  const existingNames = existing.memberNames || {};
  let partnerName =
    (partnerUid && existingNames[partnerUid]) || existing.partnerName || '';

  // Best-effort lookup of partner display name if not yet stored on the room doc
  if (partnerUid && !partnerName) {
    try {
      const partnerSnap = await getDoc(doc(firestore, 'users', partnerUid));
      if (partnerSnap.exists()) {
        partnerName = (partnerSnap.data() as UserProfile).displayName || '';
      }
    } catch {
      // Strict per-user Firestore rules may restrict reading another user's profile doc
    }
  }

  const resolvedPartnerName = partnerName || 'Partner';
  const nextMemberNames: Record<string, string> = {
    ...existingNames,
    ...(partnerUid ? { [partnerUid]: resolvedPartnerName } : {}),
    [user.uid]: user.displayName || 'You',
  };

  // Step 3: Update users/{uid} AFTER rooms/{roomId} update resolved
  try {
    await setDoc(
      doc(firestore, 'users', user.uid),
      {
        roomId: code,
        partnerUid,
        partnerName: resolvedPartnerName,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    throw new Error(readableFirestoreError(error, `setDoc users/${user.uid}`));
  }

  // Step 4: Write rooms/{roomId}/members/{uid} subcollection AFTER parent update resolved
  try {
    await setDoc(doc(firestore, 'rooms', code, 'members', user.uid), {
      uid: user.uid,
      displayName: user.displayName || 'You',
      online: true,
      typing: false,
      lastSeen: nowIso,
    });
  } catch (error) {
    throw new Error(
      readableFirestoreError(error, `setDoc rooms/${code}/members/${user.uid}`)
    );
  }

  // Best-effort partner profile update (creator also auto-links via rooms/{code} onSnapshot)
  if (partnerUid) {
    try {
      await updateDoc(doc(firestore, 'users', partnerUid), {
        partnerUid: user.uid,
        partnerName: user.displayName || 'Partner',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Creator will still link automatically from rooms/{code} members & memberNames
    }
  }

  return {
    room: {
      ...existing,
      roomId: code,
      code,
      members: mergedMembers,
      memberUids: mergedMembers,
      memberNames: nextMemberNames,
      partnerName: resolvedPartnerName,
    },
    updatedUser: {
      ...user,
      roomId: code,
      partnerUid,
      partnerName: resolvedPartnerName,
    },
  };
}

/* ---------- Room Real-Time Data ---------- */

export function subscribeCoupleRoom(
  roomId: string,
  onRoom: (room: CoupleRoom | null) => void,
  onError?: (message: string) => void
): () => void {
  if (!db) {
    onError?.(firebaseInitError || 'Firestore is unavailable right now.');
    onRoom(null);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => {
      if (snap.exists()) {
        onRoom({ ...(snap.data() as CoupleRoom), roomId: snap.id });
      } else {
        onRoom(null);
      }
    },
    (err) => {
      console.warn('Unable to sync couple room:', err);
      onError?.(readableFirestoreError(err, 'syncing your couple room'));
    }
  );
}

export async function updateRoomAnniversary(
  roomId: string,
  anniversaryDate: string
): Promise<void> {
  const { firestore } = requireFirebase();
  try {
    await updateDoc(doc(firestore, 'rooms', roomId), {
      anniversaryDate,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'updating the anniversary date'));
  }
}

export async function updatePinnedNote(
  user: UserProfile,
  roomId: string,
  text: string
): Promise<PinnedNote> {
  const { firestore } = requireFirebase();
  const note: PinnedNote = {
    text: text.trim(),
    authorName: user.displayName || 'You',
    updatedAt: new Date().toISOString(),
  };

  try {
    await updateDoc(doc(firestore, 'rooms', roomId), {
      pinnedNote: note,
      updatedAt: note.updatedAt,
    });
    return note;
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'saving the pinned love note'));
  }
}

/* ---------- Special Days Subcollection ---------- */

export function subscribeSpecialDays(
  roomId: string,
  onDays: (days: SpecialDay[]) => void,
  onError?: (message: string) => void
): () => void {
  if (!db) {
    onError?.(firebaseInitError || 'Firestore is unavailable right now.');
    return () => {};
  }

  return onSnapshot(
    collection(db, 'rooms', roomId, 'specialDays'),
    (snap) => {
      const items = snap.docs.map((d) => ({ ...(d.data() as SpecialDay), id: d.id }));
      onDays(items);
    },
    (err) => {
      console.warn('Unable to sync special days:', err);
      onError?.(readableFirestoreError(err, 'syncing special days'));
    }
  );
}

export async function upsertSpecialDay(
  user: UserProfile,
  roomId: string,
  day: SpecialDay
): Promise<void> {
  const { firestore } = requireFirebase();
  try {
    await setDoc(doc(firestore, 'rooms', roomId, 'specialDays', day.id), {
      ...day,
      createdBy: day.createdBy || user.displayName || user.uid,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'saving this special day'));
  }
}

export async function removeSpecialDay(roomId: string, dayId: string): Promise<void> {
  const { firestore } = requireFirebase();
  try {
    await deleteDoc(doc(firestore, 'rooms', roomId, 'specialDays', dayId));
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'deleting this special day'));
  }
}

/* ---------- Shared Photos Media Subcollection (Cloudinary URLs) ---------- */

function sortMediaNewestFirst(items: MediaItem[]): MediaItem[] {
  return [...items].sort((a, b) => {
    const tA = Date.parse(a.createdAt || '') || 0;
    const tB = Date.parse(b.createdAt || '') || 0;
    return tB - tA;
  });
}

export function subscribeRoomMedia(
  roomId: string,
  onMedia: (items: MediaItem[]) => void,
  onError?: (message: string) => void
): () => void {
  if (!db) {
    onError?.(firebaseInitError || 'Firestore is unavailable right now.');
    return () => {};
  }

  return onSnapshot(
    collection(db, 'rooms', roomId, 'media'),
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as Omit<MediaItem, 'id'>),
        id: d.id,
      }));
      onMedia(sortMediaNewestFirst(items));
    },
    (err) => {
      console.warn('Unable to sync room media from Firestore:', err);
      onError?.(readableFirestoreError(err, 'syncing shared photos'));
    }
  );
}

export async function addRoomMedia(
  user: UserProfile,
  roomId: string,
  item: Omit<MediaItem, 'id'> & { id?: string }
): Promise<MediaItem> {
  const { firestore } = requireFirebase();
  const id =
    item.id || `media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const saved: MediaItem = {
    ...item,
    id,
    uploadedBy: item.uploadedBy || user.displayName || 'You',
    uploadedByUid: item.uploadedByUid || user.uid,
    createdAt: item.createdAt || new Date().toISOString(),
  };

  const payload: Record<string, unknown> = {
    secure_url: saved.secure_url,
    public_id: saved.public_id,
    type: saved.type,
    category: saved.category,
    caption: saved.caption,
    dateTag: saved.dateTag,
    uploadedBy: saved.uploadedBy,
    uploadedByUid: saved.uploadedByUid,
    createdAt: saved.createdAt,
    source: saved.source || 'cloudinary',
  };
  if (saved.title) payload.title = saved.title;
  if (typeof saved.duration === 'number') payload.duration = saved.duration;
  if (saved.aspectHint) payload.aspectHint = saved.aspectHint;
  if (saved.uploadedByAvatar) payload.uploadedByAvatar = saved.uploadedByAvatar;

  try {
    await setDoc(doc(firestore, 'rooms', roomId, 'media', id), payload);
    return saved;
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'saving photo metadata'));
  }
}

export async function deleteRoomMedia(roomId: string, mediaId: string): Promise<void> {
  const { firestore } = requireFirebase();
  try {
    await deleteDoc(doc(firestore, 'rooms', roomId, 'media', mediaId));
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'deleting this photo'));
  }
}

/* ---------- Moments Check-Ins Subcollection (Cloudinary 3s Clips & GIFs) ---------- */

export function subscribeRoomMoments(
  roomId: string,
  onMoments: (items: MomentCheckIn[]) => void,
  onError?: (message: string) => void
): () => void {
  if (!db) {
    onError?.(firebaseInitError || 'Firestore is unavailable right now.');
    return () => {};
  }

  return onSnapshot(
    collection(db, 'rooms', roomId, 'moments'),
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data() as Partial<MomentCheckIn>;
        return {
          id: d.id,
          secure_url: data.secure_url || '',
          public_id: data.public_id || d.id,
          type: data.type === 'video' ? 'video' : 'gif',
          caption: data.caption || '',
          uploadedBy: data.uploadedBy || 'Partner',
          uploadedByUid: data.uploadedByUid || '',
          uploadedByAvatar: data.uploadedByAvatar,
          timestamp: data.timestamp || new Date().toISOString(),
          dateKey:
            data.dateKey || getLocalDateKey(new Date(data.timestamp || Date.now())),
          duration: data.duration,
          likedBy: Array.isArray(data.likedBy) ? data.likedBy : [],
          source: data.source || 'cloudinary',
        } satisfies MomentCheckIn;
      });
      onMoments(sortMomentsNewestFirst(items));
    },
    (err) => {
      console.warn('Unable to sync room moments from Firestore:', err);
      onError?.(readableFirestoreError(err, 'syncing moments'));
    }
  );
}

export async function addRoomMoment(
  user: UserProfile,
  roomId: string,
  item: Omit<MomentCheckIn, 'id'> & { id?: string }
): Promise<MomentCheckIn> {
  const { firestore } = requireFirebase();
  const id =
    item.id || `moment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = item.timestamp || new Date().toISOString();
  const saved: MomentCheckIn = {
    ...item,
    id,
    uploadedBy: item.uploadedBy || user.displayName || 'You',
    uploadedByUid: item.uploadedByUid || user.uid,
    timestamp,
    dateKey: item.dateKey || getLocalDateKey(new Date(timestamp)),
    likedBy: Array.isArray(item.likedBy) ? item.likedBy : [],
    source: item.source || 'cloudinary',
  };

  const payload: Record<string, unknown> = {
    secure_url: saved.secure_url,
    public_id: saved.public_id,
    type: saved.type,
    caption: saved.caption,
    uploadedBy: saved.uploadedBy,
    uploadedByUid: saved.uploadedByUid,
    timestamp: saved.timestamp,
    dateKey: saved.dateKey,
    likedBy: saved.likedBy,
    source: saved.source,
  };
  if (typeof saved.duration === 'number') payload.duration = saved.duration;
  if (saved.uploadedByAvatar) payload.uploadedByAvatar = saved.uploadedByAvatar;

  try {
    await setDoc(doc(firestore, 'rooms', roomId, 'moments', id), payload);
    return saved;
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'saving your moment'));
  }
}

export async function toggleRoomMomentLike(
  user: UserProfile,
  roomId: string,
  moment: MomentCheckIn
): Promise<string[]> {
  const { firestore } = requireFirebase();
  const nextLikes = toggleMomentLike(moment.likedBy || [], user.uid);
  try {
    await updateDoc(doc(firestore, 'rooms', roomId, 'moments', moment.id), {
      likedBy: nextLikes,
    });
    return nextLikes;
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'updating the reaction'));
  }
}

export async function deleteRoomMoment(roomId: string, momentId: string): Promise<void> {
  const { firestore } = requireFirebase();
  try {
    await deleteDoc(doc(firestore, 'rooms', roomId, 'moments', momentId));
  } catch (error) {
    throw new Error(readableFirestoreError(error, 'deleting this moment'));
  }
}

/* ---------- Real-Time Chat Messages & Member Presence ---------- */

function toIsoTimestamp(value: unknown, fallbackMs?: number): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const dt = (value as { toDate: () => Date }).toDate();
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  if (typeof fallbackMs === 'number' && Number.isFinite(fallbackMs)) {
    return new Date(fallbackMs).toISOString();
  }
  return new Date().toISOString();
}

export function subscribeRoomMessages(
  roomId: string,
  onMessages: (items: ChatMessage[]) => void,
  onError?: (message: string) => void
): () => void {
  if (!db) {
    onError?.(firebaseInitError || 'Firestore is unavailable right now.');
    return () => {};
  }

  const q = query(
    collection(db, 'rooms', roomId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>;
        const clientCreatedAt =
          typeof data.clientCreatedAt === 'number' && Number.isFinite(data.clientCreatedAt)
            ? data.clientCreatedAt
            : undefined;
        return {
          id: d.id,
          clientId: typeof data.clientId === 'string' ? data.clientId : undefined,
          senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
          senderName: typeof data.senderName === 'string' ? data.senderName : 'Partner',
          text: typeof data.text === 'string' ? data.text : undefined,
          stickerId: data.stickerId as ChatMessage['stickerId'],
          mediaUrl: typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
          mediaPublicId: typeof data.mediaPublicId === 'string' ? data.mediaPublicId : undefined,
          mediaType:
            data.mediaType === 'video'
              ? 'video'
              : data.mediaType === 'image'
                ? 'image'
                : undefined,
          createdAt: toIsoTimestamp(data.createdAt, clientCreatedAt),
          clientCreatedAt,
          seen: Boolean(data.seen),
          deliveryStatus: d.metadata.hasPendingWrites ? 'sending' : 'sent',
        } satisfies ChatMessage;
      });
      onMessages(sortMessagesChronologically(items));
    },
    (err) => {
      console.warn('Unable to sync chat messages:', err);
      onError?.(readableFirestoreError(err, 'syncing chat messages'));
    }
  );
}

export async function sendRoomMessage(
  user: UserProfile,
  roomId: string,
  payload: Omit<ChatMessage, 'id' | 'senderUid' | 'senderName' | 'createdAt'>
): Promise<ChatMessage> {
  const { firestore } = requireFirebase();
  const clientCreatedAt =
    typeof payload.clientCreatedAt === 'number' && Number.isFinite(payload.clientCreatedAt)
      ? payload.clientCreatedAt
      : Date.now();
  const clientId =
    payload.clientId || `cli-${clientCreatedAt}-${Math.random().toString(36).slice(2, 8)}`;

  const firestorePayload: Record<string, unknown> = {
    clientId,
    senderUid: user.uid,
    senderName: user.displayName || 'You',
    createdAt: serverTimestamp(),
    clientCreatedAt,
    seen: Boolean(payload.seen),
  };
  if (payload.text) firestorePayload.text = payload.text;
  if (payload.stickerId) firestorePayload.stickerId = payload.stickerId;
  if (payload.mediaUrl) firestorePayload.mediaUrl = payload.mediaUrl;
  if (payload.mediaPublicId) firestorePayload.mediaPublicId = payload.mediaPublicId;
  if (payload.mediaType) firestorePayload.mediaType = payload.mediaType;

  try {
    const docRef = await addDoc(
      collection(firestore, 'rooms', roomId, 'messages'),
      firestorePayload
    );
    return {
      id: docRef.id,
      clientId,
      senderUid: user.uid,
      senderName: user.displayName || 'You',
      createdAt: new Date(clientCreatedAt).toISOString(),
      clientCreatedAt,
      seen: Boolean(payload.seen),
      deliveryStatus: 'sent',
      ...(payload.text ? { text: payload.text } : {}),
      ...(payload.stickerId ? { stickerId: payload.stickerId } : {}),
      ...(payload.mediaUrl ? { mediaUrl: payload.mediaUrl } : {}),
      ...(payload.mediaPublicId ? { mediaPublicId: payload.mediaPublicId } : {}),
      ...(payload.mediaType ? { mediaType: payload.mediaType } : {}),
    };
  } catch (error) {
    throw new Error(readableFirestoreError(error, `addDoc rooms/${roomId}/messages`));
  }
}

export async function deleteRoomMessage(
  roomId: string,
  messageId: string
): Promise<void> {
  const { firestore } = requireFirebase();
  try {
    await deleteDoc(doc(firestore, 'rooms', roomId, 'messages', messageId));
  } catch (error) {
    throw new Error(readableFirestoreError(error, `deleteDoc rooms/${roomId}/messages/${messageId}`));
  }
}

export async function clearRoomMessages(
  roomId: string,
  messageIds: readonly string[]
): Promise<void> {
  const { firestore } = requireFirebase();
  try {
    await Promise.all(
      messageIds.map((id) => deleteDoc(doc(firestore, 'rooms', roomId, 'messages', id)))
    );
  } catch (error) {
    throw new Error(readableFirestoreError(error, `clearing rooms/${roomId}/messages`));
  }
}

export async function markMessagesSeen(
  roomId: string,
  messageIds: readonly string[]
): Promise<void> {
  if (!db || messageIds.length === 0) return;
  const firestore = db;
  try {
    await Promise.all(
      messageIds.map((id) =>
        updateDoc(doc(firestore, 'rooms', roomId, 'messages', id), {
          seen: true,
        })
      )
    );
  } catch (err) {
    // Non-blocking best-effort read receipt update
    console.warn('Could not mark messages as seen:', err);
  }
}

export function subscribeRoomMembers(
  roomId: string,
  onMembers: (members: MemberPresence[]) => void,
  onError?: (message: string) => void
): () => void {
  if (!db) {
    onError?.(firebaseInitError || 'Firestore is unavailable right now.');
    return () => {};
  }

  return onSnapshot(
    collection(db, 'rooms', roomId, 'members'),
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data() as Partial<MemberPresence> & { isTyping?: boolean };
        const typingNow = Boolean(data.isTyping ?? data.typing);
        return {
          uid: d.id,
          displayName: data.displayName || 'Partner',
          online: Boolean(data.online),
          typing: typingNow,
          isTyping: typingNow,
          lastSeen: data.lastSeen || '',
        } satisfies MemberPresence;
      });
      onMembers(list);
    },
    (err) => {
      console.warn('Unable to sync room presence:', err);
      onError?.(readableFirestoreError(err, 'syncing online presence'));
    }
  );
}

export async function updateMemberPresence(
  user: UserProfile,
  roomId: string,
  state: { online: boolean; typing: boolean }
): Promise<void> {
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'rooms', roomId, 'members', user.uid),
      {
        uid: user.uid,
        displayName: user.displayName || 'You',
        online: state.online,
        isTyping: state.typing,
        typing: state.typing,
        lastSeen: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Presence update failed:', err);
  }
}
