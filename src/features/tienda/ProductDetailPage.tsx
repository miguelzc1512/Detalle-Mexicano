import React, {
  useEffect,
  useState,
  useRef,

} from "react";
import Product360Viewer from "@/components/Product360Viewer";
import { useParams, useNavigate } from "react-router-dom";
import { collection, getDoc, doc, addDoc } from "firebase/firestore";
import { getDownloadURL, ref as storageRef } from "firebase/storage";
import confetti from "canvas-confetti";
import { db, storage } from "@/firebase/firebase";
import { useCart } from "@/features/cart/CartContext";
import { ShareIcon } from "@heroicons/react/24/outline";
import FadeImg from "@/components/FadeImg";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
/* ================= Skeleton y Galería ================= */

const LoadingSkeleton: React.FC = () => (
  <>
    {/* Móvil */}
    <div className="md:hidden bg-white min-h-screen flex flex-col animate-pulse">
      <div className="w-screen" style={{ height: "min(85vh, 100vw)" }}>
        <div className="w-full h-full bg-gray-200" />
      </div>
      <div className="px-4 mt-3">
        <div className="h-6 w-2/3 bg-gray-200 rounded" />
        <div className="h-5 w-24 bg-gray-200 rounded mt-3" />
        <div className="h-11 w-full bg-gray-200 rounded-xl mt-3" />
      </div>
      <div className="px-4 mt-4">
        <div className="h-5 w-40 bg-gray-200 rounded mb-2" />
        <div className="space-y-2">
          <div className="h-4 w-full bg-gray-200 rounded" />
          <div className="h-4 w-[85%] bg-gray-200 rounded" />
          <div className="h-4 w-[70%] bg-gray-200 rounded" />
        </div>
      </div>
    </div>

    {/* Escritorio */}
    <div className="hidden md:block w-full bg-white min-h-screen animate-pulse">
      <div className="px-40 py-5">
        <div className="h-4 w-40 bg-gray-200 rounded mb-4" />
        <div className="h-8 w-2/3 bg-gray-200 rounded mb-2" />
        <div className="h-6 w-24 bg-gray-200 rounded mb-6" />
        <div className="w-full bg-white p-4">
          <div className="w-full aspect-[3/2] bg-gray-200 rounded-xl" />
        </div>
        <div className="h-4 w-[80%] bg-gray-200 rounded mt-6" />
        <div className="h-4 w-[60%] bg-gray-200 rounded mt-2" />
        <div className="h-10 w-48 bg-gray-200 rounded-xl mt-6" />
      </div>
    </div>
  </>
);



import { Swiper, SwiperSlide } from "swiper/react";
import { Zoom, Navigation, Pagination } from "swiper/modules";

// Import Swiper styles
import "swiper/css";
import "swiper/css/zoom";
import "swiper/css/navigation";
import "swiper/css/pagination";

const ZoomableImage: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [showMagnifier, setShowMagnifier] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 }); // Posición relativa a la imagen
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 }); // Posición "global" para el lente
  const imageRef = useRef<HTMLImageElement>(null);

  // Configuración del lente
  const magnifierSize = 200; // Tamaño del lente (px)
  const zoomLevel = 2.5; // Nivel de zoom

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageRef.current) return;

    const { left, top, width, height } = imageRef.current.getBoundingClientRect();

    // Coordenadas relativas a la imagen
    const x = e.clientX - left;
    const y = e.clientY - top;

    // Verificar si el cursor está dentro de la imagen
    if (x < 0 || y < 0 || x > width || y > height) {
      setShowMagnifier(false);
      return;
    }

    setPosition({ x, y });
    setCursorPos({ x: e.clientX, y: e.clientY });
    setShowMagnifier(true);
  };

  return (
    <div
      className="relative w-full h-[85vh] flex items-center justify-center overflow-hidden cursor-crosshair"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setShowMagnifier(false)}
    >
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        className="max-w-full max-h-full object-contain pointer-events-none"
      />

      {showMagnifier && (
        <div
          className="fixed pointer-events-none rounded-full border-4 border-white shadow-2xl bg-white bg-no-repeat z-[3000]"
          style={{
            width: `${magnifierSize}px`,
            height: `${magnifierSize}px`,
            top: `${cursorPos.y - magnifierSize / 2}px`,
            left: `${cursorPos.x - magnifierSize / 2}px`,
            backgroundImage: `url(${src})`,
            backgroundSize: `${(imageRef.current?.width || 0) * zoomLevel}px ${(imageRef.current?.height || 0) * zoomLevel}px`,
            backgroundPositionX: `${-position.x * zoomLevel + magnifierSize / 2}px`,
            backgroundPositionY: `${-position.y * zoomLevel + magnifierSize / 2}px`,
          }}
        />
      )}
    </div>
  );
};

