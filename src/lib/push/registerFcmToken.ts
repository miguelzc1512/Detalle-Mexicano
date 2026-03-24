// src/lib/push/registerFcmToken.ts
import { collection, doc, serverTimestamp, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/firebase/firebase";

// Detecta plataforma
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent);
const isAndroid = () => /Android/.test(navigator.userAgent);
const isNative = !!(window as any).Capacitor;

// ---- Nativo (Capacitor)
async function getNativeFcmToken(): Promise<string | null> {
  try {
    const { FirebaseMessaging } = await import("@capacitor-firebase/messaging");

    // Pide permisos si hace falta
    await FirebaseMessaging.requestPermissions();
    const perm = await FirebaseMessaging.checkPermissions();
    if (perm.receive !== "granted") return null;

    // Asegura registro APNs (iOS)
    try { await FirebaseMessaging.registerDeviceForRemoteMessages(); } catch {}

    const { token } = await FirebaseMessaging.getToken();
    return token || null;
  } catch (e) {
    console.warn("[FCM] Native getToken error:", e);
    return null;
  }
}

// ---- Web (PWA/navegador) — si no usas web push, esto rara vez se ejecutará en iOS nativo
async function getWebFcmToken(): Promise<string | null> {
  try {
    const p = await Notification.requestPermission();
    if (p !== "granted") return null;

    const { getMessaging, getToken } = await import("firebase/messaging");
    const { app } = await import("@/firebase/firebase");
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY || undefined;

    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey });
    return token || null;
  } catch (e) {
    console.warn("[FCM] Web getToken error:", e);
    return null;
  }
}

/**
 * Registra el token en Firestore en la colección fcm_tokens con docId = token.
 * - No escribe si el token no cambió.
 * - Si cambió, borra el doc del token anterior para no acumular.
 */
export async function registerFcmToken() {
  const newToken = isNative ? await getNativeFcmToken() : await getWebFcmToken();
  if (!newToken) {
    console.log("[FCM] No hay token (permiso no concedido o error).");
    return null;
  }

  // Lee último token guardado localmente
  const lastToken = localStorage.getItem("fcm:token");

  // Si no cambió y ya reportamos recientemente, no reescribas
  if (lastToken === newToken) {
    const lastPing = Number(localStorage.getItem("fcm:lastPing") || 0);
    // refresca como mucho 1 vez al día
    if (Date.now() - lastPing < 24 * 60 * 60 * 1000) return newToken;
  }

  // Si cambió, borra el documento del token anterior para no dejar basura
  if (lastToken && lastToken !== newToken) {
    try {
      await deleteDoc(doc(collection(db, "fcm_tokens"), lastToken));
      console.log("[FCM] Eliminado token previo:", lastToken);
    } catch (e) {
      console.warn("[FCM] No se pudo borrar token previo:", lastToken, e);
    }
  }

  // Guarda/actualiza el nuevo token (docId = token)
  const platform = isNative
    ? (isIos() ? "ios" : (isAndroid() ? "android" : "native"))
    : "web";

  await setDoc(
    doc(collection(db, "fcm_tokens"), newToken),
    {
      token: newToken,
      platform,
      lastSeen: serverTimestamp(),
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );

  // Cache local
  localStorage.setItem("fcm:token", newToken);
  localStorage.setItem("fcm:lastPing", String(Date.now()));

  console.log("[FCM] Token registrado en Firestore:", newToken);
  return newToken;
}