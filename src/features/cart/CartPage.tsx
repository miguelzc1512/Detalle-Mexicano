// src/features/cart/CartPage.tsx
import React, { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useCart } from "@/features/cart/CartContext";
import { Link, useNavigate } from "react-router-dom";
import { addDays, format } from "date-fns";
import es from "date-fns/locale/es";
import { useDeliveryCalendar } from "@/hooks/useDeliveryCalendar";
import { getDoc, getDocs, doc, collection } from "firebase/firestore";
import { db } from "@/firebase/firebase";

// --- ICONOS ---
import {
  Trash2,
  Calendar as CalendarIcon,
  Clock,
  ChevronDown,
  AlertCircle,
  ShoppingBag,
  ArrowRight,
  Sun,
  Sunset,
  Moon
} from "lucide-react";

import { registerLocale } from "react-datepicker";
registerLocale("es", es);

type StockIssue = { id: string; nombre: string; requested: number; available: number };
type BomRow = { materialId: string; qty: number };

/* =========================================================
   HELPERS
========================================================= */
const toLocalISO = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const atMidnight = (d: Date) => {
  const nd = new Date(d);
  nd.setHours(0, 0, 0, 0);
  return nd;
};

/* =========================================================
   1. COMPONENTE ESCRITORIO (CORREGIDO: SIN PADDING EXTERNO)
========================================================= */
type BusinessDayPickerDesktopProps = {
  open: boolean;
  minDate: Date;
  maxDate: Date;
  selected?: Date | null;
  blockedIsoList: string[];
  onSelect: (d: Date) => void;
  onClose: () => void;
};

