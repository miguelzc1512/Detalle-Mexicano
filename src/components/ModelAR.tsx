import React, { useEffect } from "react";
import isIOS from "@/lib/isIOS";

type Props = {
  glbUrl?: string | null;   // GLB/GLTF (web/Android/desktop)
  usdzUrl?: string | null;  // USDZ (iOS Quick Look)
  height?: string | number; // alto del visor web
};

const ModelAR: React.FC<Props> = ({ glbUrl, usdzUrl, height = "80vh" }) => {
  const onIOS = isIOS();

  // iOS: NO renderizamos model-viewer. Sólo Quick Look.
  if (onIOS) {
    return (
      <div className="w-full flex flex-col items-center justify-center text-center p-6">
        {usdzUrl ? (
          <>
            {/* Intento de autoabrir Quick Look al montar el componente */}
            <AutoOpenQuickLook url={usdzUrl} />
            <a
              href={usdzUrl}
              rel="ar"
              className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#9acbee] hover:bg-[#579dd5] text-white font-semibold"
            >
              Ver en AR (iPhone/iPad)
            </a>
            <p className="mt-3 text-sm text-gray-600">
              Se abrirá en Quick Look. Si no se abrió automáticamente, toca el botón.
            </p>
          </>
        ) : (
          <p className="text-sm text-gray-500">Modelo AR (USDZ) no disponible.</p>
        )}
      </div>
    );
  }

  // Web / Android / Desktop: sí usamos model-viewer
  if (!glbUrl) {
    return <p className="text-sm text-gray-500 p-4">Modelo 3D no disponible.</p>;
  }

  return (
    <model-viewer
      src={glbUrl}
      ios-src={usdzUrl || ""}
      alt="Modelo 3D del producto"
      camera-controls
      auto-rotate
      ar
      ar-modes="webxr scene-viewer quick-look"
      camera-orbit="0deg 75deg auto"
      min-camera-orbit="auto 10deg auto"
      max-camera-orbit="auto 100deg auto"
      style={{ width: "100%", height }}
      crossorigin="anonymous"
      exposure="1.1"
      shadow-intensity="1"
      shadow-softness="0.7"
    />
  );
};

const AutoOpenQuickLook: React.FC<{ url: string }> = ({ url }) => {
  useEffect(() => {
    try {
      // Intento agresivo de abrir Quick Look
      window.location.href = url;
    } catch {}
  }, [url]);
  return null;
};

export default ModelAR;