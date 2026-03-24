// src/hooks/usePageview.ts
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { trackPageview } from "@/lib/metrics"; // ⬅️ añade esto

declare global {
  interface Window { dataLayer: any[]; }
}

export default function usePageview() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    const path = pathname + (search || "");

    // 1) GTM (como ya lo tenías)
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: "pageview",
      page_path: path,
    });

    // 2) Meta Pixel / Metricool / Google Ads (según tengas cargado en metrics.ts)
    trackPageview(path);
  }, [pathname, search]);
}