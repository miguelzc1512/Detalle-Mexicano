import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { CreditCard, Trash2, Plus, AlertCircle, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Stripe, PaymentSheetEventsEnum } from "@capacitor-community/stripe";
import { isNative } from "@/lib/platform";

// Definimos la estructura de una tarjeta (solo datos visuales)
type PaymentMethod = {
  id: string;
  brand: string; // visa, mastercard, etc.
  last4: string;
  exp_month: number;
  exp_year: number;
};

const API_BASE_NATIVE = (import.meta.env.VITE_API_BASE_NATIVE || "http://localhost:3010").split("->")[0].trim();

export default function WalletPage() {
  const { user } = useAuth();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  // 1. Cargar tarjetas guardadas
  const fetchMethods = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Necesitarás este endpoint en tu backend que consulte a Stripe
      const resp = await fetch(`${API_BASE_NATIVE}/api/stripe/get-payment-methods`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid, email: user.email })
      });
      
      if (resp.ok) {
        const data = await resp.json();
        setMethods(data.methods || []);
      }
    } catch (e) {
      console.error("Error cargando tarjetas", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMethods(); }, [user]);

  // 2. Agregar nueva tarjeta (Setup Intent - Sin cobrar)
  const addNewCard = async () => {
    if (!isNative) {
      alert("La gestión de billetera completa está disponible en la App móvil.");
      return;
    }
    setProcessing(true);
    try {
      const PK = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
      
      // Pedimos al backend un "SetupIntent" (intención de configurar, no de pagar)
      const resp = await fetch(`${API_BASE_NATIVE}/api/stripe/setup-intent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user?.uid, email: user?.email })
      });
      
      const { setupIntent, ephemeralKey, customer } = await resp.json();

      await Stripe.initialize({ publishableKey: PK! });
      await Stripe.createPaymentSheet({
        customerId: customer,
        customerEphemeralKeySecret: ephemeralKey,
        paymentIntentClientSecret: setupIntent,
        merchantDisplayName: "Detalle Mexicano",
        style: "alwaysDark", // Opcional: adapta al tema
      });

      const result = await Stripe.presentPaymentSheet();
      
      if ((result as any)?.paymentResult === PaymentSheetEventsEnum.Completed) {
        await fetchMethods(); // Recargar lista
        alert("Tarjeta guardada exitosamente.");
      }
    } catch (e) {
      console.error(e);
      alert("No se pudo guardar la tarjeta.");
    } finally {
      setProcessing(false);
    }
  };

  // 3. Eliminar tarjeta
  const deleteCard = async (paymentMethodId: string) => {
    if(!confirm("¿Seguro que quieres eliminar esta tarjeta?")) return;
    
    setMethods(prev => prev.filter(m => m.id !== paymentMethodId)); // Optimistic UI
    
    try {
      await fetch(`${API_BASE_NATIVE}/api/stripe/detach-payment-method`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethodId })
      });
    } catch {
      alert("Error eliminando la tarjeta");
      fetchMethods(); // Revertir si falló
    }
  };

  // --- RENDER ---
  return (
    <div className="bg-gray-50 min-h-screen py-8 px-4">
      <div className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold text-[#181113] mb-6 flex items-center gap-2">
          <CreditCard className="text-[#9acbee]" /> Mis Métodos de Pago
        </h1>

        {/* Lista de Tarjetas */}
        <div className="space-y-4">
          {loading ? (
            <div className="flex justify-center p-8"><Loader2 className="animate-spin text-gray-400" /></div>
          ) : methods.length > 0 ? (
            methods.map((card) => (
              <div key={card.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-8 bg-gray-100 rounded flex items-center justify-center text-xs font-bold uppercase text-gray-500">
                    {card.brand}
                  </div>
                  <div>
                    <p className="font-bold text-[#181113]">•••• •••• •••• {card.last4}</p>
                    <p className="text-xs text-gray-400">Vence: {card.exp_month}/{card.exp_year}</p>
                  </div>
                </div>
                <button 
                  onClick={() => deleteCard(card.id)}
                  className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-full transition"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))
          ) : (
            <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-gray-200">
              <p className="text-gray-400 mb-2">No tienes tarjetas guardadas.</p>
            </div>
          )}
        </div>

        {/* Botón Agregar */}
        <button 
          onClick={addNewCard}
          disabled={processing}
          className="mt-6 w-full py-4 rounded-xl bg-[#181113] text-white font-bold flex items-center justify-center gap-2 hover:bg-black transition active:scale-[0.98]"
        >
          {processing ? <Loader2 className="animate-spin" /> : <Plus size={20} />}
          Agregar Nueva Tarjeta
        </button>

        <p className="mt-4 text-xs text-gray-400 text-center flex items-center justify-center gap-1">
          <AlertCircle size={12} /> Tus datos están encriptados y procesados por Stripe.
        </p>
        
        <div className="mt-8 text-center">
            <Link to="/perfil" className="text-sm font-bold text-[#9acbee] hover:underline">Volver al Perfil</Link>
        </div>
      </div>
    </div>
  );
}