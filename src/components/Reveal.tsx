import React from "react";

type Props = {
  children: React.ReactNode;
  /** Milisegundos de retardo al aparecer (para escalonar) */
  delayMs?: number;
  /** Mostrar solo la primera vez que entra al viewport */
  once?: boolean;
  /** Umbral de visibilidad (0..1) */
  threshold?: number | number[];
  /** Desplazamiento inicial en Y (px) */
  offsetY?: number;
  className?: string;
  style?: React.CSSProperties;
};

export default function Reveal({
  children,
  delayMs = 0,
  once = true,
  threshold = 0.15,
  offsetY = 16,
  className,
  style,
}: Props) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          setVisible(true);
          if (once) obs.disconnect();
        } else if (!once) {
          setVisible(false);
        }
      },
      { threshold }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [once, threshold]);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0px)" : `translateY(${offsetY}px)`,
        transition: `opacity 480ms ease, transform 500ms cubic-bezier(.22,.61,.36,1)`,
        transitionDelay: visible ? `${delayMs}ms` : "0ms",
        willChange: "opacity, transform",
        ...style,
      }}
    >
      {children}
    </div>
  );
}