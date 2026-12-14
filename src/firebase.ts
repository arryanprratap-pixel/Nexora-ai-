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
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  isUnlimitedCreditEmail,
  STARTER_CREDIT_TENTHS,
} from './utils/creditsConfig';
import type {
  AccountCreditRecord,
  PaymentRequestRecord,
} from './types/nexora';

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

function timestampToMs(v: unknown): number {
  if (v && typeof (v as { toMillis?: () => number }).toMillis === 'function') {
    return (v as { toMillis: () => number }).toMillis();
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    return v;
  }
  return Date.now();
}

function mapFirestoreUserDoc(docId: string, data: Record<string, unknown>): AccountCreditRecord {
  const email = typeof data.email === 'string' && data.email.trim()
    ? data.email.trim().slice(0, 160)
    : `${docId.slice(0, 16)}@nexora.user`;
  const displayName = typeof data.displayName === 'string' && data.displayName.trim()
    ? data.displayName.trim().slice(0, 100)
    : email.split('@')[0] || 'Creator';
  const creditTenths =
    typeof data.creditTenths === 'number' && Number.isFinite(data.creditTenths)
      ? Math.max(0, Math.round(data.creditTenths))
      : STARTER_CREDIT_TENTHS;
  const banUntil =
    data.banUntil === -1 || (typeof data.banUntil === 'number' && Number.isFinite(data.banUntil))
      ? data.banUntil
      : null;

  return {
    uid: typeof data.uid === 'string' && data.uid ? data.uid : docId,
    email,
    displayName,
    ...(typeof data.photoURL === 'string' && data.photoURL ? { photoURL: data.photoURL } : {}),
    creditTenths,
    isUnlimited: Boolean(data.isUnlimited) || isUnlimitedCreditEmail(email),
    banUntil,
    ...(typeof data.banReason === 'string' && data.banReason ? { banReason: data.banReason } : {}),
    totalChatsUsed:
      typeof data.totalChatsUsed === 'number' && Number.isFinite(data.totalChatsUsed)
        ? Math.max(0, Math.round(data.totalChatsUsed))
        : 0,
    totalAppsBuilt:
      typeof data.totalAppsBuilt === 'number' && Number.isFinite(data.totalAppsBuilt)
        ? Math.max(0, Math.round(data.totalAppsBuilt))
        : 0,
    createdAt: timestampToMs(data.createdAt),
    updatedAt: timestampToMs(data.updatedAt),
  };
}

function mapFirestorePaymentDoc(docId: string, data: Record<string, unknown>): PaymentRequestRecord {
  const statusRaw = String(data.status || 'pending');
  const status: PaymentRequestRecord['status'] =
    statusRaw === 'approved' || statusRaw === 'rejected' ? statusRaw : 'pending';
  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    uid: String(data.uid || ''),
    email: String(data.email || ''),
    displayName: String(data.displayName || 'Creator'),
    creditsAmount: Math.max(0, Math.round(Number(data.creditsAmount) || 0)),
    amountInr: Math.max(0, Number(data.amountInr) || 0),
    confirmationId: typeof data.confirmationId === 'string' ? data.confirmationId : '',
    status,
    ...(typeof data.adminNote === 'string' && data.adminNote ? { adminNote: data.adminNote } : {}),
    createdAt: timestampToMs(data.createdAt),
    ...(data.resolvedAt ? { resolvedAt: timestampToMs(data.resolvedAt) } : {}),
  };
}

export async function syncUserProfileDoc(user: User): Promise<AccountCreditRecord | null> {
  if (!user || user.isAnonymous) return null;
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(firestore, 'users', user.uid);
    const snap = await getDoc(userRef).catch(() => null);
    const email = (user.email || `${user.uid}@nexora.local`).slice(0, 160);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 100);

    if (!snap || !snap.exists()) {
      const createData: Record<string, unknown> = {
        uid: user.uid,
        email,
        displayName,
        creditTenths: STARTER_CREDIT_TENTHS,
        isUnlimited: Boolean(user.emailVerified && isUnlimitedCreditEmail(email)),
        banUntil: null,
        totalChatsUsed: 0,
        totalAppsBuilt: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) {
        createData.photoURL = user.photoURL.slice(0, 512);
      }
      await setDoc(userRef, createData);
      const createdSnap = await getDoc(userRef).catch(() => null);
      if (createdSnap?.exists()) {
        return mapFirestoreUserDoc(user.uid, createdSnap.data() as Record<string, unknown>);
      }
      return null;
    }

    const patch: Record<string, unknown> = {
      displayName,
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      patch.photoURL = user.photoURL.slice(0, 512);
    }
    await updateDoc(userRef, patch);
    return mapFirestoreUserDoc(user.uid, snap.data() as Record<string, unknown>);
  } catch (err) {
    console.warn('Could not sync user profile doc:', err);
    if (err instanceof Error && /permission/i.test(err.message)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return null;
  }
}

