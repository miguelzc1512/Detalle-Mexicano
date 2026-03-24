// src/features/admin/DeliveryDisabledDaysPage.tsx
import React, { useMemo, useState, useEffect } from "react"; // <--- 1. Importar useEffect
import {
  addMonths,
  subMonths,
  format,
  startOfMonth,
  endOfMonth,
} from "date-fns";
import es from "date-fns/locale/es";
// 2. Importar getDoc
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore"; 
import { db } from "@/firebase/firebase";

/* =======================
   HELPERS
======================= */
const atMidnight = (d: Date) => {
  const nd = new Date(d);
  nd.setHours(0, 0, 0, 0);
  return nd;
};

const fmtISO = (d: Date) => format(d, "yyyy-MM-dd");

const WEEKDAYS = [
  { label: "Dom", full: "domingos", day: 0 },
  { label: "Lun", full: "lunes", day: 1 },
  { label: "Mar", full: "martes", day: 2 },
  { label: "Mié", full: "miércoles", day: 3 },
  { label: "Jue", full: "jueves", day: 4 },
  { label: "Vie", full: "viernes", day: 5 },
  { label: "Sáb", full: "sábados", day: 6 },
];

/* =======================
   COMPONENTE
======================= */
const DeliveryDisabledDaysPage: React.FC = () => {
  const today = atMidnight(new Date());

  const [currentMonth, setCurrentMonth] = useState(startOfMonth(today));

  // Estado inicial vacío
  const [disabledDays, setDisabledDays] = useState<Set<string>>(
    () => new Set()
  );

  const [globallyDisabledWeekdays, setGloballyDisabledWeekdays] =
    useState<Set<number>>(() => new Set());
    
  const [loading, setLoading] = useState(true); // Opcional: para mostrar carga

  /* =======================
     🔥 NUEVO: CARGAR DATOS AL INICIAR
  ======================= */
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const ref = doc(db, "delivery_config", "calendar");
        const snap = await getDoc(ref);

        if (snap.exists()) {
          const data = snap.data();
          
          // 1. Cargar fechas deshabilitadas individuales
          if (Array.isArray(data.disabledDates)) {
            setDisabledDays(new Set(data.disabledDates));
          }

          // 2. Cargar días de semana globales
          if (Array.isArray(data.disabledWeekdays)) {
            setGloballyDisabledWeekdays(new Set(data.disabledWeekdays));
          }
        }
      } catch (error) {
        console.error("Error cargando configuración:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();
  }, []);

  /* =======================
     CALENDARIO
  ======================= */
  const calendarDays = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const days: (Date | null)[] = [];

    const offset = start.getDay(); // domingo = 0
    for (let i = 0; i < offset; i++) days.push(null);

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      days.push(atMidnight(new Date(d)));
    }

    return days;
  }, [currentMonth]);

  /* =======================
     TOGGLES
  ======================= */
  const toggleDay = (d: Date) => {
    if (d < today) return;
    const iso = fmtISO(d);
    setDisabledDays((prev) => {
      const next = new Set(prev);
      next.has(iso) ? next.delete(iso) : next.add(iso);
      return next;
    });
  };

  const toggleWeekdayForMonth = (weekday: number) => {
    setDisabledDays((prev) => {
      const next = new Set(prev);

      calendarDays.forEach((d) => {
        if (!d || d < today) return;
        if (d.getDay() === weekday) {
          const iso = fmtISO(d);
          next.has(iso) ? next.delete(iso) : next.add(iso);
        }
      });

      return next;
    });
  };

  const toggleGlobalWeekday = (weekday: number) => {
    setGloballyDisabledWeekdays((prev) => {
      const next = new Set(prev);
      next.has(weekday) ? next.delete(weekday) : next.add(weekday);
      return next;
    });
  };

  const canGoPrevMonth = currentMonth > startOfMonth(today);

  /* =======================
     TEXTO FOOTER
  ======================= */
  const globalText =
    globallyDisabledWeekdays.size === 0
      ? "No hay días desactivados globalmente"
      : `Todos los ${WEEKDAYS.filter((w) =>
          globallyDisabledWeekdays.has(w.day)
        )
          .map((w) => w.full)
          .join(", ")}`;

  /* =======================
     GUARDAR FIRESTORE
  ======================= */
  const saveCalendar = async () => {
    try {
      await setDoc(
        doc(db, "delivery_config", "calendar"),
        {
          disabledDates: Array.from(disabledDays),
          disabledWeekdays: Array.from(globallyDisabledWeekdays),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      alert("Configuración guardada correctamente");
    } catch (e) {
      console.error("Error guardando calendario:", e);
      alert("Error al guardar la configuración");
    }
  };

  if (loading) return <div className="p-10 text-center">Cargando configuración...</div>;

  /* =======================
     RENDER
  ======================= */
  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div>
        <h1 className="text-2xl font-bold text-[#181113]">
          Ajuste de días de entrega
        </h1>
        <p className="text-sm text-[#9acbee]">
          Controla días activos por mes o de forma global
        </p>
      </div>

      {/* CONTROLES */}
      <div className="grid grid-cols-7 gap-3 text-center">
        {WEEKDAYS.map((w) => {
          const isGlobalDisabled = globallyDisabledWeekdays.has(w.day);

          const monthHasDisabled = calendarDays.some(
            (d) =>
              d &&
              d >= today &&
              d.getDay() === w.day &&
              disabledDays.has(fmtISO(d))
          );

          return (
            <div key={w.day} className="space-y-2">
              <div className="text-xs text-gray-400">{w.label}</div>

              <button
                onClick={() => toggleWeekdayForMonth(w.day)}
                className={`w-full px-2 py-1 rounded-lg text-xs transition ${
                  monthHasDisabled
                    ? "bg-gray-200 text-gray-500"
                    : "bg-[#dbedf9] hover:bg-[#9acbee]"
                }`}
              >
                <span className="block">
                  {monthHasDisabled ? "Activar" : "Desactivar"}
                </span>
                <span className="block text-[10px] opacity-70">
                  Solo este mes
                </span>
              </button>

              <button
                onClick={() => toggleGlobalWeekday(w.day)}
                className={`w-full px-2 py-1 rounded-lg text-xs transition font-medium ${
                  isGlobalDisabled
                    ? "bg-red-100 text-red-700 hover:bg-red-200"
                    : "bg-[#dbedf9] text-[#181113] hover:bg-[#9acbee]"
                }`}
              >
                {isGlobalDisabled ? "Activar" : "Desactivar"} siempre
              </button>
            </div>
          );
        })}
      </div>

      {/* NAVEGACIÓN */}
      <div className="flex items-center justify-between">
        <button
          disabled={!canGoPrevMonth}
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className={`text-sm ${
            canGoPrevMonth
              ? "text-[#579dd5] hover:underline"
              : "text-gray-400 cursor-not-allowed"
          }`}
        >
          ← Mes anterior
        </button>

        <div className="font-semibold capitalize">
          {format(currentMonth, "MMMM yyyy", { locale: es })}
        </div>

        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="text-sm text-[#579dd5] hover:underline"
        >
          Mes siguiente →
        </button>
      </div>

      {/* HEADERS */}
      <div className="grid grid-cols-7 text-xs text-center text-gray-400">
        {WEEKDAYS.map((w) => (
          <div key={w.day}>{w.label}</div>
        ))}
      </div>

      {/* CALENDARIO */}
      <div className="grid grid-cols-7 gap-3">
        {calendarDays.map((d, idx) => {
          if (!d) return <div key={idx} />;

          const iso = fmtISO(d);
          const isPast = d < today;
          const isToday = iso === fmtISO(today);
          const isDisabled =
            disabledDays.has(iso) ||
            globallyDisabledWeekdays.has(d.getDay());

          return (
            <button
              key={iso}
              disabled={isPast}
              onClick={() => toggleDay(d)}
              className={`rounded-xl border p-3 transition ${
                isPast
                  ? "bg-gray-200 text-gray-400 border-gray-300 cursor-not-allowed"
                  : isDisabled
                  ? "bg-gray-200 text-gray-400 border-gray-300"
                  : "bg-[#dbedf9] text-[#181113] border-[#9acbee]"
              }`}
            >
              <span
                className={`text-sm font-semibold ${
                  isToday ? "text-[#579dd5]" : ""
                }`}
              >
                {format(d, "d")}
              </span>
            </button>
          );
        })}
      </div>

      {/* FOOTER */}
      <div className="flex items-center justify-between pt-4">
        <div className="text-sm text-gray-600">{globalText}</div>

        <button
          onClick={saveCalendar}
          className="bg-[#9acbee] hover:bg-[#579dd5] text-white font-semibold px-6 py-3 rounded-xl transition"
        >
          Guardar cambios
        </button>
      </div>
    </div>
  );
};

export default DeliveryDisabledDaysPage;