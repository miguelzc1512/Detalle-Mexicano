// src/layouts/MainLayout.tsx
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Outlet } from "react-router-dom";
import { useEffect } from "react";

// 👇 ya lo tenías
import usePageview from "../hooks/usePageview";

// 👇 importa el registrador de FCM que creaste
import { registerFcmToken } from "../lib/push/registerFcmToken";

import FloatingWhatsAppButton from "../components/FloatingWhatsAppButton";

export default function MainLayout() {
  usePageview();

  useEffect(() => {
    // Evita ejecutar en SSR y corre una sola vez
    if (typeof window === "undefined") return;

    (async () => {
      try {
        await registerFcmToken();
      } catch (e) {
        console.warn("[FCM] No se pudo registrar el token:", e);
      }
    })();
  }, []);

  return (
    <div className="flex min-h-[100svh] flex-col bg-white">
      <Navbar />

      <main
        className="
          flex-1
          pt-[calc(56px+env(safe-area-inset-top))] md:pt-0
        "
      >
        <Outlet />
      </main>

      <Footer />
      <FloatingWhatsAppButton />
    </div>
  );
}