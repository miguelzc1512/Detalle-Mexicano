// src/features/about/AboutPage.tsx
import React, { useEffect, useRef, useState } from "react";
import { getDownloadURL, ref as storageRef } from "firebase/storage";
import { storage } from "@/firebase/firebase";
import FadeImg from "@/components/FadeImg";


// Direct file paths - no extension probing to avoid 404 errors
const FILE_PATHS = [
  "stuff/artesanos 1_800x800.webp",
  "stuff/artesanos 2_800x800.webp",
  "stuff/artesanos 3_800x800.webp"
];

async function resolveStorageUrl(fullPath: string): Promise<string> {
  try {
    const url = await getDownloadURL(storageRef(storage, fullPath));
    return url;
  } catch (err) {
    console.warn(`⚠️ No se encontró imagen: ${fullPath}`);
    return "";
  }
}

/**
 * Acordeón:
 * - Móvil: plegable (inicia CERRADO)
 * - Desktop: siempre abierto
 * - Al CERRAR en móvil, tras la transición se hace scroll al encabezado
 * - Scroll SOLO dentro del acordeón al abrir (no en la página)
 */
const Collapsible: React.FC<{
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}> = ({ title, children, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  const sectionRef = useRef<HTMLElement | null>(null);
  const closingRef = useRef(false);

  const scrollToHeader = () => {
    if (!sectionRef.current) return;
    const headerOffset = 72; // alto aprox. del header móvil
    const rect = sectionRef.current.getBoundingClientRect();
    const targetY = window.scrollY + rect.top - headerOffset;
    window.scrollTo({ top: Math.max(0, targetY), behavior: "smooth" });
  };

  const toggle = () => {
    const nextOpen = !open;
    if (!nextOpen) closingRef.current = true; // marcamos cierre
    setOpen(nextOpen);
  };

  const handleTransitionEnd: React.TransitionEventHandler<HTMLDivElement> = (e) => {
    if (e.propertyName !== "max-height") return;
    if (closingRef.current) {
      closingRef.current = false;
      requestAnimationFrame(scrollToHeader);
    }
  };

  return (
    <section ref={sectionRef} className="mb-10 md:mb-10">
      {/* Header móvil */}
      <button
        type="button"
        className="md:hidden w-full flex items-center justify-between rounded-xl bg-[#f7f7f7] border border-[#eee] px-3 py-2"
        onClick={toggle}
        aria-expanded={open}
      >
        <span className="text-[15px] font-semibold text-[#161314]">{title}</span>
        <span className="text-[#161314] text-lg leading-none">{open ? "–" : "+"}</span>
      </button>

      {/* Contenido móvil (scroll solo aquí) */}
      <div
        onTransitionEnd={handleTransitionEnd}
        className={`md:hidden mt-2 overflow-hidden transition-[max-height] duration-300 ${open ? "max-h-[56vh]" : "max-h-0"
          }`}
      >
        <div className="px-1 overflow-y-auto max-h-[56vh]">
          <p className="text-[14px] leading-[1.6] text-[#3a2a2e]">{children}</p>
        </div>
      </div>

      {/* Desktop: siempre visible (sin acordeón) */}
      <div className="hidden md:block">
        <h3 className="text-lg font-bold text-[#161314] mb-2">{title}</h3>
        <p className="text-base leading-relaxed text-[#161314] text-justify">{children}</p>
      </div>
    </section>
  );
};

const AboutPage: React.FC = () => {
  const [imgs, setImgs] = useState<string[]>(["", "", ""]);

  useEffect(() => {
    (async () => {
      const urls = await Promise.all(FILE_PATHS.map(resolveStorageUrl));
      setImgs(urls);
    })();
  }, []);

  return (
    <div className="min-h-screen bg-white px-6 md:px-10 py-8 overflow-hidden">
      <div className="max-w-[960px] mx-auto">
        {/* Título + intro */}
        <header className="mb-10">
          <h1 className="text-lg font-bold text-[#161314]">Nuestra Historia</h1>
          <p className="mt-2 text-[14px] md:text-base text-[#161314]">
            En Detalle Mexicano® trabajamos de la mano con comunidades artesanas para llevar
            piezas auténticas a tu puerta, preservando técnicas y tradiciones que cuentan historias.
          </p>
        </header>

        {/* Bloque de imágenes móvil */}
        <section className="mb-10 md:mb-10 md:hidden">
          <div className="-mx-6 px-6 overflow-x-auto no-scrollbar">
            <div className="flex gap-3">
              {imgs.map((src, i) => (
                <div
                  key={i}
                  className="shrink-0 w-[72%] max-w-[320px] aspect-[4/3] rounded-2xl overflow-hidden bg-[#eee] border border-[#e3dedf]"
                >
                  {src && <FadeImg src={src} alt={`Artesanos ${i + 1}`} fit="cover" className="w-full h-full" />}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Texto */}
        <section className="mb-10">
          <h3 className="text-lg font-bold text-[#161314] mb-2">Colaboración con Artesanos</h3>
          <p className="text-[14px] md:text-base leading-[1.6] md:leading-relaxed text-[#161314]">
            Trabajamos con más de 50 artesanos de distintas regiones. Cada pieza refleja su oficio,
            dedicación y herencia cultural.
          </p>
        </section>

        {/* Acordeones */}
        <Collapsible title="Misión" defaultOpen={false}>
          Brindar a comunidades originarias mexicanas oportunidades de trabajo constante, justo y
          seguro, impulsando su desarrollo económico y social. Al mismo tiempo, ofrecer a nuestros
          clientes piezas artesanales innovadoras, auténticas y de alta calidad, entregadas de forma
          rápida y confiable hasta su puerta.
        </Collapsible>

        <Collapsible title="Visión" defaultOpen={false}>
          Ser la empresa líder en México en la promoción y distribución de artesanías mexicanas,
          reconocida por preservar la tradición, impulsar la innovación artesanal y generar un
          impacto positivo en las comunidades, llevando la riqueza cultural del país a cada rincón
          del mundo.
        </Collapsible>

        {/* Desktop: grid de imágenes */}
        <section className="hidden md:block mb-10">
          <div className="grid grid-cols-3 gap-4">
            {imgs.map((src, i) => (
              <div key={i} className="aspect-square rounded-xl overflow-hidden bg-[#eee] border border-[#e3dedf]">
                {src && <FadeImg src={src} alt={`Artesanos ${i + 1}`} fit="cover" className="w-full h-full" />}
              </div>
            ))}
          </div>
        </section>

        <Collapsible title="Impacto Social" defaultOpen={false}>
          En Detalle Mexicano® generamos un impacto directo en más de 50 familias artesanas,
          brindándoles ingresos dignos y continuos que mejoran su calidad de vida. Promovemos el
          comercio justo, la preservación de técnicas artesanales ancestrales y el uso de materiales
          sostenibles. Cada compra no solo apoya la economía local, sino que también contribuye a
          mantener vivas las tradiciones y a fortalecer el tejido cultural de México.
        </Collapsible>


      </div>
    </div>
  );
};

export default AboutPage;