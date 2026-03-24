import React, { useState, useEffect } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
// PayPal
import { PayPalButtons, FUNDING, PayPalScriptProvider } from "@paypal/react-paypal-js";
// Stripe Nativo
import { Stripe, PaymentSheetEventsEnum } from "@capacitor-community/stripe";
// Stripe Web
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, CardCvcElement, useStripe, useElements } from "@stripe/react-stripe-js";
// Iconos y Utilidades
import { CreditCard, ShieldCheck, LogIn, PlusCircle, AlertCircle, Loader2, Smartphone } from "lucide-react";
import { Capacitor } from '@capacitor/core';

// =============================================================================
// CONFIGURACIÓN
// =============================================================================
const API_BASE_NATIVE = "https://us-central1-corazon-maria.cloudfunctions.net";
const STRIPE_PK = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID || "sb";

const stripePromise = STRIPE_PK ? loadStripe(STRIPE_PK) : null;
// Detectamos si es app nativa (iOS/Android) y NO web (PWA o navegador móvil)
const isNative = Capacitor.isNativePlatform() && Capacitor.getPlatform() !== 'web';

// Defines constantes fuera para evitar re-renders por referencia nueva
const PAYPAL_OPTIONS = {
  clientId: PAYPAL_CLIENT_ID,
  currency: "MXN",
  intent: "capture"
};

const PAYPAL_STYLE = {
  layout: "vertical" as const,
  color: "blue" as const,
  shape: "rect" as const,
  label: "pay" as const,
  height: 48
};

export type PaymentTotals = { subtotal: number; shipping: number; discount: number; total: number };

type PaymentSectionProps = {
  items: any[];
  address: any;
  totals: PaymentTotals;
  checkInventory: () => Promise<boolean>;
  deliveryDate: string;
  timeSlot: string;
  onPaymentInitiated?: (email: string, existingOrderId?: string) => Promise<string>;
  onPaymentSuccess: (paymentId: string, emailUsed: string, firestoreOrderId?: string) => Promise<void>;
};

const getBrandIconUrl = (brand: string) => {
  const b = brand?.toLowerCase() || "";
  if (b === 'visa') return "https://upload.wikimedia.org/wikipedia/commons/5/5e/Visa_Inc._logo.svg";
  if (b === 'mastercard') return "https://upload.wikimedia.org/wikipedia/commons/2/2a/Mastercard-logo.svg";
  if (b.includes('amex')) return "https://upload.wikimedia.org/wikipedia/commons/f/fa/American_Express_logo_%282018%29.svg";
  return null;
};

// --- ESTILOS VISUALES ---
const customAppearance = {
  theme: 'flat' as const,
  variables: { fontFamily: 'system-ui, sans-serif', spacingUnit: '4px', borderRadius: '12px', colorPrimary: '#9acbee', colorBackground: '#ffffff', colorText: '#30313d', fontSizeBase: '15px' },
  rules: { '.Input': { border: 'none', borderBottom: '1px solid #e0e6eb', borderRadius: '0', padding: '12px 0' }, '.Input:focus': { borderBottom: '2px solid #9acbee' } }
};

// --- FORMULARIO WEB ---
const WebNewCardForm = ({ onSuccess, setIsProcessing, isProcessing, canPay }: any) => {
  const stripe = useStripe();
  const elements = useElements();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setIsProcessing(true); setErrorMessage(null);
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements, confirmParams: { return_url: window.location.href }, redirect: "if_required",
    });
    if (error) { setErrorMessage(error.message || "Error"); setIsProcessing(false); }
    else if (paymentIntent?.status === "succeeded") onSuccess(paymentIntent.id);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mt-4">
      <PaymentElement options={{ layout: "tabs" }} />
      {errorMessage && <div className="text-red-500 text-sm mt-4">{errorMessage}</div>}
      <button
        disabled={!stripe || isProcessing || !canPay}
        className={`w-full mt-6 font-bold py-3.5 rounded-xl flex justify-center gap-2 transition-colors ${canPay ? "bg-[#9acbee] text-white hover:bg-[#8bbcdb]" : "bg-gray-300 text-gray-500 cursor-not-allowed"}`}
      >
        {isProcessing ? <Loader2 size={20} className="animate-spin" /> : "Pagar Ahora"}
      </button>
    </form>
  );
};

