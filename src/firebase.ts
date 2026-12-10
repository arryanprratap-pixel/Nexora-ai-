import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

function ensureFirebaseInitialized(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!app) {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!auth) {
    auth = getAuth(app);
  }
  if (!db) {
    const dbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
    db = dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
  return { app, auth, db };
}

export function getFirebaseAuth(): Auth {
  return ensureFirebaseInitialized().auth;
}

export function getFirebaseDb(): Firestore {
  return ensureFirebaseInitialized().db;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentAuth = getFirebaseAuth();
  const user = currentAuth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid,
      email: user?.email,
      emailVerified: user?.emailVerified,
      isAnonymous: user?.isAnonymous,
      tenantId: user?.tenantId,
      providerInfo:
        user?.providerData.map((p) => ({
          providerId: p.providerId,
          displayName: p.displayName,
          email: p.email,
          photoUrl: p.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    const { db: firestore } = ensureFirebaseInitialized();
    await getDocFromServer(doc(firestore, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function subscribeToAuthState(callback: (user: User | null) => void): () => void {
  const { auth: firebaseAuth } = ensureFirebaseInitialized();
  return onAuthStateChanged(firebaseAuth, callback);
}

export async function checkGoogleRedirectResult(): Promise<User | null> {
  try {
    const { auth: firebaseAuth } = ensureFirebaseInitialized();
    const res = await getRedirectResult(firebaseAuth);
    return res?.user ?? null;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const { auth: firebaseAuth } = ensureFirebaseInitialized();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(firebaseAuth, provider);
    return cred.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(firebaseAuth, provider);
      throw new Error('Redirecting to Google Sign-In...');
    }
    throw err;
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const { auth: firebaseAuth } = ensureFirebaseInitialized();
  const cred = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  const cleanName = displayName.trim() || email.split('@')[0] || 'Creator';
  await updateProfile(cred.user, { displayName: cleanName });
  await sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const { auth: firebaseAuth } = ensureFirebaseInitialized();
  const cred = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  return cred.user;
}

export async function resendVerificationEmail(): Promise<void> {
  const { auth: firebaseAuth } = ensureFirebaseInitialized();
  if (firebaseAuth.currentUser && !firebaseAuth.currentUser.emailVerified) {
    await sendEmailVerification(firebaseAuth.currentUser);
  }
}

export async function signOutFirebase(): Promise<void> {
  const { auth: firebaseAuth } = ensureFirebaseInitialized();
  await signOut(firebaseAuth);
}

export interface CloudHistoryPayload {
  id: string;
  category: 'game' | 'video' | 'published' | 'chat' | 'image' | 'coding' | 'tts';
  title: string;
  subtitle: string;
  prompt?: string;
  engine?: string;
  summary?: string;
}

export interface CloudHistoryRecord extends CloudHistoryPayload {
  ownerId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

function sanitizeDocId(raw: string): string {
  const clean = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || `item_${Date.now()}`;
}

export async function syncUserProfileDoc(user: User): Promise<void> {
  if (!user || !user.emailVerified) return;
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(firestore, 'users', user.uid);
    const snap = await getDoc(userRef).catch(() => null);
    const baseData: Record<string, unknown> = {
      uid: user.uid,
      email: (user.email || `${user.uid}@nexora.local`).slice(0, 160),
      displayName: (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 100),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      baseData.photoURL = user.photoURL.slice(0, 512);
    }
    if (!snap || !snap.exists()) {
      baseData.createdAt = serverTimestamp();
      await setDoc(userRef, baseData);
    } else {
      await setDoc(
        userRef,
        {
          displayName: baseData.displayName,
          ...(user.photoURL ? { photoURL: baseData.photoURL } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('Could not sync user profile doc:', err);
    if (err instanceof Error && /permission/i.test(err.message)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function saveCloudHistoryItem(
  user: User | null,
  item: CloudHistoryPayload
): Promise<void> {
  if (!user || !user.emailVerified) return;
  const { db: firestore } = ensureFirebaseInitialized();
  const safeId = sanitizeDocId(item.id);
  const path = `users/${user.uid}/history/${safeId}`;
  try {
    await syncUserProfileDoc(user);
    const itemRef = doc(firestore, 'users', user.uid, 'history', safeId);
    const existingSnap = await getDoc(itemRef).catch(() => null);
    const mutableFields: Record<string, unknown> = {
      title: (item.title || 'Untitled').slice(0, 160),
      subtitle: (item.subtitle || 'Saved creation').slice(0, 240),
      ...(item.prompt ? { prompt: item.prompt.slice(0, 4000) } : {}),
      ...(item.engine ? { engine: item.engine.slice(0, 40) } : {}),
      ...(item.summary ? { summary: item.summary.slice(0, 4000) } : {}),
      updatedAt: serverTimestamp(),
    };

    if (!existingSnap || !existingSnap.exists()) {
      await setDoc(itemRef, {
        id: safeId,
        ownerId: user.uid,
        category: item.category,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(itemRef, mutableFields, { merge: true });
    }
  } catch (err) {
    console.warn('Cloud history save skipped:', path, err);
  }
}

export async function loadCloudHistoryItems(user: User | null): Promise<CloudHistoryRecord[]> {
  if (!user || !user.emailVerified) return [];
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `users/${user.uid}/history`;
  try {
    const q = query(
      collection(firestore, 'users', user.uid, 'history'),
      orderBy('updatedAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const toMs = (v: unknown): number => {
        if (v && typeof (v as { toMillis?: () => number }).toMillis === 'function') {
          return (v as { toMillis: () => number }).toMillis();
        }
        return Date.now();
      };
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || user.uid),
        category: (data.category as CloudHistoryPayload['category']) || 'chat',
        title: String(data.title || 'Untitled'),
        subtitle: String(data.subtitle || 'Cloud History'),
        prompt: typeof data.prompt === 'string' ? data.prompt : undefined,
        engine: typeof data.engine === 'string' ? data.engine : undefined,
        summary: typeof data.summary === 'string' ? data.summary : undefined,
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    console.warn('Cloud history read skipped:', path, err);
    return [];
  }
}

export async function deleteCloudHistoryItem(user: User | null, itemId: string): Promise<void> {
  if (!user || !user.emailVerified) return;
  const { db: firestore } = ensureFirebaseInitialized();
  const safeId = sanitizeDocId(itemId);
  try {
    await deleteDoc(doc(firestore, 'users', user.uid, 'history', safeId));
  } catch (err) {
    console.warn('Cloud history delete skipped:', err);
  }
}
