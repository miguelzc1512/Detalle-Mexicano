// src/main.tsx
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// 👇 Importamos el AuthProvider nuevo
import { AuthProvider } from "@/context/AuthContext";

import { CartProvider } from "./features/cart/CartContext";
import { PostalCodeProvider } from "./context/postalcodecontext";
import { OrderProvider } from "./context/OrderContext";
import { PayPalScriptProvider } from "@paypal/react-paypal-js";
import { isNative } from "@/lib/platform";

// ✅ IMPORTACIONES DE STRIPE NATIVO
import { Stripe } from "@capacitor-community/stripe";

import "./index.css";

// Opciones del SDK de PayPal (Web)
const paypalOptions = {
  "client-id": import.meta.env.VITE_PAYPAL_CLIENT_ID as string,
  currency: "MXN",
  intent: "capture",
  components: "buttons",
} as const;

// Constantes de Stripe
const STRIPE_PK = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
// ⚠️ ASEGÚRATE DE QUE ESTE ID COINCIDA CON TU XCODE EXACTAMENTE
const MERCHANT_ID = "merchant.com.detallemexicano.app";

/** Loader inline: isotipo + texto */
const Loader = ({ show }: { show: boolean }) => {
  if (!show) return null;
  return (
    <div className="loading-overlay">
      <div style={{ textAlign: "center" }}>
        <img src="/logo-solo.svg" alt="isotipo" className="loading-logo" />
        <img src="/logo-letras.svg" alt="marca" className="loading-brand" />
      </div>
    </div>
  );
};

/** ReadyGate: muestra loader y lo oculta por evento o por timeout */
function ReadyGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onReady = () => setReady(true);
    window.addEventListener("dm:ready", onReady);
    window.addEventListener("load", onReady);
    const t = setTimeout(onReady, 1600);
    return () => {
      window.removeEventListener("dm:ready", onReady);
      window.removeEventListener("load", onReady);
      clearTimeout(t);
    };
  }, []);

  return (
    <>
      <Loader show={!ready} />
      {children}
    </>
  );
}

/** * ✅ COMPONENTE INICIALIZADOR DE STRIPE (SOLO NATIVO)
 * Esto prepara Apple Pay / Google Pay antes de que el usuario llegue al Checkout 
 */
const NativeStripeInitializer = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    if (isNative && STRIPE_PK) {
      console.log("⚡️ Inicializando Stripe Nativo Globalmente...");
      Stripe.initialize({
        publishableKey: STRIPE_PK,
        // merchantIdentifier: MERCHANT_ID, // Eliminado para quitar Apple Pay
      }).then(() => {
        console.log("✅ Stripe Nativo Inicializado Correctamente");
      }).catch((e) => {
        console.error("❌ Error inicializando Stripe Nativo:", e);
      });
    }
  }, []);

  return <>{children}</>;
};

const Root = () => (
  <React.StrictMode>
    {/* 👇 Envolvemos todo con AuthProvider primero */}
    <AuthProvider>
      <CartProvider>
        <PostalCodeProvider>
          <OrderProvider>
            {/* Inicializamos Stripe si estamos en App Nativa */}
            <NativeStripeInitializer>
              {/* Lógica condicional de PayPal (Web vs Nativo) */}
              {!isNative ? (
                <PayPalScriptProvider options={paypalOptions}>
                  <ReadyGate>
                    <App />
                  </ReadyGate>
                </PayPalScriptProvider>
              ) : (
                <ReadyGate>
                  <App />
                </ReadyGate>
              )}
            </NativeStripeInitializer>
          </OrderProvider>
        </PostalCodeProvider>
      </CartProvider>
    </AuthProvider>
  </React.StrictMode>
);

ReactDOM.createRoot(document.getElementById("root")!).render(<Root />);