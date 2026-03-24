import React, { useState, useEffect } from "react";
import { CreditCard, Trash2, Plus, Loader2, AlertCircle, ShieldCheck, X, Tag } from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

// Inicializamos Stripe
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY!);

// URL Base
const API_BASE_NATIVE = (import.meta.env.VITE_API_BASE_NATIVE || "http://localhost:3010").split("->")[0].trim();

type PaymentMethod = {
  id: string;
  brand: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  metadata?: {
    alias?: string;
  };
};

type Props = {
  userId?: string;
  userEmail?: string | null;
};

// --- ESTRATEGIA: URLs DIRECTAS A LOGOS OFICIALES ---
const getBrandIconUrl = (brand: string) => {
  const b = brand.toLowerCase();
  switch (b) {
    case 'visa': return "https://upload.wikimedia.org/wikipedia/commons/5/5e/Visa_Inc._logo.svg";
    case 'mastercard': return "https://upload.wikimedia.org/wikipedia/commons/2/2a/Mastercard-logo.svg";
    case 'amex': case 'american express': return "https://upload.wikimedia.org/wikipedia/commons/f/fa/American_Express_logo_%282018%29.svg";
    case 'discover': return "https://upload.wikimedia.org/wikipedia/commons/5/57/Discover_Card_logo.svg";
    case 'diners': case 'diners club': return "https://upload.wikimedia.org/wikipedia/commons/a/a6/Diners_Club_Logo3.svg";
    case 'jcb': return "https://upload.wikimedia.org/wikipedia/commons/4/40/JCB_logo.svg";
    case 'unionpay': return "https://upload.wikimedia.org/wikipedia/commons/1/1b/UnionPay_logo.svg";
    default: return null;
  }
};

// --- SUB-COMPONENTE: FORMULARIO ---
const SetupForm = ({ onSuccess, onCancel }: { onSuccess: () => void, onCancel: () => void }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [alias, setAlias] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) return;

    setSaving(true);
    setErrorMessage(null);

    const { error } = await stripe.confirmSetup({
      elements,
      confirmParams: {
        return_url: window.location.href,
        payment_method_data: {
            metadata: {
                alias: alias
            }
        }
      },
      redirect: "if_required",
    });

    if (error) {
      setErrorMessage(error.message || "Ocurrió un error.");
      setSaving(false);
    } else {
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl shadow-lg border border-gray-100 relative mt-4">
      <button type="button" onClick={onCancel} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors">
        <X size={20} />
      </button>
      
      <h3 className="text-lg font-bold text-[#181113] mb-4">Agregar nueva tarjeta</h3>
      
      <div className="mb-4">
        <label className="text-[11px] font-bold text-gray-400 uppercase mb-1 block flex items-center gap-1">
            <Tag size={12}/> Alias (Opcional)
        </label>
        <input 
            type="text" 
            placeholder="Ej. Despensa, Personal, Oficina..." 
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            className="w-full bg-transparent border-b border-gray-200 py-3 text-[#30313d] focus:border-[#9acbee] focus:outline-none transition-colors placeholder:text-gray-300"
        />
      </div>

      <PaymentElement options={{ layout: "tabs", defaultValues: { billingDetails: { name: 'Usuario' } } }} />
      
      {errorMessage && (
        <div className="text-red-500 text-sm mt-4 flex items-center gap-2 bg-red-50 p-3 rounded-xl">
            <AlertCircle size={18} className="shrink-0"/> <span>{errorMessage}</span>
        </div>
      )}
      
      <button type="submit" disabled={!stripe || saving} className="w-full mt-6 bg-[#9acbee] text-white font-bold py-3.5 rounded-xl hover:bg-[#8bbcdb] transition-all disabled:opacity-50 flex justify-center items-center gap-2 active:scale-[0.98]">
        {saving ? <Loader2 size={20} className="animate-spin" /> : "Guardar Tarjeta"}
      </button>
      
      <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-emerald-600 font-bold uppercase tracking-wide">
          <ShieldCheck size={14} /> Protegida por Stripe
      </div>
    </form>
  );
};

