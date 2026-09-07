// src/features/admin/DescuentosPage.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    setDoc,
    getDocs,
    updateDoc,
    Timestamp,
    query,
    orderBy,
    where
} from "firebase/firestore";
import { db } from "@/firebase/firebase";
import {
    Tag, Gift, ShoppingBag, Clock, Trash2, Percent, Search, Save,
    CalendarHeart, Mail, ToggleLeft, ToggleRight, User, CheckCircle2, XCircle
} from "lucide-react";

// ---------- Tipos ----------
type Coupon = {
    id: string;
    code: string;
    percent: number;
    freeShipping?: boolean;
    createdAt: Timestamp;
    ttlDays?: number;
    expiresAt?: Timestamp;
    appliesTo?: "all" | "selected";
    productIds?: string[];
    maxUses?: number;
    usedCount?: number;
    description?: string;
    ownerId?: string; // 👈 ID del usuario dueño
};

type Product = {
    id: string;
    nombre: string;
    precio: number;
    activo?: boolean;
    imagen?: string;
    discountActive?: boolean;
    promoPrice?: number;
    discountPercent?: number;
};

type BirthdayConfig = {
    enabled: boolean;
    discountPercent: number;
    validDays: number;
    emailSubject: string;
    emailBody: string;
};

// Mapa simple de usuarios para mostrar nombres
type UserMap = Record<string, { name: string; email: string }>;

