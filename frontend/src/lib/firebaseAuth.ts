import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

export const USE_AUTH_EMULATOR = import.meta.env.VITE_USE_AUTH_EMULATOR === 'true';
const AUTH_EMULATOR_URL = import.meta.env.VITE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key-emulator-only',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-deutschquest.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-deutschquest',
};

let authInstance: Auth | null = null;
let emulatorConnected = false;

export function getFirebaseAuth(): Auth {
  if (authInstance) return authInstance;

  const existing = getApps();
  const app: FirebaseApp = existing.length > 0 ? existing[0]! : initializeApp(firebaseConfig);
  const auth = getAuth(app);

  if (USE_AUTH_EMULATOR && !emulatorConnected) {
    connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });
    emulatorConnected = true;
  }

  authInstance = auth;
  return auth;
}

export async function signInWithGooglePopup(): Promise<User> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

/**
 * Only available when VITE_USE_AUTH_EMULATOR=true (local development & Playwright E2E).
 * Creates or signs in a real Firebase Auth Emulator account — never hardcodes a fake token.
 */
export async function signInWithEmulatorEmail(email: string, password: string): Promise<User> {
  if (!USE_AUTH_EMULATOR) {
    throw new Error('Đăng nhập bằng email/password chỉ khả dụng trong chế độ Firebase Auth Emulator.');
  }
  const auth = getFirebaseAuth();
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  } catch {
    const created = await createUserWithEmailAndPassword(auth, email, password);
    return created.user;
  }
}

export async function getFreshFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  if (!user) return null;
  // Always delegated to Firebase SDK (never stored in custom localStorage)
  return user.getIdToken(forceRefresh);
}

export async function signOutFirebase(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, callback);
}
