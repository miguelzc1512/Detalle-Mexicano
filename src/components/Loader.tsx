// src/components/LoadingPage.tsx
import React from "react";

export default function LoadingPage({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="loading-overlay">
      <div style={{ textAlign: "center" }}>
        <img src="/logo-solo.svg" alt="isotipo" className="loading-logo" />
        <img src="/logo-letras.svg" alt="marca" className="loading-brand" />
      </div>
    </div>
  );
}
