import { useState, useEffect, useMemo } from "react";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { ref, listAll, getDownloadURL, deleteObject } from "firebase/storage";
import type { StorageReference } from "firebase/storage";
import { db, storage } from "@/firebase/firebase";
import { Trash2, Image as ImageIcon, CheckCircle2, AlertCircle, RefreshCw, Loader2, Grid, Folder } from "lucide-react";

interface StorageItem {
    name: string;
    fullPath: string;
    url: string;
    ref: StorageReference;
    inUse: boolean;
    type: 'image' | 'video' | 'other';
    category: string;
    batchId?: string;
}

interface ScanFolder {
    name: string;
    status: 'pending' | 'scanning' | 'done';
}

export default function StorageManagerPage() {
    const [items, setItems] = useState<StorageItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [deletingPath, setDeletingPath] = useState<string | null>(null);
    const [stats, setStats] = useState({ total: 0, inUse: 0, orphaned: 0 });
    const [productNames, setProductNames] = useState<Record<string, string>>({});
    const [filter, setFilter] = useState<'all' | 'inUse' | 'orphaned'>('orphaned');
    const [scanProgress, setScanProgress] = useState<{ current: number; total: number; scanningParams: string; folders: ScanFolder[] }>({ current: 0, total: 0, scanningParams: '', folders: [] });
    const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
    const [isDeletingMultiple, setIsDeletingMultiple] = useState(false);
    const [deleteProgress, setDeleteProgress] = useState<{ current: number; total: number } | null>(null);
    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [viewMode, setViewMode] = useState<'grid' | 'folders'>('grid');
    const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(null);

    const scanStorageAndFirestore = async () => {
        setLoading(true);
        setScanProgress(prev => ({ ...prev, current: 0, total: 0, scanningParams: 'Obteniendo referencias de Firestore...' }));
        try {
            // 1. EXTRAER TODAS LAS URLS EN USO DE FIRESTORE Y NOMBRES DE PRODUCTOS
            const inUseUrls = new Set<string>();
            const idToNameMap: Record<string, string> = {};

            // A) Productos (imagenes, imagenes360, imagen)
            const productsSnap = await getDocs(collection(db, "productos"));
            productsSnap.docs.forEach(doc => {
                const data = doc.data();
                idToNameMap[doc.id] = data.nombre || doc.id;

                if (typeof data.imagen === 'string' && data.imagen) {
                    inUseUrls.add(extractPathOrUrl(data.imagen));
                }
                if (Array.isArray(data.imagenes)) {
                    data.imagenes.forEach(url => url && inUseUrls.add(extractPathOrUrl(url)));
                }
                if (Array.isArray(data.imagenes360)) {
                    data.imagenes360.forEach(url => url && inUseUrls.add(extractPathOrUrl(url)));
                }
            });

            // B) Configuración HomePage (Destacados y Banners)
            try {
                const homeSnap = await getDoc(doc(db, "config", "homePage"));
                if (homeSnap.exists()) {
                    const data = homeSnap.data();
                    if (data.headerImagePath) {
                        inUseUrls.add(extractPathOrUrl(data.headerImagePath));
                    }
                    if (Array.isArray(data.destacados)) {
                        data.destacados.forEach((c: any) => {
                            if (c.imagePath) inUseUrls.add(extractPathOrUrl(c.imagePath));
                        });
                    }
                    if (Array.isArray(data.categorias)) {
                        data.categorias.forEach((c: any) => {
                            if (c.imagePath) inUseUrls.add(extractPathOrUrl(c.imagePath));
                        });
                    }
                }
            } catch (e) { console.error("Error leyendo home config", e); }

            setProductNames(idToNameMap);

            // 2. RECOLECTAR TODAS LAS IMÁGENES EN STORAGE (recursivo)
            setScanProgress(prev => ({ ...prev, scanningParams: 'Contando archivos en Storage...' }));
            const allFiles: StorageItem[] = [];

            // Primero, contamos el total de archivos aproximado (opcional, pero ayuda a la UX)
            // Firebase no da un "count" recursivo fácil, así que lo iremos actualizando sobre la marcha
            let totalFound = 0;
            let currentProcessed = 0;

            const fetchAllRecursively = async (currentRef: StorageReference, rootFolderName: string) => {
                setScanProgress(prev => ({
                    ...prev,
                    folders: prev.folders.map(f => f.name === rootFolderName ? { ...f, status: 'scanning' } : f)
                }));

                const res = await listAll(currentRef);
                totalFound += res.items.length;
                setScanProgress(prev => ({ ...prev, total: totalFound }));

                // Procesar archivos en este nivel
                for (const itemRef of res.items) {
                    try {
                        const url = await getDownloadURL(itemRef);
                        const cleanPathOrUrl = extractPathOrUrl(url);
                        // Verifica si el path o la URL limpia está exactamente en los en uso
                        // (Firebase Storage URLs cambian por tokens, cruzamos por el path base en la query params)
                        const inUse = inUseUrls.has(cleanPathOrUrl) || Array.from(inUseUrls).some(u => u.includes(itemRef.fullPath));

                        let type: 'image' | 'video' | 'other' = 'other';
                        if (itemRef.name.match(/\.(jpg|jpeg|png|webp|gif|svg)$/i)) type = 'image';
                        else if (itemRef.name.match(/\.(mp4|webm)$/i)) type = 'video';

                        let category = 'otros';
                        let batchId = undefined;
                        if (itemRef.fullPath.includes('productos/360/')) {
                            category = '360';
                            const match = itemRef.name.match(/^(\d+)_/);
                            if (match) {
                                // Group by ~100-second window to catch batch uploads (drop last 5 digits)
                                batchId = Math.floor(parseInt(match[1]) / 100000).toString();
                            }
                        } else if (itemRef.fullPath.includes('productos')) {
                            category = 'productos';
                        } else if (itemRef.fullPath.includes('homePage') || itemRef.fullPath.includes('categoriasTop')) {
                            category = 'inicio';
                        } else {
                            category = itemRef.fullPath.split('/')[0] || 'otros';
                        }

                        allFiles.push({
                            name: itemRef.name,
                            fullPath: itemRef.fullPath,
                            url,
                            ref: itemRef,
                            inUse,
                            type,
                            category,
                            batchId
                        });
                    } catch (err) {
                        console.warn("No se pudo obtener URL para", itemRef.fullPath, err);
                    } finally {
                        currentProcessed++;
                        setScanProgress(prev => ({
                            ...prev,
                            current: currentProcessed,
                            scanningParams: `Verificando: ${itemRef.name}`
                        }));
                    }
                }
                // Llamar recursivamente a subdirectorios
                for (const pre of res.prefixes) {
                    await fetchAllRecursively(pre, rootFolderName);
                }
            };

            // Iniciar escaneo en root o en carpetas específicas
            setScanProgress(prev => ({ ...prev, scanningParams: 'Explorando carpetas de Storage...' }));
            const rootRef = ref(storage);
            const rootRes = await listAll(rootRef);

            const initialFolders = rootRes.prefixes.map(p => ({
                name: p.name,
                status: 'pending' as const
            }));
            initialFolders.push({ name: '/', status: 'pending' as const });
            setScanProgress(prev => ({ ...prev, folders: initialFolders }));

            for (const pre of rootRes.prefixes) {
                // Excluimos algunas carpetas internas si existe
                if (['loras'].includes(pre.name)) continue;
                await fetchAllRecursively(pre, pre.name);
                setScanProgress(prev => ({
                    ...prev,
                    folders: prev.folders.map(f => f.name === pre.name ? { ...f, status: 'done' } : f)
                }));
            }

            // Procesa raiz también si hubiera archivos sueltos
            setScanProgress(prev => ({
                ...prev,
                folders: prev.folders.map(f => f.name === '/' ? { ...f, status: 'scanning' } : f)
            }));
            totalFound += rootRes.items.length;
            setScanProgress(prev => ({ ...prev, total: totalFound }));

            for (const itemRef of rootRes.items) {
                try {
                    const url = await getDownloadURL(itemRef);
                    const cleanPathOrUrl = extractPathOrUrl(url);
                    const inUse = inUseUrls.has(cleanPathOrUrl) || Array.from(inUseUrls).some(u => u.includes(itemRef.fullPath));
                    allFiles.push({ name: itemRef.name, fullPath: itemRef.fullPath, url, ref: itemRef, inUse, type: 'image', category: 'otros' });
                } catch (e) {
                } finally {
                    currentProcessed++;
                    setScanProgress(prev => ({
                        ...prev,
                        current: currentProcessed,
                        scanningParams: `Verificando: ${itemRef.name}`
                    }));
                }
            }
            setScanProgress(prev => ({
                ...prev,
                folders: prev.folders.map(f => f.name === '/' ? { ...f, status: 'done' } : f)
            }));

            setItems(allFiles);
            setSelectedPaths(new Set());
            setStats({
                total: allFiles.length,
                inUse: allFiles.filter(a => a.inUse).length,
                orphaned: allFiles.filter(a => !a.inUse).length
            });

        } catch (error) {
            console.error("Error escaneando", error);
            alert("Hubo un error al escanear el Storage.");
        } finally {
            setLoading(false);
            setScanProgress(prev => ({ ...prev, current: 0, total: 0, scanningParams: '' }));
        }
    };

    // Helper para normalizar URLs y detectar rutas base ignorando los ?alt=media&token=... 
    // ya que a veces fallan los cruces por el token
    const extractPathOrUrl = (raw: string) => {
        try {
            if (!raw.includes("firebasestorage.googleapis.com")) return raw;
            const u = new URL(raw);
            return u.origin + u.pathname + "?alt=media"; // Quitamos el token
        } catch {
            return raw; // Fallback a crudo si no es URL
        }
    };

    useEffect(() => {
        scanStorageAndFirestore();
    }, []);

    const handleDelete = async (fileItem: StorageItem) => {
        if (!confirm(`¿Eliminar permanentemente ${fileItem.name}?`)) return;
        setDeletingPath(fileItem.fullPath);
        try {
            await deleteObject(fileItem.ref);
            const newItems = items.filter(i => i.fullPath !== fileItem.fullPath);
            setItems(newItems);

            const newSelected = new Set(selectedPaths);
            newSelected.delete(fileItem.fullPath);
            setSelectedPaths(newSelected);

            setStats({
                total: newItems.length,
                inUse: newItems.filter(a => a.inUse).length,
                orphaned: newItems.filter(a => !a.inUse).length
            });
        } catch (e) {
            console.error("Error eliminando", e);
            alert("Error al eliminar el archivo.");
        } finally {
            setDeletingPath(null);
        }
    };

    const handleDeleteSelected = async () => {
        if (selectedPaths.size === 0) return;
        if (!confirm(`¿Eliminar permanentemente los ${selectedPaths.size} archivos seleccionados?`)) return;
        setIsDeletingMultiple(true);
        setDeleteProgress({ current: 0, total: selectedPaths.size });

        let newItems = [...items];
        let errorCount = 0;
        let currentProcessed = 0;

        for (const path of Array.from(selectedPaths)) {
            const fileItem = newItems.find(i => i.fullPath === path);
            if (!fileItem) {
                currentProcessed++;
                setDeleteProgress(prev => prev ? { ...prev, current: currentProcessed } : null);
                continue;
            }

            try {
                await deleteObject(fileItem.ref);
                newItems = newItems.filter(i => i.fullPath !== path);
            } catch (e) {
                console.error("Error eliminando", path, e);
                errorCount++;
            } finally {
                currentProcessed++;
                setDeleteProgress(prev => prev ? { ...prev, current: currentProcessed } : null);
            }
        }

        setItems(newItems);
        setSelectedPaths(new Set());
        setStats({
            total: newItems.length,
            inUse: newItems.filter(a => a.inUse).length,
            orphaned: newItems.filter(a => !a.inUse).length
        });

        setIsDeletingMultiple(false);
        setDeleteProgress(null);
        if (errorCount > 0) {
            alert(`Se eliminaron los archivos, pero hubo errores con ${errorCount} archivos.`);
        } else {
            alert("Archivos seleccionados eliminados correctamente.");
        }
    };

    const toggleSelection = (path: string) => {
        setSelectedPaths(prev => {
            const next = new Set(prev);
            if (next.has(path)) next.delete(path);
            else next.add(path);
            return next;
        });
    };

    const toggleGroupSelection = (paths: string[], isAllSelected: boolean) => {
        setSelectedPaths(prev => {
            const next = new Set(prev);
            if (isAllSelected) {
                paths.forEach(p => next.delete(p));
            } else {
                paths.forEach(p => next.add(p));
            }
            return next;
        });
    };

    const groupedAndFilteredItems = useMemo(() => {
        const filtered = items.filter(i => {
            if (filter === 'inUse' && !i.inUse) return false;
            if (filter === 'orphaned' && i.inUse) return false;
            if (categoryFilter !== 'all' && i.category !== categoryFilter) return false;
            return true;
        });

        const result: any[] = [];
        const groups: Record<string, StorageItem[]> = {};

        filtered.forEach(item => {
            if (item.category === '360' && item.batchId) {
                if (!groups[item.batchId]) groups[item.batchId] = [];
                groups[item.batchId].push(item);
            } else {
                result.push({ isGroup: false, item });
            }
        });

        Object.values(groups).forEach(gItems => {
            if (gItems.length === 1) {
                result.push({ isGroup: false, item: gItems[0] });
            } else {
                result.push({
                    isGroup: true,
                    id: gItems[0].batchId,
                    items: gItems,
                    inUse: gItems.some(i => i.inUse),
                    category: '360',
                    thumbnail: gItems[0].url
                });
            }
        });

        return result;
    }, [items, filter, categoryFilter]);

    const handleItemClick = (e: React.MouseEvent, index: number, isGroup: boolean, paths: string[], isCurrentlySelected: boolean) => {
        if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('a')) return;

        if (e.shiftKey && lastSelectedIndex !== null) {
            window.getSelection()?.removeAllRanges();
            const start = Math.min(lastSelectedIndex, index);
            const end = Math.max(lastSelectedIndex, index);

            const pathsInRange: string[] = [];
            for (let i = start; i <= end; i++) {
                const node = groupedAndFilteredItems[i];
                if (node.isGroup) {
                    pathsInRange.push(...node.items.map((it: any) => it.fullPath));
                } else {
                    pathsInRange.push(node.item.fullPath);
                }
            }

            setSelectedPaths(prev => {
                const next = new Set(prev);
                pathsInRange.forEach(p => next.add(p));
                return next;
            });
        } else {
            if (isGroup) {
                toggleGroupSelection(paths, isCurrentlySelected);
            } else {
                toggleSelection(paths[0]);
            }
        }
        setLastSelectedIndex(index);
    };

    const availableCategories = useMemo(() => {
        const cats = new Set(items.map(i => i.category));
        return Array.from(cats).sort();
    }, [items]);

    const groupedByFolder = useMemo(() => {
        if (viewMode !== 'folders') return [];
        const folders: Record<string, any[]> = {};

        groupedAndFilteredItems.forEach((node, idx) => {
            let folderPath = '/';
            let folderId = '';

            if (node.isGroup) {
                const parts = node.items[0].fullPath.split('/');
                if (parts.length > 1) {
                    parts.pop(); // remove batchId filename
                    if (parts[parts.length - 1] === '360') {
                        parts.pop(); // remove '360' folder
                    }
                    folderId = parts[parts.length - 1]; // This should be the product ID
                    folderPath = parts.join('/');
                }
            } else {
                const parts = node.item.fullPath.split('/');
                if (parts.length > 1) {
                    parts.pop(); // remove filename
                    folderId = parts[parts.length - 1];
                    folderPath = parts.join('/');
                }
            }

            if (!folders[folderPath]) folders[folderPath] = [];
            folders[folderPath].push({ ...node, originalIndex: idx, folderId });
        });

        return Object.entries(folders).map(([path, nodes]) => {
            const folderId = nodes[0]?.folderId;
            const displayName = productNames[folderId] ? `${productNames[folderId]} (${folderId})` : path;
            return { path, displayName, nodes };
        }).sort((a, b) => a.displayName.localeCompare(b.displayName));
    }, [groupedAndFilteredItems, viewMode, productNames]);

    const renderNode = (node: any, index: number) => {
        if (node.isGroup) {
            // RENDER GROUP (360 Images)
            const paths = node.items.map((i: any) => i.fullPath);
            const isAllSelected = paths.every((p: string) => selectedPaths.has(p));
            const numSelected = paths.filter((p: string) => selectedPaths.has(p)).length;

            return (
                <div key={node.id}
                    onClick={(e) => handleItemClick(e, index, true, paths, isAllSelected)}
                    className={`group relative bg-white border-2 rounded-xl overflow-hidden shadow-sm flex flex-col cursor-pointer transition ${isAllSelected ? 'border-blue-500 ring-4 ring-blue-500/20' : node.inUse ? 'border-emerald-200 hover:border-emerald-300' : 'border-red-200 hover:border-red-300'}`}
                >
                    <div className={`absolute top-2 left-2 z-10 w-3 h-3 rounded-full shadow-sm ring-2 ring-white ${node.inUse ? 'bg-emerald-500' : 'bg-red-500'}`} title={node.inUse ? 'En Uso' : 'Huérfana'}></div>

                    <div className="absolute top-2 right-2 z-10 text-white">
                        <input
                            type="checkbox"
                            checked={isAllSelected}
                            readOnly
                            className="w-5 h-5 rounded border-2 border-white text-blue-500 focus:ring-0 cursor-pointer drop-shadow-md"
                        />
                    </div>

                    <div className="aspect-square bg-slate-900 overflow-hidden relative">
                        {/* Stacked effect */}
                        <div className="absolute inset-2 bg-white/20 rounded shadow-lg transform rotate-[-4deg]"></div>
                        <div className="absolute inset-2 bg-white/40 rounded shadow-lg transform rotate-[4deg]"></div>
                        <div className="absolute inset-0 bg-white">
                            <img src={node.thumbnail} className="w-full h-full object-cover" loading="lazy" />
                        </div>

                        <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center p-2 text-center text-white backdrop-blur-[2px]">
                            <ImageIcon className="w-8 h-8 mb-2 opacity-80" />
                            <span className="font-black text-xl">{node.items.length}</span>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">Secuencia 360</span>
                        </div>

                        {numSelected > 0 && !isAllSelected && (
                            <div className="absolute bottom-2 left-2 right-2 text-center bg-blue-500/90 text-white text-[10px] font-bold rounded-full py-0.5">
                                {numSelected} / {paths.length}
                            </div>
                        )}
                    </div>

                    <div className="p-2 bg-slate-50 border-t border-slate-100">
                        <p className="text-[10px] text-gray-400 truncate w-full uppercase tracking-wider font-bold">Lote 360</p>
                        <p className={`text-xs font-bold truncate w-full mt-0.5 ${node.inUse ? 'text-emerald-700' : 'text-red-600'}`}>{node.id}</p>
                    </div>
                </div>
            );
        } else {
            // RENDER SINGLE ITEM
            const item = node.item;
            const isSelected = selectedPaths.has(item.fullPath);
            return (
                <div key={item.fullPath}
                    onClick={(e) => handleItemClick(e, index, false, [item.fullPath], isSelected)}
                    className={`group relative bg-white border-2 rounded-xl overflow-hidden shadow-sm flex flex-col cursor-pointer transition ${isSelected ? 'border-blue-500 ring-4 ring-blue-500/20' : item.inUse ? 'border-emerald-200 hover:border-emerald-300' : 'border-red-200 hover:border-red-300'}`}>

                    {/* Status Badge */}
                    <div className={`absolute top-2 left-2 z-10 w-3 h-3 rounded-full shadow-sm ring-2 ring-white ${item.inUse ? 'bg-emerald-500' : 'bg-red-500'}`} title={item.inUse ? 'En Uso' : 'Huérfana'}></div>

                    {/* Select Checkbox */}
                    <div className="absolute top-2 right-2 z-10 text-white">
                        <input
                            type="checkbox"
                            checked={isSelected}
                            readOnly
                            className="w-5 h-5 rounded border-2 border-white text-blue-500 focus:ring-0 cursor-pointer drop-shadow-md"
                        />
                    </div>

                    {/* Image/Video Preview */}
                    <div className="aspect-square bg-gray-100 overflow-hidden relative">
                        {item.type === 'video' ? (
                            <video src={item.url} className="w-full h-full object-cover" muted />
                        ) : (
                            <img src={item.url} className="w-full h-full object-cover" loading="lazy" />
                        )}

                        {/* Hover Actions */}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-sm">
                            <a href={item.url} target="_blank" rel="noreferrer" className="p-2 bg-white rounded-full hover:scale-110 transition" title="Ver archivo">
                                <ImageIcon className="w-4 h-4 text-gray-800" />
                            </a>
                            {!item.inUse && (
                                <button
                                    disabled={deletingPath === item.fullPath}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDelete(item);
                                    }}
                                    className="p-2 bg-red-500 text-white rounded-full hover:scale-110 transition disabled:opacity-50"
                                    title="Eliminar permanentemente"
                                >
                                    {deletingPath === item.fullPath ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                </button>
                            )}
                        </div>
                    </div>

                    {/* File Info */}
                    <div className="p-2">
                        <p className="text-[10px] text-gray-400 truncate w-full uppercase tracking-wider font-bold">{item.category}</p>
                        <p className={`text-xs font-bold truncate w-full mt-0.5 ${item.inUse ? 'text-emerald-700' : 'text-red-600'}`} title={item.name}>{item.name}</p>
                    </div>
                </div>
            );
        }
    };

    const progressPercentage = scanProgress.total > 0 ? Math.round((scanProgress.current / scanProgress.total) * 100) : 0;

    return (
        <div className="w-full">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-[#181113] flex items-center gap-3">
                        <ImageIcon className="text-[#9acbee] w-8 h-8" />
                        Gestor de Imágenes
                    </h1>
                    <p className="text-gray-500 mt-2">
                        Analiza el Storage y cruza datos con Firestore para encontrar imágenes huérfanas (basura).
                    </p>
                </div>
                <button
                    onClick={scanStorageAndFirestore}
                    disabled={loading}
                    className="bg-white border hover:bg-gray-50 text-[#181113] px-4 py-2 rounded-lg font-bold shadow-sm transition flex gap-2 items-center"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#9acbee]' : ''}`} />
                    {loading ? "Escaneando..." : "Escanear de Nuevo"}
                </button>
            </div>

            {loading && items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-gray-50 rounded-2xl border border-gray-100 border-dashed max-w-2xl mx-auto">
                    <Loader2 className="w-12 h-12 text-[#9acbee] animate-spin mb-6" />

                    <div className="w-full max-w-md px-6 flex flex-col items-center">
                        <div className="w-full bg-gray-200 rounded-full h-3 mb-4 overflow-hidden">
                            <div
                                className="bg-[#9acbee] h-3 rounded-full transition-all duration-300 ease-out"
                                style={{ width: `${progressPercentage}%` }}
                            ></div>
                        </div>

                        <div className="flex justify-between w-full text-sm font-bold text-gray-700 mb-2">
                            <span>{progressPercentage}%</span>
                            <span>{scanProgress.current} / {scanProgress.total || '?'} archivos</span>
                        </div>

                        <p className="text-gray-500 font-medium text-center line-clamp-1 h-6">
                            {scanProgress.scanningParams}
                        </p>

                        <div className="flex flex-wrap gap-2 justify-center mt-6 p-4 bg-white rounded-xl shadow-sm border border-gray-100 w-full max-w-2xl">
                            <p className="w-full text-center text-xs font-bold text-gray-400 mb-2 uppercase">Progreso por Carpeta</p>
                            {scanProgress.folders.map(f => (
                                <span key={f.name} className={`px-2 py-1 text-[10px] font-bold rounded-md flex items-center gap-1.5 transition ${f.status === 'done' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 shadow-sm' :
                                    f.status === 'scanning' ? 'bg-[#9acbee]/10 text-[#9acbee] border border-[#9acbee]/20 animate-pulse' :
                                        'bg-gray-50 text-gray-400 border border-transparent'
                                    }`}>
                                    {f.status === 'done' && <CheckCircle2 className="w-3 h-3" />}
                                    {f.status === 'scanning' && <Loader2 className="w-3 h-3 animate-spin" />}
                                    {f.name}
                                </span>
                            ))}
                        </div>

                        <p className="text-xs text-gray-400 mt-6 text-center">
                            Tomando lista de productos y cruzando información con Firebase Storage...<br />
                            Esto puede demorar unos minutos dependiendo del volumen de datos.
                        </p>
                    </div>
                </div>
            ) : (
                <>
                    {/* ESTADÍSTICAS */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-sm text-gray-500 font-bold uppercase tracking-wider">Total Archivos</p>
                                <p className="text-3xl font-bold text-[#181113]">{stats.total}</p>
                            </div>
                        </div>
                        <div className="bg-emerald-50 p-6 rounded-2xl border border-emerald-100 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-sm text-emerald-600 font-bold uppercase tracking-wider">Registradas (En Uso)</p>
                                <p className="text-3xl font-bold text-emerald-700">{stats.inUse}</p>
                            </div>
                            <CheckCircle2 className="w-8 h-8 text-emerald-400 opacity-50" />
                        </div>
                        <div className="bg-red-50 p-6 rounded-2xl border border-red-100 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-sm text-red-600 font-bold uppercase tracking-wider">Huérfanas (Basura)</p>
                                <p className="text-3xl font-bold text-red-700">{stats.orphaned}</p>
                            </div>
                            <AlertCircle className="w-8 h-8 text-red-400 opacity-50" />
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between gap-4 mb-6">
                        <div className="flex flex-wrap gap-4">
                            <div className="flex items-center gap-2 bg-gray-100 p-1 w-fit rounded-lg flex-wrap">
                                <button onClick={() => setFilter('orphaned')} className={`px-4 py-2 rounded-md font-bold text-sm transition ${filter === 'orphaned' ? 'bg-white shadow-sm text-red-600' : 'text-gray-500'}`}>Huérfanas ({stats.orphaned})</button>
                                <button onClick={() => setFilter('inUse')} className={`px-4 py-2 rounded-md font-bold text-sm transition ${filter === 'inUse' ? 'bg-white shadow-sm text-emerald-600' : 'text-gray-500'}`}>En Uso ({stats.inUse})</button>
                                <button onClick={() => setFilter('all')} className={`px-4 py-2 rounded-md font-bold text-sm transition ${filter === 'all' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500'}`}>Todas ({stats.total})</button>
                            </div>

                            <div className="flex items-center gap-2 bg-white border border-gray-200 p-1 w-fit rounded-lg shadow-sm">
                                <button onClick={() => setViewMode('grid')} className={`p-2 rounded-md transition flex items-center gap-2 ${viewMode === 'grid' ? 'bg-[#181113] text-white' : 'text-gray-400 hover:text-gray-600'}`} title="Vista de Cuadrícula">
                                    <Grid className="w-4 h-4" />
                                </button>
                                <button onClick={() => setViewMode('folders')} className={`p-2 rounded-md transition flex items-center gap-2 ${viewMode === 'folders' ? 'bg-[#181113] text-white' : 'text-gray-400 hover:text-gray-600'}`} title="Vista por Carpetas">
                                    <Folder className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 bg-indigo-50/50 border border-indigo-100 p-1 w-fit rounded-lg flex-wrap">
                            <button onClick={() => setCategoryFilter('all')} className={`px-4 py-2 rounded-md font-bold text-sm transition ${categoryFilter === 'all' ? 'bg-white shadow-sm text-indigo-700' : 'text-indigo-400'}`}>General</button>
                            {availableCategories.map(cat => (
                                <button key={cat} onClick={() => setCategoryFilter(cat)} className={`px-4 py-2 rounded-md font-bold text-sm transition capitalize ${categoryFilter === cat ? 'bg-white shadow-sm text-indigo-700' : 'text-indigo-400'}`}>{cat}</button>
                            ))}
                        </div>
                    </div>

                    {/* ACCIONES MÚLTIPLES Y PROGRESO DE BORRADO */}
                    <div className="mb-6 min-h-[3rem]">
                        {isDeletingMultiple && deleteProgress ? (
                            <div className="flex flex-col gap-2 bg-red-50 p-4 rounded-xl border border-red-200 animate-in fade-in zoom-in-95 w-full max-w-xl">
                                <div className="flex justify-between items-center text-red-800 font-bold text-sm">
                                    <span className="flex items-center gap-2">
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Borrando archivos...
                                    </span>
                                    <span>{deleteProgress.current} / {deleteProgress.total}</span>
                                </div>
                                <div className="w-full bg-red-200/50 rounded-full h-2 overflow-hidden">
                                    <div
                                        className="bg-red-500 h-2 rounded-full transition-all duration-300 ease-out"
                                        style={{ width: `${Math.round((deleteProgress.current / deleteProgress.total) * 100)}%` }}
                                    ></div>
                                </div>
                            </div>
                        ) : selectedPaths.size > 0 ? (
                            <div className="flex items-center gap-4 bg-red-50 px-4 py-2 rounded-lg border border-red-200 animate-in fade-in zoom-in-95 w-fit">
                                <span className="text-red-800 font-bold text-sm">{selectedPaths.size} seleccionados</span>
                                <button
                                    onClick={handleDeleteSelected}
                                    disabled={isDeletingMultiple}
                                    className="bg-red-500 text-white px-4 py-1.5 rounded-lg text-sm font-bold shadow-sm hover:bg-red-600 transition disabled:opacity-50 shrink-0"
                                >
                                    Borrar Selección
                                </button>
                            </div>
                        ) : null}
                    </div>

                    {/* GRID DE RESULTADOS */}
                    {viewMode === 'grid' ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4 select-none">
                            {groupedAndFilteredItems.map((node, index) => renderNode(node, index))}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-8 w-full select-none">
                            {groupedByFolder.map(({ path, displayName, nodes }) => (
                                <div key={path} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                    <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2 mb-4 border-b pb-2">
                                        <Folder className="w-5 h-5 text-[#9acbee]" />
                                        <span className="truncate" title={`/${path}`}>{displayName}</span>
                                        <span className="text-sm font-normal text-gray-400 ml-2 shrink-0">({nodes.length} elementos)</span>
                                    </h3>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
                                        {nodes.map((node: any) => renderNode(node, node.originalIndex))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {!loading && groupedAndFilteredItems.length === 0 && (
                        <div className="text-center py-20 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                            <ImageIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                            <p className="text-gray-500 font-bold">No hay imágenes en esta categoría o filtro.</p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
