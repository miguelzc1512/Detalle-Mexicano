// src/features/tienda/TiendaPage.tsx
import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  collection,
  collectionGroup,
  onSnapshot,
  doc,
  getDoc,
} from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { db, storage } from "@/firebase/firebase";
import { useNavigate, useLocation } from "react-router-dom";
import Reveal from "@/components/Reveal";
import FadeImg from "@/components/FadeImg";

// Swiper
import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode } from "swiper/modules";
import "swiper/css";
import "swiper/css/free-mode";

import { Search, ChevronDown, Check } from "lucide-react";

// Agregamos showInStore al tipo
type Producto = {
  id: string;
  nombre: string;
  descripcion: string;
  imagen: string;
  categoria: string;
  categorias?: string[];
  precio: number;
  discountActive?: boolean;
  promoPrice?: number;
  discountPercent?: number;
  activo?: boolean;
  stock?: number;
  showInStore?: boolean;
};

type BomRow = { materialId: string; qty: number };

type Destacado = { title: string; imagePath: string };
type Config = {
  headerImagePath: string;
  destacados: Destacado[];
};

const priceRanges = [
  { label: "Todos", min: 0, max: Infinity },
  { label: "Menos de 500 MXN", min: 0, max: 499 },
  { label: "500 - 1000 MXN", min: 500, max: 1000 },
  { label: "Más de 1000 MXN", min: 1001, max: Infinity },
];

