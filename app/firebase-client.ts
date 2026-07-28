"use client";

import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  getApp,
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";

export type FirebaseAccount = {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
};

const firebaseOptions: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const requiredOptions = [
  firebaseOptions.apiKey,
  firebaseOptions.authDomain,
  firebaseOptions.projectId,
  firebaseOptions.appId,
];

export const firebaseConfigured = requiredOptions.every(
  (value) => typeof value === "string" && value.length > 0,
);

let appCheckStarted = false;

function toAccount(user: User | null): FirebaseAccount | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

function getClientApp(): FirebaseApp {
  if (typeof window === "undefined") {
    throw new Error("O Firebase só pode ser iniciado no navegador.");
  }
  if (!firebaseConfigured) {
    throw new Error("O projeto Firebase de testes ainda não foi configurado.");
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseOptions);
  const appCheckSiteKey =
    process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY;

  if (appCheckSiteKey && !appCheckStarted) {
    try {
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
      appCheckStarted = true;
    } catch {
      // Evita uma segunda inicialização durante atualização rápida em desenvolvimento.
    }
  }

  return app;
}

export function observeFirebaseAccount(
  onChange: (account: FirebaseAccount | null) => void,
) {
  if (!firebaseConfigured || typeof window === "undefined") {
    onChange(null);
    return () => undefined;
  }

  return onAuthStateChanged(getAuth(getClientApp()), (user) => {
    onChange(toAccount(user));
  });
}

export async function signInWithGoogle() {
  const auth = getAuth(getClientApp());
  await setPersistence(auth, browserLocalPersistence);

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await signInWithPopup(auth, provider);
  return toAccount(result.user);
}

export async function signOutFirebase() {
  await signOut(getAuth(getClientApp()));
}
