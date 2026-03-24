import { FirebaseMessaging } from "@capacitor-firebase/messaging";

export async function debugFcm() {
  try {
    const cur = await FirebaseMessaging.checkPermissions();
    console.log("[FCM] checkPermissions:", cur);

    if (cur.receive === "prompt") {
      const req = await FirebaseMessaging.requestPermissions();
      console.log("[FCM] requestPermissions:", req);
    }

    const perm = await FirebaseMessaging.checkPermissions();
    console.log("[FCM] after request, perm:", perm);

    if (perm.receive !== "granted") {
      console.warn("[FCM] iOS permiso NO concedido a nivel sistema.");
      return;
    }

    // Fuerza registro en APNs (por si acaso)
    try {
      await FirebaseMessaging.registerDeviceForRemoteMessages();
    } catch {}

    const t = await FirebaseMessaging.getToken();
    console.log("[FCM] getToken result:", t);
  } catch (e) {
    console.error("[FCM] Debug error:", e);
  }
}