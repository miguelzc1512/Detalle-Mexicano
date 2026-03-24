// src/components/SuccessModal.tsx
import React from "react";
import Modal from "./Modal";
import { CheckCircle2, MapPin, Calendar, Clock, User, Package } from "lucide-react";

type CartItem = {
  id: string;
  nombre: string;
  cantidad: number;
  precio: number;
  imagen?: string;
  promoPrice?: number;
};

interface SuccessModalProps {
  items: CartItem[];
  subtotal: number;
  shipping: number;
  discountAmount: number;
  total: number;
  deliveryDate: string;
  timeSlot: string;
  address: {
    full: string;
    name: string;
    phone: string;
  };
  onClose: () => void;
  sizeClassName?: string;
}

export default function SuccessModal({
  items,
  subtotal,
  shipping,
  discountAmount,
  total,
  deliveryDate,
  timeSlot,
  address,
  onClose,
  sizeClassName = "max-w-xl",
}: SuccessModalProps) {
  
  const formattedDate = new Date(deliveryDate).toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <Modal onClose={onClose} sizeClassName={sizeClassName}>
      {/* 👇 CAMBIOS CLAVE AQUÍ:
         1. max-h-[90vh]: Para que nunca sea más alto que el 90% de la pantalla.
         2. overflow-y-auto: Para que salga la barra de scroll si el contenido es muy largo.
         3. overflow-x-hidden: Para evitar scroll horizontal.
      */}
      <div className="relative bg-white rounded-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
        
        {/* FONDO DECORATIVO (Absolute, se mueve con el scroll o se queda arriba) */}
        <div 
          className="absolute top-0 left-0 w-full h-32 opacity-10 pointer-events-none"
          style={{
            backgroundImage: "url('/fondo-login.svg')", 
            backgroundRepeat: "repeat",
            backgroundSize: "300px",
          }}
        />

        <div className="relative z-10 p-6 md:p-8">
          
          {/* HEADER EXITO */}
          <div className="text-center mb-8">
            <div className="mx-auto w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-4 animate-in zoom-in duration-300">
              <CheckCircle2 size={48} className="text-green-600" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#181113]">
              ¡Gracias por tu compra!
            </h2>
            <p className="text-gray-500 mt-2 text-sm md:text-base">
              Tu pedido ha sido confirmado. Te enviamos un correo con los detalles.
            </p>
          </div>

          {/* TARJETA DE RESUMEN */}
          <div className="bg-gray-50 border border-gray-100 rounded-2xl p-5 mb-6 space-y-6">
            
            {/* 1. Detalles de Entrega */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Detalles de Entrega</h3>
              
              <div className="flex items-start gap-3 text-sm text-[#181113]">
                <User size={18} className="text-[#9acbee] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{address.name}</p>
                  <p className="text-gray-500 text-xs">{address.phone}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 text-sm text-[#181113]">
                <MapPin size={18} className="text-[#9acbee] shrink-0 mt-0.5" />
                <p className="leading-snug">{address.full}</p>
              </div>

              <div className="flex items-start gap-3 text-sm text-[#181113]">
                <Calendar size={18} className="text-[#9acbee] shrink-0 mt-0.5" />
                <div>
                  <p className="capitalize">{formattedDate}</p>
                  <div className="flex items-center gap-1 text-gray-500 text-xs mt-0.5">
                    <Clock size={12} />
                    <span>{timeSlot}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-dashed border-gray-200"></div>

            {/* 2. Lista de Productos */}
            <div>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Package size={14} /> Resumen del Pedido
              </h3>
              <ul className="space-y-3">
                {items.map((i) => (
                  <li key={i.id} className="flex gap-3">
                    <div className="w-12 h-12 rounded-lg bg-white border border-gray-100 overflow-hidden shrink-0">
                      {i.imagen ? (
                        <img src={i.imagen} alt={i.nombre} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-300 text-xs">IMG</div>
                      )}
                    </div>
                    <div className="flex-1 flex justify-between items-start">
                      <div>
                        <p className="text-sm font-semibold text-[#181113] line-clamp-1">{i.nombre}</p>
                        <p className="text-xs text-gray-500">Cant: {i.cantidad}</p>
                      </div>
                      <div className="text-right">
                        {i.promoPrice && i.promoPrice > 0 ? (
                           <>
                             <p className="text-xs text-gray-400 line-through">${(i.precio * i.cantidad).toFixed(2)}</p>
                             <p className="text-sm font-bold text-green-600">${(i.promoPrice * i.cantidad).toFixed(2)}</p>
                           </>
                        ) : (
                           <p className="text-sm font-medium text-[#181113]">${(i.precio * i.cantidad).toFixed(2)}</p>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            
            <div className="border-t border-dashed border-gray-200"></div>

            {/* 3. Totales */}
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Envío</span>
                <span>${shipping.toFixed(2)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-green-600 font-medium">
                  <span>Descuento</span>
                  <span>- ${discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-lg text-[#181113] pt-2 mt-2 border-t border-gray-200">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>

          </div>

          {/* BOTÓN FINAL (Ahora siempre visible al hacer scroll) */}
          <div className="sticky bottom-0 bg-white pt-2 pb-1">
             <button
              onClick={onClose}
              className="w-full py-4 bg-[#9acbee] hover:bg-[#8bbcdb] text-white font-bold rounded-xl shadow-lg shadow-blue-100 hover:shadow-xl transition-all active:scale-[0.98]"
            >
              Volver a la Tienda
            </button>
          </div>

        </div>
      </div>
    </Modal>
  );
}