// --- FORMULARIO CVV TARJETA GUARDADA ---
const SavedCardCvcForm = ({ onSuccess, setIsProcessing, isProcessing, canPay, clientSecret, paymentMethodId }: any) => {
  const stripe = useStripe();
  const elements = useElements();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setIsProcessing(true); setErrorMessage(null);

    const cvcElement = elements.getElement(CardCvcElement);
    if (!cvcElement) { setIsProcessing(false); return; }

    const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: paymentMethodId,
      payment_method_options: { card: { cvc: cvcElement } }
    });

    if (error) { setErrorMessage(error.message || "Error al verificar la tarjeta"); setIsProcessing(false); }
    else if (paymentIntent?.status === "succeeded") onSuccess(paymentIntent.id);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between gap-4">
        <label className="text-sm font-medium text-gray-600 truncate">Código de Seguridad (CVV)</label>
        <div className="w-32 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
          <CardCvcElement options={{ style: { base: customAppearance.rules['.Input'] }, placeholder: '123' }} />
        </div>
      </div>
      {errorMessage && <div className="text-red-500 text-sm mt-3">{errorMessage}</div>}
      <button
        disabled={!stripe || isProcessing || !canPay}
        className={`w-full mt-4 py-4 rounded-xl font-bold text-white shadow-lg transition-colors ${canPay ? "bg-[#9acbee] hover:bg-[#8bbcdb]" : "bg-gray-300 cursor-not-allowed"}`}
      >
        {isProcessing ? "Procesando código..." : "Pagar con esta tarjeta"}
      </button>
    </form>
  );
};

