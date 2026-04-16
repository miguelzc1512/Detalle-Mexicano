// src/features/home/HomePage.tsx
import React, { useEffect, useState, useRef } from "react";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "@/firebase/firebase";
import { useNavigate } from "react-router-dom";
import { toDownloadURL } from "@/lib/storage";
import { sendAppReadyOnce } from "@/lib/appReady";
import { Capacitor } from "@capacitor/core";
import FadeImg from "@/components/FadeImg";
// import Reveal from "@/components/Reveal"; // We'll implement our own scroll reveals

// Swiper
import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/free-mode";
import "swiper/css/pagination";

import { useAuth } from "../../context/AuthContext";
import AuthWelcomeModal from "../../components/AuthWelcomeModal";

import { ChevronRight, ArrowRight } from "lucide-react";
import { FaApple, FaGooglePlay } from "react-icons/fa";

type Destacado = { title: string; imagePath: string };
type Categoria = { title: string; imagePath: string };

type Config = {
  headerImagePath: string;
  headerCrop?: { x: number; y: number };
  headerZoom?: number;
  destacados: Destacado[];
  categorias: Categoria[];
};

type Producto = {
  id: string;
  nombre: string;
  imagen?: string;
  imagenes?: string[];
  featured?: boolean;
  featuredOrder?: number | null;
  precio?: number; // Added price for WOW factor
};

const DEFAULT_DESTACADOS: Destacado[] = [
  { title: "Tejidos de México", imagePath: "" },
  { title: "Arte en Barro", imagePath: "" },
  { title: "Muñecas de Trapo", imagePath: "" },
  { title: "Sabores Mexicanos", imagePath: "" },
  { title: "Pétalos y Raíces", imagePath: "" },
  { title: "Trago & Tradición", imagePath: "" },
];

const DEFAULT_CATEGORIAS: Categoria[] = [
  { title: "Madera", imagePath: "" },
  { title: "Cerámica", imagePath: "" },
  { title: "Decoración", imagePath: "" },
];

// 3 imágenes para el modal
const HOW_IMAGE_PATHS = ["stuff/how1_800x800.webp", "stuff/how2_800x800.webp", "stuff/how3_800x800.webp"];

// ===== Optimización (Resize Images) =====
const RESIZED_PREFIX = "resized";
const DEFAULT_FORMAT = "webp";
const widths = { hero: 1440, card: 960, thumb: 480 };

function buildResizedPath(originalPath: string, w: number, format = DEFAULT_FORMAT) {
  const base = originalPath.replace(/\.[^.]+$/, "");
  return `${RESIZED_PREFIX}/${w}/${base}.${format}`;
}
async function toOptimizedURL(storagePath: string, w: number) {
  // Temporarily disabled image optimization to avoid 404 errors
  // Until we have a proper resize pipeline, use original images
  // TODO: Implement Cloud Function to generate resized images on upload
  return await toDownloadURL(storagePath);

  /* Original optimization logic (commented out):
  try {
    return await toDownloadURL(buildResizedPath(storagePath, w));
  } catch {
    return await toDownloadURL(storagePath);
  }
  */
}

// Custom Scroll Reveal Hook
function useScrollReveal(triggerOnce = true, threshold = 0.2) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (triggerOnce) observer.unobserve(el);
        }
      },
      { threshold }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [triggerOnce, threshold]);

  return { ref, isVisible };
}

