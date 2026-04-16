// src/firebase/firebase.ts
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import {
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserPopupRedirectResolver,
  getAuth, // 👇 Importa esto por si acaso
  type Auth,
} from "firebase/auth";
// 👇 Importamos Capacitor para estar 100% seguros
import { Capacitor } from "@capacitor/core";
import { isNative, isHttpLocalhost } from "@/lib/platform";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// --- App (única instancia)
export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// --- Firestore / Storage
export const db = Capacitor.isNativePlatform() 
  ? initializeFirestore(app, { experimentalForceLongPolling: true } as any)
  : getFirestore(app);
  
export const storage = getStorage(app);

// --- Auth (CORREGIDO) ---
let auth: Auth;

if (Capacitor.isNativePlatform()) {
  // 📱 EN NATIVO (Android/iOS)
  // Usamos initializeAuth pero SOLO con persistencia indexedDB (que Capacitor soporta)
  // Y sin el popupRedirectResolver que causa problemas.
  auth = initializeAuth(app, {
    persistence: indexedDBLocalPersistence,
  });
} else {
  // 💻 EN WEB
  // Usamos toda la configuración completa para navegadores
  auth = initializeAuth(app, {
    persistence: [browserLocalPersistence, indexedDBLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
}

export { auth };

/**
 * Emuladores SOLO en web localhost.
 */
if (isHttpLocalhost && !isNative) {
  // ... tu código de emuladores ...
}

// --- Functions
import { getFunctions } from "firebase/functions";
export const functions = getFunctions(app);

if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  (window as any).__fbOptions = app.options;
  console.log("[FB options]", app.options);
}