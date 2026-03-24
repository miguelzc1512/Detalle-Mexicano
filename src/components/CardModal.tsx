import React from "react";

interface CardModalProps {
  children: React.ReactNode;
  onClose: () => void;
}

export default function CardModal({ children, onClose }: CardModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-lg shadow-xl overflow-hidden"
        style={{
          width: "min(600px, 90vw)",  // Máximo 600px, o 90% del viewport
          height: "auto"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-2 right-2 text-2xl text-gray-600 hover:text-gray-900"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
}