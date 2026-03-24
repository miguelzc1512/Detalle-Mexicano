export async function openQuickLook(url: string) {
  const w: any = window as any;
  const isIOSNative = !!w.webkit?.messageHandlers?.arQuickLook;

  if (isIOSNative) {
    try {
      w.webkit.messageHandlers.arQuickLook.postMessage(url);
      return;
    } catch (e) {
      alert("No se pudo abrir AR nativo.\n" + (e as any)?.message || String(e));
      return;
    }
  }

  // Fallback web (Safari/Chrome)
  const a = document.createElement("a");
  a.setAttribute("rel", "ar");
  a.setAttribute("href", url);
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}