// src/features/admin/ShippingZonesPage.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  collectionGroup,
  getDocs,
  setDoc,
  deleteDoc,
  doc,
  getDoc,
  writeBatch,
} from "firebase/firestore";
import { auth } from "@/firebase/firebase";
import { db } from "@/firebase/firebase";
import byCP from "@/data/codigos_por_cp.json";

import {
  GoogleMap,
  useLoadScript,
  MarkerClusterer,
  Circle,
  InfoWindow,
} from "@react-google-maps/api";

// ====== Tipos ======
type MasterMap = Record<string, { municipio: string; asentamientos?: string[] }>;
type ZoneRow = { code: string; municipio: string };

// ====== Constantes Mapa ======
const MAP_CENTER = { lat: 19.4326, lng: -99.1332 };
const LIBS: [] = [];
const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined;

const MAP_OPTIONS: google.maps.MapOptions = {
  disableDefaultUI: true,
  zoomControl: true,
  gestureHandling: "greedy",
  styles: [
    { featureType: "poi", stylers: [{ visibility: "off" }] },
    { featureType: "transit", stylers: [{ visibility: "off" }] },
    { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  ],
};

export default function ShippingZonesPage() {
  const [rows, setRows] = useState<ZoneRow[]>([]);
  const [newCode, setNewCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Control de acordeones
  const [open, setOpen] = useState<Record<string, boolean>>({});
  
  // Mapa
  const [showMap, setShowMap] = useState(false);

  // Búsqueda
  const [searchTerm, setSearchTerm] = useState("");

  // Importación masiva
  const [bulkText, setBulkText] = useState("");
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [skipped, setSkipped] = useState<{ reason: string; items: string[] }[]>([]);

  // 1. Cargar datos iniciales
  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const snap = await getDocs(collectionGroup(db, "codigos"));
        const list: ZoneRow[] = snap.docs.map((d) => {
          const code = (d.data().code as string) || d.id;
          const municipio = d.ref.parent.parent?.id?.trim() || "—";
          return { code, municipio };
        });
        
        // Ordenar alfabéticamente
        list.sort(
          (a, b) =>
            a.municipio.localeCompare(b.municipio, "es-MX") ||
            a.code.localeCompare(b.code, "es-MX")
        );
        
        setRows(list);
        // NOTA: No seteamos 'open', así que inician cerrados {}
        setOpen({});
        
      } catch (err: any) {
        console.error("[getDocs codigos]", err?.code, err?.message);
        setError("Error cargando códigos. Revisa reglas/sesión.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // 2. Filtrado por Búsqueda
  const filteredRows = useMemo(() => {
    if (!searchTerm.trim()) return rows;
    const lower = searchTerm.toLowerCase();
    return rows.filter(
      (r) => r.code.includes(lower) || r.municipio.toLowerCase().includes(lower)
    );
  }, [rows, searchTerm]);

  // 3. Agrupar (basado en filtrados)
  const grouped = useMemo(() => {
    const map = new Map<string, ZoneRow[]>();
    for (const r of filteredRows) {
      if (!map.has(r.municipio)) map.set(r.municipio, []);
      map.get(r.municipio)!.push(r);
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], "es-MX")
    );
  }, [filteredRows]);

  // Efecto: Si busco algo, abrir automáticamente los grupos encontrados
  useEffect(() => {
    if (searchTerm.trim() !== "") {
      const newOpen: Record<string, boolean> = {};
      grouped.forEach(([municipio]) => {
        newOpen[municipio] = true;
      });
      setOpen(newOpen);
    }
  }, [searchTerm, grouped.length]); // Dependencia simplificada para evitar loop

  // --- Handlers ---

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cp = newCode.trim();
    if (!/^\d{5}$/.test(cp)) {
      setError("Ingresa un código postal válido de 5 dígitos.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const master = byCP as MasterMap;
      let municipio = (master[cp]?.municipio || "").trim();
      if (!municipio) {
        const manual = prompt("CP no encontrado en catálogo local. Ingresa el municipio:");
        if (!manual || !manual.trim()) throw new Error("municipio_faltante");
        municipio = manual.trim();
      }

      const ref = doc(db, `envios/${municipio}/codigos/${cp}`);
      await setDoc(ref, { code: cp });

      setRows((prev) =>
        [
          ...prev.filter((r) => !(r.municipio === municipio && r.code === cp)),
          { municipio, code: cp },
        ].sort((a, b) => a.municipio.localeCompare(b.municipio, "es-MX"))
      );
      setOpen((o) => ({ ...o, [municipio]: true }));
      setNewCode("");
    } catch (err: any) {
      if (err?.message === "municipio_faltante") setError("Operación cancelada.");
      else setError("No se pudo agregar. Revisa permisos.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async ({ municipio, code }: ZoneRow) => {
    if (!confirm(`¿Eliminar CP ${code}?`)) return;
    try {
      await deleteDoc(doc(db, `envios/${municipio}/codigos/${code}`));
      setRows((z) => z.filter((r) => !(r.municipio === municipio && r.code === code)));
    } catch (e) {
      setError("Error al eliminar.");
    }
  };

  // --- Bulk Import ---
  const handleBulkFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    setBulkText((prev) => (prev ? prev + "\n" + text : text));
  };

  const handleBulkImport = async () => {
    const master = byCP as MasterMap;
    const existingCP = new Set(rows.map((r) => r.code));
    
    // Parse
    const raw = bulkText.replace(/\r/g, " ").replace(/[,\t;]/g, " ").split(/\s+/).filter(Boolean);
    const cps = Array.from(new Set(raw.filter((s) => /^\d{5}$/.test(s))));

    if (!cps.length) {
      setError("No hay CPs válidos.");
      return;
    }

    setImporting(true);
    setProgress({ done: 0, total: cps.length });
    setSkipped([]);

    const byMuni = new Map<string, string[]>();
    const dup: string[] = [];
    const miss: string[] = [];

    for (const cp of cps) {
      if (existingCP.has(cp)) { dup.push(cp); continue; }
      const m = (master[cp]?.municipio || "").trim();
      if (!m) { miss.push(cp); continue; }
      if (!byMuni.has(m)) byMuni.set(m, []);
      byMuni.get(m)!.push(cp);
    }

    let done = 0;
    for (const [municipio, list] of byMuni) {
      for (let i = 0; i < list.length; i += 500) {
        const chunk = list.slice(i, i + 500);
        const batch = writeBatch(db);
        for (const cp of chunk) {
          batch.set(doc(db, `envios/${municipio}/codigos/${cp}`), { code: cp });
        }
        await batch.commit();
        done += chunk.length;
        setProgress({ done, total: cps.length });
      }
    }

    // Refrescar localmente
    const newRows: ZoneRow[] = [];
    for (const [municipio, list] of byMuni) {
      for (const cp of list) newRows.push({ municipio, code: cp });
    }
    
    if (newRows.length) {
      setRows((prev) => [...prev, ...newRows].sort((a, b) => a.municipio.localeCompare(b.municipio)));
      // NO ABRIMOS LOS ACORDEONES AUTOMÁTICAMENTE
    }

    const skippedReport = [];
    if (dup.length) skippedReport.push({ reason: "Ya existen", items: dup });
    if (miss.length) skippedReport.push({ reason: "Sin municipio", items: miss });
    setSkipped(skippedReport);
    setImporting(false);
    setBulkText("");
  };

  if (loading) return <div className="p-10 text-center text-gray-500">Cargando zonas de envío...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-8 p-6">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#181113]">Zonas de Envío</h1>
          <p className="text-sm text-gray-400 mt-1">Administra los códigos postales permitidos</p>
        </div>
        <button
          onClick={() => setShowMap(true)}
          className="px-6 py-3 rounded-xl bg-[#9acbee] text-white font-bold shadow-sm hover:bg-[#8abde0] transition-colors"
        >
          Ver mapa de cobertura
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-100 text-sm">
          {error}
        </div>
      )}

      {/* TARJETAS DE ACCIÓN */}
      <div className="grid md:grid-cols-2 gap-6">
        
        {/* 1. AGREGAR INDIVIDUAL */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="font-bold text-[#181113] mb-4 text-lg">Agregar CP Individual</h3>
          <form onSubmit={handleAdd} className="flex gap-3">
            <div className="flex-1">
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-full border border-[#e6dbde] rounded-xl px-4 py-3 text-[#181113] focus:ring-2 focus:ring-[#9acbee] focus:outline-none transition-all"
                placeholder="Ej. 01234"
                inputMode="numeric"
                maxLength={5}
              />
              <p className="text-xs text-gray-400 mt-2 ml-1">
                {newCode.length === 5 && (byCP as MasterMap)[newCode]?.municipio
                  ? `📍 ${(byCP as MasterMap)[newCode].municipio}`
                  : "Ingresa 5 dígitos"}
              </p>
            </div>
            <button
              type="submit"
              disabled={saving || newCode.length !== 5}
              className="bg-[#181113] text-white px-6 py-3 rounded-xl font-medium hover:bg-black disabled:opacity-50 transition-colors h-fit"
            >
              {saving ? "..." : "Agregar"}
            </button>
          </form>
        </div>

        {/* 2. IMPORTACIÓN MASIVA */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="font-bold text-[#181113] mb-2 text-lg">Importación Masiva</h3>
          <p className="text-xs text-gray-400 mb-3">Pega o sube lista de CPs (txt)</p>
          
          <div className="flex gap-3">
            <textarea
              className="flex-1 border border-[#e6dbde] rounded-xl p-3 text-sm focus:ring-2 focus:ring-[#9acbee] focus:outline-none resize-none h-24 custom-scrollbar"
              placeholder="01000, 01010..."
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
            />
            <div className="flex flex-col gap-2 w-28">
              <label className="flex items-center justify-center h-10 w-full bg-gray-50 border border-[#e6dbde] rounded-xl text-xs text-gray-500 cursor-pointer hover:bg-gray-100 transition">
                📂 Subir
                <input type="file" accept=".txt" className="hidden" onChange={(e) => handleBulkFile(e.target.files?.[0] || null)} />
              </label>
              <button
                onClick={handleBulkImport}
                disabled={importing || !bulkText.trim()}
                className="flex-1 bg-[#9acbee] text-white text-xs font-bold rounded-xl disabled:opacity-50 hover:bg-[#8abde0] transition"
              >
                {importing ? "..." : "Importar"}
              </button>
            </div>
          </div>
          
          {(progress || skipped.length > 0) && (
            <div className="mt-3 text-xs bg-gray-50 p-2 rounded-lg border border-gray-100">
              {progress && <p className="text-[#9acbee] font-bold">Procesado: {progress.done} / {progress.total}</p>}
              {skipped.map((s, i) => (
                <p key={i} className="text-gray-400 mt-1 truncate">
                  ⚠ {s.items.length} omitidos ({s.reason})
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BARRA DE BÚSQUEDA Y LISTA */}
      <div className="space-y-4">
        {/* Buscador */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            className="w-full pl-11 pr-4 py-4 border border-[#e6dbde] rounded-2xl text-[#181113] focus:ring-2 focus:ring-[#9acbee] focus:outline-none shadow-sm transition-all placeholder-gray-300"
            placeholder="Buscar por código postal o municipio..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Lista de Resultados */}
        <div className="space-y-3">
          {grouped.map(([municipio, items]) => (
            <div key={municipio} className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm transition-shadow hover:shadow-md">
              <button
                onClick={() => setOpen((o) => ({ ...o, [municipio]: !o[municipio] }))}
                className="w-full flex items-center justify-between px-6 py-4 bg-white hover:bg-[#fcfbfb] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className={`text-[#9acbee] text-xl transition-transform duration-200 ${open[municipio] ? "rotate-90" : ""}`}>
                    ▶
                  </span>
                  <span className="font-bold text-[#181113] text-lg">{municipio}</span>
                  <span className="bg-gray-100 text-gray-500 text-xs px-2 py-1 rounded-full font-medium">
                    {items.length}
                  </span>
                </div>
                <span className="text-xs text-gray-400 font-medium tracking-wide uppercase">
                  {open[municipio] ? "Cerrar" : "Ver CPs"}
                </span>
              </button>

              {open[municipio] && (
                <div className="bg-[#fcfbfb] border-t border-gray-50 p-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {items.map((r) => (
                      <div 
                        key={`${municipio}_${r.code}`} 
                        className="group flex items-center justify-between bg-white border border-gray-200 rounded-xl px-3 py-2 hover:border-[#9acbee] transition-colors"
                      >
                        <span className="font-mono text-gray-600 font-medium">{r.code}</span>
                        <button
                          onClick={() => handleDelete(r)}
                          className="text-gray-300 hover:text-red-500 transition-colors p-1"
                          title="Eliminar"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {grouped.length === 0 && (
            <div className="text-center py-12 text-gray-400 bg-white rounded-2xl border border-dashed border-gray-200">
              {searchTerm ? "No se encontraron resultados para tu búsqueda." : "No hay zonas registradas aún."}
            </div>
          )}
        </div>
      </div>

      {/* MODAL MAPA */}
      {showMap && (
        <MapModal onClose={() => setShowMap(false)} cps={rows.map((r) => r.code)} />
      )}
    </div>
  );
}

// ============================
// Mapa (Estilo Premium)
// ============================
function MapModal({ onClose, cps }: { onClose: () => void; cps: string[] }) {
  if (!API_KEY) return null;

  const { isLoaded } = useLoadScript({
    googleMapsApiKey: API_KEY,
    libraries: LIBS,
    language: "es",
  });

  const [points, setPoints] = useState<Array<{ cp: string; lat: number; lng: number }>>([]);
  const [hover, setHover] = useState<{ cp: string; lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    (async () => {
      const geocoder = new google.maps.Geocoder();
      const out: Array<{ cp: string; lat: number; lng: number }> = [];
      const authUser = auth?.currentUser;

      // Procesamiento por lotes o caché simple
      for (const cp of cps) {
        const cacheRef = doc(db, "cp_geo", cp);
        // Nota: para producción ideal leer caché en lote, aquí simplificado
        try {
          const cacheSnap = await getDoc(cacheRef);
          if (cacheSnap.exists()) {
            const { lat, lng } = cacheSnap.data() as any;
            out.push({ cp, lat, lng });
            continue;
          }
          const result = await geocodeCp(geocoder, cp);
          if (result) {
            out.push({ cp, ...result });
            if (authUser) await setDoc(cacheRef, result, { merge: true });
          }
        } catch(e) {} 
      }
      setPoints(out);
    })();
  }, [isLoaded, cps]);

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative bg-white w-full max-w-6xl h-[85vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95">
        
        {/* Header Modal */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          <h3 className="text-xl font-bold text-[#181113]">Cobertura de Envíos</h3>
          <button 
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 bg-gray-50 relative">
          {isLoaded ? (
            <GoogleMap
              mapContainerStyle={{ width: "100%", height: "100%" }}
              center={points[0] || MAP_CENTER}
              zoom={10}
              options={MAP_OPTIONS}
            >
              <MarkerClusterer>
                {(clusterer) => (
                  <>
                    {/* Renderizamos círculos para zonas */}
                    {points.map((p) => (
                      <Circle
                        key={p.cp}
                        center={{ lat: p.lat, lng: p.lng }}
                        radius={1500}
                        options={{
                          fillOpacity: hover?.cp === p.cp ? 0.4 : 0.2,
                          strokeOpacity: 0,
                          fillColor: "#9acbee", // Color azul de la marca
                        }}
                        onMouseOver={() => setHover(p)}
                        onMouseOut={() => setHover(null)}
                      />
                    ))}
                  </>
                )}
              </MarkerClusterer>

              {hover && (
                <InfoWindow position={{ lat: hover.lat, lng: hover.lng }} onCloseClick={() => setHover(null)}>
                  <div className="px-2 py-1">
                    <p className="font-bold text-[#181113]">CP {hover.cp}</p>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400">
              Cargando mapa...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function geocodeCp(geocoder: google.maps.Geocoder, cp: string) {
  return new Promise<{ lat: number; lng: number } | null>((resolve) => {
    geocoder.geocode({ address: `${cp}, México` }, (results, status) => {
      if (status === "OK" && results && results[0]?.geometry?.location) {
        const loc = results[0].geometry.location;
        resolve({ lat: loc.lat(), lng: loc.lng() });
      } else {
        resolve(null);
      }
    });
  });
}