// --- COMPONENTE PRINCIPAL ---
export default function PaymentMethodsSection({ userId, userEmail }: Props) {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  const fetchMethods = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE_NATIVE}/api/stripe/get-payment-methods`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, email: userEmail })
      });
      if (resp.ok) {
        const data = await resp.json();
        setMethods(data.methods || []);
      }
    } catch (e) { console.error("Error", e); } finally { setLoading(false); }
  };

  useEffect(() => { fetchMethods(); }, [userId]);

  const startAddingCard = async () => {
    setShowForm(true);
    try {
      const resp = await fetch(`${API_BASE_NATIVE}/api/stripe/setup-intent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, email: userEmail })
      });
      const data = await resp.json();
      setClientSecret(data.setupIntent); 
    } catch (error) { setShowForm(false); alert("Error de conexión."); }
  };

  const handleSuccess = async () => {
    setShowForm(false); setClientSecret(null); await fetchMethods(); alert("¡Tarjeta guardada con éxito!");
  };

  const deleteCard = async (paymentMethodId: string) => {
    if(!confirm("¿Estás seguro de eliminar esta tarjeta?")) return;
    const previousMethods = [...methods];
    setMethods(prev => prev.filter(m => m.id !== paymentMethodId)); 
    try {
      await fetch(`${API_BASE_NATIVE}/api/stripe/detach-payment-method`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentMethodId })
      });
    } catch { alert("Error eliminando la tarjeta"); setMethods(previousMethods); }
  };

  const customAppearance = {
    theme: 'flat' as const,
    variables: { fontFamily: 'system-ui, sans-serif', spacingUnit: '4px', borderRadius: '0px', colorPrimary: '#9acbee', colorBackground: '#ffffff', colorText: '#30313d', colorDanger: '#ef4444', fontSizeBase: '15px' },
    rules: { '.Input': { backgroundColor: 'transparent', border: 'none', borderBottom: '1px solid #e0e6eb', boxShadow: 'none', borderRadius: '0', padding: '12px 0', transition: 'border 0.2s ease' }, '.Input:focus': { borderBottom: '2px solid #9acbee', boxShadow: 'none' }, '.Label': { color: '#9ca3af', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }, '.Tab': { border: 'none', borderBottom: '1px solid #e0e6eb' }, '.Tab--selected': { borderBottom: '2px solid #9acbee', color: '#9acbee' } }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-[#181113]">Mis Métodos de Pago</h2>
        {!showForm && (
            <button onClick={startAddingCard} className="flex items-center gap-2 text-sm font-bold bg-[#9acbee] text-white px-5 py-2.5 rounded-xl hover:bg-[#8bbcdb] transition-all active:scale-[0.98] shadow-sm hover:shadow">
                <Plus size={18} strokeWidth={3}/> Agregar Tarjeta
            </button>
        )}
      </div>

      {showForm && (
        <div className="mb-8">
            {clientSecret ? (
                <Elements stripe={stripePromise} options={{ clientSecret, appearance: customAppearance }}>
                    <SetupForm onSuccess={handleSuccess} onCancel={() => { setShowForm(false); setClientSecret(null); }} />
                </Elements>
            ) : ( <div className="flex justify-center p-12"><Loader2 className="animate-spin text-[#9acbee]" size={40} /></div> )}
        </div>
      )}

      {!showForm && (
          <>
            {loading ? ( <div className="flex justify-center p-12"><Loader2 className="animate-spin text-gray-300" size={32} /></div> ) : methods.length === 0 ? (
                <div className="text-center py-16 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
                    <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-gray-400">
                        <CreditCard size={32} strokeWidth={1.5} />
                    </div>
                    <p className="text-lg text-gray-600 font-medium mb-1">No tienes tarjetas guardadas.</p>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {methods.map((card) => {
                        const iconUrl = getBrandIconUrl(card.brand);
                        const hasAlias = card.metadata && card.metadata.alias;
                        const mainText = hasAlias ? card.metadata!.alias : card.brand;
                        
                        return (
                          // Usamos 'flex items-center justify-between' y una altura mínima 'min-h-[100px]' para asegurar simetría
                          <div key={card.id} className="relative group bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all flex items-center justify-between min-h-[100px]">
                              <div className="flex items-center gap-5 h-full">
                                  {/* --- CAJA DEL LOGO (Centrada verticalmente) --- */}
                                  <div className="w-16 h-10 bg-white rounded-lg border border-gray-200 flex items-center justify-center shrink-0 overflow-hidden p-1 shadow-sm">
                                      {iconUrl ? (
                                          <img src={iconUrl} alt={card.brand} className="w-full h-full object-contain" />
                                      ) : (
                                          <CreditCard className="text-gray-400 w-6 h-6" strokeWidth={1.5} />
                                      )}
                                  </div>
                                  
                                  {/* --- COLUMNA DE TEXTO (Centrada verticalmente) --- */}
                                  <div className="flex flex-col justify-center h-full">
                                      <p className="font-bold text-[#181113] text-lg leading-tight flex items-center gap-2">
                                        {!hasAlias ? (
                                            // Marca en etiqueta si no hay alias
                                            <span className="text-[10px] bg-gray-100 px-2 py-0.5 rounded-full text-gray-600 uppercase tracking-wider font-bold">{mainText}</span>
                                        ) : (
                                            // Alias como texto principal
                                            <span className="truncate max-w-[180px]">{mainText}</span>
                                        )}
                                      </p>
                                      <p className="font-mono text-sm text-[#181113] font-medium mt-1 tracking-wider">•••• {card.last4}</p>
                                      <p className="text-xs text-gray-400 mt-1 font-medium">Expira: {card.exp_month.toString().padStart(2, '0')}/{card.exp_year}</p>
                                  </div>
                              </div>
                              {/* --- BOTÓN ELIMINAR (Centrado verticalmente) --- */}
                              <button onClick={() => deleteCard(card.id)} className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-red-100" title="Eliminar tarjeta">
                                  <Trash2 size={20} />
                              </button>
                          </div>
                        );
                    })}
                </div>
            )}
          </>
      )}

      <div className="mt-8 bg-blue-50 p-4 rounded-2xl flex gap-4 border border-blue-100 items-start">
         <ShieldCheck className="text-[#7E9FD0] shrink-0 mt-0.5" size={24} />
         <div>
            <h4 className="text-[#5a7da5] font-bold mb-1 text-sm">Seguridad Garantizada</h4>
            <p className="text-xs text-[#5a7da5] leading-relaxed">Tus datos son procesados directamente por <strong>Stripe</strong> bajo estándares PCI.</p>
         </div>
      </div>
    </div>
  );
}