// src/features/checkout/CheckoutPage.tsx
import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getDocs,
  collection,
  addDoc,
  getDoc,
  query,
  where,
  doc,
  runTransaction,
  collectionGroup,
  setDoc,
} from "firebase/firestore";
import { db } from "@/firebase/firebase";
import DedicatoriaModal from "@/components/DedicatoriaModal";
import dedicatoriaTpl from "@/assets/dedicatoria.png";
import SuccessModal from "@/components/SuccessModal";
import { useCart } from "@/features/cart/CartContext";
import { useAuth } from "@/context/AuthContext";

// Componentes Hijos
import UpsellCarousel from "@/components/UpsellCarousel";
import PaymentSection, { type PaymentTotals } from "./PaymentSection";

// Iconos
import { Tag, FileText, CheckCircle2, Truck, MapPin, AlertCircle, Trash2, ChevronDown, Calendar, Clock, Smartphone } from "lucide-react";

// --- Utilerías y Tipos ---
type CartItem = {
  id: string;
  nombre: string;
  cantidad: number;
  precio: number;
  imagen?: string;
  imagenes?: string[];
  promoPrice?: number;
  isReward?: boolean;
};

type Coupon = {
  code: string;
  percent: number;
  freeShipping?: boolean;
  appliesTo?: "all" | "selected";
  productIds?: string[];
  // Agregamos tipos necesarios para validación
  maxUses?: number;
  usedCount?: number;
  expiresAt?: any; // Puede ser Timestamp o Date string
};

function clean<T>(obj: T): T {
  if (obj === null || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(clean) as any;
  const out: any = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = clean(v as any);
  }
  return out;
}

// --- LOGICA DE INVENTARIO ---
async function buildMaterialDeltas(items: { id: string; cantidad: number }[]) {
  const deltas = new Map<string, number>();
  for (const it of items) {
    const bomSnap = await getDocs(collection(db, `productos/${it.id}/bom`));
    if (bomSnap.empty) continue;
    bomSnap.forEach((r) => {
      const rx = r.data() as any;
      deltas.set(String(rx.materialId), (deltas.get(String(rx.materialId)) || 0) - (Number(rx.qty || 0) * Number(it.cantidad || 0)));
    });
  }
  return deltas;
}