const BusinessDayPickerDesktop: React.FC<BusinessDayPickerDesktopProps> = ({
  open,
  minDate,
  maxDate,
  selected,
  blockedIsoList,
  onSelect,
  onClose,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => setIsVisible(true));
    } else {
      setIsVisible(false);
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const days: Date[] = [];
  for (let d = atMidnight(minDate); d <= atMidnight(maxDate); d = addDays(d, 1)) {
    days.push(atMidnight(d));
  }

  const groups: { key: string; label: string; days: Date[] }[] = [];
  days.forEach((d) => {
    const key = format(d, "yyyy-MM");
    const label = format(d, "MMMM yyyy", { locale: es });
    const g = groups.find((x) => x.key === key);
    if (g) g.days.push(d);
    else groups.push({ key, label, days: [d] });
  });

  const isSameDay = (a?: Date | null, b?: Date | null) =>
    !!a && !!b && toLocalISO(a) === toLocalISO(b);

  return createPortal(
    // CORRECCIÓN: Eliminado el 'p-4' de aquí
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-200 ${isVisible ? "opacity-100" : "opacity-0"
          }`}
        onClick={() => { setIsVisible(false); setTimeout(onClose, 200); }}
      />

      <div
        className={`
          relative bg-white w-full max-w-3xl max-h-[85vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden
          transition-all duration-300 transform
          ${isVisible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"}
        `}
      >
        <div className="px-8 py-5 border-b border-gray-100 flex items-center justify-between bg-white shrink-0 z-20">
          <div>
            <h3 className="text-2xl font-bold text-[#181113]">Selecciona fecha de entrega</h3>
            <p className="text-sm text-gray-400">Consulta disponibilidad en tiempo real</p>
          </div>
          <button
            onClick={() => { setIsVisible(false); setTimeout(onClose, 200); }}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-8 pb-8 pt-0 custom-scrollbar relative z-0">
          {groups.map((g) => (
            <div key={g.key} className="mb-8 last:mb-0">

              <div className="sticky top-0 bg-white z-10 mb-4 py-4">
                <span className="text-xs font-bold text-[#9acbee] uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full">
                  {g.label}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-4">
                {g.days.map((d) => {
                  const dMid = atMidnight(d);
                  const iso = toLocalISO(dMid);
                  const isBlocked = blockedIsoList.includes(iso);
                  const same = isSameDay(selected, dMid);

                  if (isBlocked) {
                    return (
                      <div key={iso} className="flex flex-col items-center justify-center p-4 rounded-2xl bg-gray-50 border border-gray-100 opacity-50 cursor-not-allowed select-none grayscale">
                        <span className="text-[10px] font-bold text-gray-400 uppercase mb-1">ND</span>
                        <span className="text-xl font-bold text-gray-300">{format(dMid, "d")}</span>
                        <span className="text-xs text-gray-300 capitalize">{format(dMid, "eee", { locale: es })}</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={iso}
                      onClick={() => { onSelect(dMid); setIsVisible(false); setTimeout(onClose, 200); }}
                      className={`
                        group relative flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-200
                        ${same
                          ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-200"
                          : "bg-white border-gray-200 text-[#181113] hover:border-[#9acbee] hover:shadow-md hover:-translate-y-0.5"
                        }
                      `}
                    >
                      <span className={`text-xs capitalize mb-1 ${same ? "opacity-90" : "text-gray-400 group-hover:text-[#9acbee]"}`}>
                        {format(dMid, "eee", { locale: es })}
                      </span>
                      <span className="text-2xl font-bold leading-none mb-1">
                        {format(dMid, "d")}
                      </span>
                      <span className={`text-[10px] uppercase tracking-wide ${same ? "opacity-80" : "text-gray-300"}`}>
                        {format(dMid, "MMM", { locale: es })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
};

/* =========================================================
   2. COMPONENTE MÓVIL
========================================================= */
type BusinessDayPickerMobileProps = {
  open: boolean;
  minDate: Date;
  maxDate: Date;
  selected?: Date | null;
  blockedIsoList: string[];
  onSelect: (d: Date) => void;
  onClose: () => void;
};

const BusinessDayPickerMobile: React.FC<BusinessDayPickerMobileProps> = ({
  open,
  minDate,
  maxDate,
  selected,
  blockedIsoList,
  onSelect,
  onClose,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [translateY, setTranslateY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef(0);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => setIsVisible(true));
    } else {
      setIsVisible(false);
      setTranslateY(0);
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const days: Date[] = [];
  for (let d = atMidnight(minDate); d <= atMidnight(maxDate); d = addDays(d, 1)) {
    days.push(atMidnight(d));
  }

  const groups: { key: string; label: string; days: Date[] }[] = [];
  days.forEach((d) => {
    const key = format(d, "yyyy-MM");
    const label = format(d, "MMMM yyyy", { locale: es });
    const g = groups.find((x) => x.key === key);
    if (g) g.days.push(d);
    else groups.push({ key, label, days: [d] });
  });

  const isSameDay = (a?: Date | null, b?: Date | null) =>
    !!a && !!b && toLocalISO(a) === toLocalISO(b);

  const onTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true);
    startY.current = e.touches[0].clientY;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const delta = e.touches[0].clientY - startY.current;
    if (delta > 0) setTranslateY(delta);
  };
  const onTouchEnd = () => {
    setIsDragging(false);
    if (translateY > 150) {
      setIsVisible(false);
      setTimeout(onClose, 300);
    } else {
      setTranslateY(0);
    }
  };

  return createPortal(
    <>
      <div
        className={`fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${isVisible ? "opacity-100" : "opacity-0"
          }`}
        onClick={() => {
          setIsVisible(false);
          setTimeout(onClose, 300);
        }}
      />

      <div
        className={`fixed bottom-0 left-0 right-0 z-[9999] bg-white rounded-t-[32px] shadow-2xl flex flex-col max-h-[90vh] transition-transform duration-300 ease-out`}
        style={{
          transform: isDragging
            ? `translateY(${translateY}px)`
            : `translateY(${isVisible ? '0%' : '100%'})`,
          transition: isDragging ? 'none' : 'transform 300ms cubic-bezier(0.32, 0.72, 0, 1)'
        }}
      >
        <div
          className="relative z-20 shrink-0 w-full pt-4 pb-0 bg-white rounded-t-[32px] cursor-grab active:cursor-grabbing touch-none border-b border-gray-100"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="flex justify-center mb-3">
            <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
          </div>

          <div className="px-6 pb-4 flex items-center justify-between">
            <h3 className="text-xl font-bold text-[#181113]">Selecciona fecha</h3>
            <button
              onClick={() => {
                setIsVisible(false);
                setTimeout(onClose, 300);
              }}
              className="w-9 h-9 flex items-center justify-center bg-gray-100 rounded-full text-gray-500 hover:bg-gray-200 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        <div
          className="flex-1 overflow-y-auto px-5 pb-8 pt-0 overscroll-contain relative z-10"
          style={{
            WebkitOverflowScrolling: "touch",
            maxHeight: "75vh"
          }}
        >
          {groups.map((g) => (
            <div key={g.key} className="mb-0">
              <div className="sticky top-0 bg-white z-10 flex items-center mb-4 py-4">
                <span className="text-xs font-bold text-[#9acbee] uppercase tracking-wider bg-blue-50 px-3 py-1 rounded-full">
                  {g.label}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-6">
                {g.days.map((d) => {
                  const dMid = atMidnight(d);
                  const iso = toLocalISO(dMid);
                  const isBlocked = blockedIsoList.includes(iso);
                  const same = isSameDay(selected, dMid);

                  if (isBlocked) {
                    return (
                      <div
                        key={iso}
                        className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-gray-50 p-3 select-none opacity-50"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">ND</span>
                        <span className="text-xl font-bold text-gray-300">{format(dMid, "d")}</span>
                        <span className="text-xs capitalize text-gray-400">{format(dMid, "eee", { locale: es })}</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={iso}
                      onClick={() => {
                        onSelect(dMid);
                        setIsVisible(false);
                        setTimeout(onClose, 300);
                      }}
                      className={`
                        relative flex flex-col items-center justify-center rounded-2xl border p-3 transition-all duration-150 active:scale-95
                        ${same
                          ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-200/50"
                          : "bg-white border-gray-200 text-[#181113] active:bg-gray-50"
                        }
                      `}
                    >
                      <span className={`text-xs capitalize mb-0.5 ${same ? 'opacity-90' : 'text-gray-400'}`}>
                        {format(dMid, "eee", { locale: es })}
                      </span>
                      <span className="text-2xl font-bold leading-none mb-1">
                        {format(dMid, "d")}
                      </span>
                      <span className={`text-[10px] uppercase tracking-wide ${same ? 'opacity-80' : 'text-gray-400'}`}>
                        {format(dMid, "MMM", { locale: es })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="h-8 w-full" />
        </div>
      </div>
    </>,
    document.body
  );
};

// =========================================================
// PÁGINA PRINCIPAL
// =========================================================

const CartPage: React.FC = () => {
  const { items, incrementItem, decrementItem, removeItem, clearCart } = useCart();
  const safeItems = Array.isArray(items) ? items : [];
  const navigate = useNavigate();

  const { loading: calendarLoading, disabledDates, disabledWeekdays } = useDeliveryCalendar();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const [editingQty, setEditingQty] = useState(false);

  // --------- Fechas base ---------
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showDesktopModal, setShowDesktopModal] = useState(false);
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [timeSlot, setTimeSlot] = useState<"8-13" | "12-17" | "15-20">("8-13");

  const now = new Date();
  const isAfterCutoff = now.getHours() >= 16;

  const today = atMidnight(new Date());
  const tomorrow = atMidnight(addDays(today, 1));
  const dayAfter = atMidnight(addDays(today, 2));

  const maxDateRange = atMidnight(addDays(today, 150));
  const maxSelectableLimit = atMidnight(addDays(today, 30));

  const minSelectableDate = atMidnight(isAfterCutoff ? dayAfter : tomorrow);

  const isTomorrow = selectedDate && toLocalISO(selectedDate) === toLocalISO(tomorrow);
  const isDayAfter = selectedDate && toLocalISO(selectedDate) === toLocalISO(dayAfter);
  const isCustom = selectedDate != null && !isTomorrow && !isDayAfter;

  // --------- LÓGICA DE BLOQUEO ---------
  const blockedIsoSet = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(disabledDates)) {
      disabledDates.forEach((iso) => {
        if (typeof iso === "string") set.add(iso.trim());
      });
    }
    const start = atMidnight(minSelectableDate);
    const end = atMidnight(maxDateRange);

    for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
      if (disabledWeekdays.includes(d.getDay()) || d > maxSelectableLimit) {
        set.add(toLocalISO(atMidnight(d)));
      }
    }
    return set;
  }, [disabledDates, disabledWeekdays, minSelectableDate, maxDateRange, maxSelectableLimit]);

  const blockedIsoList = useMemo(() => Array.from(blockedIsoSet), [blockedIsoSet]);
  const isDateBlocked = (d: Date) => blockedIsoSet.has(toLocalISO(atMidnight(d)));
  const cannotSelect = (d: Date) => d < minSelectableDate || isDateBlocked(d);

  // ---------- Detección de Modo ----------
  const qs = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const calParam = qs?.get("cal");
  const isTouch =
    calParam === "desktop"
      ? false
      : calParam === "mobile"
        ? true
        : typeof navigator !== "undefined" &&
        (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 820);

  const mode = isTouch ? "mobile" : "desktop";

  // ---------------- Stock Logic ----------------
  const [checking, setChecking] = useState(false);
  const [issues, setIssues] = useState<StockIssue[]>([]);
  const [availableById, setAvailableById] = useState<Record<string, number>>({});

  const buildIssuesMessage = (arr: StockIssue[]) =>
    "Lo sentimos, no contamos con stock suficiente para:\n" +
    arr.map((x) => `• ${x.nombre}: solicitas ${x.requested}, disponible ${x.available}`).join("\n");

  async function fetchBom(productId: string): Promise<BomRow[]> {
    const snap = await getDocs(collection(db, `productos/${productId}/bom`));
    return snap.docs.map((d) => {
      const x = d.data() as any;
      return { materialId: String(x.materialId), qty: Math.max(1, Number(x.qty || 0)) };
    });
  }
  async function fetchProductStock(productId: string): Promise<number> {
    const snap = await getDoc(doc(db, "productos", productId));
    const data = snap.exists() ? (snap.data() as any) : null;
    return Number(data?.stock ?? 0);
  }
  async function checkCartStock() {
    if (!safeItems.length) {
      setIssues([]);
      setAvailableById({});
      return;
    }
    setChecking(true);
    try {
      const bomByProduct: Record<string, BomRow[]> = {};
      const prodStockFallback: Record<string, number> = {};
      await Promise.all(
        safeItems.map(async (i) => {
          const bom = await fetchBom(i.id);
          bomByProduct[i.id] = bom;
          if (bom.length === 0)
            prodStockFallback[i.id] = await fetchProductStock(i.id);
        })
      );
      const allMatIds = new Set<string>();
      Object.values(bomByProduct).forEach((rows) =>
        rows.forEach((r) => allMatIds.add(r.materialId))
      );
      const matStock: Record<string, number> = {};
      await Promise.all(
        Array.from(allMatIds).map(async (mid) => {
          const msnap = await getDoc(doc(db, "materiales", mid));
          const mdata = msnap.exists() ? (msnap.data() as any) : null;
          matStock[mid] = Number(mdata?.stock ?? 0);
        })
      );
      const needsByMat: Record<string, number> = {};
      for (const it of safeItems) {
        const bom = bomByProduct[it.id] || [];
        const qty = Math.max(0, Number(it.cantidad || 0));
        for (const row of bom) {
          needsByMat[row.materialId] =
            (needsByMat[row.materialId] || 0) + row.qty * qty;
        }
      }
      const maxAllowedByProduct: Record<string, number> = {};
      for (const it of safeItems) {
        const bom = bomByProduct[it.id] || [];
        const currentQty = Math.max(0, Number(it.cantidad || 0));
        if (bom.length === 0) {
          maxAllowedByProduct[it.id] = Math.max(0, Number(prodStockFallback[it.id] ?? 0));
          continue;
        }
        let cap = Infinity;
        for (const row of bom) {
          const stockM = Number(matStock[row.materialId] ?? 0);
          const usedByOthers = (needsByMat[row.materialId] || 0) - row.qty * currentQty;
          const remaining = stockM - usedByOthers;
          const perUnit = Math.max(1, Number(row.qty || 0));
          const canTotalForThis = Math.floor(Math.max(0, remaining) / perUnit);
          cap = Math.min(cap, canTotalForThis);
        }
        maxAllowedByProduct[it.id] = isFinite(cap) ? Math.max(0, Math.floor(cap)) : 0;
      }
      setAvailableById(maxAllowedByProduct);
      const bad: StockIssue[] = [];
      for (const it of safeItems) {
        const requested = Math.max(0, Number(it.cantidad || 0));
        const allowed = Number(maxAllowedByProduct[it.id] ?? 0);
        if (requested > allowed)
          bad.push({ id: it.id, nombre: it.nombre, requested, available: allowed });
      }
      setIssues(bad);
    } catch (e) {
      console.error("Error verificando stock:", e);
      setIssues(safeItems.map((i) => ({ id: i.id, nombre: i.nombre, requested: i.cantidad, available: 0 })));
      setAvailableById({});
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (!editingQty) checkCartStock();
  }, [safeItems, editingQty]);

  useEffect(() => {
    const onPaid = () => clearCart();
    window.addEventListener("checkout:paid", onPaid);
    return () => window.removeEventListener("checkout:paid", onPaid);
  }, [clearCart]);

  const canProceed = safeItems.length > 0 && issues.length === 0 && !checking;
  const proceedTitle = !canProceed && issues.length ? buildIssuesMessage(issues) : undefined;

  const isoTomorrow = toLocalISO(tomorrow);
  const isoDayAfter = toLocalISO(dayAfter);
  const tomorrowBlocked = blockedIsoList.includes(isoTomorrow) || isAfterCutoff;
  const dayAfterBlocked = blockedIsoList.includes(isoDayAfter);

  if (calendarLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400 text-sm">
        <span className="animate-pulse">Cargando disponibilidad...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-8">

      {/* HEADER */}
      <div>
        <div className="hidden md:flex flex-wrap gap-1 text-xs text-[#babcbe] mb-2 font-medium">
          <Link to="/" className="hover:text-[#9acbee]">Inicio</Link> <span>/</span>
          <span className="text-[#181113]">Carrito</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-[#181113]">Resumen de tu pedido</h1>
      </div>

      {safeItems.length === 0 ? (
        <div className="text-center py-20 px-4 border-2 border-dashed border-gray-100 rounded-3xl bg-gray-50/50">
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-gray-300">
            <ShoppingBag size={24} />
          </div>
          <p className="text-gray-500 font-medium">Tu carrito está vacío.</p>
          <Link to="/tienda" className="inline-block mt-4 text-[#9acbee] font-bold text-sm hover:underline">
            Ir a la tienda
          </Link>
        </div>
      ) : (
        <div className="space-y-8">

          {/* LISTA DE PRODUCTOS */}
          <div className="space-y-4">
            {safeItems.map((item) => {
              const maxTotal = availableById[item.id];
              const hasIssue = issues.some((x) => x.id === item.id);
              const options = Array.from(
                { length: Math.max(1, Math.min(typeof maxTotal === "number" ? maxTotal : 20, 50)) },
                (_, i) => i + 1
              );

              return (
                <div key={item.id} className={`group bg-white rounded-2xl p-4 border transition-all hover:border-[#9acbee]/30 ${hasIssue ? "border-red-200 bg-red-50/10" : "border-gray-100 shadow-sm"}`}>
                  <div className="flex gap-4">
                    <div className="w-20 h-24 shrink-0 overflow-hidden rounded-xl bg-gray-100 border border-gray-50">
                      {item.imagen ? (
                        <img src={item.imagen} alt={item.nombre} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs">Sin foto</div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <h3 className="font-bold text-[#181113] leading-tight line-clamp-2 text-sm md:text-base">
                            {item.nombre}
                          </h3>
                          <div className="text-right">
                            {item.promoPrice !== undefined ? (
                              <>
                                <div className="text-xs text-gray-400 line-through">${(item.precio * item.cantidad).toLocaleString()}</div>
                                <div className="text-sm md:text-base font-bold text-[#9acbee]">
                                  {item.promoPrice === 0 ? "GRATIS" : `$${(item.promoPrice * item.cantidad).toLocaleString()}`}
                                </div>
                              </>
                            ) : (
                              <div className="text-sm md:text-base font-bold text-[#181113]">${(item.precio * item.cantidad).toLocaleString()}</div>
                            )}
                          </div>
                        </div>
                        {hasIssue && (
                          <div className="mt-1 flex items-center gap-1 text-xs text-red-600 font-medium bg-red-100 px-2 py-0.5 rounded w-fit">
                            <AlertCircle size={10} /> Stock insuficiente (Max: {maxTotal})
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        {item.isReward ? (
                          <div className="bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-lg text-xs font-bold w-full text-center">
                            ¡Promoción Aplicada!
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3">
                              <div className="relative">
                                <select
                                  className="appearance-none bg-gray-50 hover:bg-gray-100 border border-gray-200 text-[#181113] text-xs font-bold rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:ring-2 focus:ring-[#9acbee] transition-colors cursor-pointer"
                                  value={item.cantidad}
                                  onChange={(e) => {
                                    setEditingQty(true);
                                    const n = Number(e.target.value);
                                    const current = Number(item.cantidad || 0);
                                    if (n > current) { for (let i = 0; i < n - current; i++) incrementItem(item.id); }
                                    else { for (let i = 0; i < current - n; i++) decrementItem(item.id); }
                                    requestAnimationFrame(() => setEditingQty(false));
                                  }}
                                >
                                  {options.map((n) => <option key={n} value={n}>{n} u.</option>)}
                                </select>
                                <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                              </div>
                            </div>

                            <button
                              onClick={() => removeItem(item.id)}
                              className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-all"
                              title="Eliminar"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ================= SECCIÓN ENTREGA ================= */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-8">

            {/* PARTE 1: FECHAS */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="bg-[#9acbee]/10 p-2 rounded-full text-[#9acbee]"><CalendarIcon size={20} /></div>
                <h2 className="text-lg font-bold text-[#181113]">Fecha de entrega</h2>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {/* Botón Mañana */}
                <button
                  onClick={() => {
                    if (tomorrowBlocked) return;
                    if (!isAfterCutoff) setSelectedDate(tomorrow);
                  }}
                  disabled={tomorrowBlocked}
                  className={`relative flex flex-col items-center justify-center h-24 rounded-2xl border-2 transition-all ${isTomorrow
                      ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-100 scale-[1.02]"
                      : tomorrowBlocked
                        ? "bg-gray-50 border-gray-100 text-gray-300 cursor-not-allowed"
                        : "bg-white border-gray-100 text-gray-600 hover:border-[#9acbee] hover:shadow-md"
                    }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wider mb-1">Mañana</span>
                  <span className="text-sm font-medium">{format(tomorrow, "d MMM")}</span>
                  {isTomorrow && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full" />}
                </button>

                {/* Botón Pasado Mañana */}
                <button
                  onClick={() => {
                    if (dayAfterBlocked) return;
                    setSelectedDate(dayAfter);
                  }}
                  disabled={dayAfterBlocked}
                  className={`relative flex flex-col items-center justify-center h-24 rounded-2xl border-2 transition-all ${isDayAfter
                      ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-100 scale-[1.02]"
                      : dayAfterBlocked
                        ? "bg-gray-50 border-gray-100 text-gray-300 cursor-not-allowed"
                        : "bg-white border-gray-100 text-gray-600 hover:border-[#9acbee] hover:shadow-md"
                    }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wider mb-1">Pasado</span>
                  <span className="text-sm font-medium">{format(dayAfter, "d MMM")}</span>
                  {isDayAfter && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full" />}
                </button>

                {/* Botón Más Fechas (AZUL SOLIDO CUANDO SE SELECCIONA) */}
                <button
                  onClick={() => mode === "mobile" ? setShowMobileModal(true) : setShowDesktopModal(true)}
                  className={`relative flex flex-col items-center justify-center h-24 rounded-2xl border-2 transition-all ${isCustom || showDesktopModal || showMobileModal
                      ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-100 scale-[1.02]"
                      : "bg-gray-50 border-gray-100 text-gray-500 hover:bg-white hover:border-gray-200"
                    }`}
                >
                  <CalendarIcon size={20} className={`mb-1 ${isCustom ? "opacity-100" : "opacity-80"}`} />
                  {isCustom && selectedDate ? (
                    <span className="text-sm font-bold">{format(selectedDate, "d MMM")}</span>
                  ) : (
                    <span className="text-xs font-bold">Otra fecha</span>
                  )}
                  {isCustom && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full" />}
                </button>
              </div>
            </div>

            <hr className="border-gray-100" />

            {/* PARTE 2: HORARIO (3 BOTONES) */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="bg-[#9acbee]/10 p-2 rounded-full text-[#9acbee]"><Clock size={20} /></div>
                <h2 className="text-lg font-bold text-[#181113]">Horario preferido</h2>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => setTimeSlot("8-13")}
                  className={`relative flex flex-col items-center justify-center h-24 rounded-2xl border-2 transition-all ${timeSlot === "8-13"
                      ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-100 scale-[1.02]"
                      : "bg-white border-gray-100 text-gray-600 hover:border-[#9acbee] hover:shadow-md"
                    }`}
                >
                  <Sun size={20} className={`mb-1 ${timeSlot === "8-13" ? "opacity-100" : "opacity-60"}`} />
                  <span className="text-sm font-medium">Mañana</span>
                  <span className={`text-[10px] uppercase font-bold tracking-wide mt-0.5 ${timeSlot === "8-13" ? "opacity-90" : "text-gray-400"}`}>8am - 1pm</span>
                  {timeSlot === "8-13" && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full" />}
                </button>

                <button
                  onClick={() => setTimeSlot("12-17")}
                  className={`relative flex flex-col items-center justify-center h-24 rounded-2xl border-2 transition-all ${timeSlot === "12-17"
                      ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-100 scale-[1.02]"
                      : "bg-white border-gray-100 text-gray-600 hover:border-[#9acbee] hover:shadow-md"
                    }`}
                >
                  <Sunset size={20} className={`mb-1 ${timeSlot === "12-17" ? "opacity-100" : "opacity-60"}`} />
                  <span className="text-sm font-medium">Tarde</span>
                  <span className={`text-[10px] uppercase font-bold tracking-wide mt-0.5 ${timeSlot === "12-17" ? "opacity-90" : "text-gray-400"}`}>12pm - 5pm</span>
                  {timeSlot === "12-17" && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full" />}
                </button>

                <button
                  onClick={() => setTimeSlot("15-20")}
                  className={`relative flex flex-col items-center justify-center h-24 rounded-2xl border-2 transition-all ${timeSlot === "15-20"
                      ? "bg-[#9acbee] border-[#9acbee] text-white shadow-lg shadow-blue-100 scale-[1.02]"
                      : "bg-white border-gray-100 text-gray-600 hover:border-[#9acbee] hover:shadow-md"
                    }`}
                >
                  <Moon size={20} className={`mb-1 ${timeSlot === "15-20" ? "opacity-100" : "opacity-60"}`} />
                  <span className="text-sm font-medium">Noche</span>
                  <span className={`text-[10px] uppercase font-bold tracking-wide mt-0.5 ${timeSlot === "15-20" ? "opacity-90" : "text-gray-400"}`}>3pm - 8pm</span>
                  {timeSlot === "15-20" && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full" />}
                </button>
              </div>
            </div>
          </div>

          {/* MENSAJES DE ERROR STOCK */}
          {issues.length > 0 && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex gap-3 animate-in fade-in slide-in-from-bottom-2">
              <AlertCircle className="text-red-500 shrink-0" size={20} />
              <div className="text-sm text-red-700 whitespace-pre-wrap font-medium">
                {buildIssuesMessage(issues)}
              </div>
            </div>
          )}

          {/* RESUMEN DE COMPRA EN EL CARRITO */}
          {(() => {
            const originalTotal = safeItems.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
            const subtotalDesc = safeItems.reduce((sum, item) => sum + ((item.promoPrice || item.precio) * item.cantidad), 0);
            const totalDescuento = originalTotal - subtotalDesc;
            
            return (
              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm mt-8">
                <h3 className="font-bold text-[#181113] mb-3">Resumen de tu carrito</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-gray-500">
                    <span>Subtotal Original</span>
                    <span className={totalDescuento > 0 ? "line-through text-gray-400" : ""}>${originalTotal.toLocaleString()}</span>
                  </div>
                  {totalDescuento > 0 && (
                    <div className="flex justify-between text-emerald-500 font-bold">
                      <span>Descuento en productos</span>
                      <span>-${totalDescuento.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-3 border-t border-gray-100 mt-2">
                    <span className="font-bold text-[#181113]">Subtotal a Pagar</span>
                    <span className="font-bold text-xl text-[#9acbee]">${subtotalDesc.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* CHECKOUT BUTTON */}
          <div className="sticky bottom-4 z-30">
            <button
              onClick={() => {
                if (!canProceed) return;
                if (!selectedDate) {
                  alert("Por favor selecciona una fecha de entrega.");
                  return;
                }
                if (cannotSelect(selectedDate)) {
                  alert("La fecha seleccionada ya no está disponible.");
                  return;
                }

                // Meta Pixel: InitiateCheckout
                if (typeof window !== "undefined" && (window as any).fbq) {
                  (window as any).fbq('track', 'InitiateCheckout', {
                    content_ids: safeItems.map(item => item.id),
                    contents: safeItems.map(item => ({ id: item.id, quantity: item.cantidad })),
                  });
                }

                navigate("/select-address", {
                  state: { items: safeItems, deliveryDate: atMidnight(selectedDate).toISOString(), timeSlot },
                });
              }}
              disabled={!canProceed}
              title={proceedTitle}
              className={`
                  w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-white font-bold text-lg shadow-xl transition-all transform active:scale-[0.98]
                  ${canProceed
                  ? "bg-[#9acbee] hover:bg-[#579dd5] shadow-[#9acbee]/30"
                  : "bg-gray-300 cursor-not-allowed shadow-none"
                }
                `}
            >
              {checking ? (
                <span>Verificando disponibilidad...</span>
              ) : (
                <>
                  Colocar dirección <ArrowRight size={20} />
                </>
              )}
            </button>
          </div>

          <div className="text-center pb-8">
            <button onClick={clearCart} className="text-xs text-gray-400 hover:text-red-500 hover:underline transition-colors">
              Vaciar carrito por completo
            </button>
          </div>

          {/* MODALES FECHA (USANDO PORTAL PARA EVITAR CORTES) */}
          <BusinessDayPickerDesktop
            open={showDesktopModal}
            minDate={minSelectableDate}
            maxDate={maxDateRange}
            selected={selectedDate}
            blockedIsoList={blockedIsoList}
            onSelect={setSelectedDate}
            onClose={() => setShowDesktopModal(false)}
          />

          <BusinessDayPickerMobile
            open={showMobileModal}
            minDate={minSelectableDate}
            maxDate={maxDateRange}
            selected={selectedDate}
            blockedIsoList={blockedIsoList}
            onSelect={(d) => setSelectedDate(atMidnight(d))}
            onClose={() => setShowMobileModal(false)}
          />

        </div>
      )}
    </div>
  );
};

export default CartPage;