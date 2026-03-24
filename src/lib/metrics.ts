// src/lib/metrics.ts
declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    metri?: (...args: any[]) => void;
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
  }
}

let metaLoaded = false;
let metrLoaded = false;
let gadsLoaded = false;

/** Meta Pixel */
export function loadMetaPixel(pixelId: string) {
  if (metaLoaded || !pixelId) return;
  (function (f: any, b: Document, e: string, v: string, n: string, t?: HTMLScriptElement, s?: Element) {
    if (f.fbq) return;
    n = "fbq";
    (f as any)[n] = function () {
      (f as any)[n].callMethod ? (f as any)[n].callMethod.apply((f as any)[n], arguments) : (f as any)[n].queue.push(arguments);
    };
    if (!(f as any)._fbq) (f as any)._fbq = (f as any)[n];
    (f as any)[n].push = (f as any)[n];
    (f as any)[n].loaded = true;
    (f as any)[n].version = "2.0";
    (f as any)[n].queue = [];
    t = b.createElement(e) as HTMLScriptElement;
    t.async = true;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s?.parentNode?.insertBefore(t, s);
  })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js", "fbq");

  window.fbq?.("init", pixelId);
  window.fbq?.("track", "PageView");
  metaLoaded = true;
}

/** Metricool */
export function loadMetricool(hash: string) {
  if (metrLoaded || !hash) return;
  (function load(a: any) {
    const head = document.getElementsByTagName("head")[0];
    const s = document.createElement("script");
    s.type = "text/javascript";
    s.src = "https://tracker.metricool.com/resources/be.js";
    (s as any).onreadystatechange = a;
    (s as any).onload = a;
    head.appendChild(s);
  })(function () {
    (window as any).beTracker?.t?.({ hash });
  });
  metrLoaded = true;
}

/** Google Ads (gtag) – opcional */
export function loadGoogleAds(awId: string) {
  if (gadsLoaded || !awId) return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer!.push(arguments as any); }
  // @ts-ignore
  window.gtag = gtag;

  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${awId}`;
  document.head.appendChild(s);

  window.gtag("js", new Date());
  // SPA: desactiva auto page_view
  window.gtag("config", awId, { send_page_view: false });
  gadsLoaded = true;
}

/** Pageview unificado (llámalo en cada cambio de ruta si no usas GTM) */
export function trackPageview(path: string) {
  if (typeof window.fbq === "function") window.fbq("track", "PageView");
  if (typeof window.metri === "function") window.metri("pageview");
  if (typeof window.gtag === "function") window.gtag("event", "page_view", { page_path: path });
}
