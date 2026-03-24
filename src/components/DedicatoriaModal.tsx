// src/components/DedicatoriaModal.tsx
import React, { useRef, useEffect, useState } from "react";
import CardModal from "./CardModal";

interface DedicatoriaModalProps {
  srcTpl: string;
  mensaje: string;
  onChangeMensaje: (s: string) => void;
  onClose: () => void;
  onConfirm: () => void;
  onClear: () => void;
}

export default function DedicatoriaModal({
  srcTpl,
  mensaje,
  onChangeMensaje,
  onClose,
  onConfirm,
  onClear,
}: DedicatoriaModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.src = srcTpl;
    img.onload = () => {
      const pad = 40;
      canvas.width = img.width + pad * 2;
      canvas.height = img.height + pad * 2;

      // Dibujar imagen con sombra
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.3)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 5;
      ctx.drawImage(img, pad, pad);
      ctx.restore();

      // Preparar texto
      ctx.font = "54px sans-serif";
      ctx.fillStyle = "#333";
      ctx.textBaseline = "top";
      const lineHeight = 72;

      // Formatear mensaje en líneas de max 50 caracteres, respetando hasta 2 \n y max 6 líneas
      const paragraphs = mensaje
        .replace(/\n{3,}/g, "\n\n")     // no más de 2 saltos sucesivos
        .split("\n\n");
      let lines: string[] = [];
      paragraphs.forEach((para, pi) => {
        const rawLines = para.split("\n");
        rawLines.forEach(rawLine => {
          const segs = rawLine.match(/.{1,50}/g) || [];
          segs.forEach(s => lines.push(s));
        });
        if (pi < paragraphs.length - 1) lines.push(""); // doble salto
      });
      // limitar a 6 líneas
      lines = lines.slice(0, 6);

      // Centrar verticalmente
      const textBlockHeight = lines.length * lineHeight;
      const startY = pad + (img.height - textBlockHeight) / 2;

      // Dibujar líneas
      lines.forEach((txt, i) => {
        const w = ctx.measureText(txt).width;
        const x = pad + (img.width - w) / 2;
        const y = startY + i * lineHeight;
        ctx.fillText(txt, x, y);
      });
    };
  }, [srcTpl, mensaje]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    let raw = e.target.value;

    // 1) límite 200 caracteres
    if (raw.length > 200) {
      setError("Máximo 200 caracteres");
      raw = raw.slice(0, 200);
    } else {
      setError(null);
    }

    // 2) colapsar saltos sucesivos >2
    raw = raw.replace(/\n{3,}/g, "\n\n");

    // 3) limitar a 6 líneas
    const splitLines = raw.split("\n");
    if (splitLines.length > 6) {
      setError("Máximo 6 renglones");
      raw = splitLines.slice(0, 6).join("\n");
    }

    onChangeMensaje(raw);
  };

  return (
    <CardModal onClose={onClose}>
      <div className="flex flex-col items-center p-4">
        <canvas
          ref={canvasRef}
          className="block"
          style={{
            maxWidth: "100%",
            height: "auto",
            borderRadius: 8,
            background: "#fff",
          }}
        />
        <textarea
          value={mensaje}
          onChange={handleChange}
          placeholder="Escribe tu mensaje..."
          className="w-full mt-4 p-2 border rounded-md h-24 resize-none text-center"
        />
        {error && (
          <p className="text-xs text-red-600 mt-1">{error}</p>
        )}
        <div className="flex justify-end gap-2 mt-4 w-full">
          <button
            onClick={onClear}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
          >
            Eliminar
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-[#9acbee] hover:bg-[#579dd5] text-white rounded-md transition-colors"
          >
            Confirmar
          </button>
        </div>
      </div>
    </CardModal>
  );
}