function RevealSection({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const { ref, isVisible } = useScrollReveal();
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out transform ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        }`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();

  const [config, setConfig] = useState<Config>({
    headerImagePath: "",
    destacados: DEFAULT_DESTACADOS,
    categorias: DEFAULT_CATEGORIAS,
  });

  const [headerUrl, setHeaderUrl] = useState("");
  const [destUrls, setDestUrls] = useState<string[]>([]);
  // const [catUrls, setCatUrls] = useState<string[]>([]); // Removed unused
  const [featuredProducts, setFeaturedProducts] = useState<Array<Producto & { imageUrl: string }>>([]);

  // Modal “Cómo llega…”
  const [showHow, setShowHow] = useState(false);
  const [howUrls, setHowUrls] = useState<string[]>([]);

  const [isHeroLoaded, setIsHeroLoaded] = useState(false); // New state for smoother hero load

  // Sobre Nosotros (solo desktop)
  const [aboutUrl, setAboutUrl] = useState("");

  // Auth Welcome Modal
  const { user, loading: authLoading } = useAuth();
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [guestDismissed, setGuestDismissed] = useState(false);

  // Noticias
  const [alertMsg, setAlertMsg] = useState<string>("");
  const [showAlert, setShowAlert] = useState<boolean>(false);

  useEffect(() => {
    if (!authLoading && !user && !guestDismissed) {
      const t = setTimeout(() => setShowWelcomeModal(true), 1200);
      return () => clearTimeout(t);
    }
  }, [user, authLoading, guestDismissed]);

  // Parallax Scroll
  const [offsetY, setOffsetY] = useState(0);

  useEffect(() => {
    const handleScroll = () => requestAnimationFrame(() => setOffsetY(window.scrollY));
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    (async () => {
      // 1. Fetch Config & Header (Critical Path)
      const snap = await getDoc(doc(db, "config", "homePage"));
      let cfg: Config;
      if (!snap.exists()) {
        cfg = { headerImagePath: "", destacados: DEFAULT_DESTACADOS, categorias: DEFAULT_CATEGORIAS };
      } else {
        cfg = snap.data() as Config;
        if (cfg.destacados.length < 6) {
          cfg.destacados = [
            ...cfg.destacados,
            ...DEFAULT_DESTACADOS.slice(cfg.destacados.length, 6),
          ];
        }
      }
      setConfig(cfg);

      // Fetch Hero Image immediately
      if (cfg.headerImagePath) {
        toOptimizedURL(cfg.headerImagePath, widths.hero).then(setHeaderUrl).catch(() => setHeaderUrl(""));
      }

      // 2. Fetch Featured Products (Parallel)
      (async () => {
        const mapDocToFeatured = async (d: any) => {
          const data = d.data() as Producto;
          const raw = data.imagen || 
            (Array.isArray(data.imagenes) && data.imagenes.length > 0 ? data.imagenes[0] : null) || 
            (Array.isArray(data.imagenes360) && data.imagenes360.length > 0 ? data.imagenes360[0] : null) || "";
          let imageUrl = "";
          try { imageUrl = await toOptimizedURL(raw, widths.card); } catch { imageUrl = ""; }
          return { id: d.id, ...data, imageUrl };
        };
        try {
          const q1 = query(collection(db, "productos"), where("featured", "==", true), orderBy("featuredOrder"), limit(8)); // Fetch more for nice slider
          const fs1 = await getDocs(q1);
          const items = await Promise.all(fs1.docs.map(mapDocToFeatured));
          setFeaturedProducts(items);
        } catch {
          try {
            const q2 = query(collection(db, "productos"), where("featured", "==", true), limit(8));
            const fs2 = await getDocs(q2);
            const items = await Promise.all(fs2.docs.map(mapDocToFeatured));
            setFeaturedProducts(items);
          } catch { setFeaturedProducts([]); }
        }
      })();

      // 3. Fetch Categories & Highlights (Parallel)
      (async () => {
        try {
          const urls = await Promise.all(
            cfg.destacados.map(async (d) => {
              try { return await toOptimizedURL(d.imagePath, widths.card); } catch { return ""; }
            })
          );
          setDestUrls(urls);
        } catch { setDestUrls(new Array(cfg.destacados.length).fill("")); }
      })();

      // Removed unused catUrls fetching logic to improve performance

      // 4. Fetch Others (About, How-To, News) - Least Priority
      toOptimizedURL("stuff/table5_800x800.webp", widths.card).then(setAboutUrl).catch(() => setAboutUrl(""));

      Promise.all(
        HOW_IMAGE_PATHS.map(async (p) => {
          try { return await toOptimizedURL(p, widths.card); } catch { return ""; }
        })
      ).then(setHowUrls).catch(() => setHowUrls([]));

      // News
      try {
        const newsSnap = await getDocs(collection(db, "noticias"));
        if (!newsSnap.empty) {
          const all = newsSnap.docs.map((d) => {
            const data = d.data() as any;
            return { ...data, id: d.id }; // Proper spread: id is explicit
          });
          const withFlag = all.filter((n) => "active" in n || "activo" in n);
          const pool = withFlag.length > 0 ? all.filter((n) => n.active === true || n.activo === true) : all;
          pool.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          const picked = pool[0];
          if (picked?.mensaje && typeof picked.mensaje === "string" && picked.mensaje.trim()) {
            setAlertMsg(picked.mensaje.trim());
            setShowAlert(true);
          }
        }
      } catch { }

      // Register App Ready
      setTimeout(() => sendAppReadyOnce("HomePage:loaded"), 1000);

    })();
  }, []);

  const goToShopWithCategory = (title: string) => navigate(`/tienda?${new URLSearchParams({ cat: title }).toString()}`);
  const handleNavigate = (path: string) => navigate(path);

  return (
    <div className="flex flex-col bg-white overflow-x-hidden font-sans">
      <style>{`
        /* === Animations === */
        @keyframes ken-burns {
          0% { transform: scale(1.08); }
          100% { transform: scale(1); }
        }
        .animate-ken-burns {
           animation: ken-burns 12s ease-out forwards;
        }

        @keyframes fade-up-text {
           0% { opacity: 0; transform: translateY(20px); }
           100% { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-up-1 { animation: fade-up-text 0.8s ease-out 0.2s forwards; opacity: 0; }
        .animate-fade-up-2 { animation: fade-up-text 0.8s ease-out 0.4s forwards; opacity: 0; }
        .animate-fade-up-3 { animation: fade-up-text 0.8s ease-out 0.6s forwards; opacity: 0; }
        
        /* Swiper Custom Pagination */
        .swiper-pagination-bullet-active { background-color: #181113 !important; }
        
        /* News Animation */
        @keyframes dm-bounce-in {
          0%   { transform: translateY(18px) scale(.94); opacity:0; }
          60%  { transform: translateY(0)    scale(1.06); opacity:1; }
          100% { transform: translateY(0)    scale(1);    opacity:1; }
        }
        @keyframes dm-heartbeat {
          0%   { transform: scale(1) translateX(0); box-shadow: 0 0 0 0 rgba(87,157,213,.46); }
          30%  { transform: scale(1.06) translateX(0); box-shadow: 0 0 0 18px rgba(87,157,213,0); }
          38%  { transform: scale(1.03) translateX(-1.5px); }
          42%  { transform: scale(1.03) translateX( 2.0px); }
          46%  { transform: scale(1.02) translateX(-1.0px); }
          100% { transform: scale(1) translateX(0); box-shadow: 0 0 0 0 rgba(87,157,213,0); }
        }
        .news-anim { animation: dm-heartbeat 2s ease-in-out infinite; }
        .news-box {
          background: rgba(87, 157, 213, 0.78);
          color: #fff;
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          border-radius: 16px;
          padding: 0.9rem 1.1rem;
        }
        .news-backdrop-mobile { background: rgba(0,0,0,0.45); backdrop-filter: blur(1px); }
      `}</style>

      {/* === NEWS ALERT (Para usuarios logueados o invitados que cerraron el modal) === */}
      {(user || guestDismissed) && showAlert && alertMsg && (
        <>
          <div
            className="md:hidden fixed inset-0 z-50 flex items-center justify-center news-backdrop-mobile"
            onClick={() => setShowAlert(false)}
          >
            <div
              className="max-w-[92vw] news-box news-anim shadow-xl"
              style={{ animation: "dm-bounce-in .45s ease-out both, dm-heartbeat 2s ease-in-out .45s infinite" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative">
                <button
                  onClick={() => setShowAlert(false)}
                  className="absolute -right-1 -top-1 rounded-md px-2 py-1 text-white/90 hover:bg-white/15"
                >✕</button>
                <p className="text-sm font-semibold leading-snug text-center px-6">{alertMsg}</p>
              </div>
            </div>
          </div>
          <div
            className="hidden md:block fixed left-1/2 z-50"
            style={{ bottom: "max(1rem, env(safe-area-inset-bottom))", transform: "translateX(-50%)" }}
          >
            <div
              className="relative flex items-start gap-3 max-w-xl news-box news-anim shadow-xl"
              style={{ animation: "dm-bounce-in .45s ease-out both, dm-heartbeat 2s ease-in-out .45s infinite" }}
            >
              <p className="text-base font-semibold leading-snug pr-8">{alertMsg}</p>
              <button
                onClick={() => setShowAlert(false)}
                className="absolute right-2.5 top-2.5 rounded-md px-2 py-1 text-white hover:bg-white/15"
              >✕</button>
            </div>
          </div>
        </>
      )}

      {/* === WELCOME AUTH MODAL (Solo usuarios no logueados) === */}
      {!user && showWelcomeModal && (
        <AuthWelcomeModal
          onClose={() => setShowWelcomeModal(false)}
          onGuestDismiss={() => {
            setShowWelcomeModal(false);
            setGuestDismissed(true);
          }}
        />
      )}

      {/* === HERO SECTION === */}
      <section className="relative -mt-px md:mt-0 min-h-[580px] md:min-h-[750px] text-white overflow-hidden flex items-center justify-center">
        {headerUrl ? (
          <div className="absolute inset-0 overflow-hidden">
            {/* Parallax Container */}
            <div
              className="absolute inset-0 w-full h-[120%] -top-[10%]"
              style={{ transform: `translateY(${offsetY * 0.4}px)` }} // FAST Parallax
            >
              <img
                src={headerUrl}
                alt="Hero"
                onLoad={() => setIsHeroLoaded(true)}
                className={`w-full h-full object-cover animate-ken-burns transition-opacity duration-1000 ${isHeroLoaded ? 'opacity-100' : 'opacity-0'}`}
                style={{
                  transformOrigin: "center",
                  // Apply manual crop here if needed
                }}
              />
            </div>
            {/* Mobile Gradient */}
            <div className="absolute inset-0 md:hidden bg-gradient-to-t from-black/65 via-black/25 to-black/10" />
            {/* Desktop Gradient Overlay (Optional for text readability) */}
            <div className="hidden md:block absolute inset-0 bg-black/20" />
          </div>
        ) : (
          <div className="absolute inset-0 bg-gray-200 animate-pulse" />
        )}

        {/* Hero Content */}
        <div className="relative z-10 w-full px-6 md:px-10 text-center max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-extrabold tracking-tight drop-shadow-md animate-fade-up-1 leading-tight">
            Tradición a tu puerta
          </h1>
          <p className="mt-4 text-base md:text-xl font-medium text-white/95 md:text-white max-w-2xl mx-auto drop-shadow-sm animate-fade-up-2 leading-relaxed">
            Sorprende con artesanías mexicanas llenas de tradición, hechas a mano y enviadas a quien más quieras.
          </p>
          <div className="mt-8 animate-fade-up-3">
            <button
              className="group relative inline-flex items-center justify-center px-8 py-3.5 bg-[#579DD5] rounded-full text-white text-base md:text-lg font-bold shadow-lg overflow-hidden transition-transform active:scale-95"
              onClick={() => handleNavigate("/tienda")}
            >
              <span className="absolute w-0 h-0 transition-all duration-500 ease-out bg-white rounded-full group-hover:w-56 group-hover:h-56 opacity-10"></span>
              <span className="relative flex items-center gap-2">
                Ver Tienda <ArrowRight size={20} />
              </span>
            </button>
          </div>

          {/* App Download Buttons */}
          {!Capacitor.isNativePlatform?.() && (
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-up-3" style={{ animationDelay: "0.8s" }}>
              <a
                href="https://apps.apple.com/app/id6751450229"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-5 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 border border-white/10 w-64 sm:w-auto"
              >
                <FaApple size={28} />
                <div className="flex flex-col items-start whitespace-nowrap">
                  <span className="text-[10px] uppercase font-semibold leading-none text-gray-300">Descarga en</span>
                  <span className="text-sm font-bold leading-tight">App Store</span>
                </div>
              </a>

              {Capacitor.getPlatform() !== 'ios' && (
                <a
                  href="https://play.google.com/store/apps/details?id=com.detallemexicano.app&pcampaignid=web_share"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 px-5 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 border border-white/10 w-64 sm:w-auto"
                >
                  <FaGooglePlay size={24} className="ml-1" />
                  <div className="flex flex-col items-start whitespace-nowrap">
                    <span className="text-[10px] uppercase font-semibold leading-none text-gray-300">DISPONIBLE EN</span>
                    <span className="text-sm font-bold leading-tight">Google Play</span>
                  </div>
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* === CATEGORÍAS (Featured Categories) === */}
      <section className="relative z-10 -mt-10 md:-mt-20 px-4 md:px-0">
        <div className="max-w-7xl mx-auto">
          {/* Mobile Swiper */}
          <div className="md:hidden">
            <Swiper
              modules={[FreeMode]}
              spaceBetween={12}
              slidesPerView={2.2}
              freeMode={true}
              className="overflow-visible"
            >
              {config.destacados.map((d, i) => (
                <SwiperSlide key={i}>
                  <button
                    className="flex flex-col w-full text-left group"
                    onClick={() => goToShopWithCategory(d.title)}
                  >
                    <div className="relative aspect-[3/4] rounded-2xl overflow-hidden shadow-md bg-white">
                      {destUrls[i] ? (
                        <FadeImg src={destUrls[i]} alt={d.title} fit="cover" className="block w-full h-full transition-transform duration-700 group-active:scale-105" />
                      ) : <div className="w-full h-full bg-gray-100 animate-pulse" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-80" />
                      <span className="absolute bottom-3 left-3 text-white font-bold text-sm tracking-wide">
                        {d.title}
                      </span>
                    </div>
                  </button>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>

          {/* Desktop Grid (Cards Overlapping Hero) */}
          <div className="hidden md:grid md:grid-cols-6 gap-6 px-10">
            {config.destacados.map((d, i) => (
              <RevealSection key={i} delay={i * 100}>
                <button
                  className="group relative flex flex-col w-full h-[240px] rounded-2xl overflow-hidden shadow-xl bg-white hover:-translate-y-2 transition-transform duration-300"
                  onClick={() => goToShopWithCategory(d.title)}
                >
                  {destUrls[i] ? (
                    <FadeImg src={destUrls[i]} alt={d.title} fit="cover" className="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:scale-110" />
                  ) : <div className="absolute inset-0 bg-gray-100 animate-pulse" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent transition-opacity group-hover:opacity-90" />

                  <div className="absolute bottom-0 left-0 p-4 transform transition-transform group-hover:translate-x-1">
                    <h3 className="text-white font-bold text-lg leading-tight">{d.title}</h3>
                    <div className="h-0.5 w-0 bg-[#579DD5] mt-2 transition-all duration-300 group-hover:w-full" />
                  </div>
                </button>
              </RevealSection>
            ))}
          </div>
        </div>
      </section>

      {/* === DESTACADOS DE TEMPORADA (Featured Products) === */}
      <section className="py-12 md:py-20 px-4 md:px-10 max-w-7xl mx-auto w-full">
        <RevealSection>
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="text-2xl md:text-3xl font-extrabold text-[#181113]">Favoritos de la Temporada</h2>
              <p className="text-gray-500 mt-2 text-sm md:text-base">Piezas únicas seleccionadas para ti</p>
            </div>
            <button
              onClick={() => handleNavigate("/tienda")}
              className="hidden md:flex items-center gap-1 text-[#579DD5] font-bold hover:gap-2 transition-all"
            >
              Ver Todo <ArrowRight size={18} />
            </button>
          </div>
        </RevealSection>

        {/* Mobile Swiper (Products) */}
        <div className="md:hidden -mx-4 px-4 pb-6">
          <Swiper
            modules={[FreeMode]}
            spaceBetween={16}
            slidesPerView={1.4}
            freeMode={true}
          >
            {featuredProducts.length > 0 ? featuredProducts.map((p) => (
              <SwiperSlide key={p.id} className="!h-auto">
                <div
                  className="group relative bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col h-full"
                  onClick={() => handleNavigate(`/producto/${p.id}`)}
                >
                  <div className="aspect-[4/5] overflow-hidden bg-gray-100 relative">
                    {p.imageUrl ? (
                      <FadeImg src={p.imageUrl} alt={p.nombre} fit="cover" className="w-full h-full object-cover" />
                    ) : <div className="w-full h-full animate-pulse" />}
                    {/* Quick Add Button or Badge Could Go Here */}
                  </div>
                  <div className="p-3 flex-1 flex flex-col">
                    <h3 className="text-[#181113] font-bold text-sm leading-snug line-clamp-2 mb-1">
                      {p.nombre}
                    </h3>
                    {/* Price Placeholder if enabled - keeping it simple for now */}
                    <p className="text-[#579DD5] font-bold text-sm mt-auto">Ver detalle</p>
                  </div>
                </div>
              </SwiperSlide>
            )) : (
              // Skeletons
              [1, 2, 3].map(i => (
                <SwiperSlide key={i} className="!h-auto">
                  <div className="aspect-[4/5] bg-gray-100 rounded-2xl animate-pulse" />
                </SwiperSlide>
              ))
            )}
            {/* Last Slide: How It Works Banner in Swiper */}
            <SwiperSlide className="!h-auto">
              <button
                onClick={() => setShowHow(true)}
                className="w-full h-full aspect-[4/5] rounded-2xl bg-gradient-to-br from-[#9acbee] to-[#579dd5] p-5 flex flex-col justify-between text-white text-left shadow-lg relative overflow-hidden"
              >
                <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/20 rounded-full blur-xl" />
                <div className="relative z-10">
                  <span className="text-xs font-bold uppercase tracking-wider opacity-80">Info</span>
                  <h3 className="text-xl font-bold mt-1 leading-tight">¿Cómo llega <br /> tu regalo?</h3>
                </div>
                <div className="relative z-10 flex items-center gap-2 font-bold text-sm bg-white/20 w-fit px-3 py-1.5 rounded-full backdrop-blur-sm">
                  Ver proceso <ChevronRight size={14} />
                </div>
              </button>
            </SwiperSlide>
          </Swiper>
        </div>

        {/* Desktop Grid (Products) */}
        <div className="hidden md:grid md:grid-cols-4 gap-x-6 gap-y-10">
          {featuredProducts.map((p, i) => (
            <RevealSection key={p.id} delay={i * 50}>
              <button
                className="group text-left"
                onClick={() => handleNavigate(`/producto/${p.id}`)}
              >
                <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-gray-100 relative mb-4">
                  {p.imageUrl ? (
                    <FadeImg
                      src={p.imageUrl}
                      alt={p.nombre}
                      fit="cover"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  ) : <div className="w-full h-full animate-pulse" />}

                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <h3 className="text-[#181113] font-bold text-lg leading-tight group-hover:text-[#579DD5] transition-colors">{p.nombre}</h3>
                <p className="text-gray-500 text-sm mt-1">Ver detalles</p>
              </button>
            </RevealSection>
          ))}

          {/* How It Works Banner (Desktop) */}
          <RevealSection delay={200}>
            <button
              onClick={() => setShowHow(true)}
              className="w-full h-[380px] rounded-2xl bg-gradient-to-br from-[#9acbee] to-[#579dd5] p-8 flex flex-col justify-between text-white text-left shadow-lg relative overflow-hidden group hover:shadow-xl transition-all"
            >
              <div
                className="absolute inset-0 opacity-[0.1]"
                style={{ backgroundImage: "url('/logo-solo.svg')", backgroundRepeat: "no-repeat", backgroundPosition: "center", backgroundSize: "150%" }}
              />
              <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/20 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700" />

              <div className="relative z-10">
                <span className="text-sm font-bold uppercase tracking-wider opacity-80">Guía de envío</span>
                <h3 className="text-3xl font-extrabold mt-2 leading-tight">¿Cómo llega <br /> tu regalo?</h3>
              </div>

              <div className="relative z-10 flex items-center gap-3 font-bold text-lg group-hover:gap-4 transition-all">
                Descúbrelo <ArrowRight size={24} />
              </div>
            </button>
          </RevealSection>
        </div>
      </section>

      {/* === BANNER CORPORATIVO (Parallax simplified) === */}
      <section className="py-6 px-4 md:px-10 max-w-7xl mx-auto w-full">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#9acbee] to-[#579DD5] text-white shadow-2xl">
          <div className="absolute inset-0 opacity-10">
            {/* Abstract BG or Image */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#9acbee] to-[]" />
          </div>

          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between p-8 md:p-14 md:gap-10 text-center md:text-left">
            <div className="max-w-2xl">
              <h3 className="text-2xl md:text-3xl font-extrabold mb-4">
                ¿Regalos corporativos con identidad?
              </h3>
              <p className="text-white/95 text-base md:text-lg leading-relaxed">
                Sorprende a tu equipo o clientes con artesanías hechas a mano.
                Personalizamos propuestas que conectan y celebran nuestras raíces.
              </p>
            </div>
            <button
              onClick={() => handleNavigate("/contacto")}
              className="mt-6 md:mt-0 px-8 py-4 bg-white text-[#9acbee] rounded-xl font-bold shadow-lg hover:bg-gray-50 transition-colors shrink-0"
            >
              Cotizar Ahora
            </button>
          </div>
        </div>
      </section>

      {/* === SOBRE NOSOTROS (Desktop) === */}
      <section className="hidden md:block py-20 px-10 max-w-7xl mx-auto">
        <div className="grid grid-cols-2 gap-16 items-center">
          <RevealSection>
            <h2 className="text-4xl font-extrabold text-[#181113] mb-6">Nuestra Historia</h2>
            <div className="text-lg text-gray-600 space-y-6 leading-relaxed text-justify">
              <p>
                En <strong className="text-[#579DD5]">Detalle Mexicano®</strong>, creemos que cada pieza artesanal es una muestra viva de la cultura y el talento de las comunidades originarias de México.
              </p>
              <p>
                Colaboramos directamente con artesanos, ofreciéndoles trabajo justo y seguro. Queremos que regalar sea una experiencia especial: un detalle original, hecho a mano y con historia.
              </p>
            </div>
            <button
              className="mt-8 px-6 py-3 border-2 border-[#181113] rounded-xl font-bold text-[#181113] hover:bg-[#181113] hover:text-white transition-colors"
              onClick={() => handleNavigate("/about")}
            >
              Conocer Más
            </button>
          </RevealSection>

          <RevealSection delay={200}>
            <div className="rounded-2xl overflow-hidden shadow-2xl h-[500px] relative group">
              {aboutUrl ? (
                <FadeImg src={aboutUrl} alt="Artesanos" fit="cover" className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
              ) : <div className="w-full h-full bg-gray-200 animate-pulse" />}
            </div>
          </RevealSection>
        </div>
      </section>

      {/* === MODAL "Cómo llega" === */}
      {showHow && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowHow(false)} />
          <div className="relative bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-fade-up-1" style={{ animationDuration: '0.3s' }}>

            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h3 className="text-xl md:text-2xl font-bold text-[#181113]">La experiencia de unboxing</h3>
              <button onClick={() => setShowHow(false)} className="p-2 hover:bg-gray-100 rounded-full transition">✕</button>
            </div>

            <div className="overflow-y-auto p-6 md:p-8">
              <p className="text-center md:text-left text-gray-600 text-lg mb-8 max-w-3xl mx-auto md:mx-0">
                Las flores llegan con una carta especial y el toque mexicano que nos distingue.
                En la mayoría de nuestros arreglos, la base es una pieza de cerámica reutilizable hecha a mano.
              </p>

              {/* Desktop Grid */}
              <div className="hidden md:grid grid-cols-3 gap-6">
                {howUrls.map((u, i) => (
                  <div key={i} className="aspect-square rounded-2xl overflow-hidden bg-gray-100 shadow-md">
                    {u && <FadeImg src={u} alt="Unboxing" fit="cover" className="w-full h-full" />}
                  </div>
                ))}
              </div>

              {/* Mobile Swiper */}
              <div className="md:hidden">
                <Swiper pagination={{ clickable: true }} modules={[Pagination]} spaceBetween={20} className="w-full h-[350px]">
                  {howUrls.map((u, i) => (
                    <SwiperSlide key={i}>
                      <div className="w-full h-[320px] rounded-2xl overflow-hidden bg-gray-100">
                        {u && <FadeImg src={u} alt="Unboxing" fit="cover" className="w-full h-full" />}
                      </div>
                    </SwiperSlide>
                  ))}
                </Swiper>
              </div>
            </div>

            <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button onClick={() => setShowHow(false)} className="px-6 py-2.5 bg-[#181113] text-white rounded-xl font-bold hover:opacity-90 transition">
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}