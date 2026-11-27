import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const COACH_EMAIL = 'kim.ttvp1@gmail.com';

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function isCoachUser(user: User | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified && user.email && user.email.toLowerCase() === COACH_EMAIL);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : '';
  const cleaned = str.length > 0 ? str : fallback;
  return cleaned.slice(0, maxLen);
}

function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return null as unknown as T;
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : null) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function asPlainMap(val: unknown, fallback: Record<string, unknown> = {}): Record<string, unknown> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return stripUndefinedDeep(val as Record<string, unknown>);
  }
  return fallback;
}

function normalizeGoal(val: unknown): 'fatloss' | 'musclegain' | 'maintain' {
  if (val === 'musclegain' || val === 'maintain') return val;
  return 'fatloss';
}

function normalizeDateStr(val: unknown): string {
  if (typeof val === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(val)) return val;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeWeekKey(val: unknown): string {
  if (typeof val === 'string' && /^[0-9]{4}-W[0-9]{2}$/.test(val)) return val;
  const now = new Date();
  const y = now.getFullYear();
  return `${y}-W01`;
}

function normalizeMonthKey(val: unknown): string {
  if (typeof val === 'string' && /^[0-9]{4}-[0-9]{2}$/.test(val)) return val;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export interface WorkspacePayloadInput {
  displayName?: string;
  goal?: string;
  leaderboardOptIn?: boolean;
  profile?: Record<string, unknown>;
  habits?: unknown[];
  logs?: Record<string, unknown>;
  progress?: Record<string, unknown>;
  checkins?: Record<string, unknown>;
  freezes?: Record<string, unknown>;
  medals?: Record<string, unknown>;
  bodyLogs?: unknown[];
  settings?: Record<string, unknown>;
}

export interface LeaderboardPayloadInput {
  displayName?: string;
  goal?: string;
  isVisible?: boolean;
  todayRate?: number;
  todayCompleted?: number;
  todayTotal?: number;
  weeklyXp?: number;
  weeklyRate?: number;
  monthlyXp?: number;
  monthlyRate?: number;
  totalXp?: number;
  currentStreak?: number;
  bestStreak?: number;
  medalsCount?: number;
  lastActiveDate?: string;
  weekKey?: string;
  monthKey?: string;
}

export interface LeaderboardRecord {
  uid: string;
  displayName: string;
  photoURL: string;
  goal: 'fatloss' | 'musclegain' | 'maintain';
  isVisible: boolean;
  todayRate: number;
  todayCompleted: number;
  todayTotal: number;
  weeklyXp: number;
  weeklyRate: number;
  monthlyXp: number;
  monthlyRate: number;
  totalXp: number;
  currentStreak: number;
  bestStreak: number;
  medalsCount: number;
  lastActiveDate: string;
  weekKey: string;
  monthKey: string;
  updatedAtMs: number;
}

const knownWorkspaceExists = new Set<string>();
const knownLeaderboardExists = new Set<string>();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  knownWorkspaceExists.clear();
  knownLeaderboardExists.clear();
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function loadUserWorkspace(uid: string): Promise<Record<string, unknown> | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      knownWorkspaceExists.add(uid);
      return snap.data() as Record<string, unknown>;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserWorkspace(
  user: User,
  input: WorkspacePayloadInput
): Promise<void> {
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const mutableFields = {
    displayName: clampStr(input.displayName || user.displayName, 60, 'Học viên KN'),
    email: clampStr(user.email, 120, ''),
    photoURL: clampStr(user.photoURL, 500, ''),
    goal: normalizeGoal(input.goal),
    leaderboardOptIn: input.leaderboardOptIn !== false,
    profile: asPlainMap(input.profile),
    habits: stripUndefinedDeep(Array.isArray(input.habits) ? input.habits.slice(0, 60) : []),
    logs: asPlainMap(input.logs),
    progress: asPlainMap(input.progress),
    checkins: asPlainMap(input.checkins),
    freezes: asPlainMap(input.freezes),
    medals: asPlainMap(input.medals),
    bodyLogs: stripUndefinedDeep(Array.isArray(input.bodyLogs) ? input.bodyLogs.slice(-365) : []),
    settings: asPlainMap(input.settings, { soundEnabled: true }),
    updatedAt: serverTimestamp(),
  };

  try {
    let exists = knownWorkspaceExists.has(uid);
    if (!exists) {
      const existingSnap = await getDoc(ref);
      exists = existingSnap.exists();
      if (exists) knownWorkspaceExists.add(uid);
    }

    if (exists) {
      try {
        await updateDoc(ref, mutableFields);
      } catch (updateErr) {
        const code = (updateErr as { code?: string })?.code || '';
        if (code === 'not-found') {
          await setDoc(ref, { uid, ...mutableFields, createdAt: serverTimestamp() });
          knownWorkspaceExists.add(uid);
        } else {
          throw updateErr;
        }
      }
    } else {
      await setDoc(ref, {
        uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
      knownWorkspaceExists.add(uid);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveLeaderboardEntry(
  user: User,
  input: LeaderboardPayloadInput
): Promise<void> {
  const uid = user.uid;
  const path = `leaderboard/${uid}`;
  const ref = doc(db, 'leaderboard', uid);

  const mutableFields = {
    displayName: clampStr(input.displayName || user.displayName, 60, 'Học viên KN'),
    photoURL: clampStr(user.photoURL, 500, ''),
    goal: normalizeGoal(input.goal),
    isVisible: input.isVisible !== false,
    todayRate: clampNum(input.todayRate, 0, 100),
    todayCompleted: clampNum(input.todayCompleted, 0, 100),
    todayTotal: clampNum(input.todayTotal, 0, 100),
    weeklyXp: clampNum(input.weeklyXp, 0, 50000),
    weeklyRate: clampNum(input.weeklyRate, 0, 100),
    monthlyXp: clampNum(input.monthlyXp, 0, 200000),
    monthlyRate: clampNum(input.monthlyRate, 0, 100),
    totalXp: clampNum(input.totalXp, 0, 5000000),
    currentStreak: clampNum(input.currentStreak, 0, 3650),
    bestStreak: clampNum(input.bestStreak, 0, 3650),
    medalsCount: clampNum(input.medalsCount, 0, 16),
    lastActiveDate: normalizeDateStr(input.lastActiveDate),
    weekKey: normalizeWeekKey(input.weekKey),
    monthKey: normalizeMonthKey(input.monthKey),
    updatedAt: serverTimestamp(),
  };

  try {
    let exists = knownLeaderboardExists.has(uid);
    if (!exists) {
      const existingSnap = await getDoc(ref);
      exists = existingSnap.exists();
      if (exists) knownLeaderboardExists.add(uid);
    }

    if (exists) {
      try {
        await updateDoc(ref, mutableFields);
      } catch (updateErr) {
        const code = (updateErr as { code?: string })?.code || '';
        if (code === 'not-found') {
          await setDoc(ref, { uid, ...mutableFields, createdAt: serverTimestamp() });
          knownLeaderboardExists.add(uid);
        } else {
          throw updateErr;
        }
      }
    } else {
      await setDoc(ref, {
        uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
      knownLeaderboardExists.add(uid);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeLeaderboard(
  onData: (entries: LeaderboardRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'leaderboard';
  const q = query(collection(db, 'leaderboard'), where('isVisible', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: LeaderboardRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.updatedAt && typeof d.updatedAt.toMillis === 'function' ? d.updatedAt.toMillis() : 0;
        list.push({
          uid: String(d.uid || docSnap.id),
          displayName: String(d.displayName || 'Học viên KN'),
          photoURL: String(d.photoURL || ''),
          goal: normalizeGoal(d.goal),
          isVisible: d.isVisible !== false,
          todayRate: Number(d.todayRate || 0),
          todayCompleted: Number(d.todayCompleted || 0),
          todayTotal: Number(d.todayTotal || 0),
          weeklyXp: Number(d.weeklyXp || 0),
          weeklyRate: Number(d.weeklyRate || 0),
          monthlyXp: Number(d.monthlyXp || 0),
          monthlyRate: Number(d.monthlyRate || 0),
          totalXp: Number(d.totalXp || 0),
          currentStreak: Number(d.currentStreak || 0),
          bestStreak: Number(d.bestStreak || 0),
          medalsCount: Number(d.medalsCount || 0),
          lastActiveDate: String(d.lastActiveDate || ''),
          weekKey: String(d.weekKey || ''),
          monthKey: String(d.monthKey || ''),
          updatedAtMs: ts,
        });
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export function subscribeCoachStudents(
  onData: (students: Record<string, unknown>[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const students: Record<string, unknown>[] = [];
      snapshot.forEach((docSnap) => {
        students.push({ id: docSnap.id, ...docSnap.data() });
      });
      onData(students);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}