async function adjustInventoryWithTransaction(items: { id: string; cantidad: number }[]) {
  // El backend se encarga de esto.
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { state } = useLocation() as any;
  const { clearCart, items: globalItems, removeItem, updateQuantity, addItem } = useCart();
  const { user } = useAuth();

  const initialItems: CartItem[] = Array.isArray(state?.items) && state.items.length > 0 ? state.items : globalItems;
  const [items, setItems] = useState<CartItem[]>(initialItems);
  const [upsellItems, setUpsellItems] = useState<any[]>([]);
  const [availableStock, setAvailableStock] = useState<Record<string, number>>({});

  const getSafeImage = (item: any) => {
    if (item.imagen) return item.imagen;
    if (item.imagenes && item.imagenes.length > 0) return item.imagenes[0];
    if (item.imagenes360 && item.imagenes360.length > 0) return item.imagenes360[0];
    return null;
  };

  const handleRemoveItem = (id: string) => { removeItem(id); setItems(prev => prev.filter(i => i.id !== id)); };
  const handleUpdateQty = (id: string, newQty: number) => { updateQuantity(id, newQty); setItems(prev => prev.map(i => i.id === id ? { ...i, cantidad: newQty } : i)); };

  const addUpsellToCart = (item: any) => {
    const newItem = { id: item.id, nombre: item.nombre, precio: item.precio, cantidad: 1, imagen: getSafeImage(item) };
    setItems(prev => {
      const exists = prev.find(p => p.id === item.id);
      if (exists) return prev.map(p => p.id === item.id ? { ...p, cantidad: p.cantidad + 1 } : p);
      return [...prev, newItem];
    });
    addItem(newItem);
  };

  useEffect(() => { if ((items.length === 0 && globalItems.length > 0) || (!state?.items && globalItems.length > 0)) setItems(globalItems); }, [globalItems, state]);

  useEffect(() => {
    const loadStock = async () => {
      if (items.length === 0) return;
      const stockMap: Record<string, number> = {};
      await Promise.all(items.map(async (i) => {
        const snap = await getDoc(doc(db, "productos", i.id));
        stockMap[i.id] = snap.exists() && snap.data().stock !== undefined ? (Number(snap.data().stock) || 0) : 999;
      }));
      setAvailableStock(stockMap);
    };
    loadStock();
  }, [items]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    (async () => {
      try {
        const q = query(collection(db, "productos"), where("upsell", "==", true));
        const snap = await getDocs(q);
        setUpsellItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(() => Math.random() - 0.5));
      } catch { }
    })();
  }, []);

  const address = state?.address ?? { full: "", name: "", phone: "", references: "" };
  const sender = state?.sender ?? { name: "", phone: "" };
  const deliveryDate = state?.deliveryDate || "";
  const timeSlot = state?.timeSlot || "";

  const displayDate = useMemo(() => {
    if (!deliveryDate) return "No seleccionada";
    const datePart = deliveryDate.includes('T') ? deliveryDate.split('T')[0] : deliveryDate;
    const [year, month, day] = datePart.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (isNaN(date.getTime())) return deliveryDate;
    return date.toLocaleDateString("es-MX", { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }, [deliveryDate]);

  const [allCoupons, setAllCoupons] = useState<Coupon[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  const hasDiscountedItems = useMemo(() => items.some(i => i.promoPrice != null && i.promoPrice < i.precio), [items]);

  useEffect(() => {
    if (hasDiscountedItems && appliedCoupon) {
      setAppliedCoupon(null);
      setCouponError("Se ha quitado el cupón porque no es acumulable con ofertas activas.");
    }
  }, [hasDiscountedItems, appliedCoupon]);

  // Validar si el cupón por producto sigue siendo válido en el carrito
  useEffect(() => {
    if (appliedCoupon && appliedCoupon.appliesTo === "selected" && Array.isArray(appliedCoupon.productIds) && appliedCoupon.productIds.length > 0) {
      const matchesCart = items.some(i => appliedCoupon.productIds!.includes(i.id));
      if (!matchesCart) {
        setAppliedCoupon(null);
        setCouponError("Se ha removido el cupón porque el producto elegible ya no se encuentra en el carrito.");
      }
    }
  }, [items, appliedCoupon]);

  // Cargamos cupones
  useEffect(() => {
    getDocs(collection(db, "cupones")).then(snap => setAllCoupons(snap.docs.map(d => d.data() as Coupon)));
  }, []);

  const lineTotals = useMemo(() => {
    let baseSum = 0, discountedSum = 0;
    const perItem: Record<string, any> = {};
    items.forEach((i) => {
      const base = Number(i.promoPrice ?? i.precio ?? 0);
      const qty = Math.max(1, Number(i.cantidad || 0));

      let appliesToThisItem = true;
      if (appliedCoupon && appliedCoupon.appliesTo === "selected" && Array.isArray(appliedCoupon.productIds) && appliedCoupon.productIds.length > 0) {
        appliesToThisItem = appliedCoupon.productIds.includes(i.id);
      }

      const factor = (appliedCoupon && appliesToThisItem) ? Math.max(0, 1 - (appliedCoupon.percent || 0) / 100) : 1;
      const finalUnit = base * factor;
      baseSum += base * qty;
      discountedSum += finalUnit * qty;
      perItem[i.id] = { discountUnit: finalUnit };
    });
    return { baseSum, discountedSum, discountAmount: baseSum - discountedSum, perItem };
  }, [items, appliedCoupon]);

  const subtotal = lineTotals.discountedSum;
  const discountAmount = lineTotals.discountAmount;

  const [validZips, setValidZips] = useState<string[]>([]);
  const [zipsReady, setZipsReady] = useState(false);
  useEffect(() => { getDocs(collectionGroup(db, "codigos")).then(snap => { setValidZips(snap.docs.map(d => String(d.data().code))); setZipsReady(true); }); }, []);

  const isOutOfCoverage = useMemo(() => zipsReady && address.postalCode?.length === 5 && !validZips.includes(address.postalCode), [zipsReady, validZips, address]);

  const isFreeShippingApplied = useMemo(() => {
    if (!appliedCoupon?.freeShipping) return false;
    if (appliedCoupon.appliesTo === "selected" && Array.isArray(appliedCoupon.productIds) && appliedCoupon.productIds.length > 0) {
      return items.some(i => appliedCoupon.productIds!.includes(i.id));
    }
    return true;
  }, [appliedCoupon, items]);

  const shippingFinal = isFreeShippingApplied ? 0 : (isOutOfCoverage ? 250 : 150);
  const total = subtotal + shippingFinal;

  const applyCoupon = async () => {
    if (hasDiscountedItems) {
      setCouponError("Los cupones no son acumulables con productos en oferta.");
      setAppliedCoupon(null);
      return;
    }

    // 1. Buscamos en la lista local primero
    let found = allCoupons.find(c => c.code === couponCode.toUpperCase());

    // 2. Opcional: Para mayor seguridad, refrescamos el dato desde Firebase
    if (found) {
      try {
        const q = query(collection(db, "cupones"), where("code", "==", couponCode.toUpperCase()));
        const freshSnap = await getDocs(q);
        if (!freshSnap.empty) {
          found = freshSnap.docs[0].data() as Coupon;
        }
      } catch (e) { console.error("Error validando cupón fresco", e); }
    }

    if (!found) {
      setCouponError("Cupón inválido");
      setAppliedCoupon(null);
      return;
    }

    // 3. VALIDAR PRODUCTOS ELEGIBLES (si el cupón es específico para productos)
    if (found.appliesTo === "selected" && Array.isArray(found.productIds) && found.productIds.length > 0) {
      const matchesCart = items.some(i => found.productIds!.includes(i.id));
      if (!matchesCart) {
        setCouponError("Este cupón solo es válido para ciertos productos que no están en tu carrito.");
        setAppliedCoupon(null);
        return;
      }
    }

    // 4. VALIDAR LÍMITE DE USO
    const used = found.usedCount || 0;
    const isBirthday = found.code?.startsWith("HBD-");

    let limit = Infinity;
    if (typeof found.maxUses === 'number' && found.maxUses > 0) {
      limit = found.maxUses;
    } else if (isBirthday) {
      limit = 1;
    }

    if (used >= limit) {
      setCouponError("Este límite de uso del cupón se ha alcanzado.");
      setAppliedCoupon(null);
      return;
    }

    // 5. VALIDAR VIGENCIA
    if (found.expiresAt) {
      const expDate = found.expiresAt.toDate ? found.expiresAt.toDate() : new Date(found.expiresAt);
      if (new Date() > expDate) {
        setCouponError("Este cupón ha expirado.");
        setAppliedCoupon(null);
        return;
      }
    }

    setAppliedCoupon(found);
    setCouponError(null);
  };

  const [openDedicatoria, setOpenDedicatoria] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [paymentDone, setPaymentDone] = useState(false);
  const [stockOk, setStockOk] = useState(true);
  const [stockMsg, setStockMsg] = useState<string | null>(null);

  const checkInventory = async (): Promise<boolean> => {
    const results = await Promise.all(items.map(async (i) => {
      try {
        const docRef = doc(db, "productos", i.id);
        const snap = await getDoc(docRef);

        if (!snap.exists()) {
          console.warn(`Producto no encontrado en inventario: ${i.id}`);
          return { nombre: i.nombre, available: 0, requested: i.cantidad, ok: false };
        }

        const data = snap.data();
        const available = data.stock !== undefined ? Number(data.stock) : 999;
        return { nombre: i.nombre, available, requested: i.cantidad, ok: available >= i.cantidad };
      } catch (error) {
        console.error(`Error verificando inventario para ${i.id}:`, error);
        return { nombre: i.nombre, available: 0, requested: i.cantidad, ok: false };
      }
    }));

    const fails = results.filter(r => !r.ok);
    if (fails.length) {
      setStockMsg("Stock insuficiente o producto no disponible: " + fails.map(f => f.nombre).join(", "));
      setStockOk(false);
      return false;
    }
    setStockOk(true);
    setStockMsg(null);
    return true;
  };

  const handlePaymentInitiated = async (emailUsed: string, existingOrderId?: string): Promise<string> => {
    try {
      // 1. Si ya existe un ID, usamos esa referencia. Si no, creamos una nueva.
      const orderRef = existingOrderId ? doc(db, "pedidos", existingOrderId) : doc(collection(db, "pedidos"));
      const generatedId = orderRef.id;

      // Si es actualización, mantenemos el orderNumber original (primeros 6 del ID)
      const orderNumber = generatedId.slice(0, 6).toUpperCase();

      const payload = clean({
        items: items.map(i => ({ id: i.id, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio, imagen: getSafeImage(i), promoPrice: i.promoPrice })),
        subtotal, shipping: shippingFinal, discountAmount, total,
        couponCode: appliedCoupon ? appliedCoupon.code : null,
        deliveryDate, timeSlot,
        address, recipient: address.name, phone: address.phone, references: address.references,
        sender,
        buyerEmail: emailUsed, buyerId: user?.uid || null,
        dedicatoria: mensaje,
        status: "capturando",
        updatedAt: new Date().toISOString(),
        // Solo agregamos createdAt si es nuevo (opcional, pero setDoc merge lo maneja bien si pasamos todo)
        createdAt: existingOrderId ? undefined : new Date().toISOString(),
        orderNumber
      });

      // Usamos setDoc con merge para soportar creación o actualización completa
      await setDoc(orderRef, payload, { merge: true });
      return generatedId;
    } catch (e) {
      console.error("Error initiating/updating order", e);
      throw e;
    }
  };

  const handlePaymentSuccess = async (paymentId: string, emailUsed: string, firestoreOrderId?: string) => {
    // Lógica Unificada: El orderNumber SIEMPRE son los primeros 6 chars del ID del documento
    let finalOrderId = firestoreOrderId;
    let orderNumber = "";

    try {
      if (finalOrderId) {
        // CASO 1: Ya existe el documento (PayPal o Stripe Pre-Created)
        orderNumber = finalOrderId.slice(0, 6).toUpperCase();
        await runTransaction(db, async (transaction) => {
          const orderRef = doc(db, "pedidos", finalOrderId!);
          transaction.update(orderRef, {
            status: "creado",
            paymentId,
            paymentMethod: paymentId.startsWith("PP-") ? "PayPal" : "Stripe",
            updatedAt: new Date().toISOString(),
            orderNumber, // Aseguramos consistencia
            buyerEmail: emailUsed // <-- CORRECCIÓN: Guardar el email del invitado
          });
        });
      } else {
        // CASO 2: Fallback
        const newOrderRef = doc(collection(db, "pedidos"));
        finalOrderId = newOrderRef.id;
        orderNumber = finalOrderId.slice(0, 6).toUpperCase();

        const payload = clean({
          orderNumber,
          items: items.map(i => ({ id: i.id, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio, imagen: getSafeImage(i), promoPrice: i.promoPrice })),
          subtotal, shipping: shippingFinal, discountAmount, total,
          couponCode: appliedCoupon ? appliedCoupon.code : null,
          deliveryDate, timeSlot,
          address, recipient: address.name, phone: address.phone, references: address.references,
          sender,
          buyerEmail: emailUsed, buyerId: user?.uid || null,
          dedicatoria: mensaje,
          status: "creado",
          createdAt: new Date().toISOString(),
          paymentId,
          paymentMethod: paymentId.startsWith("PP-") ? "PayPal" : "Stripe"
        });

        // 📝 LOG COMPLETO DEL PAYLOAD AL FINALIZAR LA COMPRA
        console.log(`[ORDER SUCCESS] Pedido #${orderNumber} finalizado. Payload completo:`);
        console.dir(payload, { depth: null });
        console.log(`[ORDER SUCCESS] Cliente: ${emailUsed} | Total: $${total} | Envío: ${deliveryDate} a las ${timeSlot}`);

        await setDoc(newOrderRef, payload);
      }

      try {
        if (!emailUsed) {
          console.error("[EMAIL ERROR] No se proporcionó un email para enviar el recibo al cliente.");
        } else {
          const money = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
          const htmlCliente = `<h1>Gracias por tu compra #${orderNumber}</h1><p>Hemos recibido tu pago de ${money(total)}.</p>`;
          await addDoc(collection(db, "mail"), { to: [emailUsed], message: { subject: `Pedido #${orderNumber}`, html: htmlCliente } });
          console.log(`[EMAIL SUCCESS] Recibo enfilado para CLIENTE: ${emailUsed}`);
        }

        // 📩 CORREO ADMINISTRATIVO
        const htmlAdmin = `
          <h1>Nuevo Pedido #${orderNumber}</h1>
          <p><strong>Cliente:</strong> ${emailUsed}</p>
          <p><strong>Total pagado:</strong> ${total.toLocaleString("es-MX", { style: "currency", currency: "MXN" })}</p>
          <p><strong>Fecha de entrega:</strong> ${deliveryDate}</p>
          <p><strong>Horario:</strong> ${timeSlot || 'Sin horario seleccionado'}</p>
          <p><strong>Quien envía:</strong> ${sender.name || 'No especificado'} (${sender.phone || 'No especificado'})</p>
          <p><strong>Dirección:</strong> ${address.full}</p>
          ${mensaje ? `<p><strong>Dedicatoria:</strong> "${mensaje}"</p>` : ''}
          <hr/>
          <p>Revisa tu panel de administración para más detalles e iniciar la preparación.</p>
        `;
        await addDoc(collection(db, "mail"), { to: ["dm@detallemexicano.com"], message: { subject: `[NUEVA VENTA] Pedido #${orderNumber}`, html: htmlAdmin } });
        console.log(`[EMAIL SUCCESS] Notificación de nueva venta enfilada para ADMIN: dm@detallemexicano.com`);

      } catch (e: any) {
        console.error("[EMAIL ERROR] Falló al guardar documento en la colección 'mail':", e);
      }

      clearCart();
      setPaymentDone(true);
    } catch (e) {
      console.error("Error finalizing order", e);
      alert("Error al procesar el pedido.");
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <aside className="lg:col-span-1 lg:order-2 space-y-6">
          <div className="bg-white rounded-[24px] p-6 shadow-sm border border-gray-100 sticky top-6">
            <h2 className="text-xl font-bold text-[#181113] mb-4 flex items-center gap-2"><Tag size={20} className="text-[#9acbee]" /> Resumen</h2>
            <ul className="space-y-4 mb-6 max-h-[440px] overflow-y-auto pr-2 custom-scrollbar">
              {items.map(i => {
                const maxAvailable = availableStock[i.id] || 20;
                return (
                  <li key={i.id} className="flex gap-3 py-2 border-b border-gray-50 last:border-0">
                    <div className="w-16 h-16 rounded-xl bg-gray-100 overflow-hidden shrink-0"><img src={getSafeImage(i)} className="w-full h-full object-cover" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm line-clamp-1">{i.nombre}</p>
                      <div className="flex justify-between mt-1 items-center">
                        {i.isReward ? (
                           <div className="text-[10px] uppercase tracking-wide bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded font-bold mt-1">¡Promo Automática!</div>
                        ) : (
                          <select value={i.cantidad} onChange={(e) => handleUpdateQty(i.id, Number(e.target.value))} className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"><option value={i.cantidad}>{i.cantidad} u</option>{Array.from({ length: Math.min(maxAvailable, 10) }, (_, idx) => idx + 1).filter(n => n !== i.cantidad).map(n => <option key={n} value={n}>{n} u</option>)}</select>
                        )}
                        <div className="flex items-center gap-2">
                          {i.promoPrice !== undefined ? (
                            <>
                              <span className="text-xs font-medium text-gray-400 line-through">
                                ${(i.precio * i.cantidad).toLocaleString()}
                              </span>
                              <span className="text-sm font-bold text-[#9acbee]">
                                {i.promoPrice === 0 ? "GRATIS" : `$${(lineTotals.perItem[i.id].discountUnit * i.cantidad).toLocaleString()}`}
                              </span>
                            </>
                          ) : (
                            <span className="text-sm font-bold text-[#9acbee]">
                              ${(lineTotals.perItem[i.id].discountUnit * i.cantidad).toLocaleString()}
                            </span>
                          )}
                          {!i.isReward && (
                            <button onClick={() => handleRemoveItem(i.id)} className="text-gray-300 hover:text-red-500 ml-2">
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mb-6">
              <div className="flex gap-2">
                <input 
                  value={couponCode} 
                  onChange={e => setCouponCode(e.target.value.toUpperCase())} 
                  placeholder={hasDiscountedItems ? "No aplicable con ofertas" : "CUPÓN"} 
                  className={`flex-1 px-4 py-2 border rounded-xl text-sm outline-none focus:border-[#9acbee] transition-colors ${hasDiscountedItems ? 'bg-gray-100 cursor-not-allowed text-gray-400' : ''}`}
                  disabled={!!appliedCoupon || hasDiscountedItems} 
                />
                {appliedCoupon ? (
                  <button onClick={() => { setAppliedCoupon(null); setCouponCode(""); }} className="px-4 bg-gray-200 hover:bg-gray-300 transition-colors rounded-xl text-xs font-bold">Quitar</button>
                ) : (
                  <button onClick={applyCoupon} disabled={hasDiscountedItems} className={`px-4 rounded-xl text-xs font-bold transition-all ${hasDiscountedItems ? 'bg-gray-300 text-gray-400 cursor-not-allowed' : 'bg-[#9acbee] hover:bg-[#579dd5] text-white'}`}>Aplicar</button>
                )}
              </div>
              {hasDiscountedItems && !couponError && <p className="text-xs text-amber-500 mt-2 font-medium flex items-center gap-1"><AlertCircle size={12} /> Cupones no acumulables con ofertas activas.</p>}
              {couponError && <p className="text-xs text-red-500 mt-2 font-medium">{couponError}</p>}
              {appliedCoupon && (
                <p className="text-xs text-emerald-600 mt-2 font-bold flex items-center gap-1">
                  <CheckCircle2 size={12} /> Cupón aplicado: {appliedCoupon.percent > 0 ? `${appliedCoupon.percent}% desc` : ""}{appliedCoupon.percent > 0 && appliedCoupon.freeShipping ? " + " : ""}{appliedCoupon.freeShipping ? "Envío Gratis" : ""}
                </p>
              )}
            </div>
            <div className="space-y-2 pt-4 border-t border-dashed text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>${subtotal.toLocaleString()}</span></div>
              <div className="flex justify-between"><span>Envío</span><span>{shippingFinal === 0 ? "GRATIS" : `$${shippingFinal}`}</span></div>
              {discountAmount > 0 && <div className="flex justify-between text-emerald-600 font-bold"><span>Descuento</span><span>-${discountAmount.toLocaleString()}</span></div>}
              <div className="flex justify-between font-extrabold text-lg mt-2 pt-2 border-t text-[#181113]"><span>Total</span><span>${total.toLocaleString()}</span></div>
            </div>
          </div>
        </aside>
        <section className="lg:col-span-2 lg:order-1 space-y-6">
          <UpsellCarousel items={upsellItems} onAdd={addUpsellToCart} />
          <div className="bg-white p-6 rounded-[24px] shadow-sm border border-gray-100 grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-bold mb-2 flex gap-2 text-[#181113]"><Truck size={18} className="text-[#9acbee]" /> Entrega</h3>
              <p className="text-sm text-gray-600 capitalize flex items-center gap-2 font-medium"><Calendar size={14} />{displayDate}</p>
              {timeSlot && <p className="text-xs text-gray-500 mt-1 ml-6 flex items-center gap-1"><Clock size={12} /> Horario: {timeSlot}</p>}
            </div>
            <div>
              <h3 className="font-bold mb-2 flex gap-2 text-[#181113]"><MapPin size={18} className="text-[#9acbee]" /> Dirección</h3>
              <p className="text-sm text-gray-600 line-clamp-2">{address.full}</p>
            </div>
            <div className="md:col-span-2 pt-4 border-t border-gray-100 flex flex-col md:flex-row gap-6">
              <div className="flex-1">
                <h3 className="font-bold mb-2 flex gap-2 text-[#181113]"><Smartphone size={18} className="text-[#9acbee]" /> Contacto (Quien envía)</h3>
                <p className="text-sm text-gray-600 font-medium">{sender.name || "No especificado"}</p>
                {sender.phone && <p className="text-xs text-gray-500 mt-0.5">{sender.phone}</p>}
              </div>
              <div className="flex-1 border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6">
                <button 
                  onClick={() => setOpenDedicatoria(true)} 
                  className={`flex gap-2 text-sm font-bold text-[#9acbee] mb-2 transition-all ${!mensaje ? 'animate-pulse-button' : ''}`}
                >
                  <FileText size={18} /> {mensaje ? "Editar dedicatoria" : "Agregar dedicatoria o mensaje"}
                </button>
                {mensaje && <p className="text-xs italic text-gray-500 bg-gray-50 p-2 rounded-lg border border-gray-100">"{mensaje}"</p>}
              </div>
            </div>
          </div>
          {!stockOk && stockMsg && <div className="bg-red-50 p-4 rounded-xl text-red-600 text-sm flex gap-2 border border-red-100"><AlertCircle className="shrink-0" /> {stockMsg}</div>}
          <PaymentSection
            items={items}
            address={address}
            totals={{ subtotal, shipping: shippingFinal, discount: discountAmount, total }}
            checkInventory={checkInventory}
            deliveryDate={deliveryDate}
            timeSlot={timeSlot || 'Sin horario especificado'}
            onPaymentInitiated={handlePaymentInitiated}
            onPaymentSuccess={handlePaymentSuccess}
          />
        </section>
      </div>
      {openDedicatoria && (
        <DedicatoriaModal
          srcTpl={dedicatoriaTpl}
          mensaje={mensaje}
          onChangeMensaje={setMensaje}
          onClose={() => setOpenDedicatoria(false)}
          onConfirm={() => setOpenDedicatoria(false)}
          onClear={() => setMensaje("")}
        />
      )}
      {paymentDone && <SuccessModal onClose={() => navigate("/")} items={items.map(i => ({ ...i, imagen: getSafeImage(i) }))} subtotal={Number(subtotal) || 0} shipping={Number(shippingFinal) || 0} discountAmount={Number(discountAmount) || 0} total={Number(total) || 0} deliveryDate={deliveryDate} timeSlot={timeSlot} address={address} sizeClassName="w-[92vw] h-[86vh] md:w-[40vw] md:h-[80vh]" />}
    </div>
  );
}