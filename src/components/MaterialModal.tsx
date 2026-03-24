import React, { useEffect, useRef, useState } from "react";

export type MaterialForm = {
  id?: string;
  nombre: string;
  stock: number;
  imageUrl?: string | null;
};

type Props = {
  open: boolean;
  initial?: MaterialForm | null;   // si trae id => edición
  onClose: () => void;
  onSave: (data: { nombre: string; stock: number; file?: File | null }) => Promise<void>;
};

export default function MaterialModal({ open, initial, onClose, onSave }: Props) {
  const [nombre, setNombre] = useState(initial?.nombre || "");
  const [stock, setStock] = useState<number>(initial?.stock ?? 0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(initial?.imageUrl || null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setNombre(initial?.nombre || "");
    setStock(initial?.stock ?? 0);
    setFile(null);
    setPreview(initial?.imageUrl || null);
  }, [open, initial]);

  // Cerrar al hacer click fuera
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (!open) return;
      if (dialogRef.current && !dialogRef.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" />
      <div
        ref={dialogRef}
        className="absolute inset-0 m-auto bg-white rounded-2xl shadow-xl w-[95%] max-w-xl h-fit max-h-[85vh] overflow-auto p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">
            {initial?.id ? "Editar material" : "Nuevo material"}
          </h3>
          <button onClick={onClose} className="border rounded px-2 py-1 text-sm">Cerrar</button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium">Nombre</label>
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full border rounded-xl p-2"
              placeholder="Ej. Caja chica cartón"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Stock (piezas)</label>
            <input
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(Math.max(0, parseInt(e.target.value || "0", 10)))}
              className="w-40 border rounded-xl p-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Imagen (se comprime 80%)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setFile(f);
                setPreview(f ? URL.createObjectURL(f) : initial?.imageUrl || null);
              }}
            />
            {preview && (
              <img src={preview} alt="preview" className="mt-2 w-28 h-28 object-cover rounded" />
            )}
          </div>

          <button
            disabled={saving || !nombre.trim()}
            onClick={async () => {
              try {
                setSaving(true);
                await onSave({ nombre: nombre.trim(), stock, file });
                onClose();
              } finally {
                setSaving(false);
              }
            }}
            className="px-4 py-2 rounded bg-emerald-600 text-white disabled:opacity-50"
          >
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}