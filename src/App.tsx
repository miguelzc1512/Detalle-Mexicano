// src/App.tsx
import React, { useState, useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";
import Loader from "./components/Loader";
import { loadGTM } from "@/lib/gtm";
import { loadMetaPixel, loadMetricool } from "@/lib/metrics";
import { Capacitor } from "@capacitor/core";

import { db } from "@/firebase/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

// 👇 1. IMPORTAR EL HOOK QUE CREAMOS
import { usePushNotifications } from "./hooks/usePushNotifications";

export default function App() {
  const [loading, setLoading] = useState(true);

  // 👇 2. ACTIVAR LAS NOTIFICACIONES
  // Esto se encarga de pedir permisos, obtener el token y escuchar mensajes.
  usePushNotifications();

  // ============================================================
  // 🔵 REGISTRO DE VISITANTES (Web, iOS, Android)
  // ============================================================
  useEffect(() => {
    async function registrarVisita() {
      try {
        let platform = "web";
        const ua = navigator.userAgent.toLowerCase();

        if (Capacitor?.isNativePlatform?.()) {
          platform = Capacitor.getPlatform(); // "ios" | "android"
        } else {
          if (/iphone|ipad|ipod/.test(ua)) platform = "ios";
          else if (/android/.test(ua)) platform = "android";
        }

        await addDoc(collection(db, "visitantes"), {
          platform,
          userAgent: navigator.userAgent,
          createdAt: serverTimestamp(),
        });

        console.log("[Visitantes] Registrado:", platform);
      } catch (e) {
        console.error("[Visitantes] Error registrando visita:", e);
      }
    }

    registrarVisita();
  }, []);
  // ============================================================

  // Métricas
  useEffect(() => {
    loadMetaPixel("2104693056724586");
    loadMetricool("cde33ecf933f8dd4532c23aa7ab6da90");
  }, []);

  // Splash simulado
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  // 🔎 Test de plugins nativos
  useEffect(() => {
    (async () => {
      try {
        const platform = Capacitor.getPlatform();
        const isNative = Capacitor.isNativePlatform?.() ?? false;
        // @ts-ignore
        const plugins = (window as any).Capacitor?.Plugins ?? {};
        console.log("[BOOT] platform=", platform, "isNative=", isNative);

        // —— Test Hello ——
        // @ts-ignore
        const Hello = plugins["Hello"];
        if (Capacitor.isPluginAvailable?.("Hello") && Hello?.ping) {
          await Hello.ping();
        }
      } catch (e) {
        console.error("[BOOT] Test plugins error:", e);
      }
    })();
  }, []);

  if (loading) return <Loader />;

  return <RouterProvider router={router} />;
}