const norm = (s: string) =>
  (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

// Cache URLs imágenes
const imageUrlCache = new Map<string, string>();
async function resolveImageUrl(raw: string): Promise<string> {
  if (!raw) return "";
  if (/^https?:\/\//.test(raw)) return raw;
  const cached = imageUrlCache.get(raw);
  if (cached) return cached;
  try {
    const url = await getDownloadURL(ref(storage, raw));
    imageUrlCache.set(raw, url);
    return url;
  } catch {
    return "";
  }
}

// --- Custom Filter Dropdown Components ---
const FilterDropdown = ({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (val: string) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all
          ${isOpen || value !== "Todos"
            ? "bg-[#9acbee] text-white border-[#9acbee] shadow-md"
            : "bg-white text-[#181113] border-gray-200 hover:border-gray-300"}`}
      >
        <span>{value !== "Todos" ? value : label}</span>
        <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-100 p-2 z-50 animate-in fade-in zoom-in-95 duration-100 origin-top-left">
          <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
            {options.map((opt) => (
              <button
                key={opt}
                onClick={() => {
                  onChange(opt);
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors
                  ${value === opt
                    ? "bg-gray-50 text-[#181113] font-semibold"
                    : "text-gray-600 hover:bg-gray-50 hover:text-[#181113]"}`}
              >
                {opt}
                {value === opt && <Check size={14} className="text-[#9acbee]" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const TiendaPage: React.FC = () => {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [configuredCategories, setConfiguredCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [selectedPrice, setSelectedPrice] = useState("Todos");

  const [bomByProduct, setBomByProduct] = useState<Record<string, BomRow[]>>({});
  const [materialStock, setMaterialStock] = useState<Record<string, number>>({});

  const navigate = useNavigate();
  const location = useLocation();

  // Config (categorías visibles)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, "config", "homePage"));
        if (cancelled) return;
        if (snap.exists()) {
          const cfg = snap.data() as Config;
          const names = Array.isArray(cfg?.destacados)
            ? cfg.destacados
              .map((d) => (d?.title || "").trim())
              .filter((t) => t.length > 0)
            : [];
          setConfiguredCategories(names);
          if (selectedCategory !== "Todos" && !names.includes(selectedCategory)) {
            setSelectedCategory("Todos");
          }
        } else {
          setConfiguredCategories([]);
        }
      } catch {
        if (!cancelled) setConfiguredCategories([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Materiales (stock)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "materiales"),
      (snap) => {
        const m: Record<string, number> = {};
        snap.forEach((d) => {
          const s = Number((d.data() as any)?.stock ?? 0);
          m[d.id] = isFinite(s) ? s : 0;
        });
        setMaterialStock(m);
      },
      (err) => console.error("materiales onSnapshot:", err)
    );
    return () => unsub();
  }, []);

  // BOM products
  useEffect(() => {
    const unsub = onSnapshot(
      collectionGroup(db, "bom"),
      (snap) => {
        const grouped: Record<string, BomRow[]> = {};
        snap.forEach((d) => {
          const productRef = d.ref.parent.parent;
          const productId = productRef?.id;
          if (!productId) return;
          const x = d.data() as any;
          const row: BomRow = {
            materialId: String(x.materialId),
            qty: Math.max(1, Number(x.qty || 0)),
          };
          if (!grouped[productId]) grouped[productId] = [];
          grouped[productId].push(row);
        });
        setBomByProduct(grouped);
      },
      (err) => console.error("bom collectionGroup onSnapshot:", err)
    );
    return () => unsub();
  }, []);

  // Productos + imágenes
  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      collection(db, "productos"),
      async (snap) => {
        try {
          const list = await Promise.all(
            snap.docs.map(async (d) => {
              const data = d.data() as any;
              const raw = data.imagen || 
                (Array.isArray(data.imagenes) && data.imagenes.length > 0 ? data.imagenes[0] : null) || 
                (Array.isArray(data.imagenes360) && data.imagenes360.length > 0 ? data.imagenes360[0] : null);
              if (!raw || typeof raw !== "string") return null;

              const url = await resolveImageUrl(raw);

              const categoriasArray: string[] = Array.isArray(data.categorias)
                ? data.categorias.filter(
                  (s: any) => typeof s === "string" && s.trim().length > 0
                )
                : [];

              return {
                id: d.id,
                nombre: data.nombre || "Sin nombre",
                descripcion: data.descripcion || "Sin descripción",
                imagen: url,
                categoria: data.categoria || "Sin categoría",
                categorias: categoriasArray,
                precio: Number(data.precio || 0),
                discountActive: data.discountActive ?? false,
                promoPrice:
                  typeof data.promoPrice === "number" ? data.promoPrice : undefined,
                discountPercent: data.discountPercent ?? 0,
                activo: data.activo ?? true,
                stock: Number(data.stock ?? 0),
                showInStore: data.showInStore ?? true,
              } as Producto;
            })
          );

          setProductos((list.filter(Boolean) as Producto[]) || []);
          setError(null);
        } catch (e) {
          console.error(e);
          setError("No se pudieron cargar los productos.");
        } finally {
          setLoading(false);
        }
      },
      (err) => {
        console.error(err);
        setError("No se pudieron cargar los productos.");
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Unidades disponibles
  const availableUnits = (p: Producto): number => {
    const bom = bomByProduct[p.id];
    if (!bom || !bom.length) return Math.max(0, Number(p.stock ?? 0));
    let cap = Infinity;
    for (const row of bom) {
      const cur = Number(materialStock[row.materialId] ?? 0);
      const perUnit = Math.max(1, Number(row.qty || 0));
      const can = Math.floor(cur / perUnit);
      cap = Math.min(cap, can);
      if (cap <= 0) return 0;
    }
    return isFinite(cap) ? Math.max(0, cap) : 0;
  };

  // ==========================================================
  // 1. FILTRADO BASE
  // ==========================================================
  const baseVisibles = useMemo(
    () =>
      productos.filter((p) => {
        if (!(p.activo ?? true)) return false;
        if (availableUnits(p) <= 0) return false;
        if (p.showInStore === false) return false;
        const esSouvenir =
          norm(p.categoria) === "souvenir" ||
          (Array.isArray(p.categorias) && p.categorias.some(c => norm(c) === "souvenir"));
        if (esSouvenir) return false;
        return true;
      }),
    [productos, bomByProduct, materialStock]
  );

  // ==========================================================
  // 2. CATEGORÍAS
  // ==========================================================
  const categories = useMemo(() => {
    if (configuredCategories.length > 0) return ["Todos", ...configuredCategories];
    const set = new Set<string>();
    for (const p of baseVisibles) {
      if (p.categoria && p.categoria.trim().length > 0) set.add(p.categoria);
      if (Array.isArray(p.categorias)) {
        p.categorias
          .filter((c) => !!c && c.trim().length > 0)
          .forEach((c) => set.add(c));
      }
    }
    return ["Todos", ...Array.from(set)];
  }, [configuredCategories, baseVisibles]);

  // ==========================================================
  // 3. FILTRADO UI
  // ==========================================================
  const productosFiltrados = useMemo(() => {
    return baseVisibles.filter((p) => {
      if (selectedCategory !== "Todos") {
        const matchLegacy = norm(p.categoria) === norm(selectedCategory);
        const matchArray =
          Array.isArray(p.categorias) &&
          p.categorias.some((c) => norm(c) === norm(selectedCategory));
        if (!matchLegacy && !matchArray) return false;
      }
      const range = priceRanges.find((r) => r.label === selectedPrice);
      if (range && (p.precio < range.min || p.precio > range.max)) return false;
      return true;
    });
  }, [baseVisibles, selectedCategory, selectedPrice]);

  // Preselección por ?cat=
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const cat = (params.get("cat") || "").trim();
    if (!cat) return;
    const available = new Set(categories.map(norm));
    if (available.has(norm(cat))) setSelectedCategory(cat);
  }, [location.search, categories]);

  const tienePromo = (p: Producto) =>
    p.discountActive &&
    typeof p.promoPrice === "number" &&
    p.promoPrice > 0 &&
    p.promoPrice < p.precio;

  useEffect(() => {
    const isDesktop = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(min-width: 768px)").matches;
    if (!isDesktop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [selectedCategory]);

  return (
    <div className="bg-white min-h-screen">

      {/* ====== HEADER / FILTROS (Desktop + Mobile) ====== */}
      {/* ====== HEADER / FILTROS (Desktop + Mobile) ====== */}
      <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md shadow-sm border-b border-gray-100">
        <div className="px-4 md:px-10 py-3 md:py-4 max-w-7xl mx-auto flex flex-col md:flex-row md:items-center gap-6 md:gap-8">

          {/* Title & Filters Container (Desktop) */}
          <div className="flex items-center justify-between w-full md:w-auto md:justify-start gap-8">
            <h1 className="text-lg md:text-xl font-bold text-[#181113] tracking-tight shrink-0">
              Colección
            </h1>

            {/* DESKTOP FILTERS (Custom Dropdowns) - Left Aligned */}
            <div className="hidden md:flex items-center gap-3">
              <FilterDropdown
                label="Categoría"
                value={selectedCategory}
                options={categories}
                onChange={setSelectedCategory}
              />
              <FilterDropdown
                label="Precio"
                value={selectedPrice}
                options={priceRanges.map(r => r.label)}
                onChange={setSelectedPrice}
              />
            </div>
          </div>

          {/* MOBILE FILTERS (Swiper) */}
          <div className="md:hidden -mx-4">
            <Swiper
              modules={[FreeMode]}
              slidesPerView="auto"
              spaceBetween={8}
              freeMode={true}
              className="px-4 pb-1"
            >
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <SwiperSlide key={cat} style={{ width: 'auto' }}>
                    <button
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-300 border
                                 ${active
                          ? "bg-[#9acbee] text-white border-[#9acbee]"
                          : "bg-gray-50 text-gray-600 border-gray-200"}`}
                    >
                      {cat}
                    </button>
                  </SwiperSlide>
                );
              })}
            </Swiper>
          </div>
        </div>
      </div>

      {/* ====== MAIN LAYOUT (Contained) ====== */}
      <main className="w-full px-4 py-6 md:px-10 md:py-10 max-w-7xl mx-auto">

        {/* ERROR MESSAGES */}
        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-red-500 font-medium mb-2">Ups, algo salió mal</p>
            <p className="text-gray-500 text-sm">{error}</p>
          </div>
        )}

        {!loading && !error && productosFiltrados.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center min-h-[50vh]">
            <Search size={48} className="text-gray-200 mb-4" />
            <p className="text-[#181113] font-bold text-lg">No encontramos productos</p>
            <p className="text-gray-400 text-sm mt-1">Intenta con otra categoría.</p>
            <button
              onClick={() => { setSelectedCategory("Todos"); setSelectedPrice("Todos"); }}
              className="mt-6 px-6 py-2 bg-[#f4f0f1] text-[#181113] rounded-full font-medium text-sm hover:bg-gray-200 transition"
            >
              Limpiar filtros
            </button>
          </div>
        )}

        {/* GRID - Harmonic Spacing (Max 5 columns) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-8 md:gap-x-8 md:gap-y-12">

          {/* SKELETONS */}
          {loading && Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <div className="aspect-[4/5] rounded-2xl bg-gray-100 animate-pulse" /> {/* Portrait Skeleton */}
              <div className="h-3 w-3/4 bg-gray-100 rounded animate-pulse" />
              <div className="h-3 w-1/2 bg-gray-100 rounded animate-pulse" />
            </div>
          ))}

          {/* PRODUCTS */}
          {!loading && !error && productosFiltrados.map((p, idx) => {
            const promo = tienePromo(p) ? (p.promoPrice as number) : null;
            return (
              <Reveal key={p.id} delayMs={(idx % 12) * 50}>
                <div
                  className="group cursor-pointer flex flex-col h-full"
                  onClick={() => navigate(`/producto/${p.id}`)}
                >
                  {/* Image Container (Portrait 4:5) */}
                  <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-gray-50 mb-3 group-hover:opacity-95 transition-opacity">
                    {p.imagen ? (
                      <FadeImg
                        src={p.imagen}
                        alt={p.nombre}
                        fit="cover"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <Search size={24} />
                      </div>
                    )}

                    {/* Badge de Descuento */}
                    {promo && (
                      <div className="absolute top-0 right-0 bg-[#181113] text-white text-[10px] font-bold px-2 py-1 shadow-sm">
                        -{p.discountPercent}%
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex flex-col flex-1 justify-between">
                    <div>
                      <h3 className="text-[#181113] font-medium text-sm uppercase tracking-wide leading-tight group-hover:text-[#9acbee] transition-colors line-clamp-2 mb-1">
                        {p.nombre}
                      </h3>
                      <p className="text-gray-400 text-xs line-clamp-1 mb-2">
                        {p.categoria}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      {promo ? (
                        <>
                          <span className="text-gray-400 line-through font-normal text-xs">
                            ${p.precio.toLocaleString()}
                          </span>
                          <span className="text-[#181113]">
                            ${promo.toLocaleString()}
                          </span>
                        </>
                      ) : (
                        <span className="text-[#181113]">${p.precio.toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        {/* COMING SOON FOOTER */}
        {!loading && !error && (
          <div className="mt-20 py-10 md:py-20 flex flex-col items-center text-center opacity-60">
            <div className="w-16 h-[1px] bg-gray-300 mb-6"></div>
            <p className="text-sm font-medium text-gray-400 uppercase tracking-widest">
              Más productos próximamente
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default TiendaPage;