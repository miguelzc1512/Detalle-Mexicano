import React, { useEffect, useState, useRef, FormEvent } from "react";
import politicasPdf from "@/assets/politicas.pdf";
import {
  CardElement,
  useStripe,
  useElements,
  PaymentRequestButtonElement,
} from "@stripe/react-stripe-js";

interface PaymentFormProps {
  amount: number;                 // en centavos (Stripe)
  onSuccess: (paymentId: string) => void;
  beforePay?: () => Promise<boolean> | boolean; // chequeo previo (stock)
  chargeMeta?: {
    items: { id: string; nombre: string; cantidad: number; precio: number }[];
    address: string;
    deliveryDate: string;
    timeSlot: string;
    total: number;   // MXN (no centavos)
    mensaje?: string;
  };
}

// 👇 añade esto
const API_BASE = import.meta.env.VITE_API_BASE_URL!;

const CARD_ELEMENT_OPTIONS: any = {
  style: {
    base: {
      fontSize: "16px",
      color: "#424770",
      "::placeholder": { color: "#aab7c4" },
    },
    invalid: { color: "#9e2146" },
  },
};

const buildDescription = (meta?: PaymentFormProps["chargeMeta"]) => {
  if (!meta) return "Compra en Detalle Mexicano";
  const lines = meta.items.map(i => `${i.cantidad}x ${i.nombre}`).join(", ");
  const fecha = new Date(meta.deliveryDate).toLocaleDateString("es-MX");
  return `Pedido: ${lines} · Entrega ${fecha} ${meta.timeSlot}`;
};

