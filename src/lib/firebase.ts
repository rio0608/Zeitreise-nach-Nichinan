import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = '6051_2024_06508@g.miyazaki-c.ed.jp';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

export const app = initializeApp(firebaseConfig);
let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    { experimentalAutoDetectLongPolling: true },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db = firestoreInstance;
export const auth = getAuth(app);
try {
  auth.useDeviceLanguage();
} catch {
  // Ignore if unsupported in current environment
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getCurrentHostname(): string {
  if (typeof window === 'undefined') return '';
  return window.location.hostname || '';
}

export function detectInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Line\/|Instagram|FBAN|FBAV|Twitter|TikTok|BytedanceWebview|MicroMessenger|KAKAOTALK|Snapchat|; wv\)/i.test(
    ua
  );
}

export interface GoogleAuthErrorDetail {
  code: string;
  message: string;
  hostname: string;
  needsDomainAuth: boolean;
  needsExternalBrowser: boolean;
  isCancelled: boolean;
}

export function formatGoogleAuthError(
  err: unknown,
  lang: string = 'ja'
): GoogleAuthErrorDetail {
  const isJa = lang === 'ja';
  const hostname = getCurrentHostname();
  const inApp = detectInAppBrowser();
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: false,
      isCancelled: true,
      message: isJa
        ? 'ログインがキャンセルされました。もう一度ボタンを押してお試しください。'
        : 'Sign-in was cancelled. Please try again.',
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      hostname,
      needsDomainAuth: true,
      needsExternalBrowser: false,
      isCancelled: false,
      message: isJa
        ? `この公開ドメイン（${hostname || '現在のURL'}）がFirebaseの「承認済みドメイン」に未登録のため、Googleログインが拒否されました。`
        : `This published domain (${hostname || 'current URL'}) is not yet added to Firebase Authorized Domains.`,
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: false,
      isCancelled: false,
      message: isJa
        ? 'Firebase Authentication で Googleログイン が有効になっていません。管理画面で有効化してください。'
        : 'Google Sign-In is not enabled in Firebase Authentication.',
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      code,
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: true,
      isCancelled: false,
      message: isJa
        ? 'ポップアップがブロックされました。ブラウザのポップアップ許可をオンにするか、URLをコピーしてSafari / Chromeで開いてお試しください。'
        : 'Pop-up was blocked. Please allow pop-ups or open this URL in Safari/Chrome.',
    };
  }

  if (code === 'auth/web-storage-unsupported') {
    return {
      code,
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: true,
      isCancelled: false,
      message: isJa
        ? 'ブラウザのCookie・ストレージが制限されているためログインできません。シークレットモードを解除するかSafari / Chromeで開いてください。'
        : 'Browser storage/cookies are disabled. Please disable private browsing or open in Safari/Chrome.',
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code,
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: false,
      isCancelled: false,
      message: isJa
        ? '通信エラーが発生しました。電波状況や学校のネットワーク制限をご確認のうえ再度お試しください。'
        : 'Network error occurred. Please check your connection and try again.',
    };
  }

  if (code === 'auth/admin-restricted-operation' || code === 'auth/user-disabled') {
    return {
      code,
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: false,
      isCancelled: false,
      message: isJa
        ? 'このGoogleアカウントはログインが制限されています。別のアカウントまたは管理者設定をご確認ください。'
        : 'This Google account is restricted from signing in.',
    };
  }

  if (inApp) {
    return {
      code: code || 'in-app-browser',
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: true,
      isCancelled: false,
      message: isJa
        ? 'アプリ内ブラウザ（QRコード読み取り・LINE等）ではGoogleログインが拒否されます。下のボタンでURLをコピーし、SafariまたはChromeで開いてください。'
        : 'Google blocks sign-in inside in-app browsers. Please copy this URL and open it in Safari or Chrome.',
    };
  }

  if (code === 'auth/internal-error' || rawMessage.includes('disallowed_useragent')) {
    return {
      code: code || 'disallowed_useragent',
      hostname,
      needsDomainAuth: false,
      needsExternalBrowser: true,
      isCancelled: false,
      message: isJa
        ? 'Googleログインが拒否されました。承認済みドメイン設定、OAuth同意画面（テストユーザー／公開ステータス）、またはSafari/Chromeでのアクセスをご確認ください。'
        : 'Google Sign-In was rejected. Check authorized domains, OAuth consent screen settings, or open in Safari/Chrome.',
    };
  }

  return {
    code: code || 'unknown',
    hostname,
    needsDomainAuth: false,
    needsExternalBrowser: false,
    isCancelled: false,
    message: isJa
      ? `Googleログインに失敗しました${code ? ` (${code})` : ''}。通信環境・承認済みドメイン・OAuth同意画面の設定をご確認ください。`
      : `Google Sign-In failed${code ? ` (${code})` : ''}. Please check connection and Firebase Auth settings.`,
  };
}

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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export const signInWithRealGoogle = async (): Promise<User> => {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
};

export const signOutRealGoogle = async (): Promise<void> => {
  await signOut(auth);
};

export const checkIsBootstrappedAdmin = (user: User | null): boolean => {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
};

export const checkIsFirebaseAdmin = async (user: User | null): Promise<boolean> => {
  if (!user || !user.emailVerified) return false;
  if (checkIsBootstrappedAdmin(user)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
};
