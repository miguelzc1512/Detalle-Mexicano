import React, { useEffect, useState } from "react";
import { db, storage } from "@/firebase/firebase";
import { collection, getDocs, updateDoc, doc, addDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { Plus, Trash2, Search, Store, Gift, X, Image as ImageIcon, Loader2, Upload } from "lucide-react";

type Product = {
  id: string;
  nombre: string;
  precio: number;
  imagen?: string;
  imagenes?: string[];
  imagenes360?: string[];
  upsell?: boolean;
  showInStore?: boolean;
};

export default function UpsellManager() {
  const [loading, setLoading] = useState(true);
  const [upsellItems, setUpsellItems] = useState<Product[]>([]);
  const [storeItems, setStoreItems] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newSouvenir, setNewSouvenir] = useState({ nombre: "", precio: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "productos"));
      const all: Product[] = snap.docs.map(d => ({ id: d.id, ...d.data() } as Product));
      setUpsellItems(all.filter(p => p.upsell === true));
      setStoreItems(all.filter(p => !p.upsell && p.showInStore !== false));
    } catch (error) { console.error("Error cargando dashboard", error); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const getProductImage = (item: Product) => {
    if (item.imagenes360 && item.imagenes360.length > 0) return item.imagenes360[0];
    if (item.imagen) return item.imagen;
    if (item.imagenes && item.imagenes.length > 0) return item.imagenes[0];
    return null;
  };

  const convertToWebP = (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          canvas.width = img.width;
          canvas.height = img.height;
          ctx?.drawImage(img, 0, 0);
          canvas.toBlob((blob) => resolve(blob!), "image/webp", 0.8);
        };
      };
    });
  };

  const handleCreateSouvenir = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      let finalImageUrl = null;
      if (selectedFile) {
        const webpBlob = await convertToWebP(selectedFile);
        const storageRef = ref(storage, `upsell/${Date.now()}.webp`);
        const uploadSnap = await uploadBytes(storageRef, webpBlob);
        finalImageUrl = await getDownloadURL(uploadSnap.ref);
      }
      await addDoc(collection(db, "productos"), {
        nombre: newSouvenir.nombre,
        precio: Number(newSouvenir.precio),
        imagen: finalImageUrl,
        upsell: true,
        showInStore: false,
        activo: true,
        stock: 999
      });
      setIsModalOpen(false);
      setNewSouvenir({ nombre: "", precio: "" });
      setSelectedFile(null);
      fetchData();
    } catch (e) { alert("Error al crear souvenir"); }
    finally { setCreating(false); }
  };

  const toggleUpsell = async (id: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, "productos", id), { upsell: !currentStatus });
      fetchData();
    } catch (e) { alert("Error al actualizar"); }
  };

  if (loading) return <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#181113]">Gestor de Upsell</h1>
          <p className="text-[#9acbee] text-sm font-medium">Control de productos adicionales para el checkout.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-[#181113] text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-black transition shadow-lg active:scale-95"
        >
          <Gift size={18} /> Crear Nuevo Souvenir
        </button>
      </div>

      {/* ACTIVOS EN EL CARRUSEL */}
      <div className="bg-white p-6 rounded-[24px] border border-gray-100 shadow-sm">
        <h2 className="font-bold text-lg mb-6 flex items-center gap-2 text-[#181113]">
          <Store className="text-[#9acbee]" size={20} /> Activos en Checkout ({upsellItems.length})
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {upsellItems.map(item => (
            <div key={item.id} className={`group border rounded-2xl p-3 flex flex-col gap-2 transition hover:shadow-md ${item.showInStore === false ? 'bg-blue-50/50 border-blue-100' : 'bg-white border-gray-100'}`}>
              <div className="aspect-square bg-white rounded-xl overflow-hidden shadow-inner border border-gray-50">
                <img src={getProductImage(item) || ""} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
              </div>
              <div className="px-1">
                <p className="font-bold text-sm text-[#181113] truncate">{item.nombre}</p>
                <p className="text-sm font-extrabold text-[#9acbee]">${Number(item.precio).toLocaleString()}</p>
              </div>
              <button
                onClick={() => toggleUpsell(item.id, true)}
                className="mt-2 py-2 bg-red-50 text-red-600 text-xs font-bold rounded-xl flex items-center justify-center gap-1 hover:bg-red-100 transition"
              >
                <Trash2 size={12} /> Quitar
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* DISPONIBLES EN TIENDA */}
      <div className="bg-white p-6 rounded-[24px] border border-gray-100 shadow-sm">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
          <h2 className="font-bold text-lg text-[#181113]">Agregar de la Tienda</h2>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Buscar por nombre..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl text-sm focus:ring-2 focus:ring-[#9acbee] outline-none transition"
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {storeItems
            .filter(i => i.nombre.toLowerCase().includes(searchTerm.toLowerCase()))
            .map(item => (
              <div key={item.id} className="flex items-center gap-4 p-3 border border-gray-50 rounded-2xl hover:border-blue-100 transition bg-white shadow-sm">
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-gray-100">
                  <img src={getProductImage(item) || ""} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-[#181113] truncate">{item.nombre}</p>
                  <p className="text-sm font-bold text-[#9acbee]">${Number(item.precio).toLocaleString()}</p>
                </div>
                <button
                  onClick={() => toggleUpsell(item.id, false)}
                  className="px-4 py-2 bg-[#9acbee] text-white rounded-xl text-xs font-bold hover:bg-[#579DD5] shadow-sm transition active:scale-95"
                >
                  Agregar
                </button>
              </div>
            ))}
        </div>
      </div>

      {/* MODAL SOUVENIR */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-[28px] p-8 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-xl text-[#181113]">Nuevo Souvenir WebP</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition"><X size={24} /></button>
            </div>

            <form onSubmit={handleCreateSouvenir} className="space-y-5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 ml-1">NOMBRE DEL DETALLE</label>
                <input required className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:ring-2 focus:ring-[#9acbee]" placeholder="Ej. Mini Mazapán Artesanal" onChange={e => setNewSouvenir({ ...newSouvenir, nombre: e.target.value })} />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 ml-1">PRECIO (MXN)</label>
                <input required type="number" className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:ring-2 focus:ring-[#9acbee]" placeholder="0.00" onChange={e => setNewSouvenir({ ...newSouvenir, precio: e.target.value })} />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 ml-1">FOTO DESDE EL ORDENADOR</label>
                <label className="border-2 border-dashed border-gray-200 p-6 flex flex-col items-center cursor-pointer rounded-2xl hover:bg-gray-50 transition hover:border-[#9acbee]">
                  <Upload className="text-[#9acbee] mb-2" size={28} />
                  <span className="text-xs font-bold text-gray-500">{selectedFile ? selectedFile.name : "Seleccionar Archivo"}</span>
                  <input type="file" className="hidden" accept="image/*" onChange={e => setSelectedFile(e.target.files?.[0] || null)} />
                </label>
              </div>

              <button
                disabled={creating}
                className="w-full bg-[#181113] text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-black transition active:scale-95 disabled:opacity-50 mt-2"
              >
                {creating ? "Subiendo y Convirtiendo..." : "Crear y Publicar"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}