// PayPalButtons.tsx
import React, { useEffect, useRef } from "react";

declare global {
  interface Window {
    paypal?: any;
  }
}

interface PayPalButtonsProps {
  amount: number; // MXN, e.g. 899.00
  onApprove: (orderID: string) => void;
  onError?: (err: any) => void;
}

export default function PayPalButtons({
  amount,
  onApprove,
  onError,
}: PayPalButtonsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Si no hay contenedor o SDK aún no cargó, no intentes renderizar
    if (!containerRef.current || !window.paypal) return;

    // Limpia el contenedor antes de renderizar
    containerRef.current.innerHTML = "";

    const buttons = window.paypal
      .Buttons({
        style: { layout: "horizontal", color: "blue", shape: "rect", label: "pay" },
        // Crea la orden en MXN
        createOrder: (_: any, actions: any) => {
          return actions.order.create({
            purchase_units: [
              {
                amount: {
                  currency_code: "MXN",
                  value: Number.isFinite(amount) ? amount.toFixed(2) : "0.00",
                },
              },
            ],
          });
        },
        onApprove: async (_: any, actions: any) => {
          try {
            const details = await actions.order.capture();
            onApprove(details.id);
          } catch (err) {
            console.error("PayPal capture error", err);
            onError?.(err);
          }
        },
        onError: (err: any) => {
          console.error("PayPal error", err);
          onError?.(err);
        },
      });

    // Render
    buttons.render(containerRef.current);

    // Cleanup: cierra/desmonta los botones al desmontar o cambiar dependencias
    return () => {
      try {
        buttons.close();
      } catch {
        // no-op
      }
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, [amount, onApprove, onError]);

  return <div ref={containerRef} />;
}