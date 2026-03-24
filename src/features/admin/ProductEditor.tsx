import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    Timestamp,
} from "firebase/firestore";
import {
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
    deleteObject,
} from "firebase/storage";
import { db, storage } from "@/firebase/firebase";
import Product360Viewer from "@/components/Product360Viewer";
import FadeImg from "@/components/FadeImg";

// Icons
import { PhotoIcon, XMarkIcon, PlusIcon } from "@heroicons/react/24/outline";

// Types
interface Material {
    id: string;
    nombre: string;
}

interface BomRow {
    materialId: string;
    qty: number;
}

interface Producto {
    id?: string;
    nombre: string;
    descripcion: string;
    precio: number;
    categoria: string; // Principal
    categorias: string[];
    artesano: string;
    region: string;
    imagenes: string[];
    imagenes360: string[];
    detalles: Record<string, string>;
    bom?: BomRow[];
    discountActive?: boolean;
    promoPrice?: number;
    aiModelName?: string; // Trigger word for AI banner generation
    aiLoraUrl?: string;   // Optional custom LoRA URL
}

export default function ProductEditor() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Data State
    const [producto, setProducto] = useState<Producto>({
        nombre: "Titulo del producto",
        descripcion: "Descripción del producto...",
        precio: 0,
        categoria: "",
        categorias: [],
        artesano: "Descripcion del artesano",
        region: "Region",
        imagenes: [],
        imagenes360: [],
        detalles: {},
        bom: [],
        aiModelName: "",
    });

    const [allMaterials, setAllMaterials] = useState<Material[]>([]);
    const [newImages, setNewImages] = useState<File[]>([]);
    const [newImages360, setNewImages360] = useState<File[]>([]);
    const [previewImages, setPreviewImages] = useState<string[]>([]);
    const [preview360, setPreview360] = useState<string[]>([]);
    const [availableCategories, setAvailableCategories] = useState<string[]>([]);

    // Deletion states
    const [deletedImagesUrl, setDeletedImagesUrl] = useState<string[]>([]);
    const [deleted360Url, setDeleted360Url] = useState<string[]>([]);
    const [uploadingLora, setUploadingLora] = useState(false);

    // -- LORA UPLOAD HANDLER --
    const handleLoraUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate extension
        if (!file.name.endsWith('.safetensors')) {
            alert("Por favor sube un archivo .safetensors válido.");
            return;
        }

        try {
            setUploadingLora(true);
            const loraRef = storageRef(storage, `loras/${Date.now()}_${file.name}`);

            // Upload
            await uploadBytes(loraRef, file);

            // Get URL
            const url = await getDownloadURL(loraRef);

            // Update State
            setProducto(prev => ({
                ...prev,
                aiLoraUrl: url
            }));

            alert("LoRA subido correctamente.");
        } catch (error) {
            console.error("Error al subir LoRA:", error);
            alert("Error al subir el archivo. Revisa la consola.");
        } finally {
            setUploadingLora(false);
            // Reset input
            e.target.value = '';
        }
    };

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const docRef = doc(db, "config", "homePage");
                const snapshot = await getDoc(docRef);
                if (snapshot.exists()) {
                    const data = snapshot.data();
                    const cats = new Set<string>();
                    if (Array.isArray(data.destacados)) data.destacados.forEach((d: any) => cats.add(d.title));

                    const legacy = ["Madera", "Cerámica", "Decoración"];
                    legacy.forEach(l => cats.delete(l));

                    setAvailableCategories(Array.from(cats));
                }
            } catch (e) {
                console.error("Error fetching categories:", e);
            }
        };

        const fetchProduct = async () => {
            if (!id) {
                setLoading(false);
                return;
            }
            try {
                const docRef = doc(db, "productos", id);
                const snapshot = await getDoc(docRef);
                if (snapshot.exists()) {
                    const data = snapshot.data() as Producto;
                    setProducto(data);

                    if (data.imagenes) setPreviewImages(data.imagenes);
                    if (data.imagenes360) setPreview360(data.imagenes360);

                    const bomRef = collection(db, `productos/${id}/bom`);
                    const bomSnap = await getDocs(bomRef);
                    const loadedBom = bomSnap.docs.map(d => d.data() as BomRow);
                    setProducto(prev => ({ ...prev, bom: loadedBom }));
                }
            } catch (error) {
                console.error("Error cargando producto:", error);
            } finally {
                setLoading(false);
            }
        };

        const loadMaterials = async () => {
            try {
                const querySnapshot = await getDocs(collection(db, "inventario"));
                const items = querySnapshot.docs.map(document => ({
                    id: document.id,
                    nombre: document.data().nombre,
                }));
                setAllMaterials(items);
            } catch (e) {
                console.error("Error loading inventory:", e);
            }
        };

        fetchCategories();
        fetchProduct();
        loadMaterials();
    }, [id]);

    const handleChange = (field: keyof Producto, value: any) => {
        setProducto(prev => ({ ...prev, [field]: value }));
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const filesArray = Array.from(e.target.files);
            setNewImages(prev => [...prev, ...filesArray]);
            const previews = filesArray.map(file => URL.createObjectURL(file));
            setPreviewImages(prev => [...prev, ...previews]);
        }
    };

    const handle360Upload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const filesArray = Array.from(e.target.files);
            setNewImages360(prev => [...prev, ...filesArray]);
            const previews = filesArray.map(file => URL.createObjectURL(file));
            setPreview360(prev => [...prev, ...previews]);
        }
    };

    const removeImage = (index: number) => {
        const imgToRemove = previewImages[index];
        if (imgToRemove && imgToRemove.startsWith('http')) {
            setDeletedImagesUrl(prev => [...prev, imgToRemove]);
        }
        setPreviewImages((prev) => prev.filter((_, i) => i !== index));
    };

    const removeImage360 = (index: number) => {
        const imgToRemove = preview360[index];
        if (imgToRemove && imgToRemove.startsWith('http')) {
            setDeleted360Url(prev => [...prev, imgToRemove]);
        }
        setPreview360((prev) => prev.filter((_, i) => i !== index));
    };

    const addBomRow = () => {
        setProducto(prev => ({ ...prev, bom: [...(prev.bom || []), { materialId: "", qty: 1 }] }));
    };

    const updateBomRow = (index: number, field: keyof BomRow, value: any) => {
        setProducto(prev => {
            const newBom = [...(prev.bom || [])];
            newBom[index] = { ...newBom[index], [field]: value };
            return { ...prev, bom: newBom };
        });
    };

    const removeBomRow = (index: number) => {
        setProducto(prev => {
            const newBom = [...(prev.bom || [])];
            newBom.splice(index, 1);
            return { ...prev, bom: newBom };
        });
    };

    const addDetail = () => {
        setProducto(prev => ({
            ...prev,
            detalles: { ...prev.detalles, "Nuevo Detalle": "Valor" }
        }));
    };

    const removeDetail = (keyToRemove: string) => {
        setProducto(prev => {
            const newDetalles = { ...prev.detalles };
            delete newDetalles[keyToRemove];
            return { ...prev, detalles: newDetalles };
        });
    };

    const handleDetailChange = (oldKey: string, newKey: string, newValue: string) => {
        setProducto(prev => {
            const newDetalles = { ...prev.detalles };
            if (oldKey !== newKey) {
                delete newDetalles[oldKey];
            }
            newDetalles[newKey] = newValue;
            return { ...prev, detalles: newDetalles };
        });
    };

    const handleSave = async () => {
        if (!producto.nombre) {
            alert("El nombre es requerido");
            return;
        }
        setSaving(true);
        try {
            let finalImages = [...(producto.imagenes || [])];
            let finalImages360 = [...(producto.imagenes360 || [])];

            finalImages = finalImages.filter(img => !deletedImagesUrl.includes(img));
            finalImages360 = finalImages360.filter(img => !deleted360Url.includes(img));

            if (newImages.length > 0) {
                const uploaded = await Promise.all(
                    newImages.map(async (file) => {
                        const ref = storageRef(storage, `productos/${Date.now()}_${file.name}`);
                        await uploadBytes(ref, file);
                        return getDownloadURL(ref);
                    })
                );
                finalImages = [...finalImages, ...uploaded];
            }

            if (newImages360.length > 0) {
                const uploaded360 = await Promise.all(
                    newImages360.map(async (file) => {
                        const ref = storageRef(storage, `productos/360/${Date.now()}_${file.name}`);
                        await uploadBytes(ref, file);
                        return getDownloadURL(ref);
                    })
                );
                finalImages360 = [...finalImages360, ...uploaded360];
            }

            if (finalImages360.length > 0) {
                const portada = finalImages360[0];
                finalImages = [portada, ...finalImages.filter(img => img !== portada)];
            }

            const allDeletions = [...deletedImagesUrl, ...deleted360Url];
            for (const url of allDeletions) {
                try {
                    const fileRef = storageRef(storage, url);
                    await deleteObject(fileRef);
                } catch (e) {
                    console.warn("No se pudo borrar del storage la imagen ", url);
                }
            }

            const payload = {
                ...producto,
                precio: Number(producto.precio),
                imagenes: finalImages,
                imagenes360: finalImages360,
                bom: [], // We save BOM to subcollection, so remove it from main doc inside DB
                aiLoraUrl: producto.aiLoraUrl || "",
            };

            let targetId = id;
            if (id) {
                await updateDoc(doc(db, "productos", id), payload);
            } else {
                const docRef = await addDoc(collection(db, "productos"), {
                    ...payload,
                    creadoEn: Timestamp.now(),
                });
                targetId = docRef.id;
            }

            if (targetId) {
                const bomRef = collection(db, `productos/${targetId}/bom`);

                // Fetch and delete old BOMs first
                const loadedOldBoms = await getDocs(bomRef);
                loadedOldBoms.forEach(d => deleteDoc(d.ref));

                for (const row of producto.bom || []) {
                    if (row.materialId) {
                        await addDoc(bomRef, row);
                    }
                }
            }

            alert("Producto guardado correctamente");
            navigate("/admin/productos");

        } catch (e) {
            console.error(e);
            alert("Error guardando");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div>Cargando editor...</div>;

    return (
        <div className="min-h-screen bg-white relative pb-40">

            {/* Top Navigation */}
            <div className="w-full flex justify-between px-8 py-5 sticky top-0 z-50 bg-white/80 backdrop-blur">
                <button onClick={() => navigate("/admin/productos")} className="text-gray-500 font-medium">
                    ← Cancelar
                </button>
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-[#9acbee] text-white px-6 py-2 rounded-full font-bold shadow-lg hover:bg-emerald-700 transition"
                >
                    {saving ? "Guardando..." : "Guardar Cambios"}
                </button>
            </div>

            <div className="w-full flex flex-col items-center pt-10">

                {/* 1. HERO 360 / IMAGE EDIT */}
                <div className="w-full max-w-[1400px] aspect-[21/9] bg-gray-50 rounded-3xl overflow-hidden relative mb-12 shadow-sm group">

                    {/* Si hay 360, mostrarlo */}
                    {preview360.length > 0 ? (
                        <Product360Viewer images={preview360} aspectRatio="21/9" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center">
                            {previewImages.length > 0 ? (
                                <img src={previewImages[0]} className="w-full h-full object-contain" />
                            ) : (
                                <span className="text-gray-400">Sin imágenes</span>
                            )}
                        </div>
                    )}

                    {/* Overlay Edit Button */}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center gap-4">
                        <label className="cursor-pointer bg-white text-black px-4 py-2 rounded-full font-bold flex items-center gap-2 hover:bg-gray-100">
                            <PhotoIcon className="w-5 h-5" />
                            Subir Imágenes 360°
                            <input type="file" multiple accept="image/*" className="hidden" onChange={handle360Upload} />
                        </label>
                        <p className="text-white text-xs">Sube 24-36 fotos secuenciales (1:1)</p>
                    </div>
                </div>


                {/* 2. INFO PRODUCTO EDITABLE */}
                <div className="w-full max-w-5xl px-8 text-center">

                    {/* Title */}
                    <input
                        className="text-5xl font-bold text-[#181113] mb-3 tracking-tight text-center w-full border-2 border-transparent hover:border-gray-200 focus:border-emerald-500 rounded-lg p-2 bg-transparent outline-none transition"
                        value={producto.nombre}
                        onChange={(e) => handleChange("nombre", e.target.value)}
                        placeholder="Nombre del Producto"
                    />

                    {/* Category Selection */}
                    <div className="flex flex-wrap justify-center gap-3 mb-6">
                        {availableCategories.map(cat => {
                            const isSelected = producto.categorias?.includes(cat) || producto.categoria === cat;
                            return (
                                <button
                                    key={cat}
                                    onClick={() => {
                                        setProducto(prev => {
                                            const currentFunc = prev.categorias || [];
                                            const exists = currentFunc.includes(cat);
                                            const updated = exists
                                                ? currentFunc.filter(c => c !== cat)
                                                : [...currentFunc, cat];

                                            return {
                                                ...prev,
                                                categorias: updated,
                                                categoria: updated.length > 0 ? updated[0] : "" // Update primary to first implementation
                                            };
                                        });

                                    }}
                                    className={`px-4 py-2 rounded-full text-sm font-bold transition-all border-2
                                        ${isSelected
                                            ? "bg-[#9acbee] text-white border-[#9acbee] shadow-md scale-105"
                                            : "bg-white text-gray-400 border-gray-100 hover:border-blue-200 hover:text-[#9acbee]"}`}
                                >
                                    {cat}
                                </button>
                            );
                        })}
                    </div>

                    {/* Region */}
                    <input
                        className="text-xl text-gray-500 font-medium mb-8 text-center w-full border-2 border-transparent hover:border-gray-200 focus:border-emerald-500 rounded-lg p-2 bg-transparent outline-none"
                        value={producto.region}
                        onChange={(e) => handleChange("region", e.target.value)}
                        placeholder="Región (Ej. Puebla, México)"
                    />

                    {/* 3. GALERÍA SORTABLE (Simple append for now) */}
                    <div className="flex gap-6 mb-16 justify-center flex-wrap">
                        {previewImages.map((img, idx) => (
                            <div key={idx} className="w-32 h-32 rounded-2xl overflow-hidden relative group shadow-sm bg-gray-100">
                                <img src={img} className="w-full h-full object-cover" />
                                <button
                                    onClick={() => removeImage(idx)}
                                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                                >
                                    <XMarkIcon className="w-4 h-4" />
                                </button>
                            </div>
                        ))}

                        {/* Upload Button */}
                        <label className="w-32 h-32 rounded-2xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-500 hover:bg-emerald-50 transition text-gray-400 hover:text-emerald-600">
                            <PlusIcon className="w-8 h-8 mb-1" />
                            <span className="text-xs font-bold uppercase">Agregar</span>
                            <input type="file" multiple accept="image/*" className="hidden" onChange={handleImageUpload} />
                        </label>
                    </div>

                    {/* 3b. GALERÍA 360 (Para borrar cuadros) */}
                    {preview360.length > 0 && (
                        <div className="mb-16">
                            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest text-center mb-6 flex items-center justify-center gap-2">
                                🔄 Cuadros 360° ({preview360.length})
                            </h3>
                            <div className="flex gap-4 justify-center flex-wrap">
                                {preview360.map((img, idx) => (
                                    <div key={idx} className="w-20 h-20 rounded-xl overflow-hidden relative group shadow-sm bg-gray-100">
                                        <img src={img} className="w-full h-full object-cover" />
                                        <div className="absolute top-1 left-1 bg-black/50 text-white text-[10px] px-1.5 py-0.5 rounded shadow">
                                            {idx + 1}
                                        </div>
                                        <button
                                            onClick={() => removeImage360(idx)}
                                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                                        >
                                            <XMarkIcon className="w-3 h-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}


                    {/* 4. DETAILS SECTION */}
                    <div className="max-w-5xl mx-auto text-left space-y-20">

                        {/* Description */}
                        <div>
                            <div className="grid grid-cols-2 gap-4 mb-8 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                                <div className="col-span-2 mb-2">
                                    <h3 className="text-sm font-bold text-indigo-900 uppercase tracking-widest flex items-center gap-2">
                                        🤖 Configuración de IA (Generación de Imágenes)
                                    </h3>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1">
                                        Trigger Word (Palabra Clave)
                                    </label>
                                    <input
                                        type="text"
                                        className="w-full px-3 py-2 rounded-lg border border-indigo-200 focus:border-indigo-500 outline-none text-sm"
                                        placeholder="Ej: munecanana style"
                                        value={producto.aiModelName || ''}
                                        onChange={(e) => handleChange("aiModelName", e.target.value)}
                                    />
                                    <p className="text-[10px] text-indigo-400 mt-1">Palabra que activa tu estilo LoRA.</p>
                                </div>
                            </div>

                            <div className="mb-4">
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                                    Instrucciones para la Descripción IA (Opcional)
                                </label>
                                <input
                                    id="ai-instructions"
                                    type="text"
                                    className="w-full px-4 py-2 rounded-lg border-2 border-transparent bg-gray-50 focus:bg-white hover:border-gray-200 focus:border-indigo-400 outline-none text-sm transition placeholder:text-gray-300"
                                    placeholder="Ej: Mencionar que es resistente al calor, enfocar en el color azul..."
                                />
                            </div>

                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-medium text-[#9acbee] tracking-wide uppercase text-xs">Descripción</h3>
                                <button
                                    onClick={async () => {
                                        // 1. Validar imágenes
                                        const validImages = [...previewImages].filter(img => img);
                                        if (validImages.length === 0) {
                                            alert("Sube al menos una imagen para generar la descripción.");
                                            return;
                                        }

                                        // 2. Loading state (podrías usar un estado local si prefieres)
                                        const btn = document.getElementById("btn-generate-ai");
                                        if (btn) {
                                            btn.innerText = "✨ Generando...";
                                            (btn as HTMLButtonElement).disabled = true;
                                        }

                                        try {
                                            // 3. Importar función (dynamic import o usar la instancia global if available, 
                                            // pero mejor usar httpsCallable directamente aquí)
                                            const { getFunctions, httpsCallable } = await import("firebase/functions");
                                            const functions = getFunctions();
                                            const generateDesc = httpsCallable(functions, "generateProductDescription");

                                            // 4. Preparar payload
                                            // Helper to convert blob url to base64
                                            const blobUrlToBase64 = async (url: string) => {
                                                const response = await fetch(url);
                                                const blob = await response.blob();
                                                return new Promise<string>((resolve, reject) => {
                                                    const reader = new FileReader();
                                                    reader.onloadend = () => resolve(reader.result as string);
                                                    reader.onerror = reject;
                                                    reader.readAsDataURL(blob);
                                                });
                                            };

                                            const imagesToSend = await Promise.all(
                                                validImages.slice(0, 3).map(async (img) => {
                                                    if (img.startsWith("blob:")) {
                                                        return await blobUrlToBase64(img);
                                                    }
                                                    return img;
                                                })
                                            );

                                            const result = await generateDesc({
                                                images: imagesToSend,
                                                productName: producto.nombre,
                                                context: `Categoría: ${producto.categoria}, Región: ${producto.region}`,
                                                instructions: (document.getElementById("ai-instructions") as HTMLInputElement)?.value || ""
                                            });

                                            const data = result.data as { description: string };
                                            if (data.description) {
                                                handleChange("descripcion", data.description);
                                            }

                                        } catch (e: any) {
                                            console.error(e);
                                            alert("Error generando descripción: " + e.message);
                                        } finally {
                                            if (btn) {
                                                btn.innerText = "✨ Generar con IA";
                                                (btn as HTMLButtonElement).disabled = false;
                                            }
                                        }
                                    }}
                                    id="btn-generate-ai"
                                    className="text-xs bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full font-bold hover:bg-indigo-100 transition flex items-center gap-1"
                                >
                                    ✨ Generar con IA
                                </button>
                            </div>

                            <textarea
                                className="w-full h-40 text-lg font-light text-gray-500 leading-relaxed whitespace-pre-line tracking-wide border-2 border-transparent hover:border-gray-200 focus:border-emerald-500 rounded-lg p-4 bg-transparent outline-none resize-none"
                                value={producto.descripcion}
                                onChange={(e) => handleChange("descripcion", e.target.value)}
                                placeholder="Escribe una historia inspiradora..."
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-20 border-t border-gray-100 pt-16">

                            {/* Technical Details */}
                            <div>
                                <h4 className="font-medium text-[#9acbee] text-lg mb-6 tracking-wide uppercase text-xs">
                                    Detalles Técnicos
                                    <button onClick={addDetail} className="ml-4 text-emerald-600 hover:underline text-[10px] uppercase cursor-pointer">+ Agregar Atributo</button>
                                </h4>
                                <ul className="space-y-4">
                                    {Object.entries(producto.detalles || {}).map(([key, value], idx) => (
                                        <li key={idx} className="flex gap-4 border-b border-gray-50 pb-3 items-center group">
                                            <input
                                                className="font-normal text-gray-400 uppercase text-xs tracking-wider w-1/3 bg-transparent border-b border-transparent focus:border-emerald-500 outline-none"
                                                value={key}
                                                onChange={(e) => handleDetailChange(key, e.target.value, value)}
                                            />
                                            <input
                                                className="flex-1 text-gray-600 font-light bg-transparent border-b border-transparent focus:border-emerald-500 outline-none"
                                                value={value}
                                                onChange={(e) => handleDetailChange(key, key, e.target.value)}
                                            />
                                            <button onClick={() => removeDetail(key)} className="opacity-0 group-hover:opacity-100 text-red-400"><XMarkIcon className="w-4 h-4" /></button>
                                        </li>
                                    ))}
                                    {Object.keys(producto.detalles).length === 0 && (
                                        <p className="text-gray-300 italic text-sm">Sin detalles técnicos (Material, Medidas, etc.)</p>
                                    )}
                                </ul>
                            </div>

                            {/* Artisan Info */}
                            <div>
                                <h4 className="font-medium text-[#9acbee] text-lg mb-6 tracking-wide uppercase text-xs">Artesano</h4>
                                <input
                                    className="w-full text-lg font-light text-gray-500 leading-relaxed border-b border-transparent focus:border-emerald-500 outline-none bg-transparent"
                                    value={producto.artesano}
                                    onChange={(e) => handleChange("artesano", e.target.value)}
                                    placeholder="Nombre del Artesano / Taller"
                                />
                                <p className="text-sm text-gray-300 mt-6 italic font-light">
                                    "Cada pieza cuenta una historia única..."
                                </p>
                            </div>
                        </div>

                    </div>
                </div>


                {/* 5. RECETA / BOM SECTION (New) */}
                <div className="w-full max-w-5xl px-8 mt-20 border-t-2 border-gray-100 pt-10 mb-20">
                    <h3 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-3">
                        🧩 Receta del Producto (BOM)
                        <span className="text-sm font-normal text-gray-400 bg-gray-100 px-3 py-1 rounded-full">uso interno</span>
                    </h3>

                    <div className="bg-gray-50 rounded-2xl p-8 border border-gray-200">
                        <table className="w-full">
                            <thead>
                                <tr className="text-left text-xs text-gray-400 uppercase tracking-widest border-b border-gray-200">
                                    <th className="pb-4 pl-2">Material</th>
                                    <th className="pb-4 w-32 text-center">Cantidad</th>
                                    <th className="pb-4 w-10"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {producto.bom?.map((row, idx) => (
                                    <tr key={idx} className="group hover:bg-white transition-colors">
                                        <td className="py-3 px-2">
                                            <select
                                                className="w-full bg-transparent p-2 rounded hover:bg-gray-100 cursor-pointer outline-none focus:ring-1 focus:ring-emerald-500"
                                                value={row.materialId}
                                                onChange={(e) => updateBomRow(idx, "materialId", e.target.value)}
                                            >
                                                <option value="">Seleccionar Material...</option>
                                                {allMaterials.map(m => (
                                                    <option key={m.id} value={m.id}>{m.nombre}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="py-3 px-2">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="w-full text-center bg-transparent border-b border-transparent focus:border-emerald-500 outline-none p-1"
                                                value={row.qty}
                                                onChange={(e) => updateBomRow(idx, "qty", parseFloat(e.target.value))}
                                            />
                                        </td>
                                        <td className="py-3 text-center">
                                            <button
                                                onClick={() => removeBomRow(idx)}
                                                className="text-gray-400 hover:text-red-500 p-1"
                                            >
                                                <XMarkIcon className="w-5 h-5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <button
                            onClick={addBomRow}
                            className="mt-6 flex items-center gap-2 text-emerald-600 font-bold text-sm tracking-wide hover:bg-emerald-50 px-4 py-2 rounded-lg transition"
                        >
                            <PlusIcon className="w-5 h-5" />
                            AGREGAR INSUMO
                        </button>
                    </div>
                </div>


                {/* 6. AI CONFIGURATION SECTION (New) */}
                <div className="w-full max-w-5xl px-8 mt-20 border-t-2 border-gray-100 pt-10 mb-20">
                    <h3 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-3">
                        ✨ Configuración IA
                        <span className="text-sm font-normal text-gray-400 bg-gray-100 px-3 py-1 rounded-full">generación de banners</span>
                    </h3>

                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-8 border border-blue-100">
                        <div className="max-w-2xl">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Palabra Clave del Modelo (Trigger Word)
                            </label>
                            <input
                                type="text"
                                className="w-full px-4 py-3 rounded-xl border-2 border-blue-200 focus:border-blue-400 outline-none bg-white/80 backdrop-blur text-gray-800 placeholder:text-gray-400 mb-4"
                                value={producto.aiModelName || ""}
                                onChange={(e) => handleChange("aiModelName", e.target.value)}
                                placeholder="Ej: JarronTalavera, CalaveraDecorativa"
                            />

                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Modelo Entrenado (LoRA .safetensors)
                            </label>
                            <label className="cursor-pointer bg-white border-2 border-dashed border-blue-300 hover:border-blue-500 rounded-xl px-4 py-4 flex items-center gap-3 transition">
                                <PhotoIcon className="w-6 h-6 text-blue-500" />
                                <span className="text-sm font-medium text-gray-600">
                                    {uploadingLora ? "Subiendo archivo..." : (producto.aiLoraUrl ? "✓ Archivo vinculado (Clic para reemplazar)" : "Subir archivo .safetensors")}
                                </span>
                                <input type="file" accept=".safetensors" className="hidden" onChange={handleLoraUpload} disabled={uploadingLora} />
                            </label>
                            <p className="text-xs text-gray-500 mt-4 leading-relaxed">
                                💡 Esta palabra activa el modelo LoRA entrenado para este producto. Debe coincidir con el nombre del archivo .safetensors (sin la extensión). Si no has entrenado un modelo, déjalo vacío.
                            </p>
                        </div>
                    </div>
                </div>


                {/* FLOATING BAR (Price Edit) */}
                <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50">
                    <div className="bg-[#9acbee]/90 backdrop-blur-xl rounded-2xl shadow-xl ring-1 ring-white/20 px-8 py-4 flex items-center gap-6">
                        <div className="flex flex-col">
                            <span className="text-[10px] text-white/80 uppercase tracking-widest font-semibold mb-0.5">Precio de Venta</span>
                            <div className="flex items-center gap-2">
                                <span className="text-xl text-white font-light">$</span>
                                <input
                                    type="number"
                                    className="w-24 bg-transparent text-xl font-bold text-white outline-none border-b border-white/30 focus:border-white text-center appearance-none"
                                    value={producto.precio}
                                    onChange={(e) => handleChange("precio", e.target.value)}
                                />
                                <span className="text-xs text-white/80">MXN</span>
                            </div>
                        </div>

                        <div className="h-8 w-px bg-white/30"></div>

                        <button
                            onClick={handleSave}
                            className="text-base text-white hover:text-white/90 font-medium tracking-wide"
                        >
                            {saving ? "Guardando..." : "GUARDAR TODO"}
                        </button>
                    </div>
                </div>

            </div >
        </div >
    );
}
