// src/components/Modal.tsx
import React, { useEffect } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  children: React.ReactNode;
  onClose: () => void;
  sizeClassName?: string;
}

export default function Modal({
  children,
  onClose,
  sizeClassName = "w-[98vw] max-w-[1200px]",
}: ModalProps) {
  
  // 1. Bloquear scroll del body al abrir
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // 2. Usamos Portal para renderizar fuera del árbol DOM normal
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop oscuro con blur */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Contenedor del Modal */}
      <div
        className={`
          relative flex flex-col 
          ${sizeClassName} 
          bg-white rounded-3xl shadow-2xl overflow-hidden 
          max-h-[90vh] // Límite de altura para pantallas pequeñas
          animate-in fade-in zoom-in-95 duration-200
        `}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botón Cerrar (Absoluto) */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-50 w-8 h-8 flex items-center justify-center rounded-full bg-black/5 hover:bg-black/10 text-gray-500 transition-colors"
        >
          ×
        </button>

        {/* Contenido (Flex para que el mapa se expanda) */}
        <div className="flex-1 flex flex-col overflow-auto w-full h-full">
          {children}
        </div>
      </div>
    </div>,
    document.body // Renderiza directamente en el body
  );
}