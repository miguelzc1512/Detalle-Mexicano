// src/lib/appReady.ts
let sent = false;

export function sendAppReadyOnce(origin: string = "unknown") {
  if (sent) {
    console.debug("[DM READY] (ignorado, ya enviado) from:", origin);
    return;
  }
  sent = true;
  try {
    (window as any).__DM_READY = true;
    window.dispatchEvent(new Event("app:ready"));
    console.debug("[DM READY] dispatched by:", origin);
  } catch (e) {
    console.warn("[DM READY] failed dispatch:", e);
  }
}

// Para debug manual en consola:
;(window as any).dmAppReady = () => sendAppReadyOnce("window.dmAppReady()");