export async function syncOwnerUsageToFirestore(
  user: User | null,
  account: AccountCreditRecord
): Promise<void> {
  if (!user || user.isAnonymous || user.uid !== account.uid) return;
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(firestore, 'users', user.uid);
    const snap = await getDoc(userRef).catch(() => null);
    if (!snap || !snap.exists()) return;
    const data = snap.data() as Record<string, unknown>;
    const existingTenths =
      typeof data.creditTenths === 'number' && Number.isFinite(data.creditTenths)
        ? Math.max(0, Math.round(data.creditTenths))
        : STARTER_CREDIT_TENTHS;
    const existingChats =
      typeof data.totalChatsUsed === 'number' && Number.isFinite(data.totalChatsUsed)
        ? Math.max(0, Math.round(data.totalChatsUsed))
        : 0;
    const existingApps =
      typeof data.totalAppsBuilt === 'number' && Number.isFinite(data.totalAppsBuilt)
        ? Math.max(0, Math.round(data.totalAppsBuilt))
        : 0;

    // Owner rule allows equal-or-lower creditTenths and non-decreasing usage counters
    const nextTenths = Math.min(
      existingTenths,
      Math.max(0, Math.round(account.creditTenths))
    );
    const nextChats = Math.max(existingChats, Math.round(account.totalChatsUsed || 0));
    const nextApps = Math.max(existingApps, Math.round(account.totalAppsBuilt || 0));

    if (
      nextTenths === existingTenths &&
      nextChats === existingChats &&
      nextApps === existingApps &&
      typeof data.creditTenths === 'number'
    ) {
      return;
    }

    await updateDoc(userRef, {
      creditTenths: nextTenths,
      totalChatsUsed: nextChats,
      totalAppsBuilt: nextApps,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Firestore usage sync skipped:', path, err);
  }
}

export async function createPaymentRequestInFirestore(
  user: User | null,
  payment: PaymentRequestRecord
): Promise<void> {
  if (!user || !user.emailVerified || user.uid !== payment.uid) return;
  const { db: firestore } = ensureFirebaseInitialized();
  const safeId = sanitizeDocId(payment.id);
  const path = `paymentRequests/${safeId}`;
  try {
    await syncUserProfileDoc(user);
    const reqRef = doc(firestore, 'paymentRequests', safeId);
    await setDoc(reqRef, {
      id: safeId,
      uid: user.uid,
      email: (payment.email || user.email || `${user.uid}@nexora.local`).slice(0, 160),
      displayName: (payment.displayName || user.displayName || 'Creator').slice(0, 100),
      creditsAmount: Math.max(10, Math.min(10000, Math.round(payment.creditsAmount))),
      amountInr: Math.max(2, Math.min(2000, Number(payment.amountInr))),
      ...(payment.confirmationId
        ? { confirmationId: payment.confirmationId.trim().slice(0, 120) }
        : {}),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Cloud payment request save skipped:', path, err);
  }
}

export async function loadMyPaymentRequestsFromFirestore(
  user: User | null
): Promise<PaymentRequestRecord[]> {
  if (!user || !user.emailVerified) return [];
  const { db: firestore } = ensureFirebaseInitialized();
  const path = 'paymentRequests';
  try {
    const q = query(
      collection(firestore, 'paymentRequests'),
      where('uid', '==', user.uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapFirestorePaymentDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    console.warn('My payment requests read skipped:', path, err);
    return [];
  }
}

export async function fetchAllUsersFromFirestore(
  adminUser: User | null
): Promise<AccountCreditRecord[]> {
  if (!adminUser || !adminUser.emailVerified || !isUnlimitedCreditEmail(adminUser.email)) {
    return [];
  }
  const { db: firestore } = ensureFirebaseInitialized();
  const path = 'users';
  try {
    const allUsers: AccountCreditRecord[] = [];
    let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
    for (let page = 0; page < 10; page++) {
      const q: Query<DocumentData> = lastDoc
        ? query(collection(firestore, 'users'), orderBy(documentId()), startAfter(lastDoc), limit(500))
        : query(collection(firestore, 'users'), orderBy(documentId()), limit(500));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      if (snap.empty) break;
      for (const d of snap.docs) {
        allUsers.push(mapFirestoreUserDoc(d.id, d.data() as Record<string, unknown>));
      }
      if (snap.docs.length < 500) break;
      lastDoc = snap.docs[snap.docs.length - 1];
    }
    return allUsers.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAllPaymentRequestsFromFirestore(
  adminUser: User | null
): Promise<PaymentRequestRecord[]> {
  if (!adminUser || !adminUser.emailVerified || !isUnlimitedCreditEmail(adminUser.email)) {
    return [];
  }
  const { db: firestore } = ensureFirebaseInitialized();
  const path = 'paymentRequests';
  try {
    const allRequests: PaymentRequestRecord[] = [];
    let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
    for (let page = 0; page < 5; page++) {
      const q: Query<DocumentData> = lastDoc
        ? query(collection(firestore, 'paymentRequests'), orderBy(documentId()), startAfter(lastDoc), limit(500))
        : query(collection(firestore, 'paymentRequests'), orderBy(documentId()), limit(500));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      if (snap.empty) break;
      for (const d of snap.docs) {
        allRequests.push(mapFirestorePaymentDoc(d.id, d.data() as Record<string, unknown>));
      }
      if (snap.docs.length < 500) break;
      lastDoc = snap.docs[snap.docs.length - 1];
    }
    return allRequests.sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminUpsertUserInFirestore(
  adminUser: User | null,
  account: AccountCreditRecord
): Promise<void> {
  if (!adminUser || !adminUser.emailVerified || !isUnlimitedCreditEmail(adminUser.email)) {
    return;
  }
  const safeUid = sanitizeDocId(account.uid);
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `users/${safeUid}`;
  try {
    const userRef = doc(firestore, 'users', safeUid);
    const snap = await getDoc(userRef).catch(() => null);
    const cleanEmail = (account.email || `${safeUid}@nexora.user`).slice(0, 160);
    const cleanName = (account.displayName || 'NEXORA Creator').slice(0, 100);
    const cleanCredits = Math.max(0, Math.min(10000000, Math.round(account.creditTenths)));
    const cleanBanUntil =
      account.banUntil === -1 || (typeof account.banUntil === 'number' && account.banUntil > 0)
        ? Math.round(account.banUntil)
        : null;
    const cleanReason = account.banReason ? account.banReason.trim().slice(0, 240) : '';

    if (!snap || !snap.exists()) {
      await setDoc(userRef, {
        uid: safeUid,
        email: cleanEmail.length >= 3 ? cleanEmail : `${safeUid}@nexora.user`,
        displayName: cleanName || 'NEXORA Creator',
        ...(account.photoURL ? { photoURL: account.photoURL.slice(0, 512) } : {}),
        creditTenths: cleanCredits,
        isUnlimited: Boolean(account.isUnlimited),
        banUntil: cleanBanUntil,
        ...(cleanReason ? { banReason: cleanReason } : {}),
        totalChatsUsed: Math.max(0, Math.round(account.totalChatsUsed || 0)),
        totalAppsBuilt: Math.max(0, Math.round(account.totalAppsBuilt || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await updateDoc(userRef, {
      displayName: cleanName || 'NEXORA Creator',
      ...(account.photoURL ? { photoURL: account.photoURL.slice(0, 512) } : {}),
      creditTenths: cleanCredits,
      isUnlimited: Boolean(account.isUnlimited),
      banUntil: cleanBanUntil,
      banReason: cleanBanUntil && cleanReason ? cleanReason : deleteField(),
      totalChatsUsed: Math.max(0, Math.round(account.totalChatsUsed || 0)),
      totalAppsBuilt: Math.max(0, Math.round(account.totalAppsBuilt || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminResolvePaymentInFirestore(
  adminUser: User | null,
  payment: PaymentRequestRecord,
  action: 'approve' | 'reject',
  adminNote?: string
): Promise<void> {
  if (!adminUser || !adminUser.emailVerified || !isUnlimitedCreditEmail(adminUser.email)) {
    return;
  }
  const safeId = sanitizeDocId(payment.id);
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `paymentRequests/${safeId}`;
  try {
    const reqRef = doc(firestore, 'paymentRequests', safeId);
    const snap = await getDoc(reqRef).catch(() => null);
    if (!snap || !snap.exists()) return;
    const existingData = snap.data() as Record<string, unknown>;
    if (existingData.status !== 'pending') return;

    await updateDoc(reqRef, {
      status: action === 'approve' ? 'approved' : 'rejected',
      ...(adminNote?.trim() ? { adminNote: adminNote.trim().slice(0, 200) } : {}),
      resolvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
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
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || user.uid),
        category: (data.category as CloudHistoryPayload['category']) || 'chat',
        title: String(data.title || 'Untitled'),
        subtitle: String(data.subtitle || 'Cloud History'),
        prompt: typeof data.prompt === 'string' ? data.prompt : undefined,
        engine: typeof data.engine === 'string' ? data.engine : undefined,
        summary: typeof data.summary === 'string' ? data.summary : undefined,
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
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
