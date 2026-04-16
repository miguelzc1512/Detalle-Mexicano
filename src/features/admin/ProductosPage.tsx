import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db, storage } from "@/firebase/firebase";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  updateDoc,
  Timestamp,
  onSnapshot,
} from "firebase/firestore";
import {
  ref,
  deleteObject,
} from "firebase/storage";
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  StarIcon,
  PhotoIcon,
  MagnifyingGlassIcon
} from "@heroicons/react/24/outline";
import { StarIcon as StarIconSolid } from "@heroicons/react/24/solid";

export default function ProductosPage() {
  const navigate = useNavigate();
  const [productos, setProductos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);

  const [filtro, setFiltro] = useState("");

  // Tiempo real productos
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "productos"),
      (snap) => {
        setProductos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setCargando(false);
      },
      (err) => {
        console.error(err);
        setCargando(false);
      }
    );
    return () => unsub();
  }, []);

  const handleDelete = async (p: any) => {
    if (!confirm(`¿Eliminar "${p.nombre}"?`)) return;

    // Eliminar imágenes normales
    for (const u of p.imagenes || []) {
      try {
        const path = decodeURIComponent(u.split("/o/")[1].split("?")[0]);
        await deleteObject(ref(storage, path));
      } catch { }
    }

    // Eliminar imágenes 360 si existen
    for (const u of p.imagenes360 || []) {
      try {
        const path = decodeURIComponent(u.split("/o/")[1].split("?")[0]);
        await deleteObject(ref(storage, path));
      } catch { }
    }

    await deleteDoc(doc(db, "productos", p.id));
  };

  // ---------- Destacados ----------
  const featuredCount = productos.filter((x) => !!x.featured).length;

  const toggleFeatured = async (p: any) => {
    const willActivate = !p.featured;
    if (willActivate && featuredCount >= 3) {
      alert("Solo puedes tener 3 productos destacados.");
      return;
    }
    try {
      await updateDoc(doc(db, "productos", p.id), {
        featured: willActivate,
        featuredOrder: willActivate ? p.featuredOrder ?? 1 : null,
        featuredUpdatedAt: Timestamp.now(),
      });
    } catch (e) {
      console.error(e);
      alert("No se pudo actualizar el estado de destacado.");
    }
  };

  const setFeaturedOrder = async (p: any, order: number | null) => {
    try {
      await updateDoc(doc(db, "productos", p.id), {
        featuredOrder: order,
        featuredUpdatedAt: Timestamp.now(),
      });
    } catch (e) {
      console.error(e);
      alert("No se pudo actualizar el orden de destacado.");
    }
  };
  // --------------------------------

  const filtered = productos.filter(p => p.nombre.toLowerCase().includes(filtro.toLowerCase()));

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto min-h-screen bg-gray-50/50">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Catálogo de Productos</h1>
          <p className="text-slate-500 text-sm mt-1">Gestiona tu inventario visualmente</p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <MagnifyingGlassIcon className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={filtro}
              onChange={e => setFiltro(e.target.value)}
              placeholder="Buscar producto..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#9acbee] outline-none text-sm text-slate-600"
            />
          </div>
          <button
            onClick={() => navigate("/admin/productos/nuevo")}
            className="bg-[#9acbee] text-white px-5 py-2 rounded-xl flex items-center gap-2 shadow-sm hover:bg-[#8bbcdb] transition text-sm font-medium"
          >
            <PlusIcon className="w-5 h-5" />
            <span className="hidden sm:inline">Nuevo Producto</span>
          </button>
        </div>
      </div>

      {cargando ? (
        <div className="flex justify-center py-20 text-slate-400 animate-pulse">Cargando inventario...</div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Table Header */}
          <div className="grid grid-cols-[auto_1fr_auto_auto] gap-6 px-6 py-4 bg-slate-50/50 border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <div className="w-16">Imagen</div>
            <div>Detalles del Producto</div>
            <div className="text-center w-32">Estado</div>
            <div className="text-right w-32">Acciones</div>
          </div>

          {/* List */}
          <div className="divide-y divide-slate-100">
            {filtered.map((p) => (
              <div key={p.id} className="grid grid-cols-[auto_1fr_auto_auto] gap-6 px-6 py-4 items-center hover:bg-slate-50 transition group">

                {/* Image */}
                <div className="w-16 h-20 bg-slate-100 rounded-lg overflow-hidden shrink-0 border border-slate-200">
                  {p.imagen ? (
                    <img src={p.imagen} alt={p.nombre} className="w-full h-full object-cover" />
                  ) : p.imagenes && p.imagenes.length > 0 ? (
                    <img src={p.imagenes[0]} alt={p.nombre} className="w-full h-full object-cover" />
                  ) : p.imagenes360 && p.imagenes360.length > 0 ? (
                    <img src={p.imagenes360[0]} alt={p.nombre} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] text-gray-400">Sin foto</span>
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-slate-800 text-base truncate">{p.nombre}</h3>
                    {p.featured && <span className="bg-yellow-100 text-yellow-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-yellow-200">DESTACADO</span>}
                  </div>

                  <p className="text-sm text-[#9acbee] line-clamp-1 mb-1.5">{p.descripcion}</p>

                  <div className="flex flex-wrap gap-3 text-xs text-slate-400 items-center">
                    <span className="font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      ${p.precio?.toLocaleString()}
                    </span>
                    <span>•</span>
                    <span>{p.artesano}</span>
                    <span>•</span>
                    <span className="truncate max-w-[150px]">
                      {Array.isArray(p.categorias) ? p.categorias.join(", ") : p.categoria}
                    </span>
                    <span>•</span>
                    <span>Stock: {p.stock ?? 0}</span>
                  </div>
                  {p.imagenes360 && p.imagenes360.length > 0 && (
                    <div className="flex items-center gap-1 mt-1 text-[#9acbee] text-xs font-semibold">
                      <span className="w-2 h-2 rounded-full bg-[#9acbee]"></span>
                      360° Disponible ({p.imagenes360.length})
                    </div>
                  )}
                </div>

                {/* Status/Featured Controls */}
                <div className="flex flex-col items-center justify-center gap-2">
                  <button
                    onClick={() => toggleFeatured(p)}
                    className={`p-1.5 rounded-lg transition ${p.featured ? "text-yellow-500 bg-yellow-50 hover:bg-yellow-100" : "text-slate-300 hover:text-yellow-500 hover:bg-slate-100"
                      }`}
                    title={p.featured ? "Quitar de destacados" : "Marcar como destacado"}
                  >
                    {p.featured ? <StarIconSolid className="w-5 h-5" /> : <StarIcon className="w-5 h-5" />}
                  </button>

                  {p.featured && (
                    <select
                      value={p.featuredOrder || ""}
                      onChange={(e) => setFeaturedOrder(p, Number(e.target.value))}
                      className="text-xs bg-transparent border-b border-yellow-200 text-yellow-700 font-bold outline-none text-center w-10"
                    >
                      <option value="1">#1</option>
                      <option value="2">#2</option>
                      <option value="3">#3</option>
                    </select>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => navigate(`/admin/productos/editar/${p.id}`)}
                    className="p-2 text-[#9acbee] bg-blue-50 rounded-lg hover:bg-blue-100 transition"
                    title="Editar Visualmente"
                  >
                    <PencilSquareIcon className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleDelete(p)}
                    className="p-2 text-red-500 bg-red-50 rounded-lg hover:bg-red-100 transition"
                    title="Eliminar"
                  >
                    <TrashIcon className="w-5 h-5" />
                  </button>
                </div>

              </div>
            ))}

            {filtered.length === 0 && (
              <div className="py-12 text-center text-slate-400">
                No se encontraron productos
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}