let gtmLoaded = false;

export function loadGTM(containerId: string) {
  if (gtmLoaded || !containerId) return;

  // DataLayer global
  (window as any).dataLayer = (window as any).dataLayer || [];
  (window as any).dataLayer.push({
    'gtm.start': new Date().getTime(),
    event: 'gtm.js',
  });

  // Inyectar script
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${containerId}`;
  document.head.appendChild(script);

  gtmLoaded = true;
}