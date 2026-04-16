// src/features/admin/InventarioPage.tsx
import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  collection,
  getDocs,
  updateDoc,
  addDoc,
  doc,
  serverTimestamp,
  deleteDoc,
  onSnapshot,
  QueryDocumentSnapshot,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { db, storage } from "@/firebase/firebase";
import MaterialModal from "@/components/MaterialModal";

// Iconos para diferenciar
import { Package, Gift, ShoppingBag, Search, Plus } from "lucide-react";

type Material = {
  id: string;
  nombre: string;
  stock: number;
  minStock?: number;
  // Ya no usamos imagen en materiales
};

type BomRow = { id: string; materialId: string; qty: number };

type Prod = {
  id: string;
  nombre: string;
  precio: number;
  imagen?: string | null;
  stock?: number;
  categoria?: string;
  activo?: boolean;
  bom?: BomRow[];
  upsell?: boolean; // True = Souvenir, False = Producto de Tienda
};

export default function InventarioPage() {
  // Estados de datos
  const [materials, setMaterials] = useState<Material[]>([]);
  const [products, setProducts] = useState<Prod[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  // Estados de UI y Filtros
  const [qMat, setQMat] = useState("");
  const [qProd, setQProd] = useState("");
  const [prodFilter, setProdFilter] = useState<"all" | "store" | "upsell">("all");

  // Estados de edición BOM
  const [selProd, setSelProd] = useState<Prod | null>(null);
  const [openMaterialModal, setOpenMaterialModal] = useState(false);
  const [newMatId, setNewMatId] = useState<string>("");
  const [newQty, setNewQty] = useState<string>("1");

  const creatingMatRef = useRef(false);

  // ---------- Helpers ----------
  function mergeProductoSnapshotIntoState(docSnap: QueryDocumentSnapshot, prev: Prod[]) {
    const data = docSnap.data() as any;
    const id = docSnap.id;
    const existing = prev.find((p) => p.id === id);

    const base: Partial<Prod> = {
      id,
      nombre: data.nombre ?? existing?.nombre ?? "Producto",
      precio: Number(data.precio ?? existing?.precio ?? 0),
      stock: Number(data.stock ?? existing?.stock ?? 0),
      categoria: data.categoria ?? existing?.categoria ?? "",
      activo: data.activo ?? existing?.activo ?? true,
      upsell: data.upsell ?? existing?.upsell ?? false,
    };

    const imagen = existing?.imagen ?? null; // Mantenemos imagen en memoria para no recargar
    const bom = existing?.bom ?? [];

    if (existing) {
      return prev.map((p) => (p.id === id ? { ...p, ...base, imagen, bom } : p));
    } else {
      return [...prev, { ...base, imagen, bom } as Prod];
    }
  }

  // ---------- Carga Inicial ----------
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        // 1. Cargar Materiales (Sin imágenes)
        const msnap = await getDocs(collection(db, "materiales"));
        const mats: Material[] = msnap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            nombre: x.nombre ?? "Material",
            stock: Number(x.stock ?? 0),
            minStock: x.minStock ?? 0,
          };
        }).sort((a, b) => a.nombre.localeCompare(b.nombre));

        // 2. Cargar Productos + Souvenirs
        const psnap = await getDocs(collection(db, "productos"));
        const prods: Prod[] = await Promise.all(
          psnap.docs.map(async (d) => {
            const x = d.data();
            // Imagen del producto (si tiene)
            const rawImg = x.imagen || 
              (Array.isArray(x.imagenes) && x.imagenes.length > 0 ? x.imagenes[0] : null) || 
              (Array.isArray(x.imagenes360) && x.imagenes360.length > 0 ? x.imagenes360[0] : null);
            let url: string | null = null;
            if (typeof rawImg === "string" && rawImg.length) {
              url = rawImg.startsWith("https://") ? rawImg : await getDownloadURL(ref(storage, rawImg)).catch(() => null);
            }

            // BOM (Receta)
            const bomSnap = await getDocs(collection(db, `productos/${d.id}/bom`));
            const bom: BomRow[] = bomSnap.docs.map((r) => {
              const rx = r.data();
              return { id: r.id, materialId: rx.materialId, qty: Number(rx.qty) };
            });

            return {
              id: d.id,
              nombre: x.nombre ?? "Producto",
              precio: Number(x.precio ?? 0),
              imagen: url,
              stock: Number(x.stock ?? 0),
              categoria: x.categoria ?? "",
              activo: x.activo ?? true,
              upsell: x.upsell ?? false,
              bom,
            };
          })
        );

        setMaterials(mats);
        setProducts(prods.sort((a, b) => a.nombre.localeCompare(b.nombre)));

        // Recálculo inicial de stock teórico
        for (const p of prods) {
          await recalcProductLocalAndRemote(p, mats);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ---------- Listeners en Tiempo Real ----------
  useEffect(() => {
    // Materiales
    const unsubMats = onSnapshot(collection(db, "materiales"), async (snap) => {
      const mats: Material[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          nombre: x.nombre ?? "Material",
          stock: Number(x.stock ?? 0),
          minStock: x.minStock ?? 0,
        };
      }).sort((a, b) => a.nombre.localeCompare(b.nombre));

      setMaterials(mats);

      // Si cambian materiales, recalculamos stock de productos/souvenirs
      const toPersist: Array<{ id: string; stock: number; activo: boolean }> = [];
      setProducts((prev) =>
        prev.map((p) => {
          const units = computeUnitsByBOM(p, mats);
          if (units === null) return p;
          const active = units > 0;
          if (p.stock !== units || p.activo !== active) {
            toPersist.push({ id: p.id, stock: units, activo: active });
            return { ...p, stock: units, activo: active };
          }
          return p;
        })
      );

      if (toPersist.length) {
        const batch = writeBatch(db);
        for (const u of toPersist) {
          batch.update(doc(db, "productos", u.id), {
            stock: u.stock,
            activo: u.activo,
            updatedAt: serverTimestamp(),
          });
        }
        try { await batch.commit(); } catch (e) { console.error(e); }
      }
    });

    // Productos
    const unsubProds = onSnapshot(collection(db, "productos"), (snap) => {
      setProducts((prev) => {
        let next = [...prev];
        // 1. Merge updates / additions
        for (const d of snap.docs) next = mergeProductoSnapshotIntoState(d, next);

        // 2. Remove deleted products (those not in the current snapshot)
        const currentIds = new Set(snap.docs.map(d => d.id));
        next = next.filter(p => currentIds.has(p.id));

        return next.sort((a, b) => a.nombre.localeCompare(b.nombre));
      });
    });

    return () => { unsubMats(); unsubProds(); };
  }, [products.length]);

  // ---------- Filtros ----------
  const matsFiltered = useMemo(() => {
    const t = qMat.trim().toLowerCase();
    return t ? materials.filter((m) => m.nombre.toLowerCase().includes(t)) : materials;
  }, [materials, qMat]);

  const prodsFiltered = useMemo(() => {
    let list = products;
    // Filtro por tipo
    if (prodFilter === "store") list = list.filter(p => !p.upsell);
    if (prodFilter === "upsell") list = list.filter(p => p.upsell);

    // Filtro por texto
    const t = qProd.trim().toLowerCase();
    if (t) list = list.filter(p => p.nombre.toLowerCase().includes(t));

    return list;
  }, [products, qProd, prodFilter]);

  // ---------- Lógica de Stock (BOM) ----------
  function computeUnitsByBOM(p: Prod, mats: Material[] = materials): number | null {
    const bom = p.bom || [];
    if (!bom.length) return null; // Sin receta = no calculamos stock
    let units = Infinity;
    for (const row of bom) {
      const mat = mats.find((m) => m.id === row.materialId);
      if (!mat) return 0;
      const per = Math.max(1, Math.floor(row.qty || 1));
      units = Math.min(units, Math.floor((mat.stock || 0) / per));
    }
    return isFinite(units) ? units : 0;
  }

  async function recalcProductLocalAndRemote(p: Prod, mats: Material[] = materials) {
    const units = computeUnitsByBOM(p, mats);
    if (units === null) return;
    const active = units > 0;

    const prev = products.find((x) => x.id === p.id);
    const needWrite = !prev || prev.stock !== units || prev.activo !== active;

    if (needWrite) {
      await updateDoc(doc(db, "productos", p.id), {
        stock: units, activo: active, updatedAt: serverTimestamp(),
      });
      setProducts(arr => arr.map(x => x.id === p.id ? { ...x, stock: units, activo: active } : x));
      setSelProd(cur => cur && cur.id === p.id ? { ...cur, stock: units, activo: active } : cur);
    }
  }

  // ---------- Acciones Materiales ----------
  async function createMaterialViaModal(payload: { nombre: string; stock: number }) {
    if (creatingMatRef.current) return;
    creatingMatRef.current = true;

    const nombre = payload.nombre.trim();
    const stock = Math.max(0, Math.floor(Number(payload.stock || 0)));
    if (!nombre) { creatingMatRef.current = false; return; }

    setSaving("new-material");
    try {
      // Creamos material SIN imagen
      const refDoc = await addDoc(collection(db, "materiales"), {
        nombre, stock, createdAt: serverTimestamp(),
      });

      setMaterials((arr) =>
        [...arr, { id: refDoc.id, nombre, stock }].sort((a, b) => a.nombre.localeCompare(b.nombre))
      );
      setOpenMaterialModal(false);
    } finally {
      setSaving(null);
      creatingMatRef.current = false;
    }
  }

  async function updateMaterial(m: Material, patch: Partial<Material>) {
    if (patch.stock != null) patch.stock = Math.max(0, Math.floor(Number(patch.stock) || 0));
    setSaving(m.id);
    try {
      await updateDoc(doc(db, "materiales", m.id), { ...patch, updatedAt: serverTimestamp() });
      const mats = materials.map((x) => (x.id === m.id ? { ...x, ...patch } : x));
      setMaterials(mats);
      // Recalcular afectados
      const affected = products.filter((p) => (p.bom || []).some((r) => r.materialId === m.id));
      for (const p of affected) { await recalcProductLocalAndRemote(p, mats); }
    } finally { setSaving(null); }
  }

  async function deleteMaterial(m: Material) {
    if (!confirm(`Eliminar material "${m.nombre}"?`)) return;
    setSaving(m.id);
    try {
      await deleteDoc(doc(db, "materiales", m.id));
      const mats = materials.filter((x) => x.id !== m.id);
      setMaterials(mats);
      const affected = products.filter((p) => (p.bom || []).some((r) => r.materialId === m.id));
      for (const p of affected) { await recalcProductLocalAndRemote(p, mats); }
    } finally { setSaving(null); }
  }

  // ---------- Acciones BOM ----------
  function getMaterialName(id: string) {
    return materials.find((m) => m.id === id)?.nombre || "—";
  }

  async function addBomRowFromForm(p: Prod) {
    if (!newMatId) return;
    const qtyNum = Math.max(1, Math.floor(Number(newQty) || 0));
    const refRow = await addDoc(collection(db, `productos/${p.id}/bom`), { materialId: newMatId, qty: qtyNum });
    const row: BomRow = { id: refRow.id, materialId: newMatId, qty: qtyNum };
    const nextBom = [...(p.bom || []), row];

    setProducts((arr) => arr.map((x) => (x.id === p.id ? { ...x, bom: nextBom } : x)));
    setSelProd((cur) => (cur && cur.id === p.id ? { ...cur, bom: nextBom } : cur));
    await recalcProductLocalAndRemote({ ...p, bom: nextBom });
    setNewMatId(""); setNewQty("1");
  }

  async function updateBomRow(p: Prod, row: BomRow, patch: Partial<BomRow>) {
    if (patch.qty != null) patch.qty = Math.max(1, Math.floor(Number(patch.qty) || 0));
    setSaving(row.id);
    try {
      await updateDoc(doc(db, `productos/${p.id}/bom/${row.id}`), patch);
      const nextBom = (p.bom || []).map((r) => r.id === row.id ? { ...r, ...patch } : r);
      setProducts((arr) => arr.map((x) => (x.id === p.id ? { ...x, bom: nextBom } : x)));
      setSelProd((cur) => cur && cur.id === p.id ? { ...cur, bom: nextBom } : cur);
      await recalcProductLocalAndRemote({ ...p, bom: nextBom });
    } finally { setSaving(null); }
  }

  async function removeBomRow(p: Prod, row: BomRow) {
    if (!confirm("Eliminar insumo del BOM?")) return;
    setSaving(row.id);
    try {
      await deleteDoc(doc(db, `productos/${p.id}/bom/${row.id}`));
      const nextBom = (p.bom || []).filter((r) => r.id !== row.id);
      setProducts((arr) => arr.map((x) => x.id === p.id ? { ...x, bom: nextBom } : x));
      setSelProd((cur) => cur && cur.id === p.id ? { ...cur, bom: nextBom } : cur);
      await recalcProductLocalAndRemote({ ...p, bom: nextBom });
    } finally { setSaving(null); }
  }

  if (loading) return <div className="p-8 text-center text-gray-500">Cargando inventario...</div>;

  return (
    <div className="space-y-8 p-4 md:p-8 bg-gray-50 min-h-screen font-sans text-[#181113]">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Package className="text-emerald-600" /> Inventario y Recetas
          </h1>
          <p className="text-gray-500 text-sm mt-1">Gestiona tus materias primas y define las recetas (BOM) para productos y souvenirs.</p>
        </div>
        <button onClick={() => setOpenMaterialModal(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#181113] text-white text-sm font-bold shadow-lg hover:bg-gray-800 transition-all">
          <Plus size={18} /> Nuevo Material
        </button>
      </header>

      <div className="grid lg:grid-cols-12 gap-8">

        {/* ===== COLUMNA IZQUIERDA: MATERIALES (Sin Imágenes) ===== */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col h-[75vh]">
          <div className="p-5 border-b border-gray-100 bg-gray-50/50 rounded-t-2xl">
            <h2 className="font-bold text-lg mb-3 flex items-center gap-2">
              <Package size={18} className="text-gray-400" /> Materias Primas
            </h2>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={qMat} onChange={(e) => setQMat(e.target.value)}
                placeholder="Buscar (ej. Rosas, Cajas...)"
                className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {matsFiltered.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-xl transition-colors group">
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{m.nombre}</div>
                  <div className="text-xs text-gray-400 font-medium">Disponible</div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    key={m.stock} type="number" min={0} step={1}
                    className="w-16 bg-gray-100 border-none rounded-lg p-1.5 text-center text-sm font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                    defaultValue={m.stock}
                    onBlur={(e) => {
                      const v = Math.max(0, Math.floor(parseInt(e.currentTarget.value || "0", 10) || 0));
                      updateMaterial(m, { stock: v });
                    }}
                  />
                  <button
                    onClick={() => deleteMaterial(m)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition opacity-0 group-hover:opacity-100"
                    title="Eliminar material"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
            {matsFiltered.length === 0 && <p className="text-sm text-gray-400 text-center py-8">No se encontraron materiales.</p>}
          </div>
        </section>

        {/* ===== COLUMNA DERECHA: PRODUCTOS Y SOUVENIRS ===== */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col h-[75vh]">
          <div className="p-5 border-b border-gray-100 bg-gray-50/50 rounded-t-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <ShoppingBag size={18} className="text-gray-400" /> Productos & Souvenirs
              </h2>

              {/* FILTROS TIPO CAPSULA */}
              <div className="flex bg-gray-200/50 p-1 rounded-xl self-start sm:self-auto">
                <button
                  onClick={() => setProdFilter("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${prodFilter === "all" ? "bg-white shadow-sm text-black" : "text-gray-500 hover:text-gray-700"}`}
                >
                  Todos
                </button>
                <button
                  onClick={() => setProdFilter("store")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${prodFilter === "store" ? "bg-white shadow-sm text-blue-600" : "text-gray-500 hover:text-gray-700"}`}
                >
                  <ShoppingBag size={12} /> Tienda
                </button>
                <button
                  onClick={() => setProdFilter("upsell")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${prodFilter === "upsell" ? "bg-white shadow-sm text-purple-600" : "text-gray-500 hover:text-gray-700"}`}
                >
                  <Gift size={12} /> Souvenirs
                </button>
              </div>
            </div>

            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={qProd} onChange={(e) => setQProd(e.target.value)}
                placeholder="Buscar producto o souvenir..."
                className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {prodsFiltered.map((p) => (
              <div key={p.id} className={`flex items-center gap-4 p-3 mb-2 rounded-xl border transition-all hover:shadow-sm ${p.upsell ? 'border-purple-100 bg-purple-50/30' : 'border-gray-100 bg-white'}`}>
                {/* Imagen */}
                <div className="w-14 h-14 rounded-lg bg-gray-100 shrink-0 overflow-hidden border border-gray-100 relative">
                  {p.imagen ? (
                    <img src={p.imagen} className="w-full h-full object-cover" alt={p.nombre} />
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-300"><ShoppingBag size={20} /></div>
                  )}
                  {/* Badge Icono Tipo */}
                  <div className={`absolute bottom-0 right-0 p-1 rounded-tl-lg ${p.upsell ? 'bg-purple-100 text-purple-600' : 'bg-blue-50 text-blue-500'}`}>
                    {p.upsell ? <Gift size={10} /> : <ShoppingBag size={10} />}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-sm truncate">{p.nombre}</span>
                    {p.upsell && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 uppercase tracking-wide">Souvenir</span>}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span className={`${p.activo ? 'text-emerald-600' : 'text-red-400'} font-medium`}>
                      {p.activo ? "● Activo" : "● Inactivo"}
                    </span>
                    <span>
                      Stock Calculado: <strong className="text-gray-900 text-sm">{p.stock ?? 0}</strong>
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => { setSelProd(p); setNewMatId(""); setNewQty("1"); }}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 hover:text-black hover:border-gray-300 transition-colors"
                >
                  Editar Receta
                </button>
              </div>
            ))}

            {prodsFiltered.length === 0 && (
              <div className="text-center py-12 text-gray-400">
                <ShoppingBag size={40} className="mx-auto mb-3 opacity-20" />
                <p>No se encontraron productos.</p>
              </div>
            )}
          </div>

          {/* MODAL BOM (RECETA) */}
          {selProd && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-black/20">
              <div className="absolute inset-0" onClick={() => setSelProd(null)} />
              <div className="relative bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
                <div className={`p-5 border-b flex justify-between items-center ${selProd.upsell ? 'bg-purple-50 border-purple-100' : 'bg-gray-50 border-gray-100'}`}>
                  <div>
                    <h3 className="font-bold text-lg text-[#181113]">Receta (BOM)</h3>
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      Editando: <span className="font-bold">{selProd.nombre}</span>
                    </p>
                  </div>
                  <button onClick={() => setSelProd(null)} className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:text-black hover:border-gray-400 transition">✕</button>
                </div>

                <div className="p-6 overflow-y-auto">
                  {/* Formulario Agregar */}
                  <div className="bg-gray-50 p-4 rounded-xl mb-6 border border-dashed border-gray-300">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Agregar Material</p>
                    <div className="flex gap-2">
                      <select
                        value={newMatId} onChange={(e) => setNewMatId(e.target.value)}
                        className="flex-1 bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="">— Seleccionar Material —</option>
                        {materials.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                      </select>
                      <input
                        type="number" min={1} value={newQty}
                        onChange={(e) => setNewQty(e.target.value)}
                        className="w-20 bg-white border border-gray-200 rounded-lg px-3 py-2 text-center text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="Cant."
                      />
                      <button onClick={() => addBomRowFromForm(selProd)} className="bg-[#181113] text-white px-4 rounded-lg text-sm font-bold shadow hover:bg-black transition">
                        +
                      </button>
                    </div>
                  </div>

                  {/* Lista de Insumos */}
                  <div className="space-y-3">
                    {(selProd.bom || []).map((row) => (
                      <div key={row.id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition group">
                        <div className="w-8 h-8 rounded-lg bg-gray-200 flex items-center justify-center text-gray-500">
                          <Package size={14} />
                        </div>
                        <div className="flex-1 text-sm font-medium">{getMaterialName(row.materialId)}</div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400">Cant:</span>
                          <input
                            type="number" min={1}
                            className="w-14 bg-white border border-gray-200 rounded-md py-1 px-2 text-center text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none"
                            defaultValue={row.qty}
                            onBlur={(e) => {
                              const v = Math.max(1, Math.floor(parseInt(e.currentTarget.value || "0", 10) || 0));
                              updateBomRow(selProd, row, { qty: v });
                            }}
                          />
                        </div>
                        <button onClick={() => removeBomRow(selProd, row)} className="text-gray-300 hover:text-red-500 p-1 transition">
                          <Plus size={18} className="rotate-45" />
                        </button>
                      </div>
                    ))}
                    {(selProd.bom || []).length === 0 && (
                      <div className="text-center py-8 px-4 rounded-xl bg-gray-50 border border-gray-100">
                        <Package size={32} className="mx-auto text-gray-300 mb-2" />
                        <p className="text-sm text-gray-500 font-medium">Sin materiales asignados</p>
                        <p className="text-xs text-gray-400 mt-1">Este producto tendrá stock infinito.</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-5 border-t bg-gray-50 flex justify-between items-center">
                  <span className="text-sm text-gray-600 font-medium">Stock Máximo Calculado:</span>
                  <span className="text-2xl font-black text-[#181113]">
                    {(() => {
                      const u = computeUnitsByBOM(selProd);
                      return u === null ? "∞" : u;
                    })()} <span className="text-sm font-normal text-gray-400">unidades</span>
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {openMaterialModal && (
        <MaterialModal
          open={openMaterialModal}
          onClose={() => setOpenMaterialModal(false)}
          onSave={createMaterialViaModal} // Ya no pide file
          disabled={saving === "new-material"}
        />
      )}
    </div>
  );
}