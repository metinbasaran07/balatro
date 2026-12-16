import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  browserPopupRedirectResolver,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { PlayerProgress, createDefaultProgress } from './engine/progression';

const overrideAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
const runtimeFirebaseConfig = overrideAuthDomain
  ? { ...firebaseConfig, authDomain: overrideAuthDomain }
  : firebaseConfig;

const app = initializeApp(runtimeFirebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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
void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

let pendingGoogleSignIn: Promise<User> | null = null;

export async function signInWithGoogle(): Promise<User> {
  if (pendingGoogleSignIn) {
    return pendingGoogleSignIn;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  pendingGoogleSignIn = signInWithPopup(auth, provider, browserPopupRedirectResolver)
    .then((cred) => cred.user)
    .finally(() => {
      pendingGoogleSignIn = null;
    });
  return pendingGoogleSignIn;
}

export function formatGoogleSignInError(error: unknown, lang: 'en' | 'tr'): string {
  const code = (error as { code?: string } | null)?.code || '';
  const msg = error instanceof Error ? error.message : String(error || '');
  if (code === 'auth/unauthorized-domain') {
    return lang === 'tr'
      ? 'Bu alan adı Firebase Authentication Yetkili Alan Adları listesinde değil'
      : 'This domain is not in Firebase Authentication Authorized Domains';
  }
  if (code === 'auth/popup-blocked') {
    return lang === 'tr'
      ? 'Açılır pencere tarayıcı tarafından engellendi; izin verip tekrar deneyin'
      : 'Sign-in popup was blocked by the browser; allow popups and try again';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return lang === 'tr' ? 'Google giriş penceresi kapatıldı' : 'Google sign-in popup was closed';
  }
  if (msg.toLowerCase().includes('initial state') || msg.toLowerCase().includes('sessionstorage')) {
    return lang === 'tr'
      ? 'Tarayıcı oturum depolaması engellendi; normal tarayıcı sekmesinde veya izleme koruması kapalıyken deneyin'
      : 'Browser sessionStorage was blocked; try a standard browser tab with tracking prevention relaxed';
  }
  return lang === 'tr' ? 'Google girişi iptal edildi veya başarısız' : 'Google sign-in cancelled or failed';
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function clampStringList(arr: string[] | undefined, maxLen: number): string[] {
  if (!Array.isArray(arr)) return [];
  const uniq = Array.from(new Set(arr.filter((v) => typeof v === 'string' && v.length > 0 && v.length <= 64)));
  return uniq.slice(0, maxLen);
}

function toNonNegInt(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.floor(num);
}

export function sanitizeProgressForFirestore(p: PlayerProgress) {
  const def = createDefaultProgress();
  const s = p.stats ?? def.stats;
  return {
    unlockedJokers: clampStringList([...def.unlockedJokers, ...(p.unlockedJokers ?? [])], 200),
    unlockedVouchers: clampStringList([...def.unlockedVouchers, ...(p.unlockedVouchers ?? [])], 50),
    unlockedDecks: clampStringList([...def.unlockedDecks, ...(p.unlockedDecks ?? [])], 30),
    unlockedStakes: clampStringList([...def.unlockedStakes, ...(p.unlockedStakes ?? [])], 20),
    discoveredJokers: clampStringList(p.discoveredJokers, 200),
    discoveredTarots: clampStringList(p.discoveredTarots, 40),
    discoveredPlanets: clampStringList(p.discoveredPlanets, 30),
    discoveredSpectrals: clampStringList(p.discoveredSpectrals, 30),
    discoveredVouchers: clampStringList(p.discoveredVouchers, 50),
    discoveredTags: clampStringList(p.discoveredTags, 40),
    discoveredBosses: clampStringList(p.discoveredBosses, 40),
    stats: {
      runsLost: toNonNegInt(s.runsLost),
      runsWon: toNonNegInt(s.runsWon),
      handsPlayed: toNonNegInt(s.handsPlayed),
      faceCardsPlayed: toNonNegInt(s.faceCardsPlayed),
      jokersSold: toNonNegInt(s.jokersSold),
      cardsSold: toNonNegInt(s.cardsSold),
      cardsPlayed: toNonNegInt(s.cardsPlayed),
      cardsDiscarded: toNonNegInt(s.cardsDiscarded),
      shopSpent: toNonNegInt(s.shopSpent),
      vouchersRedeemed: toNonNegInt(s.vouchersRedeemed),
      rerollsUsed: toNonNegInt(s.rerollsUsed),
      tarotsUsed: toNonNegInt(s.tarotsUsed),
      planetsUsed: toNonNegInt(s.planetsUsed),
      tarotsBought: toNonNegInt(s.tarotsBought),
      planetsBought: toNonNegInt(s.planetsBought),
      playingCardsBought: toNonNegInt(s.playingCardsBought),
      blankRedeemed: toNonNegInt(s.blankRedeemed),
      consecutiveOneHandRounds: toNonNegInt(s.consecutiveOneHandRounds),
      consecutiveMaxInterestRounds: toNonNegInt(s.consecutiveMaxInterestRounds),
      bestHandChips: toNonNegInt(s.bestHandChips),
      maxAnteReached: Math.max(1, toNonNegInt(s.maxAnteReached)),
      wonDecks: clampStringList(s.wonDecks, 30),
      wonStakes: clampStringList(s.wonStakes, 20),
    },
  };
}

export function mergePlayerProgress(a: PlayerProgress, b: PlayerProgress): PlayerProgress {
  const sa = sanitizeProgressForFirestore(a);
  const sb = sanitizeProgressForFirestore(b);
  return {
    unlockedJokers: clampStringList([...sa.unlockedJokers, ...sb.unlockedJokers], 200),
    unlockedVouchers: clampStringList([...sa.unlockedVouchers, ...sb.unlockedVouchers], 50),
    unlockedDecks: clampStringList([...sa.unlockedDecks, ...sb.unlockedDecks], 30),
    unlockedStakes: clampStringList([...sa.unlockedStakes, ...sb.unlockedStakes], 20),
    discoveredJokers: clampStringList([...sa.discoveredJokers, ...sb.discoveredJokers], 200),
    discoveredTarots: clampStringList([...sa.discoveredTarots, ...sb.discoveredTarots], 40),
    discoveredPlanets: clampStringList([...sa.discoveredPlanets, ...sb.discoveredPlanets], 30),
    discoveredSpectrals: clampStringList([...sa.discoveredSpectrals, ...sb.discoveredSpectrals], 30),
    discoveredVouchers: clampStringList([...sa.discoveredVouchers, ...sb.discoveredVouchers], 50),
    discoveredTags: clampStringList([...sa.discoveredTags, ...sb.discoveredTags], 40),
    discoveredBosses: clampStringList([...sa.discoveredBosses, ...sb.discoveredBosses], 40),
    stats: {
      runsLost: Math.max(sa.stats.runsLost, sb.stats.runsLost),
      runsWon: Math.max(sa.stats.runsWon, sb.stats.runsWon),
      handsPlayed: Math.max(sa.stats.handsPlayed, sb.stats.handsPlayed),
      faceCardsPlayed: Math.max(sa.stats.faceCardsPlayed, sb.stats.faceCardsPlayed),
      jokersSold: Math.max(sa.stats.jokersSold, sb.stats.jokersSold),
      cardsSold: Math.max(sa.stats.cardsSold, sb.stats.cardsSold),
      cardsPlayed: Math.max(sa.stats.cardsPlayed, sb.stats.cardsPlayed),
      cardsDiscarded: Math.max(sa.stats.cardsDiscarded, sb.stats.cardsDiscarded),
      shopSpent: Math.max(sa.stats.shopSpent, sb.stats.shopSpent),
      vouchersRedeemed: Math.max(sa.stats.vouchersRedeemed, sb.stats.vouchersRedeemed),
      rerollsUsed: Math.max(sa.stats.rerollsUsed, sb.stats.rerollsUsed),
      tarotsUsed: Math.max(sa.stats.tarotsUsed, sb.stats.tarotsUsed),
      planetsUsed: Math.max(sa.stats.planetsUsed, sb.stats.planetsUsed),
      tarotsBought: Math.max(sa.stats.tarotsBought, sb.stats.tarotsBought),
      planetsBought: Math.max(sa.stats.planetsBought, sb.stats.planetsBought),
      playingCardsBought: Math.max(sa.stats.playingCardsBought, sb.stats.playingCardsBought),
      blankRedeemed: Math.max(sa.stats.blankRedeemed, sb.stats.blankRedeemed),
      consecutiveOneHandRounds: Math.max(sa.stats.consecutiveOneHandRounds, sb.stats.consecutiveOneHandRounds),
      consecutiveMaxInterestRounds: Math.max(
        sa.stats.consecutiveMaxInterestRounds,
        sb.stats.consecutiveMaxInterestRounds
      ),
      bestHandChips: Math.max(sa.stats.bestHandChips, sb.stats.bestHandChips),
      maxAnteReached: Math.max(sa.stats.maxAnteReached, sb.stats.maxAnteReached),
      wonDecks: clampStringList([...sa.stats.wonDecks, ...sb.stats.wonDecks], 30),
      wonStakes: clampStringList([...sa.stats.wonStakes, ...sb.stats.wonStakes], 20),
    },
  };
}

export async function loadCloudProgress(uid: string): Promise<PlayerProgress | null> {
  const path = `playerProgress/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'playerProgress', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Partial<PlayerProgress>;
    const def = createDefaultProgress();
    return sanitizeProgressForFirestore({
      unlockedJokers: raw.unlockedJokers ?? def.unlockedJokers,
      unlockedVouchers: raw.unlockedVouchers ?? def.unlockedVouchers,
      unlockedDecks: raw.unlockedDecks ?? def.unlockedDecks,
      unlockedStakes: raw.unlockedStakes ?? def.unlockedStakes,
      discoveredJokers: raw.discoveredJokers ?? [],
      discoveredTarots: raw.discoveredTarots ?? [],
      discoveredPlanets: raw.discoveredPlanets ?? [],
      discoveredSpectrals: raw.discoveredSpectrals ?? [],
      discoveredVouchers: raw.discoveredVouchers ?? [],
      discoveredTags: raw.discoveredTags ?? [],
      discoveredBosses: raw.discoveredBosses ?? [],
      stats: { ...def.stats, ...(raw.stats ?? {}) },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProgress(uid: string, progress: PlayerProgress): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return;
  }
  const path = `playerProgress/${uid}`;
  const clean = sanitizeProgressForFirestore(progress);
  const ref = doc(db, 'playerProgress', uid);

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}