export default function PaymentForm({ amount, onSuccess, beforePay, chargeMeta }: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();

  const [email, setEmail] = useState("");
  const [acceptedTOS, setAcceptedTOS] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  // Payment Request (Apple Pay / Google Pay)
  const [pr, setPr] = useState<any>(null);
  const [prReady, setPrReady] = useState(false);

  const isEmailValid = /\S+@\S+\.\S+/.test(email);

  // Refs para acceder al estado dentro del callback de paymentmethod sin añadir dependencias al efecto
  const stateRef = useRef({ email, acceptedTOS, acceptedPrivacy, beforePay });
  useEffect(() => {
    stateRef.current = { email, acceptedTOS, acceptedPrivacy, beforePay };
  }, [email, acceptedTOS, acceptedPrivacy, beforePay]);

  // Señal para habilitar PayPal
  useEffect(() => {
    // Para PayPal mantenemos la lógica original si se desea, o se puede relajar también.
    // Aquí no modificamos PayPal por ahora.
    const ok = isEmailValid && acceptedTOS && acceptedPrivacy;
    window.dispatchEvent(new CustomEvent("checkout:consent", { detail: { ok } }));
  }, [isEmailValid, acceptedTOS, acceptedPrivacy]);

  /* 
  // Apple Pay Disabled for App Store Approval
  useEffect(() => {
    let mounted = true;
    if (!stripe) {
      setPr(null);
      setPrReady(false);
      return;
    }

    const paymentRequest = stripe.paymentRequest({
      country: "MX",
      currency: "mxn",
      total: { label: "Detalle Mexicano", amount },
      requestPayerName: true,
      requestPayerEmail: true,
    });

    paymentRequest.canMakePayment().then((result) => {
      console.log("[DEBUG] canMakePayment result:", result);
      if (!mounted) return;
      if (result) {
        setPr(paymentRequest);
        setPrReady(true);
      } else {
        setPr(null);
        setPrReady(false);
        console.warn("[DEBUG] Apple Pay not available for this device/config:", result);
      }
    });

    // Apple/Google Pay
    paymentRequest.on("paymentmethod", async (ev: any) => {
      const { acceptedTOS, acceptedPrivacy, beforePay, email: stateEmail } = stateRef.current;

      if (!acceptedTOS || !acceptedPrivacy) {
        ev.complete("fail");
        setErrorMsg("Debes aceptar los términos y condiciones y el aviso de privacidad para continuar.");
        return;
      }

      try {
        if (beforePay) {
          const ok = await beforePay();
          if (!ok) {
            ev.complete("fail");
            return;
          }
        }

        const res = await fetch(`${API_BASE}/create-payment-intent`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount,
            currency: "mxn",
            receipt_email: ev.payerEmail || stateEmail, // Preferimos el email de Apple Pay, sino el del state
            description: buildDescription(chargeMeta),
            orderItems: chargeMeta?.items || [],
            address: chargeMeta?.address || "",
            deliveryDate: chargeMeta?.deliveryDate || "",
            timeSlot: chargeMeta?.timeSlot || "",
            mensaje: chargeMeta?.mensaje || "",
            total: chargeMeta?.total ?? amount / 100,
          }),
        });

        const body = await res.json();
        // Log para depuración
        console.log("[DEBUG] CreatePI res:", body);

        if (body.error || !body.clientSecret) {
          ev.complete("fail");
          return;
        }

        const { error, paymentIntent } = await stripe!.confirmCardPayment(
          body.clientSecret,
          { payment_method: ev.paymentMethod.id },
          { handleActions: false }
        );

        if (error) {
          ev.complete("fail");
          return;
        }

        if (paymentIntent?.status === "requires_action") {
          const { error: actErr, paymentIntent: pi2 } =
            await stripe!.confirmCardPayment(body.clientSecret);
          if (actErr) {
            ev.complete("fail");
            return;
          }
          ev.complete("success");
          onSuccess(pi2!.id);
        } else {
          ev.complete("success");
          onSuccess(paymentIntent!.id);
        }
      } catch (err) {
        console.error("Error en paymentmethod:", err);
        ev.complete("fail");
      }
    });

    return () => { mounted = false; };
  }, [stripe, amount, onSuccess, chargeMeta]); 
  */

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    if (!isEmailValid) return setErrorMsg("Ingresa un correo válido.");
    if (!acceptedTOS) return setErrorMsg("Debes aceptar los términos y condiciones.");
    if (!acceptedPrivacy) return setErrorMsg("Debes aceptar el aviso de privacidad.");

    if (beforePay) {
      const ok = await beforePay();
      if (!ok) return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`${API_BASE}/create-payment-intent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          currency: "mxn",
          receipt_email: email,
          description: buildDescription(chargeMeta),
          orderItems: chargeMeta?.items || [],
          address: chargeMeta?.address || "",
          deliveryDate: chargeMeta?.deliveryDate || "",
          timeSlot: chargeMeta?.timeSlot || "",
          mensaje: chargeMeta?.mensaje || "",
          total: chargeMeta?.total ?? amount / 100,
          metadata: {
            customer_email: email,
            delivery_address: chargeMeta?.address || "N/A",
            delivery_info: `Fecha: ${chargeMeta?.deliveryDate || "N/A"} Hora: ${chargeMeta?.timeSlot || "N/A"}`,
            items_summary: chargeMeta?.items?.map(i => `${i.cantidad}x ${i.nombre}`).join(", ").slice(0, 499) || ""
          }
        }),
      });
      const body = await res.json();
      if (body.error) throw new Error(body.error);

      const clientSecret = body.clientSecret;
      const card = elements.getElement(CardElement);
      if (!card) {
        setErrorMsg("No se pudo inicializar el formulario de pago.");
        setLoading(false);
        return;
      }

      const { error, paymentIntent } = await stripe.confirmCardPayment(
        clientSecret,
        { payment_method: { card, billing_details: { email } } }
      );

      if (error) {
        setErrorMsg(error.message || "Error procesando el pago.");
        setLoading(false);
        return;
      }

      if (paymentIntent?.status === "succeeded") {
        setSucceeded(true);
        setLoading(false);
        onSuccess(paymentIntent.id);
      } else {
        setErrorMsg("El pago no se completó.");
        setLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Error iniciando el pago.");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Email */}
      <div>
        <label className="block mb-1 font-medium">Correo electrónico</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tú@ejemplo.com"
          className="w-full p-2 border rounded"
          required
        />
      </div>

      {/* Apple/Google Pay */}
      {prReady && pr && (
        <div className="space-y-2">
          <PaymentRequestButtonElement
            options={{
              paymentRequest: pr,
              style: { paymentRequestButton: { type: "buy", theme: "dark", height: "44px" } },
            }}
          />
          <p className="text-xs text-[#6b6b6b]">Paga rápido con Apple Pay (Safari) o Google Pay.</p>
          <div className="flex items-center gap-2 my-2">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-500">o paga con tarjeta</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>
        </div>
      )}

      {/* Card */}
      <div>
        <label className="block mb-1 font-medium">Número de tarjeta</label>
        <div className="p-3 border rounded">
          <CardElement options={CARD_ELEMENT_OPTIONS} />
        </div>
      </div>

      {/* Checkboxes */}
      <div className="space-y-2">
        <label className="flex items-center text-sm">
          <input
            type="checkbox"
            checked={acceptedTOS}
            onChange={e => setAcceptedTOS(e.target.checked)}
            className="mr-2"
          />
          Acepto los{" "}
          <a href={politicasPdf} target="_blank" rel="noopener noreferrer" className="underline text-blue-600">
            términos y condiciones
          </a>
        </label>
        <label className="flex items-center text-sm">
          <input
            type="checkbox"
            checked={acceptedPrivacy}
            onChange={e => setAcceptedPrivacy(e.target.checked)}
            className="mr-2"
          />
          Acepto el{" "}
          <a href={politicasPdf} target="_blank" rel="noopener noreferrer" className="underline text-blue-600">
            aviso de privacidad
          </a>
        </label>
      </div>

      {/* Mensajes */}
      {errorMsg && <p className="text-red-600 text-sm">{errorMsg}</p>}
      {succeeded && <p className="text-green-600 text-sm">¡Pago realizado con éxito 🎉!</p>}

      {/* Botón tarjeta */}
      <button
        type="submit"
        disabled={
          !stripe ||
          loading ||
          succeeded ||
          !isEmailValid ||
          !acceptedTOS ||
          !acceptedPrivacy
        }
        className={`w-full py-2 text-white rounded ${loading || !isEmailValid || !acceptedTOS || !acceptedPrivacy
          ? "bg-gray-400 cursor-not-allowed"
          : "bg-[#9acbee] hover:bg-[#579dd5]"
          }`}
      >
        {loading
          ? "Procesando…"
          : succeeded
            ? `Pagado $${(amount / 100).toFixed(2)}`
            : `Pagar $${(amount / 100).toFixed(2)}`}
      </button>
    </form>
  );
}