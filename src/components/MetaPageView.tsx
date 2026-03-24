// src/components/MetaPageView.tsx
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { trackMeta } from "@/lib/metrics";

export default function MetaPageView() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    // Disparar PageView en cada navegación SPA
    trackMeta("PageView");
  }, [pathname, search]);

  return null;
}