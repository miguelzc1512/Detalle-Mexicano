import React from "react";

type Props = {
  children: React.ReactNode;
  /** rango máximo de desplazamiento vertical en px (±strength/2) */
  strength?: number;
  /** escala [from, to] aplicada a lo largo del scroll (opcional) */
  scale?: [number, number];
  /** suavizado adicional */
  ease?: number; // 0..1 (0 = sin suavizado, 1 = muy suave)
  className?: string;
  style?: React.CSSProperties;
};

/**
 * Parallax ligado al scroll: mueve y escala el contenido según su progreso en el viewport.
 * Respeta reduce-motion.
 */
export default function ScrollParallax({
  children,
  strength = 40,
  scale,
  ease = 0.12,
  className,
  style,
}: Props) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const targetY = React.useRef(0);
  const currentY = React.useRef(0);
  const targetScale = React.useRef(1);
  const currentScale = React.useRef(1);
  const prefersReducedMotion = React.useMemo(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false,
    []
  );

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

  const update = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 1;

    // progreso 0..1 cuando el elemento atraviesa el viewport completo
    const progress = clamp((vh - rect.top) / (vh + rect.height));
    // translateY centrado: -strength/2 .. +strength/2
    targetY.current = (0.5 - progress) * strength;

    if (scale) {
      const [s0, s1] = scale;
      targetScale.current = s0 + (s1 - s0) * progress;
    } else {
      targetScale.current = 1;
    }

    // animación suave
    currentY.current = prefersReducedMotion ? targetY.current : lerp(currentY.current, targetY.current, ease);
    currentScale.current = prefersReducedMotion ? targetScale.current : lerp(currentScale.current, targetScale.current, ease);

    el.style.transform = `translate3d(0, ${currentY.current.toFixed(2)}px, 0) scale(${currentScale.current.toFixed(4)})`;
    el.style.willChange = "transform";

    rafRef.current = requestAnimationFrame(update);
  }, [ease, prefersReducedMotion, scale, strength]);

  React.useEffect(() => {
    rafRef.current = requestAnimationFrame(update);
    const onScroll = () => {
      // solo asegura que corra un frame tras scroll/resize
      if (rafRef.current == null) rafRef.current = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [update]);

  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
}