const FullScreenScrollGallery: React.FC<{
  images: string[];
  startIndex: number;
  onClose: () => void;
}> = ({ images, startIndex, onClose }) => {
  useEffect(() => {
    // Lock scroll when gallery is open
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[2000] bg-white/95 backdrop-blur-sm flex flex-col animate-in fade-in duration-300"
      onClick={(e) => {
        const target = e.target as HTMLElement;
        // Don't close if clicking on navigation arrows or pagination
        if (
          target.closest('.swiper-button-next') ||
          target.closest('.swiper-button-prev') ||
          target.closest('.swiper-pagination-bullet')
        ) {
          return;
        }
        onClose();
      }}
    >
      {/* Close Button */}
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute top-4 right-4 z-50 w-10 h-10 flex items-center justify-center rounded-full bg-black/5 hover:bg-black/10 text-gray-900 transition backdrop-blur-md"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
      </button>

      <div className="w-full h-full">
        <style>{`
          @media (max-width: 768px) {
            .swiper-button-next, .swiper-button-prev { display: none !important; }
          }
        `}</style>
        <Swiper
          modules={[Zoom, Navigation, Pagination]}
          zoom={true}
          navigation={true}
          loop={true}
          pagination={{ clickable: true, dynamicBullets: true }}
          initialSlide={startIndex}
          className="w-full h-full pt-12 pb-12"
          spaceBetween={20}
        >
          {images.map((img, idx) => (
            <SwiperSlide key={idx} className="flex items-center justify-center">
              {/* Mobile: Native Swiper Zoom */}
              <div className="swiper-zoom-container md:hidden w-full h-full">
                <img
                  src={img}
                  alt={`View ${idx}`}
                  className="max-h-[85vh] max-w-full object-contain"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>

              {/* Desktop: Custom Magnifier Zoom */}
              <div
                className="hidden md:flex w-full h-full items-center justify-center swiper-no-swiping"
                onClick={(e) => e.stopPropagation()}
              >
                <ZoomableImage src={img} alt={`View ${idx}`} />
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      {/* Hint for mobile */}
      <div className="absolute bottom-6 left-0 right-0 text-center pointer-events-none md:hidden">
        <span className="text-gray-400 text-[10px] uppercase tracking-widest">Pellizca para hacer zoom</span>
      </div>
    </div >
  );
};

/* ================= Types y constantes ================= */

type Producto = {
  nombre: string;
  categoria: string;
  descripcion: string;
  precio: number;
  imagenes: string[];
  detalles: Record<string, string>;
  artesano: string;
  region?: string;
  discountActive?: boolean;
  promoPrice?: number;
  imagenes360?: string[];
  imagen?: string;
};

/* ================= Página ================= */

const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  useEffect(() => {
    // Scroll to top automatically when entering the page
    window.scrollTo(0, 0);

    const fetchProducto = async () => {
      if (!id) return;
      try {
        const docRef = doc(db, "productos", id);
        const docSnap = await getDoc(docRef);
        if (!docSnap.exists()) throw new Error("No existe");
        const data = docSnap.data() as Producto;
        setProducto(data);

        const imgs = Array.isArray(data.imagenes) ? data.imagenes : [];
        const fetched = await Promise.all(
          imgs.map((img) =>
            img.startsWith("https://")
              ? Promise.resolve(img)
              : getDownloadURL(storageRef(storage, img))
          )
        );
        setUrls(fetched);

      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProducto();
  }, [id]);
  const navigate = useNavigate();
  const { addItem } = useCart();

  const [producto, setProducto] = useState<Producto | null>(null);
  const [urls, setUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // const isIOSDevice = useMemo(() => detectIsIOS(), []); // Unused

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [descExpanded, setDescExpanded] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [showFloatingBar, setShowFloatingBar] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const threshold = 100; // Show earlier
      setShowFloatingBar(scrollY > threshold);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const detallesRef = useRef<HTMLDetailsElement | null>(null);
  const artesanoRef = useRef<HTMLDetailsElement | null>(null);
  const nudgeOnClose = (el: HTMLDetailsElement | null) => {
    if (!el) return;
    setTimeout(() => {
      if (!el.open) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        window.scrollBy({ top: -12, behavior: "smooth" });
      }
    }, 10);
  };

  /* ================= Tracking ÚNICO de vistas ================= */
  const visitaRegistradaRef = useRef(false);

  useEffect(() => {
    if (!id) return;
    if (visitaRegistradaRef.current) return;

    const registrarVisita = async () => {
      try {
        await addDoc(collection(db, "visitantesProductos"), {
          productId: id,
          createdAt: new Date(),
        });
        visitaRegistradaRef.current = true;
      } catch (e) {
        console.error("[Tracking Productos] Error registrando visita:", e);
      }
    };

    registrarVisita();
  }, [id]);

  const hasPromo =
    !!producto &&
    producto.discountActive &&
    typeof producto.promoPrice === "number" &&
    producto.promoPrice > 0 &&
    producto.promoPrice < producto.precio;

  const handleShare = async () => {
    if (!producto || !id) return;
    
    const baseUrl = "https://www.detallemexicano.com";
    const shareUrl = `${baseUrl}/producto/${id}`;
    const shareTitle = producto.nombre;

    try {
      // 1. Si es App Nativa (iOS / Android), usar Capacitor Share
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: shareTitle,
          text: `Mira este producto en Detalle Mexicano: ${producto.nombre}`,
          url: shareUrl,
          dialogTitle: 'Compartir producto',
        });
      } 
      // 2. Si es web/móvil (y no es app nativa) y soporta Web Share
      else if (navigator.share) {
        // MUY IMPORTANTE: Sólo enviamos title y url, NUNCA text en web porque navegadores
        // y WhatsApp Web suelen concatenar text + url y rompen el link (ej: url + %20 + text)
        await navigator.share({
          title: shareTitle,
          url: shareUrl,
        });
      } 
      // 3. Fallback (PC escritorio antigua o navegadores sin navigator.share)
      else {
        await navigator.clipboard.writeText(shareUrl);
        alert("¡Enlace copiado al portapapeles!");
      }
    } catch (err) {
      console.log("Acción de compartir cancelada o fallida", err);
    }
  };

  const handleAdd = () => {
    if (!producto) return;

    addItem({
      id: id!,
      nombre: producto.nombre,
      precio: producto.precio,
      cantidad: 1,
      imagen: producto.imagen || urls[0] || (producto.imagenes360 && producto.imagenes360[0]) || "",
      promoPrice: hasPromo ? producto.promoPrice : undefined,
    });

    setAdded(true);

    const isMobile = window.matchMedia("(max-width: 767px)").matches;

    if (isMobile) {
      const burst = (x: number, angle: number) =>
        confetti({
          particleCount: 80,
          startVelocity: 45,
          spread: 80,
          ticks: 200,
          origin: { x, y: 0 },
          angle,
          zIndex: 9999,
          scalar: 0.9,
        });

      burst(0.5, 90);
      burst(0.2, 85);
      burst(0.8, 95);
    } else {
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        confetti({
          particleCount: 100,
          spread: 70,
          origin: {
            x: (rect.left + rect.width / 2) / window.innerWidth,
            y: (rect.top + rect.height / 2) / window.innerHeight,
          },
        });
      } else {
        confetti({ particleCount: 100, spread: 70 });
      }
    }

    setTimeout(() => setAdded(false), 1500);
  };

  if (loading) return <LoadingSkeleton />;
  if (!producto) return <div className="text-center py-10 text-red-500">Producto no encontrado.</div>;

  return (
    <>
      {/* ============== MÓVIL ============== */}
      <div className="md:hidden bg-white min-h-screen flex flex-col pb-32">
        {/* 1. VISOR 360 (Principal) o Imagen estática en Móvil */}
        <div className="w-full relative bg-white flex items-center justify-center">
          {producto.imagenes360 && producto.imagenes360.length > 0 ? (
            <div className="w-full aspect-square pt-24">
              <div className="w-full h-full" onClick={(e) => e.stopPropagation()}>
                <Product360Viewer images={producto.imagenes360} aspectRatio="1/1" />
              </div>
            </div>
          ) : (
            <div className="w-full px-6 pt-12 pb-4">
               {/* No 360 viewer, reserve space for share button */}
            </div>
          )}
          
          <button
            onClick={() => navigate(-1)}
            className="absolute top-4 left-4 z-20 bg-white/80 backdrop-blur-sm p-2 rounded-full text-gray-700 hover:text-black shadow-sm hover:shadow-md transition-all active:scale-95"
            aria-label="Volver"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
          </button>
          
          <button
            onClick={handleShare}
            className="absolute top-4 right-4 z-20 bg-white/80 backdrop-blur-sm p-2 rounded-full text-gray-700 hover:text-[#9acbee] shadow-sm hover:shadow-md transition-all active:scale-95"
            aria-label="Compartir producto"
          >
            <ShareIcon className="w-6 h-6" />
          </button>
        </div>

        {/* 2. TÍTULO E INFO (Debajo del 360) */}
        <div className="px-6 mt-6 mb-8 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">
              {producto.region || "Puebla, México"}
            </span>
            {hasPromo && (
              <span className="bg-red-50 text-red-500 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                Oferta
              </span>
            )}
          </div>

          <h1 className="text-3xl font-bold text-[#181113] leading-tight">
            {producto.nombre}
          </h1>
        </div>

        {/* 3. GALERÍA DE IMÁGENES ESTÁTICAS */}
        {urls.length > 0 && (
          <div className="w-full">
            <p className="px-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">
              Galería
            </p>
            <div
              ref={carouselRef}
              className="w-full overflow-x-auto overflow-y-hidden no-scrollbar snap-x snap-mandatory flex gap-4 px-6 pb-8"
              style={{ touchAction: "pan-y pan-x" }}
            >
              {urls.map((img, idx) => (
                <div
                  key={idx}
                  className="snap-center shrink-0 w-[85vw] aspect-[4/5] relative rounded-2xl overflow-hidden bg-gray-50 shadow-sm"
                  onClick={() => setViewerIndex(idx)}
                >
                  <FadeImg
                    src={img}
                    alt={`Foto ${idx + 1}`}
                    fit="cover"
                    className="w-full h-full"
                    decoding="async"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. DESCRIPCIÓN Y DETALLES */}
        <div className="px-6 mt-4 animate-in fade-in slide-in-from-bottom-4 duration-700 fill-mode-forwards" style={{ animationDelay: '0.2s' }}>
          <h3 className="text-xs font-bold text-[#9acbee] uppercase tracking-widest mb-3">Descripción</h3>
          <p className={`text-base font-light text-gray-600 leading-relaxed ${descExpanded ? "" : "line-clamp-4"}`}>
            {producto.descripcion}
          </p>
          {producto.descripcion && producto.descripcion.length > 120 && (
            <button
              className="mt-2 text-sm font-medium text-[#181113] underline decoration-gray-300 underline-offset-4"
              onClick={() => setDescExpanded((v) => !v)}
            >
              {descExpanded ? "Leer menos" : "Leer más"}
            </button>
          )}

          <div className="mt-12 space-y-8">
            <details
              ref={detallesRef}
              className="group"
              onToggle={() => nudgeOnClose(detallesRef.current)}
            >
              <summary className="cursor-pointer list-none flex items-center justify-between pb-4 border-b border-gray-100">
                <span className="text-lg font-bold text-[#181113]">Detalles</span>
                <span className="text-gray-400 group-open:rotate-180 transition-transform duration-300">
                  <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" /></svg>
                </span>
              </summary>
              <div className="mt-6 space-y-4 animate-in slide-in-from-top-2 duration-300">
                {Object.entries(producto.detalles || {}).map(([label, value], idx) => (
                  <div key={idx} className="flex justify-between items-baseline">
                    <span className="text-xs text-gray-400 uppercase tracking-wider">{label}</span>
                    <span className="text-sm text-gray-800 text-right">{value}</span>
                  </div>
                ))}
              </div>
            </details>

            <details
              ref={artesanoRef}
              className="group"
              onToggle={() => nudgeOnClose(artesanoRef.current)}
            >
              <summary className="cursor-pointer list-none flex items-center justify-between pb-4 border-b border-gray-100">
                <span className="text-lg font-bold text-[#181113]">Artesano</span>
                <span className="text-gray-400 group-open:rotate-180 transition-transform duration-300">
                  <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" /></svg>
                </span>
              </summary>
              <div className="mt-6 animate-in slide-in-from-top-2 duration-300">
                <p className="text-base text-gray-600 leading-relaxed italic border-l-2 border-[#9acbee] pl-4">
                  "{producto.artesano}"
                </p>
              </div>
            </details>
          </div>

          <div className="mt-12 p-6 bg-[#f9fafb] rounded-2xl text-center">

            <p className="text-sm text-gray-500 font-light italic">
              "Cada pieza cuenta una historia única, hecha a mano para preservar la tradición, es por esto que pueden existir pequeñas variaciones en colores y tamaños."
            </p>
          </div>
        </div>

        {/* Sticky Footer en Móvil - Look & Feel Blue Minimalist Floating */}
        <div
          className="fixed bottom-6 inset-x-4 z-40 bg-[#9acbee] px-6 py-4 shadow-[0_10px_30px_rgba(154,203,238,0.4)] transition-all duration-300 rounded-[2rem]"
          style={{ paddingBottom: "1rem" }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col text-[#181113]">
              <span className="text-[10px] uppercase tracking-widest opacity-80 font-medium">Total</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold">
                  ${hasPromo ? producto.promoPrice?.toLocaleString() : producto.precio.toLocaleString()}
                </span>
                <span className="text-xs opacity-80">MXN</span>
              </div>
            </div>

            {/* Action Button */}
            <button
              ref={buttonRef}
              onClick={handleAdd}
              className="bg-white text-[#9acbee] px-8 py-3 rounded-full text-sm font-bold uppercase tracking-widest shadow-sm active:scale-95 transition-transform flex items-center gap-2"
            >
              {added ? "¡Listo!" : "Agregar"}
              {!added && (
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ============== ESCRITORIO ============== */}
      <div className="hidden md:block w-full bg-white min-h-screen relative">
        <div className="w-full flex justify-between px-8 py-5 absolute top-0 z-10">
          <button
            onClick={() => navigate("/tienda")}
            className="text-gray-500 text-sm font-medium px-4 py-2 bg-white/80 backdrop-blur-md rounded-full shadow-sm hover:shadow-md transition hover:text-gray-900"
          >
            ← Volver a Productos
          </button>
        </div>

        <div className="w-full min-h-screen flex flex-col items-center pt-20 pb-40">

          {/* 1. VISOR PRINCIPAL (Full Width Hero) */}
          <div className="w-full max-w-[1400px] aspect-[21/9] bg-gray-50 rounded-3xl overflow-hidden relative mb-12 shadow-sm group">
            {producto.imagenes360 && producto.imagenes360.length > 0 ? (
              <div className="w-full h-full cursor-grab active:cursor-grabbing">
                <Product360Viewer images={producto.imagenes360} aspectRatio="21/9" />

              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <img
                  src={urls[0]}
                  alt={producto.nombre}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            
            <button
              onClick={handleShare}
              className="absolute top-4 right-4 z-20 bg-white/80 backdrop-blur-sm p-3 rounded-full text-gray-700 hover:text-[#9acbee] shadow-sm hover:shadow-md transition-all active:scale-95"
              aria-label="Compartir producto"
            >
              <ShareIcon className="w-6 h-6" />
            </button>
          </div>

          {/* 2. INFO DEL PRODUCTO (Centrado y ancho completo) */}
          <div className="w-full max-w-5xl px-8 text-center">
            <h1 className="text-5xl font-bold text-[#181113] mb-3 tracking-tight">
              {producto.nombre}
            </h1>
            <p className="text-xl text-gray-500 font-medium mb-8">
              {producto.region || "Puebla, México"}
            </p>

            {/* 3. GALERÍA DE MINIATURAS (Row) */}
            {urls.length > 0 && (
              <div className="flex gap-6 mb-16 justify-center flex-wrap">
                {urls.slice(0, 6).map((img, idx) => (
                  <div
                    key={idx}
                    className="w-32 h-32 rounded-2xl overflow-hidden border-2 border-transparent hover:border-gray-200 transition cursor-pointer shadow-sm hover:shadow-lg hover:-translate-y-1 transform duration-300"
                    onClick={() => setViewerIndex(idx)}
                  >
                    <img src={img} alt={`Thumb ${idx}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}

            {/* 4. DESCRIPCIÓN Y DETALLES (Texto Ancho & Minimalista) */}
            <div className="max-w-5xl mx-auto text-left space-y-20">
              <div>
                <h3 className="text-xl font-medium text-[#9acbee] mb-6 tracking-wide uppercase text-xs">Descripción</h3>
                <p className="text-lg font-light text-gray-500 leading-relaxed whitespace-pre-line tracking-wide">
                  {producto.descripcion}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-20 border-t border-gray-100 pt-16">
                <div>
                  <h4 className="font-medium text-[#9acbee] text-lg mb-6 tracking-wide uppercase text-xs">Detalles</h4>
                  <ul className="space-y-4 text-base font-light text-gray-500">
                    {Object.entries(producto.detalles || {}).map(([k, v]) => (
                      <li key={k} className="flex justify-between border-b border-gray-50 pb-3">
                        <span className="font-normal text-gray-400 uppercase text-xs tracking-wider">{k}</span>
                        <span>{v}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-medium text-[#9acbee] text-lg mb-6 tracking-wide uppercase text-xs">Artesano</h4>
                  <p className="text-lg font-light text-gray-500 leading-relaxed">{producto.artesano}</p>
                  <p className="text-sm text-gray-300 mt-6 italic font-light">
                    "Cada pieza cuenta una historia única, hecha a mano para preservar la tradición, es por esto que pueden existir pequeñas variaciones en colores y tamaños."
                  </p>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* FLOATING PURCHASING BAR (Desktop - Minimalist Blue) */}
        <div
          className={`fixed bottom-10 left-1/2 -translate-x-1/2 z-50 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${showFloatingBar ? "opacity-100 translate-y-0" : "opacity-0 translate-y-20 pointer-events-none"
            }`}
        >
          <div className="bg-[#9acbee]/90 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgba(31,41,55,0.15)] ring-1 ring-white/20 px-8 py-4 flex items-center gap-10 hover:scale-[1.01] transition-transform">
            <div className="flex flex-col">
              <span className="text-[10px] text-[#181113]/80 uppercase tracking-widest font-semibold mb-0.5">Total</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-medium text-[#181113]">
                  ${hasPromo ? producto.promoPrice?.toLocaleString() : producto.precio.toLocaleString()}
                </span>
                <span className="text-xs text-[#181113]/80 font-medium">MXN</span>
                {hasPromo && (
                  <span className="text-xs text-[#181113]/60 line-through font-medium">
                    ${producto.precio.toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            <div className="h-8 w-px bg-white/30"></div>

            <button
              onClick={() => {
                handleAdd();
                confetti({
                  particleCount: 120,
                  spread: 70,
                  origin: { y: 0.9 }
                });
              }}
              className="text-base text-white hover:text-white/90 transition-colors font-medium tracking-wide flex items-center gap-2"
            >
              {added ? "¡Agregado!" : "Agregar al Carrito"}
            </button>
          </div>
        </div>

      </div>

      {
        viewerIndex !== null && urls.length > 0 && (
          <FullScreenScrollGallery
            images={urls}
            startIndex={viewerIndex}
            onClose={() => setViewerIndex(null)}
          />
        )
      }
    </>
  );
};

export default ProductDetailPage;