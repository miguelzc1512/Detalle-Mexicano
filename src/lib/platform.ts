// src/lib/platform.ts
import { Capacitor } from "@capacitor/core";

export const platform = Capacitor.getPlatform();        // 'ios' | 'android' | 'web'
export const isNative = Capacitor.isNativePlatform();   // true en iOS/Android nativos
export const isIOS = platform === "ios";
export const isAndroid = platform === "android";

/**
 * true si se está sirviendo por http(s) localhost (útil para emuladores Firebase, etc.)
 * Funciona solo en navegador; en nativo siempre será false.
 */
export const isHttpLocalhost =
  typeof window !== "undefined" &&
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(
    window.location?.origin ?? ""
  );

// DEBUG opcional
if (typeof window !== "undefined") {
  // @ts-ignore
  window.__platformDebug = { platform, isNative, isIOS, isAndroid, isHttpLocalhost };
  console.log("[platform]", { platform, isNative, isIOS, isAndroid, isHttpLocalhost });
}