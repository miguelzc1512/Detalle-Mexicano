import React, { useEffect, useState } from "react";
import { db } from "@/firebase/firebase";
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { PlusIcon, XMarkIcon, PencilIcon, TrashIcon } from "@heroicons/react/24/outline";

interface ShortProduct {
  id: string;
  nombre: string;
  imagen?: string;
  precioOriginal: number;
}

export interface Condicionante {
  id?: string;
  nombre: string;
  activa: boolean;
  acumulable: boolean;
  productosRequeridos: ShortProduct[];
  productoRegalo: ShortProduct | null;
  precioEspecial: number;
}

export default function CondicionantesPage() {
  const [condicionantes, setCondicionantes] = useState<Condicionante[]>([]);
  const [productos, setProductos] = useState<{ id: string; nombre: string; imagen: string; precio: number }[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formDoc, setFormDoc] = useState<Condicionante>({
    nombre: "",
    activa: true,
    acumulable: false,
    productosRequeridos: [],
    productoRegalo: null,
    precioEspecial: 0,
  });
  const [searchRequerido, setSearchRequerido] = useState("");
  const [searchRegalo, setSearchRegalo] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [condSnap, prodSnap] = await Promise.all([
        getDocs(collection(db, "condicionantes")),
        getDocs(collection(db, "productos"))
      ]);
      
      setCondicionantes(condSnap.docs.map(d => ({ id: d.id, ...d.data() } as Condicionante)));
      setProductos(prodSnap.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          nombre: data.nombre || "Sin nombre",
          imagen: data.imagen || (data.imagenes && data.imagenes[0]) || "",
          precio: data.precio || 0
        };
      }));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSave = async () => {
    if (!formDoc.nombre.trim() || formDoc.productosRequeridos.length === 0 || !formDoc.productoRegalo) {
      alert("Por favor completa el nombre, agrega al menos un producto requerido y elige un producto de regalo.");
      return;
    }

    try {
      if (formDoc.id) {
        const { id, ...data } = formDoc;
        await updateDoc(doc(db, "condicionantes", id), data as any);
      } else {
        await addDoc(collection(db, "condicionantes"), formDoc);
      }
      setIsModalOpen(false);
      fetchData();
    } catch (e) {
      console.error(e);
      alert("Error guardando condicionante");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("¿Seguro que deseas eliminar esta promoción?")) return;
    await deleteDoc(doc(db, "condicionantes", id));
    fetchData();
  };

  const addRequerido = (p: any) => {
    if (formDoc.productosRequeridos.find(x => x.id === p.id)) return;
    setFormDoc(prev => ({
      ...prev,
      productosRequeridos: [...prev.productosRequeridos, { id: p.id, nombre: p.nombre, imagen: p.imagen, precioOriginal: p.precio }]
    }));
    setSearchRequerido("");
  };

  const removeRequerido = (id: string) => {
    setFormDoc(prev => ({
      ...prev,
      productosRequeridos: prev.productosRequeridos.filter(x => x.id !== id)
    }));
  };

  const selectRegalo = (p: any) => {
    setFormDoc(prev => ({
      ...prev,
      productoRegalo: { id: p.id, nombre: p.nombre, imagen: p.imagen, precioOriginal: p.precio }
    }));
    setSearchRegalo("");
  };

  const filteredProdsReq = searchRequerido ? productos.filter(p => p.nombre.toLowerCase().includes(searchRequerido.toLowerCase())).slice(0, 5) : [];
  const filteredProdsReg = searchRegalo ? productos.filter(p => p.nombre.toLowerCase().includes(searchRegalo.toLowerCase())).slice(0, 5) : [];

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-[#181113]">Condicionantes</h1>
          <p className="text-gray-500 text-sm mt-1">Automatiza regalos y descuentos si el cliente cumple condiciones en su carrito.</p>
        </div>
        <button
          onClick={() => {
            setFormDoc({ nombre: "", activa: true, acumulable: false, productosRequeridos: [], productoRegalo: null, precioEspecial: 0 });
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 bg-[#9acbee] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#8ab5d9] transition shadow-sm"
        >
          <PlusIcon className="w-5 h-5" /> Nueva Regla
        </button>
      </div>

      {loading ? (
        <div className="text-gray-400">Cargando...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {condicionantes.length === 0 && <p className="text-gray-400 italic">No hay reglas activas.</p>}
          {condicionantes.map(c => (
            <div key={c.id} className={`border rounded-2xl p-6 shadow-sm relative ${c.activa ? 'bg-white border-gray-100' : 'bg-gray-50 border-gray-200'}`}>
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-lg font-bold text-gray-800 line-clamp-2 pr-12">{c.nombre}</h3>
                <span className={`absolute top-6 right-6 text-[10px] px-2 py-1 rounded-full uppercase tracking-wider font-bold ${c.activa ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-500'}`}>
                  {c.activa ? 'Activa' : 'Inactiva'}
                </span>
              </div>
              
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Si compran ({c.productosRequeridos.length}):</p>
                  {c.acumulable && <p className="text-[10px] text-blue-500 font-bold mb-2 uppercase">Acumulable (x N veces cumplido)</p>}
                  <div className="flex flex-wrap gap-2">
                    {c.productosRequeridos.map(p => (
                      <div key={p.id} className="flex items-center gap-2 bg-gray-100 rounded-lg p-1.5 pr-3">
                        <img src={p.imagen} className="w-6 h-6 rounded object-cover" />
                        <span className="text-xs font-medium text-gray-700 line-clamp-1">{p.nombre}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-center py-2 text-[#9acbee]">
                  <PlusIcon className="w-6 h-6" />
                </div>

                <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                  <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-3">Obtienen automáticamente:</p>
                  {c.productoRegalo ? (
                     <div className="flex items-center gap-3">
                       <img src={c.productoRegalo.imagen} className="w-12 h-12 rounded-lg object-cover" />
                       <div>
                         <p className="text-sm font-bold text-gray-800 line-clamp-1">{c.productoRegalo.nombre}</p>
                         <p className="text-emerald-600 font-bold text-sm">
                           {Number(c.precioEspecial) === 0 ? "¡GRATIS!" : `$${c.precioEspecial} MXN`}
                         </p>
                       </div>
                     </div>
                  ) : <span className="text-xs text-red-500">Sin regalo</span>}
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6 border-t border-gray-100 pt-4">
                <button onClick={() => { setFormDoc({...c, acumulable: !!c.acumulable}); setIsModalOpen(true); }} className="text-[#9acbee] hover:text-[#579DD5] p-2"><PencilIcon className="w-5 h-5"/></button>
                <button onClick={() => handleDelete(c.id!)} className="text-red-300 hover:text-red-500 p-2"><TrashIcon className="w-5 h-5"/></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-8 shadow-2xl relative">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-gray-800"><XMarkIcon className="w-6 h-6"/></button>
            <h2 className="text-2xl font-bold text-[#181113] mb-6">{formDoc.id ? 'Editar' : 'Nueva'} Regla</h2>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Nombre de la Promoción</label>
                <input type="text" className="w-full border rounded-xl px-4 py-3 bg-gray-50 focus:bg-white outline-none focus:border-[#9acbee]" value={formDoc.nombre} onChange={e => setFormDoc({...formDoc, nombre: e.target.value})} placeholder="Ej. Vasos gratis en la compra de jarra" />
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <input type="checkbox" id="activa" checked={formDoc.activa} onChange={e => setFormDoc({...formDoc, activa: e.target.checked})} className="w-5 h-5 text-[#9acbee] rounded" />
                  <label htmlFor="activa" className="font-medium text-gray-700 cursor-pointer">Promoción Activa</label>
                </div>
                <div className="flex items-center gap-3">
                  <input type="checkbox" id="acumulable" checked={formDoc.acumulable} onChange={e => setFormDoc({...formDoc, acumulable: e.target.checked})} className="w-5 h-5 text-blue-500 rounded" />
                  <label htmlFor="acumulable" className="font-medium text-gray-700 cursor-pointer">Acumulable (Si compran el doble de requisitos se da el doble de regalos)</label>
                </div>
              </div>

              <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200">
                 <h3 className="text-sm font-bold text-gray-800 uppercase tracking-widest mb-4">Condición (Requiere TODO esto en el carrito)</h3>
                 
                 <div className="flex flex-wrap gap-3 mb-4">
                    {formDoc.productosRequeridos.map(p => (
                      <div key={p.id} className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg p-2 pr-3 shadow-sm">
                        <img src={p.imagen} className="w-8 h-8 rounded object-cover" />
                        <span className="text-sm font-medium text-gray-700">{p.nombre}</span>
                        <button onClick={() => removeRequerido(p.id)} className="text-red-400 hover:text-red-600 ml-2"><XMarkIcon className="w-4 h-4" /></button>
                      </div>
                    ))}
                 </div>

                 <div className="relative">
                   <input type="text" className="w-full border rounded-xl px-4 py-3 outline-none focus:border-[#9acbee]" placeholder="Buscar producto requerido..." value={searchRequerido} onChange={e => setSearchRequerido(e.target.value)} />
                   {filteredProdsReq.length > 0 && (
                     <div className="absolute top-full left-0 right-0 bg-white border shadow-xl rounded-xl mt-1 z-10 overflow-hidden">
                       {filteredProdsReq.map(p => (
                         <div key={p.id} onClick={() => addRequerido(p)} className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer border-b last:border-0">
                           <img src={p.imagen} className="w-10 h-10 rounded object-cover" />
                           <span className="text-sm font-medium">{p.nombre}</span>
                         </div>
                       ))}
                     </div>
                   )}
                 </div>
              </div>

              <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-200">
                 <h3 className="text-sm font-bold text-emerald-800 uppercase tracking-widest mb-4">👉 Recompensa (Se agrega automáticamente)</h3>
                 
                 {formDoc.productoRegalo && (
                    <div className="flex items-center gap-4 bg-white border border-emerald-100 rounded-xl p-3 mb-4 shadow-sm relative">
                      <img src={formDoc.productoRegalo.imagen} className="w-16 h-16 rounded-lg object-cover" />
                      <div>
                        <p className="text-sm font-bold text-gray-800">{formDoc.productoRegalo.nombre}</p>
                        <p className="text-xs text-gray-400">Precio normal: ${formDoc.productoRegalo.precioOriginal}</p>
                      </div>
                      <button onClick={() => setFormDoc({...formDoc, productoRegalo: null})} className="absolute top-2 right-2 text-gray-400 hover:text-red-500"><XMarkIcon className="w-5 h-5"/></button>
                    </div>
                 )}

                 {!formDoc.productoRegalo && (
                   <div className="relative mb-4">
                     <input type="text" className="w-full border rounded-xl px-4 py-3 outline-none focus:border-emerald-500 border-emerald-200" placeholder="Buscar producto de regalo..." value={searchRegalo} onChange={e => setSearchRegalo(e.target.value)} />
                     {filteredProdsReg.length > 0 && (
                       <div className="absolute top-full left-0 right-0 bg-white border shadow-xl rounded-xl mt-1 z-10 overflow-hidden">
                         {filteredProdsReg.map(p => (
                           <div key={p.id} onClick={() => selectRegalo(p)} className="flex items-center gap-3 p-3 hover:bg-emerald-50 cursor-pointer border-b last:border-0">
                             <img src={p.imagen} className="w-10 h-10 rounded object-cover" />
                             <span className="text-sm font-medium">{p.nombre}</span>
                           </div>
                         ))}
                       </div>
                     )}
                   </div>
                 )}

                 <div>
                   <label className="block text-xs font-bold text-emerald-700 mb-2 uppercase">Precio de la Recompensa</label>
                   <div className="flex items-center gap-2">
                     <span className="text-gray-500 font-bold">$</span>
                     <input type="number" min="0" value={formDoc.precioEspecial} onChange={e => setFormDoc({...formDoc, precioEspecial: Number(e.target.value)})} className="w-32 border border-emerald-200 rounded-lg px-3 py-2 outline-none focus:border-emerald-500 font-bold" />
                     <span className="text-sm text-gray-500">MXN</span>
                   </div>
                   <p className="text-xs text-emerald-600 mt-2">Pon 0 si el producto será completamente <b className="uppercase">Gratis</b>.</p>
                 </div>
              </div>

              <div className="flex justify-end gap-4 mt-8">
                <button onClick={() => setIsModalOpen(false)} className="px-6 py-3 font-bold text-gray-500 hover:bg-gray-100 rounded-xl transition">Cancelar</button>
                <button onClick={handleSave} className="bg-[#9acbee] hover:bg-[#579DD5] text-white px-8 py-3 rounded-xl font-bold shadow-lg transition">Guardar Regla</button>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
