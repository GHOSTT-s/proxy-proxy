import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const ADMIN_EMAIL = 'kelvinnanasarpong431@gmail.com';

export function isUserAdmin(user: User | null): boolean {
  if (!user || !user.email || !user.emailVerified) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL;
}

export interface DirectoryUserRecord {
  id: string;
  displayName: string;
  email: string;
  photoUrl: string;
  signInCount: number;
  downloadCount: number;
  lastAction: string;
  firstSeenAtMs: number | null;
  lastSeenAtMs: number | null;
}

export interface LoginEventRecord {
  id: string;
  ownerId: string;
  displayName: string;
  email: string;
  photoUrl: string;
  eventType: 'sign_in' | 'download';
  detail: string;
  createdAtMs: number | null;
}

function clampStr(val: string, max: number, fallback: string): string {
  const cleaned = (val ?? '').trim() || fallback;
  return cleaned.length > max ? cleaned.slice(0, max) : cleaned;
}

async function appendLoginEvent(
  user: User,
  eventType: 'sign_in' | 'download',
  detail: string
): Promise<void> {
  const path = 'loginEvents';
  const displayName = clampStr(
    user.displayName || user.email?.split('@')[0] || 'User',
    120,
    'User'
  );
  const email = clampStr(user.email || '', 254, 'unknown@example.com');
  const photoUrl = user.photoURL ? clampStr(user.photoURL, 512, '') : '';
  const safeDetail = clampStr(detail, 120, eventType === 'sign_in' ? 'Signed in' : 'Downloaded file');

  await addDoc(collection(db, path), {
    ownerId: user.uid,
    displayName,
    email,
    ...(photoUrl ? { photoUrl } : {}),
    eventType,
    detail: safeDetail,
    createdAt: serverTimestamp(),
  });
}

/**
 * Records a user's sign-in once per session so every login enters the admin-only page.
 */
export async function recordUserSignIn(user: User): Promise<void> {
  const path = `userDirectory/${user.uid}`;
  const ref = doc(db, 'userDirectory', user.uid);
  const displayName = clampStr(
    user.displayName || user.email?.split('@')[0] || 'User',
    120,
    'User'
  );
  const email = clampStr(user.email || '', 254, 'unknown@example.com');
  const photoUrl = user.photoURL ? clampStr(user.photoURL, 512, '') : '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName,
        email,
        ...(photoUrl ? { photoUrl } : {}),
        signInCount: 1,
        downloadCount: 0,
        lastAction: 'Signed in',
        firstSeenAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        ...(photoUrl ? { photoUrl } : {}),
        signInCount: increment(1),
        lastAction: 'Signed in',
        lastSeenAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  try {
    await appendLoginEvent(user, 'sign_in', 'Signed in with Google');
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'loginEvents');
  }
}

/**
 * Records a script or OS setup kit download under both the user directory and login log.
 */
export async function recordUserDownload(user: User, actionLabel: string): Promise<void> {
  const ref = doc(db, 'userDirectory', user.uid);
  const safeAction = clampStr(actionLabel, 120, 'Downloaded file');

  try {
    await updateDoc(ref, {
      downloadCount: increment(1),
      lastAction: safeAction,
      lastSeenAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not record download activity:', error);
  }

  try {
    await appendLoginEvent(user, 'download', safeAction);
  } catch (error) {
    console.warn('Could not append download event:', error);
  }
}

function mapDirectoryDoc(id: string, d: Record<string, unknown>): DirectoryUserRecord {
  return {
    id,
    displayName: String(d.displayName || 'User'),
    email: String(d.email || ''),
    photoUrl: String(d.photoUrl || ''),
    signInCount: Number(d.signInCount || 0),
    downloadCount: Number(d.downloadCount || 0),
    lastAction: String(d.lastAction || 'Signed in'),
    firstSeenAtMs: d.firstSeenAt instanceof Timestamp ? d.firstSeenAt.toMillis() : null,
    lastSeenAtMs: d.lastSeenAt instanceof Timestamp ? d.lastSeenAt.toMillis() : null,
  };
}

function mapLoginEventDoc(id: string, d: Record<string, unknown>): LoginEventRecord {
  return {
    id,
    ownerId: String(d.ownerId || ''),
    displayName: String(d.displayName || 'User'),
    email: String(d.email || ''),
    photoUrl: String(d.photoUrl || ''),
    eventType: d.eventType === 'download' ? 'download' : 'sign_in',
    detail: String(d.detail || 'Signed in with Google'),
    createdAtMs: d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : null,
  };
}

/**
 * Admin-only bounded query returning all users who have signed into the app.
 */
export async function listAllDirectoryUsers(): Promise<DirectoryUserRecord[]> {
  const path = 'userDirectory';
  try {
    const q = query(
      collection(db, path),
      orderBy('lastSeenAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => mapDirectoryDoc(docSnap.id, docSnap.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Admin-only bounded query returning recent login and download events.
 */
export async function listRecentLoginEvents(): Promise<LoginEventRecord[]> {
  const path = 'loginEvents';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => mapLoginEventDoc(docSnap.id, docSnap.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Admin-only live subscription for signed-in users directory (bounded to 100).
 */
export function subscribeDirectoryUsers(
  onData: (users: DirectoryUserRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'userDirectory';
  const q = query(
    collection(db, path),
    orderBy('lastSeenAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((docSnap) => mapDirectoryDoc(docSnap.id, docSnap.data())));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Admin-only live subscription for every recorded login and download event (bounded to 100).
 */
export function subscribeLoginEvents(
  onData: (events: LoginEventRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'loginEvents';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((docSnap) => mapLoginEventDoc(docSnap.id, docSnap.data())));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