// --- COMPONENTE PRINCIPAL ---
export default function PaymentSection({
  items, address, totals, checkInventory, deliveryDate, timeSlot, onPaymentInitiated, onPaymentSuccess
}: PaymentSectionProps) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [emailConfirm, setEmailConfirm] = useState("");
  const [acceptedTOS, setAcceptedTOS] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'card' | 'paypal'>('card');
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedOption, setSelectedOption] = useState<string | 'new'>('new');
  const [paying, setPaying] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  const isEmailValid = /\S+@\S+\.\S+/.test(email);
  const emailsMatch = emailConfirm.trim().toLowerCase() === email.trim().toLowerCase();
  const canPay = (user?.email ? true : (isEmailValid && emailsMatch)) && acceptedTOS && acceptedPrivacy;

  const pendingOrderIdRef = React.useRef<string | null>(null);

  const fetchSavedCards = async () => {
    if (!user) return;
    try {
      const res = await fetch(`${API_BASE_NATIVE}/api/stripe/get-payment-methods`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid })
      });
      const data = await res.json();
      if (data.methods?.length > 0) {
        // Desduplicar tarjetas basandonos en la terminación y la marca
        const seen = new Set();
        const uniqueCards = data.methods.filter((c: any) => {
          const key = `${c.brand || 'unknown'}-${c.last4}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setSavedCards(uniqueCards);
        setSelectedOption(uniqueCards[0].id);
      }
    } catch (e) { console.warn(e); }
  };

  useEffect(() => {
    if (user?.email) { setEmail(user.email); setEmailConfirm(user.email); fetchSavedCards(); }
  }, [user]);

  // Force re-create intent if total changes (e.g. coupon applied)
  useEffect(() => {
    const updateOrderAndReset = async () => {
      setClientSecret(null); // Reset UI to force new intent generation

      // If we already have an order "capturando", update it with new totals!
      if (pendingOrderIdRef.current && onPaymentInitiated) {
        if (isCreatingOrderRef.current) return;
        isCreatingOrderRef.current = true;
        try {
          await onPaymentInitiated(email, pendingOrderIdRef.current);
          console.log("Order updated with new totals:", pendingOrderIdRef.current);
        } catch (e) {
          console.error("Error updating order totals", e);
        } finally {
          isCreatingOrderRef.current = false;
        }
      }
    };
    updateOrderAndReset();
  }, [totals.total, items]); // Added items dependency too just in case

  // Create Intent now accepts an optional orderId to include in metadata
  const createIntent = async (orderId?: string) => {
    const itemsSummary = items.map(i => `${i.cantidad}x ${i.nombre}`).join(", ").slice(0, 499);
    const oid = orderId || "pending_gen";
    const amountInCents = Math.round(totals.total * 100);

    // ✅ GUARD: Stripe requiere mínimo $10.00 MXN (1000 centavos)
    if (amountInCents < 1000) {
      console.warn("El monto es menor a $10 MXN, no se puede iniciar Stripe Intent.");
      return null;
    }

    const safeMeta = (val: any) => String(val || "N/A").slice(0, 499);

    const res = await fetch(`${API_BASE_NATIVE}/api/stripe/payment-sheet`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: amountInCents,
        currency: "mxn",
        email: user?.email || email,
        metadata: {
          userId: safeMeta(user?.uid || "guest"),
          customer_email: safeMeta(user?.email || email),
          delivery_address: safeMeta(address?.full),
          delivery_date: safeMeta(deliveryDate),
          delivery_time: safeMeta(timeSlot),
          items_summary: safeMeta(itemsSummary),
          firestoreOrderId: safeMeta(oid) // ✅ Included for tracking
        },
        userId: user?.uid
      })
    });
    return await res.json();
  };

  const handleOptionChange = (val: string | 'new') => setSelectedOption(val);

  const isCreatingOrderRef = React.useRef(false);

  // Stripe Intent para Web (Updated Logic)
  useEffect(() => {
    const initWebStripe = async () => {
      console.log("[STRIPE WEB INIT] 1. Evaluando dependencias...");
      if (selectedOption === 'new' && !clientSecret && !paying && STRIPE_PK && paymentMethod === 'card') {
        console.log("[STRIPE WEB INIT] 2. Todas las condiciones cumplidas. Iniciando proceso...");
        try {
          // 1. Create Order in Firestore ("capturando") if not exists
          if (!pendingOrderIdRef.current && onPaymentInitiated) {
            console.log("[STRIPE WEB INIT] 3. Creando orden inicial (capturando)...");
            if (isCreatingOrderRef.current) {
              console.log("[STRIPE WEB INIT] Bloqueado por isCreatingOrderRef.");
              return;
            }
            isCreatingOrderRef.current = true;
            try {
              const newId = await onPaymentInitiated(email);
              pendingOrderIdRef.current = newId;
              console.log(`[STRIPE WEB INIT] Orden inicial creada: ${newId}`);
            } catch (err) {
              console.error("[STRIPE WEB INIT] Error creating initial order", err);
            } finally {
              isCreatingOrderRef.current = false;
            }
          } else {
            console.log(`[STRIPE WEB INIT] Orden existente o falta onPaymentInitiated: ${pendingOrderIdRef.current}`);
          }

          // 2. Create Intent with that ID
          if (totals.total >= 10) {
            console.log("[STRIPE WEB INIT] 4. Monto >= $10. Solicitando PaymentIntent al servidor...");
            const d = await createIntent(pendingOrderIdRef.current || undefined);
            console.log("[STRIPE WEB INIT] Respuesta de createIntent:", d);
            if (d?.paymentIntent) {
              console.log("[STRIPE WEB INIT] 5. Configurando clientSecret exitosamente.");
              setClientSecret(d.paymentIntent);
            } else {
              console.error("[STRIPE WEB INIT] El servidor no devolvió paymentIntent válido:", d);
            }
          } else {
            console.log("[STRIPE WEB INIT] Monto < $10, no se inicializa Stripe Element.");
            // Si es < 10 pesos, no inicializamos Stripe Element.
            // El usuario verá el botón de "Pagar" que validará esto al hacer click.
            setClientSecret(null);
          }
        } catch (e) { console.error("[STRIPE WEB INIT] Error init web stripe:", e); }
      } else {
        console.log("[STRIPE WEB INIT] Ignorando inicialización (condiciones no cumplidas).");
      }
    };
    initWebStripe();
  }, [selectedOption, isNative, clientSecret, paymentMethod, email, totals.total]); // Added totals.total dependency

  // 🔹 PAGO NATIVO (Stripe / Apple Pay / Google Pay)
  const handleStripePay = async () => {
    console.log("[STRIPE NATIVO] 1. Botón Pagar Presionado.");
    if (!canPay) return alert("Verifica email y acepta términos.");
    if (totals.total > 0 && totals.total < 10) return alert("El monto mínimo para pagar con tarjeta es de $10.00 MXN.");

    console.log("[STRIPE NATIVO] 2. Revisando Inventario...");
    if (!(await checkInventory())) {
      console.warn("[STRIPE NATIVO] Falla de inventario, abortando.");
      return;
    }

    setPaying(true);
    try {
      console.log("[STRIPE NATIVO] 3. Creando orden capturando (si no existe)...");
      if (!pendingOrderIdRef.current && onPaymentInitiated) {
        pendingOrderIdRef.current = await onPaymentInitiated(email);
        console.log(`[STRIPE NATIVO] Orden asignada: ${pendingOrderIdRef.current}`);
      }
      const firestoreOrderId = pendingOrderIdRef.current || undefined;

      let currentIntent = clientSecret;
      let currentCustomer = null, currentEphemeral = null;

      console.log(`[STRIPE NATIVO] 4. Evaluando Intent. isNative: ${isNative}, selectedOption: ${selectedOption}`);

      // Create new intent if needed (Native always needs fresh, or if Saved Card)
      if (isNative || selectedOption !== 'new') {
        console.log("[STRIPE NATIVO] Forzando nuevo intent nativo...");
        const d = await createIntent(firestoreOrderId);
        if (!d || !d.paymentIntent) {
          throw new Error("El servidor no devolvió un PaymentIntent válido.");
        }
        currentIntent = d.paymentIntent;
        currentCustomer = d.customer;
        currentEphemeral = d.ephemeralKey;
        console.log("[STRIPE NATIVO] Intent Obtenido exitosamente.");
      }

      // Tarjeta Guardada
      if (selectedOption !== 'new') {
        console.log(`[STRIPE] 5A. Flujo Tarjeta Guardada ID: ${selectedOption}`);
        // El cobro real ahora se maneja dentro del componente <SavedCardCvcForm> 
        // para poder recolectar el CVV dinámico. Este bloque vacío mantiene la
        // estructura por si se requiere alguna lógica futura antes de mostrar el form.
        setPaying(false);
        return;
      }
      // Nueva Tarjeta (Native Sheet)
      else if (isNative) {
        console.log("[STRIPE NATIVO] 5B. Flujo Nueva Tarjeta en NATIVO");
        if (!currentIntent) throw new Error("No se pudo iniciar la pasarela de pago. Intenta de nuevo más tarde.");

        const paymentSheetConfig: any = {
          paymentIntentClientSecret: currentIntent,
          merchantDisplayName: "Detalle Mexicano",
          googlePay: { merchantId: "merchant.com.detallemexicano.app", countryCode: "MX", testEnv: true }
        };

        if (currentCustomer && currentEphemeral) {
          paymentSheetConfig.customerId = currentCustomer;
          paymentSheetConfig.customerEphemeralKeySecret = currentEphemeral;
        }

        console.log("[STRIPE NATIVO] Configurando hoja de pago nativa con config:", paymentSheetConfig);
        await Stripe.createPaymentSheet(paymentSheetConfig);
        console.log("[STRIPE NATIVO] Hoja de pago construida. Presentando en pantalla...");

        const r = await Stripe.presentPaymentSheet();
        console.log("[STRIPE NATIVO] Resultado de presentPaymentSheet:", r);

        if (r.paymentResult === PaymentSheetEventsEnum.Completed) {
          console.log("[STRIPE NATIVO] Pago Completado. Llamando onSuccess...");
          await onPaymentSuccess(`ST-NEW-${Date.now()}`, email, firestoreOrderId);
        } else {
          console.log("[STRIPE NATIVO] Pago cancelado o no completado por el usuario.");
        }
      }
      // Nueva Tarjeta (Web Element) - Handled by WebNewCardForm component, but we need to pass orderId?
      // Actually WebNewCardForm uses 'stripe.confirmPayment' which uses the clientSecret already generated.
      // The clientSecret was generated with the metadata in the useEffect.
      // So verify WebNewCardForm calls onSuccess correctly.

    } catch (e: any) {
      if (e?.paymentResult !== PaymentSheetEventsEnum.Canceled) {
        console.error("====== [STRIPE CRITICAL ERROR] ======");
        console.error(e);
        console.error("Mensaje original:", e.message);
        console.error("Código/Resultado:", e.paymentResult || "N/A");
        console.error("=====================================");
        alert("Log Móvil: " + (e.message || "Error al abrir la hoja de pago. Revisa logs."));
      } else {
        console.log("[STRIPE NATIVO] El usuario canceló la hoja de pago (cerró la tarjeta).");
      }
    }
    finally { setPaying(false); }
  };

  // Memoized createOrder
  const handleCreateOrder = async (data: any, actions: any) => {
    setPaying(true);
    try {
      // 1. Pre-crear o actualizar el pedido en Firestore para obtener un ID
      let firestoreOrderId = pendingOrderIdRef.current || "";
      if (onPaymentInitiated) {
        // ✅ FIX: Pasamos el ID existente para que NO cree uno nuevo, sino que actualice.
        firestoreOrderId = await onPaymentInitiated(email, firestoreOrderId || undefined);
        pendingOrderIdRef.current = firestoreOrderId;
      }

      // 2. Crear la orden de PayPal con Metadata enriquecida
      const itemsDesc = items.map(i => `${i.cantidad}x ${i.nombre}`).join(", ");
      const deliveryDesc = `Entrega: ${deliveryDate} (${timeSlot})`;
      const phoneDesc = `Tel: ${address.phone || 'N/A'}`;

      // Combinamos todo cuidando el límite de 127 caracteres de PayPal description
      const fullDescription = `${itemsDesc} | ${deliveryDesc} | ${phoneDesc}`.slice(0, 127);

      return await actions.order.create({
        intent: "CAPTURE",
        purchase_units: [{
          amount: { value: totals.total.toFixed(2), currency_code: "MXN" },
          description: fullDescription,
          note_to_payee: deliveryDesc,
          custom_id: firestoreOrderId || undefined
        }]
      });
    } catch (err) {
      console.error("PayPal Create Order Error:", err);
      setPaying(false);
      throw err;
    }
  };

  // Memoized onApprove
  const handleOnApprove = async (data: any, actions: any) => {
    try {
      const firestoreOrderId = pendingOrderIdRef.current || "";
      const order = await actions.order?.capture();
      if (order) {
        await onPaymentSuccess(`PP-${order.id}`, email, firestoreOrderId);
      }
    } catch (err) {
      console.error("PayPal Capture Error:", err);
      alert("Hubo un problema al procesar tu pago de PayPal.");
    } finally {
      setPaying(false);
      pendingOrderIdRef.current = null;
    }
  };

  return (
    <div className="bg-white p-6 rounded-[24px] shadow-sm border border-gray-100 space-y-6">
      <h3 className="font-bold text-xl text-[#181113] flex items-center gap-2">
        <CreditCard size={22} className="text-[#9acbee]" /> Método de Pago
      </h3>

      {!user?.email && (
        <div className="mb-4">
          <div className="grid md:grid-cols-2 gap-4">
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Correo electrónico al cual enviar tu recibo" className={`w-full p-3 bg-gray-50 border rounded-xl outline-none focus:ring-2 ${emailConfirm.length > 0 && !emailsMatch ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-[#9acbee]'}`} />
            <input type="email" value={emailConfirm} onChange={e => setEmailConfirm(e.target.value)} placeholder="Confirmar correo" className={`w-full p-3 bg-gray-50 border rounded-xl outline-none focus:ring-2 ${emailConfirm.length > 0 && !emailsMatch ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-[#9acbee]'}`} />
          </div>
          {emailConfirm.length > 0 && !emailsMatch && (
            <p className="text-red-500 text-xs font-medium mt-2 animate-in fade-in">
              Los correos electrónicos no coinciden.
            </p>
          )}
        </div>
      )}

      {/* AVISOS DE PRIVACIDAD Y TÉRMINOS MOVIDOS ARRIBA */}
      <div className="space-y-2 mb-6 pb-4 border-b border-gray-100">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={acceptedTOS} onChange={e => setAcceptedTOS(e.target.checked)} className="w-5 h-5 text-[#9acbee] rounded" /> <span className="text-sm text-gray-600">Acepto términos y condiciones</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={acceptedPrivacy} onChange={e => setAcceptedPrivacy(e.target.checked)} className="w-5 h-5 text-[#9acbee] rounded" /> <span className="text-sm text-gray-600">Leí el aviso de privacidad</span></label>
      </div>

      {/* TABS DE SELECCIÓN (Oculto en móvil) */}
      <div className="hidden md:flex bg-gray-100 p-1 rounded-xl">
        <button onClick={() => setPaymentMethod('card')} className={`flex-1 py-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 ${paymentMethod === 'card' ? 'bg-white shadow-sm' : 'text-gray-500'}`}><CreditCard size={18} /> Tarjeta</button>

        {/* EN MÓVIL (NATIVO) BLOQUEAMOS EL TAB DE PAYPAL VISUALMENTE O LO DESACTIVAMOS */}
        {!isNative && (
          <button onClick={() => setPaymentMethod('paypal')} className={`flex-1 py-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 ${paymentMethod === 'paypal' ? 'bg-white text-[#003087] shadow-sm' : 'text-gray-500'}`}>
            <span className="italic font-bold">PayPal</span>
          </button>
        )}
      </div>


      {/* === SECCIÓN TARJETA (Siempre visible y funcional) === */}
      {paymentMethod === 'card' && (
        <div className="animate-in fade-in pt-2">
          {savedCards.map(c => (
            <div key={c.id} onClick={() => handleOptionChange(c.id)} className={`flex items-center gap-3 p-4 rounded-xl border mb-2 cursor-pointer transition-colors ${selectedOption === c.id ? 'border-[#9acbee] bg-blue-50/50' : 'border-gray-200'}`}>
              <div className="w-12 h-8 bg-white border border-gray-100 rounded-md flex items-center justify-center overflow-hidden shrink-0">
                {getBrandIconUrl(c.brand) ? (
                  <img src={getBrandIconUrl(c.brand)!} className="h-full w-full object-contain p-1" alt={c.brand} onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement?.classList.add('fallback-icon'); }} />
                ) : (
                  <CreditCard size={18} className="text-gray-400" />
                )}
                <style>{`.fallback-icon::after { content: "💳"; font-size: 18px; line-height: 1; opacity: 0.6; display: block; }`}</style>
              </div>
              <div className="flex flex-col flex-1">
                <p className="text-sm font-bold text-[#181113]">
                  {c.metadata?.alias ? c.metadata.alias : `•••• ${c.last4}`}
                </p>
                {c.metadata?.alias && (
                  <span className="text-[10px] text-gray-500 font-medium">
                    Termina en {c.last4}
                  </span>
                )}
              </div>
            </div>
          ))}

          <div onClick={() => handleOptionChange('new')} className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer ${selectedOption === 'new' ? 'border-[#9acbee] bg-blue-50/50' : 'border-gray-200'}`}>
            <PlusCircle size={20} className={selectedOption === 'new' ? "text-[#9acbee]" : "text-gray-400"} /><span className="text-sm font-bold">Nueva tarjeta o Billetera</span>
          </div>

          <div className="mt-6">
            {selectedOption === 'new' ? (
              clientSecret ? (
                <Elements stripe={stripePromise} options={{ clientSecret, appearance: customAppearance }}>
                  <WebNewCardForm onSuccess={(pid: string) => onPaymentSuccess(pid, email, pendingOrderIdRef.current || undefined)} setIsProcessing={setPaying} isProcessing={paying} canPay={canPay} />
                </Elements>
              ) : totals.total > 0 && totals.total < 10 ? (
                <div className="p-6 flex flex-col justify-center items-center gap-2 bg-red-50 border border-red-100 rounded-2xl text-center">
                  <AlertCircle className="text-red-500 w-8 h-8 mb-1" />
                  <span className="text-sm text-red-600 font-bold">Monto mínimo no alcanzado</span>
                  <span className="text-xs text-red-500 max-w-xs">Stripe requiere un pago mínimo de $10.00 MXN para procesar tarjetas. Por favor, agrega más productos.</span>
                </div>
              ) : (
                <div className="p-6 flex flex-col justify-center items-center gap-3">
                  <Loader2 className="animate-spin text-[#9acbee] w-8 h-8" />
                  <span className="text-xs text-gray-400 font-medium">Preparando conexión segura...</span>
                </div>
              )
            ) : (
              // Tarjeta Guardada (Requiere CVV Dinámico)
              clientSecret ? (
                <Elements stripe={stripePromise} options={{ clientSecret, appearance: customAppearance }}>
                  <SavedCardCvcForm
                    clientSecret={clientSecret}
                    paymentMethodId={selectedOption}
                    onSuccess={(pid: string) => onPaymentSuccess(pid, email, pendingOrderIdRef.current || undefined)}
                    setIsProcessing={setPaying}
                    isProcessing={paying}
                    canPay={canPay}
                  />
                </Elements>
              ) : totals.total > 0 && totals.total < 10 ? (
                <div className="p-6 flex flex-col justify-center items-center gap-2 bg-red-50 border border-red-100 rounded-2xl text-center">
                  <AlertCircle className="text-red-500 w-8 h-8 mb-1" />
                  <span className="text-sm text-red-600 font-bold">Monto mínimo no alcanzado</span>
                  <span className="text-xs text-red-500 max-w-xs">Stripe requiere un pago mínimo de $10.00 MXN para procesar tarjetas. Por favor, agrega más productos.</span>
                </div>
              ) : (
                <div className="p-6 flex flex-col justify-center items-center gap-3">
                  <Loader2 className="animate-spin text-[#9acbee] w-8 h-8" />
                  <span className="text-xs text-gray-400 font-medium">Preparando conexión segura...</span>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* === SECCIÓN PAYPAL (Solo renderiza si NO es nativo) === */}
      {!isNative && paymentMethod === 'paypal' && (
        <div className="animate-in fade-in pt-4">
          {!canPay && (
            <div className="p-4 bg-gray-50 rounded-xl text-center border border-gray-100 mb-4">
              <p className="text-sm text-gray-500 font-medium">Completa tus datos de contacto y acepta los términos para habilitar PayPal.</p>
            </div>
          )}
          <PayPalScriptProvider options={PAYPAL_OPTIONS}>
            <div className={`relative w-full z-0 ${!canPay ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
              <PayPalButtons
                fundingSource={FUNDING.PAYPAL}
                style={PAYPAL_STYLE}
                disabled={!canPay || paying}
                forceReRender={[totals.total, canPay]}
                createOrder={handleCreateOrder}
                onApprove={handleOnApprove}
                onCancel={() => { setPaying(false); pendingOrderIdRef.current = null; }}
                onError={(err) => {
                  console.error("PayPal Button Error:", err);
                  setPaying(false);
                  pendingOrderIdRef.current = null;
                }}
              />
            </div>
          </PayPalScriptProvider>
          {!canPay && <p className="text-xs text-red-400 text-center mt-2">Acepta los términos y condiciones y el aviso de privacidad para continuar al pago.</p>}
        </div>
      )}

    </div>
  );
}