// ---------- Utils ----------
function isExpired(c: Coupon, now = new Date()) {
    if (!c.expiresAt) return false;
    return c.expiresAt.toDate().getTime() <= now.getTime();
}
function hasValidPromo(p: Product) {
    return typeof p.promoPrice === "number" && p.promoPrice > 0 && p.promoPrice < p.precio;
}
function splitRemaining(ms: number) {
    const clamped = Math.max(0, ms);
    const days = Math.floor(clamped / (1000 * 60 * 60 * 24));
    const hours = Math.floor((clamped % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return { days, hours };
}

export default function DescuentosPage() {
    const [tab, setTab] = useState<"cupones" | "productos" | "cumpleanos">("cupones");
    const [nowTs, setNowTs] = useState(() => Date.now());

    useEffect(() => {
        const id = setInterval(() => setNowTs(Date.now()), 60000);
        return () => clearInterval(id);
    }, []);

    // ================= DATA LOADING =================

    // --- Productos ---
    const [products, setProducts] = useState<Product[]>([]);
    const [loadingProducts, setLoadingProducts] = useState(true);
    const [savingProductId, setSavingProductId] = useState<string | null>(null);

    useEffect(() => {
        (async () => {
            setLoadingProducts(true);
            const snap = await getDocs(collection(db, "productos"));
            const list: Product[] = snap.docs.map((d) => {
                const data = d.data() as any;
                return {
                    id: d.id,
                    nombre: data.nombre ?? "Producto",
                    precio: Number(data.precio ?? 0),
                    activo: data.activo ?? true,
                    imagen: data.imagen || (Array.isArray(data.imagenes) && data.imagenes.length > 0 ? data.imagenes[0] : null) || (Array.isArray(data.imagenes360) && data.imagenes360.length > 0 ? data.imagenes360[0] : null),
                    discountActive: data.discountActive ?? false,
                    promoPrice: data.promoPrice,
                    discountPercent: data.discountPercent ?? 0,
                };
            });
            setProducts(list.sort((a, b) => a.nombre.localeCompare(b.nombre)));
            setLoadingProducts(false);
        })();
    }, []);

    // --- Cupones Generales ---
    const [coupons, setCoupons] = useState<Coupon[]>([]);
    const [loadingCoupons, setLoadingCoupons] = useState(true);
    const [savingCoupon, setSavingCoupon] = useState(false);

    // Formulario Cupón
    const [cCode, setCCode] = useState("");
    const [cPercent, setCPercent] = useState<string>("");
    const [cTtl, setCTtl] = useState<string>("");
    const [cFreeShip, setCFreeShip] = useState<boolean>(false);
    const [scope, setScope] = useState<"all" | "selected">("all");
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [search, setSearch] = useState("");

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return products;
        return products.filter((p) => p.nombre.toLowerCase().includes(q));
    }, [products, search]);

    useEffect(() => {
        (async () => {
            setLoadingCoupons(true);
            const q = query(collection(db, "cupones"), orderBy("createdAt", "desc"));
            const snap = await getDocs(q);
            const list: Coupon[] = [];
            const now = new Date();

            const batchPromises = snap.docs.map(async (d) => {
                const data = d.data() as any;
                if (data.code?.startsWith("HBD-")) return; // Separamos los de cumple

                const c: Coupon = {
                    id: d.id,
                    code: data.code,
                    percent: Number(data.percent ?? 0),
                    freeShipping: !!data.freeShipping,
                    createdAt: data.createdAt,
                    ttlDays: data.ttlDays,
                    expiresAt: data.expiresAt,
                    appliesTo: data.appliesTo ?? "all",
                    productIds: data.productIds ?? [],
                };
                if (isExpired(c, now)) {
                    await deleteDoc(doc(db, "cupones", c.id));
                } else {
                    list.push(c);
                }
            });

            await Promise.all(batchPromises);
            setCoupons(list);
            setLoadingCoupons(false);
        })();
    }, []);

    // --- Cumpleaños Config & Historial ---
    const [birthdayConfig, setBirthdayConfig] = useState<BirthdayConfig>({
        enabled: false, discountPercent: 15, validDays: 30,
        emailSubject: "¡Feliz Cumpleaños te desea Detalle Mexicano!",
        emailBody: "Queremos celebrar contigo. Aquí tienes un cupón especial para tu próxima compra."
    });
    const [loadingBirthday, setLoadingBirthday] = useState(true);
    const [savingBirthday, setSavingBirthday] = useState(false);
    const [birthdayCoupons, setBirthdayCoupons] = useState<Coupon[]>([]);
    const [userMap, setUserMap] = useState<UserMap>({}); // 👈 Mapa ID -> Nombre

    useEffect(() => {
        (async () => {
            try {
                // 1. Configuración
                const docRef = doc(db, "config", "birthday");
                const snap = await getDoc(docRef);
                if (snap.exists()) setBirthdayConfig(snap.data() as BirthdayConfig);

                // 2. Historial de Cupones HBD
                const hbdQuery = query(collection(db, "cupones"), orderBy("createdAt", "desc"));
                const hbdSnap = await getDocs(hbdQuery);

                const hbdList: Coupon[] = [];
                const ownerIdsToFetch = new Set<string>();

                hbdSnap.forEach(d => {
                    const data = d.data() as any;
                    if (data.code?.startsWith("HBD-")) {
                        hbdList.push({
                            id: d.id,
                            code: data.code,
                            percent: data.percent,
                            createdAt: data.createdAt,
                            expiresAt: data.expiresAt,
                            usedCount: data.usedCount || 0,
                            maxUses: data.maxUses || 1,
                            description: data.description,
                            ownerId: data.ownerId // Guardamos el ID
                        });
                        if (data.ownerId) ownerIdsToFetch.add(data.ownerId);
                    }
                });
                setBirthdayCoupons(hbdList);

                // 3. Resolver Nombres de Usuarios (Batch eficiente)
                if (ownerIdsToFetch.size > 0) {
                    // Firestore 'in' query soporta max 10, así que traemos todos los users (optimización simple)
                    // O mejor, si son pocos, los traemos uno por uno en paralelo.
                    // Para producción masiva, mejor guardar el nombre en el cupón.
                    // Aquí usaremos una estrategia híbrida: traer colección users básica.
                    const usersSnap = await getDocs(collection(db, "users"));
                    const map: UserMap = {};
                    usersSnap.forEach(u => {
                        const d = u.data();
                        map[u.id] = {
                            name: d.displayName || d.name || d.nombre || "Usuario",
                            email: d.email || "Sin email"
                        };
                    });
                    setUserMap(map);
                }

            } catch (e) {
                console.error("Error loading birthday data", e);
            } finally {
                setLoadingBirthday(false);
            }
        })();
    }, []);

    // ================= ACTIONS =================

    const addCoupon = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = cCode.trim().toUpperCase();
        const percentVal = parseInt(cPercent || "0", 10);
        if (!code || (percentVal <= 0 && !cFreeShip)) {
            alert("Ingresa un código y al menos un % de descuento o marca Envío Gratis.");
            return;
        }
        if (scope === "selected" && selectedIds.length === 0) {
            alert("Debes seleccionar al menos un producto cuando el cupón es para productos específicos.");
            return;
        }

        setSavingCoupon(true);
        try {
            const createdAt = Timestamp.now();
            const payload: any = {
                code, percent: percentVal, freeShipping: cFreeShip, createdAt, appliesTo: scope, productIds: scope === "selected" ? selectedIds : []
            };
            const ttl = parseInt(cTtl, 10);
            if (ttl > 0) {
                payload.ttlDays = ttl;
                payload.expiresAt = Timestamp.fromMillis(createdAt.toMillis() + ttl * 86400000);
            }
            const ref = await addDoc(collection(db, "cupones"), payload);
            setCoupons(prev => [{ id: ref.id, ...payload }, ...prev]);
            setCCode(""); setCPercent(""); setCTtl(""); setCFreeShip(false); setSelectedIds([]); setScope("all"); setSearch("");
        } catch (e) { alert("Error al guardar el cupón"); } finally { setSavingCoupon(false); }
    };

    const removeCoupon = async (id: string, isBirthday = false) => {
        if (!confirm("¿Eliminar cupón?")) return;
        await deleteDoc(doc(db, "cupones", id));
        if (isBirthday) {
            setBirthdayCoupons(prev => prev.filter(c => c.id !== id));
        } else {
            setCoupons(prev => prev.filter(c => c.id !== id));
        }
    };

    const [promoDrafts, setPromoDrafts] = useState<Record<string, string>>({});
    const handleApplyPromo = async (p: Product) => {
        const raw = promoDrafts[p.id];
        const val = parseFloat(raw || "0");
        setSavingProductId(p.id);
        try {
            const isInvalid = !raw || isNaN(val) || val <= 0 || val >= p.precio;
            const payload = isInvalid ?
                { discountActive: false, promoPrice: null, discountPercent: 0, discountUpdatedAt: Timestamp.now() } :
                { discountActive: true, promoPrice: val, discountPercent: Math.round((1 - val / p.precio) * 100), discountUpdatedAt: Timestamp.now() };

            await updateDoc(doc(db, "productos", p.id), payload);
            setProducts(prev => prev.map(x => x.id === p.id ? { ...x, ...payload, promoPrice: isInvalid ? undefined : val } : x));
        } finally { setSavingProductId(null); }
    };

    const saveBirthdayConfig = async () => {
        setSavingBirthday(true);
        try {
            await setDoc(doc(db, "config", "birthday"), birthdayConfig);
            alert("Configuración guardada.");
        } catch (e) { alert("Error al guardar."); } finally { setSavingBirthday(false); }
    };

    // ================= UI RENDER =================

    return (
        <div className="bg-[#f8faff] min-h-screen p-4 md:p-8 font-sans text-[#181113]">
            <div className="mb-8">
                <h1 className="text-3xl font-bold flex items-center gap-3 text-[#181113]">
                    <div className="bg-[#9acbee] p-2 rounded-xl text-white shadow-sm shadow-blue-100"><Percent size={24} /></div>
                    Estrategia de Precios
                </h1>
                <p className="text-gray-500 mt-2 ml-1">Gestiona cupones generales, ofertas por producto y fidelización de clientes.</p>
            </div>

            <div className="flex flex-wrap gap-2 mb-8 border-b border-gray-200">
                <button onClick={() => setTab("cupones")} className={`pb-3 px-4 text-sm font-bold transition-all flex items-center gap-2 border-b-2 ${tab === "cupones" ? "border-[#9acbee] text-[#9acbee]" : "border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-200"}`}>
                    <Tag size={18} /> Cupones Generales
                </button>
                <button onClick={() => setTab("productos")} className={`pb-3 px-4 text-sm font-bold transition-all flex items-center gap-2 border-b-2 ${tab === "productos" ? "border-[#9acbee] text-[#9acbee]" : "border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-200"}`}>
                    <ShoppingBag size={18} /> Ofertas por Producto
                </button>
                <button onClick={() => setTab("cumpleanos")} className={`pb-3 px-4 text-sm font-bold transition-all flex items-center gap-2 border-b-2 ${tab === "cumpleanos" ? "border-[#9acbee] text-[#9acbee]" : "border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-200"}`}>
                    <CalendarHeart size={18} /> Automatización Cumpleaños
                </button>
            </div>

            {/* ========== TAB: CUPONES ========== */}
            {tab === "cupones" && (
                <div className="grid lg:grid-cols-12 gap-8 animate-in fade-in">
                    <div className="lg:col-span-5 space-y-6">
                        <div className="bg-white p-6 rounded-[24px] shadow-sm border border-gray-100 sticky top-4">
                            <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-[#181113]"><Gift size={20} className="text-[#9acbee]" /> Crear Nuevo Cupón</h3>
                            <form onSubmit={addCoupon} className="space-y-4">
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase">Código</label>
                                    <input value={cCode} onChange={e => setCCode(e.target.value.toUpperCase())} placeholder="EJ: VERANO2026" className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#9acbee] outline-none font-mono uppercase tracking-wider text-[#181113]" />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-bold text-gray-400 uppercase">% Descuento</label>
                                        <input type="number" min="0" max="100" value={cPercent} onChange={e => setCPercent(e.target.value)} className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#9acbee] outline-none" placeholder="0" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-gray-400 uppercase">Vigencia (Días)</label>
                                        <input type="number" min="1" value={cTtl} onChange={e => setCTtl(e.target.value)} className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#9acbee] outline-none" placeholder="∞ (Sin expiración)" />
                                    </div>
                                </div>

                                <label className="flex items-center gap-3 p-3 bg-blue-50/30 rounded-xl cursor-pointer border border-blue-100 hover:bg-blue-50/60 transition">
                                    <input type="checkbox" checked={cFreeShip} onChange={e => setCFreeShip(e.target.checked)} className="w-5 h-5 text-[#9acbee] rounded focus:ring-[#9acbee]" />
                                    <span className="text-sm font-bold text-[#181113]">Incluir Envío Gratis</span>
                                </label>

                                {/* Selector de Alcance */}
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase block mb-2">Alcance del Cupón</label>
                                    <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
                                        <button
                                            type="button"
                                            onClick={() => { setScope("all"); setSelectedIds([]); }}
                                            className={`py-2 px-3 text-xs font-bold rounded-lg transition ${scope === "all" ? "bg-white text-[#181113] shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                                        >
                                            🌐 Todo el catálogo
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setScope("selected")}
                                            className={`py-2 px-3 text-xs font-bold rounded-lg transition ${scope === "selected" ? "bg-[#9acbee] text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                                        >
                                            🎯 Productos específicos
                                        </button>
                                    </div>
                                </div>

                                {/* Selección Multiproducto cuando scope === 'selected' */}
                                {scope === "selected" && (
                                    <div className="space-y-3 p-4 bg-gray-50 rounded-2xl border border-gray-200 animate-in fade-in">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-gray-600">
                                                Seleccionados: <strong className="text-[#9acbee]">{selectedIds.length}</strong>
                                            </span>
                                            {selectedIds.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedIds([])}
                                                    className="text-xs text-red-500 hover:underline font-medium"
                                                >
                                                    Deseleccionar todos
                                                </button>
                                            )}
                                        </div>

                                        <div className="relative">
                                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type="text"
                                                value={search}
                                                onChange={e => setSearch(e.target.value)}
                                                placeholder="Buscar producto para cupón..."
                                                className="w-full pl-8 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-[#9acbee] outline-none"
                                            />
                                        </div>

                                        <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 divide-y divide-gray-100">
                                            {filteredProducts.length === 0 ? (
                                                <p className="text-xs text-gray-400 text-center py-4">No se encontraron productos.</p>
                                            ) : (
                                                filteredProducts.map(p => {
                                                    const isSelected = selectedIds.includes(p.id);
                                                    return (
                                                        <div
                                                            key={p.id}
                                                            onClick={() => {
                                                                setSelectedIds(prev =>
                                                                    isSelected ? prev.filter(id => id !== p.id) : [...prev, p.id]
                                                                );
                                                            }}
                                                            className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition select-none ${isSelected ? "bg-blue-50 border border-blue-200" : "hover:bg-gray-100 border border-transparent"}`}
                                                        >
                                                            <div className={`w-4 h-4 rounded border flex items-center justify-center transition shrink-0 ${isSelected ? "bg-[#9acbee] border-[#9acbee] text-white" : "border-gray-300 bg-white"}`}>
                                                                {isSelected && <CheckCircle2 size={12} className="text-white" />}
                                                            </div>
                                                            <div className="w-8 h-8 rounded bg-gray-100 overflow-hidden shrink-0">
                                                                {p.imagen ? <img src={p.imagen} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-gray-200" />}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <p className="text-xs font-bold text-[#181113] truncate">{p.nombre}</p>
                                                                <p className="text-[10px] text-gray-400">${p.precio}</p>
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>
                                )}

                                <button disabled={savingCoupon} className="w-full py-3 bg-[#9acbee] text-white font-bold rounded-xl hover:bg-[#8bbad9] transition shadow-lg shadow-blue-100 disabled:opacity-50">{savingCoupon ? "Guardando..." : "Crear Cupón"}</button>
                            </form>
                        </div>
                    </div>
                    <div className="lg:col-span-7">
                        <div className="grid sm:grid-cols-2 gap-4">
                            {coupons.map(c => {
                                const { days, hours } = c.expiresAt ? splitRemaining(c.expiresAt.toMillis() - nowTs) : { days: 0, hours: 0 };
                                const assignedProducts = c.productIds?.map(id => products.find(p => p.id === id)).filter(Boolean) || [];

                                return (
                                    <div key={c.id} className="bg-white p-5 rounded-[20px] shadow-sm border border-gray-100 relative group overflow-hidden hover:shadow-md transition flex flex-col justify-between">
                                        <div>
                                            <div className="absolute top-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition"><button onClick={() => removeCoupon(c.id)} className="text-red-400 hover:text-red-600 bg-red-50 p-2 rounded-full"><Trash2 size={16} /></button></div>
                                            <div className="flex justify-between items-start mb-2"><div className="bg-blue-50 text-[#9acbee] font-mono font-bold px-3 py-1 rounded-lg border border-blue-100 text-sm tracking-wide">{c.code}</div></div>
                                            <div className="space-y-1">
                                                <div className="text-2xl font-black text-[#181113]">
                                                    {c.percent > 0 ? `${c.percent}% OFF` : ""}
                                                    {c.percent > 0 && c.freeShipping && " + "}
                                                    {c.percent === 0 && c.freeShipping ? "Envío Gratis" : (c.freeShipping ? "Envío Gratis" : "")}
                                                </div>
                                                <p className="text-xs text-gray-500">
                                                    Aplica a: <span className="font-bold text-gray-700">{c.appliesTo === 'all' || !c.productIds?.length ? 'Todo el catálogo' : `${c.productIds.length} producto(s)`}</span>
                                                </p>

                                                {c.appliesTo === 'selected' && assignedProducts.length > 0 && (
                                                    <div className="mt-2 pt-2 border-t border-gray-50 space-y-1">
                                                        <p className="text-[10px] uppercase tracking-wider font-bold text-gray-400">Productos incluidos:</p>
                                                        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                                                            {assignedProducts.map(p => (
                                                                <span key={p!.id} className="inline-flex items-center gap-1 text-[11px] bg-blue-50 text-blue-800 px-2 py-0.5 rounded-md font-medium border border-blue-100">
                                                                    {p!.nombre}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-400"><Clock size={14} />{c.expiresAt ? <span>Expira en: <strong className="text-gray-600">{days}d {hours}h</strong></span> : <span className="text-emerald-600 font-medium">Vigencia indefinida</span>}</div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* ========== TAB: PRODUCTOS ========== */}
            {tab === "productos" && (
                <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 overflow-hidden animate-in fade-in">
                    {/* ... (Contenido igual al anterior) ... */}
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50"><h3 className="font-bold text-lg text-[#181113]">Ofertas Individuales</h3><div className="relative w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} /><input className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#9acbee] outline-none transition" placeholder="Buscar producto..." onChange={(e) => setSearch(e.target.value)} /></div></div>
                    <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-100"><tr><th className="p-4 pl-6">Producto</th><th className="p-4">Precio Base</th><th className="p-4">Precio Oferta</th><th className="p-4">Descuento</th><th className="p-4 pr-6 text-right">Acción</th></tr></thead><tbody className="divide-y divide-gray-50">{filteredProducts.map(p => (<tr key={p.id} className="hover:bg-gray-50/50 transition"><td className="p-4 pl-6"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-gray-100 overflow-hidden shrink-0">{p.imagen && <img src={p.imagen} className="w-full h-full object-cover" />}</div><div><p className="font-bold text-[#181113] line-clamp-1">{p.nombre}</p><span className={`text-[10px] px-1.5 py-0.5 rounded ${p.activo ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{p.activo ? 'Activo' : 'Oculto'}</span></div></div></td><td className="p-4 text-gray-500 font-medium">${p.precio}</td><td className="p-4"><div className="relative max-w-[120px]"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">$</span><input type="number" className={`w-full pl-6 pr-3 py-2 border rounded-xl text-sm font-bold focus:ring-2 outline-none transition ${hasValidPromo(p) ? 'border-emerald-200 bg-emerald-50 text-emerald-700 focus:ring-emerald-500' : 'border-gray-200 bg-white focus:ring-[#9acbee]'}`} placeholder="0.00" value={promoDrafts[p.id] !== undefined ? promoDrafts[p.id] : (p.promoPrice || "")} onChange={(e) => setPromoDrafts(s => ({ ...s, [p.id]: e.target.value }))} /></div></td><td className="p-4">{hasValidPromo(p) ? <span className="bg-red-100 text-red-700 px-2 py-1 rounded-lg text-xs font-bold">-{p.discountPercent}%</span> : <span className="text-gray-300">-</span>}</td><td className="p-4 pr-6 text-right"><button disabled={savingProductId === p.id} onClick={() => handleApplyPromo(p)} className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm ${savingProductId === p.id ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'} ${hasValidPromo(p) && !promoDrafts[p.id] ? 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50' : 'bg-[#9acbee] text-white hover:bg-[#8bbad9]'}`}>{savingProductId === p.id ? '...' : (hasValidPromo(p) && (!promoDrafts[p.id] || promoDrafts[p.id] === String(p.promoPrice))) ? 'Actualizar' : 'Aplicar'}</button></td></tr>))}</tbody></table></div>
                </div>
            )}

            {/* ========== TAB: CUMPLEAÑOS ========== */}
            {tab === "cumpleanos" && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">

                    {/* 1. CONFIGURACIÓN */}
                    <div className="bg-white rounded-[32px] shadow-lg border border-gray-100 overflow-hidden relative">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-blue-50 to-transparent rounded-bl-full -z-0 pointer-events-none" />
                        <div className="p-8 md:p-10 relative z-10">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                                <div>
                                    <h2 className="text-2xl font-bold flex items-center gap-2 text-[#181113]"><Gift className="text-[#9acbee]" /> Automatización de Cumpleaños</h2>
                                    <p className="text-gray-500 mt-2 max-w-lg">Fideliza a tus clientes enviándoles automáticamente un cupón único el día de su cumpleaños.</p>
                                </div>
                                <button onClick={() => setBirthdayConfig(prev => ({ ...prev, enabled: !prev.enabled }))} className={`flex items-center gap-3 px-5 py-3 rounded-2xl border transition-all shadow-sm ${birthdayConfig.enabled ? 'bg-[#9acbee] text-white border-[#9acbee]' : 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50'}`}>
                                    {birthdayConfig.enabled ? <ToggleRight size={28} className="text-white" /> : <ToggleLeft size={28} />}
                                    <span className="font-bold text-sm">{birthdayConfig.enabled ? "Sistema Activo" : "Sistema Pausado"}</span>
                                </button>
                            </div>

                            <div className={`grid md:grid-cols-2 gap-8 transition-all duration-300 ${birthdayConfig.enabled ? 'opacity-100' : 'opacity-50 grayscale pointer-events-none'}`}>
                                {/* Tarjeta Reglas */}
                                <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 space-y-5">
                                    <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm uppercase tracking-wide"><Tag size={16} className="text-[#9acbee]" /> Reglas del Cupón</h3>
                                    <div><label className="block text-xs font-bold text-gray-500 mb-1">Descuento (%)</label><div className="relative"><input type="number" min="5" max="100" value={birthdayConfig.discountPercent} onChange={e => setBirthdayConfig(s => ({ ...s, discountPercent: parseInt(e.target.value) }))} className="w-full p-3 pl-10 bg-white border border-gray-200 rounded-xl font-bold text-lg focus:ring-2 focus:ring-[#9acbee] outline-none" /><Percent className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} /></div></div>
                                    <div><label className="block text-xs font-bold text-gray-500 mb-1">Vigencia (Días)</label><div className="relative"><input type="number" min="1" value={birthdayConfig.validDays} onChange={e => setBirthdayConfig(s => ({ ...s, validDays: parseInt(e.target.value) }))} className="w-full p-3 pl-10 bg-white border border-gray-200 rounded-xl font-bold text-lg focus:ring-2 focus:ring-[#9acbee] outline-none" /><Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} /></div></div>
                                </div>
                                {/* Tarjeta Correo */}
                                <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 space-y-5">
                                    <h3 className="font-bold text-[#181113] flex items-center gap-2 text-sm uppercase tracking-wide"><Mail size={16} className="text-[#9acbee]" /> Plantilla del Correo</h3>
                                    <div><label className="block text-xs font-bold text-gray-500 mb-1">Asunto</label><input value={birthdayConfig.emailSubject} onChange={e => setBirthdayConfig(s => ({ ...s, emailSubject: e.target.value }))} className="w-full p-3 bg-white border border-blue-100 rounded-xl text-sm focus:ring-2 focus:ring-[#9acbee] outline-none" /></div>
                                    <div><label className="block text-xs font-bold text-gray-500 mb-1">Mensaje</label><textarea value={birthdayConfig.emailBody} onChange={e => setBirthdayConfig(s => ({ ...s, emailBody: e.target.value }))} rows={4} className="w-full p-3 bg-white border border-blue-100 rounded-xl text-sm focus:ring-2 focus:ring-[#9acbee] outline-none resize-none" /></div>
                                </div>
                            </div>
                            <div className="mt-8 pt-6 border-t border-gray-100 flex justify-end">
                                <button onClick={saveBirthdayConfig} disabled={savingBirthday} className="flex items-center gap-2 px-8 py-4 bg-[#9acbee] text-white font-bold rounded-xl hover:bg-[#8bbad9] transition shadow-lg shadow-blue-100 disabled:opacity-70">
                                    {savingBirthday ? <div className="animate-spin w-5 h-5 border-2 border-white/30 border-t-white rounded-full" /> : <Save size={20} />} Guardar Configuración
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* 2. HISTORIAL DE REGALOS (CON USUARIO) */}
                    <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                            <h3 className="font-bold text-lg text-[#181113] flex items-center gap-2">
                                <User size={18} className="text-[#9acbee]" /> Historial de Regalos Enviados
                            </h3>
                            <span className="text-xs text-gray-500 bg-white px-3 py-1 rounded-full border border-gray-200">
                                Total: {birthdayCoupons.length}
                            </span>
                        </div>

                        {birthdayCoupons.length === 0 ? (
                            <div className="p-12 text-center text-gray-400">
                                <Gift size={48} className="mx-auto mb-3 opacity-20" />
                                <p>Aún no se han enviado regalos de cumpleaños.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-100">
                                        <tr>
                                            <th className="p-4 pl-6">Cupón</th>
                                            <th className="p-4">Usuario</th> {/* 👈 NUEVA COLUMNA */}
                                            <th className="p-4">Generado</th>
                                            <th className="p-4">Descuento</th>
                                            <th className="p-4">Estado</th>
                                            <th className="p-4 pr-6 text-right">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {birthdayCoupons.map((c) => {
                                            const isUsed = (c.usedCount || 0) >= (c.maxUses || 1);
                                            const owner = c.ownerId && userMap[c.ownerId]; // Buscamos en el mapa

                                            return (
                                                <tr key={c.id} className="hover:bg-gray-50/50 transition">
                                                    <td className="p-4 pl-6">
                                                        <div className="font-mono font-bold text-[#181113]">{c.code}</div>
                                                    </td>

                                                    {/* COLUMNA DE USUARIO */}
                                                    <td className="p-4">
                                                        {owner ? (
                                                            <div>
                                                                <div className="font-bold text-[#181113] text-sm">{owner.name}</div>
                                                                <div className="text-xs text-gray-400">{owner.email}</div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-gray-400 italic text-xs">Desconocido ({c.ownerId?.slice(0, 6)}...)</span>
                                                        )}
                                                    </td>

                                                    <td className="p-4 text-gray-500">
                                                        {c.createdAt?.toDate().toLocaleDateString("es-MX")}
                                                    </td>
                                                    <td className="p-4 font-bold text-[#9acbee]">
                                                        {c.percent}% OFF
                                                    </td>
                                                    <td className="p-4">
                                                        {isUsed ? (
                                                            <span className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg text-xs font-bold w-fit">
                                                                <CheckCircle2 size={12} /> Usado
                                                            </span>
                                                        ) : (
                                                            <span className="flex items-center gap-1 text-amber-600 bg-amber-50 px-2 py-1 rounded-lg text-xs font-bold w-fit">
                                                                <Clock size={12} /> Pendiente
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-4 pr-6 text-right">
                                                        <button onClick={() => removeCoupon(c.id, true)} className="text-gray-300 hover:text-red-500 transition">
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}