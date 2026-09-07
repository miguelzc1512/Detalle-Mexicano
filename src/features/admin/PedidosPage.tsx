// src/features/pedidos/PedidosPage.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/firebase/firebase";

type FirestoreTimestamp = { seconds: number; nanoseconds: number };
// Updated Status Type
type Status = "capturando" | "creado" | "procesando" | "confirmado" | "aceptado" | "en_camino" | "entregado" | "cancelado" | "error_procesamiento";

const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: "capturando", label: "En Pago" },
  { value: "creado", label: "Pago Exitoso" },
  { value: "procesando", label: "Procesando" }, // Replaces Confirmado workflow
  // { value: "confirmado", label: "Confirmado (Legacy)" }, // Optional: keep hidden or remove if no longer needed
  { value: "aceptado", label: "Aceptado" },
  { value: "en_camino", label: "En camino" },
  { value: "entregado", label: "Entregado" },
  { value: "cancelado", label: "Cancelado" },
  { value: "error_procesamiento", label: "Error de Procesamiento" },
];

type Pedido = {
  id: string;
  orderNumber?: string | number;
  status?: Status;
  items: { id: string; nombre: string; cantidad: number; precio: number; imagen?: string }[];
  subtotal: number;
  shipping: number;
  discountAmount: number;
  total: number;
  deliveryDate?: string | number | Date | FirestoreTimestamp;
  timeSlot?: string;
  address: {
    full: string;
    name?: string;
    phone?: string;
    references?: string;
    location?: { lat: number; lng: number };
  };
  buyerEmail?: string;
  sender?: { name: string; phone: string };
  mensaje?: string;
  dedicatoria?: string;
  createdAt?: string | number | Date | FirestoreTimestamp;
  deleted?: boolean;
  deletedAt?: string | number | Date | FirestoreTimestamp;
};

// ---------- Utils ---------- //
function toDateSafe(input: any): Date | null {
  if (!input) return null;
  if (typeof input === "object" && "seconds" in input) {
    return new Date((input as FirestoreTimestamp).seconds * 1000);
  }
  if (input instanceof Date && !isNaN(input.valueOf())) return input;
  if (typeof input === "number") {
    return new Date(input < 1e10 ? input * 1000 : input);
  }
  const d = new Date(input as string);
  return isNaN(d.valueOf()) ? null : d;
}

function formatDateTime(input: any, withTime = true) {
  const d = toDateSafe(input);
  if (!d) return "—";
  const fecha = d.toLocaleDateString("es-MX", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
  if (!withTime) return fecha;
  const hora = d.toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${fecha} ${hora}`;
}

function money(n?: number) {
  return (n || 0).toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
  });
}

function shortOrderId(id: string) {
  return id.slice(0, 6).toUpperCase();
}

function buildMapSrc(address: Pedido["address"]) {
  if (address.location?.lat && address.location?.lng) {
    const { lat, lng } = address.location;
    return `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
  }
  const q = encodeURIComponent(address.full || "");
  return `https://maps.google.com/maps?q=${q}&z=15&output=embed`;
}

function statusLabel(s?: Status) {
  return STATUS_OPTIONS.find((o) => o.value === s)?.label || s || "Desconocido";
}

// ---------- UI helpers ---------- //

function NewBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-[#181113] text-white">
      Nuevo
      <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#9acbee] animate-pulse" />
    </span>
  );
}

function StatusBadge({ status }: { status?: Status }) {
  if (!status) return <NewBadge />;
  const map: Record<Status, string> = {
    capturando: "bg-gray-100 text-gray-600 ring-gray-200 animate-pulse",
    creado: "bg-amber-50 text-amber-700 ring-amber-200",
    procesando: "bg-blue-50 text-blue-700 ring-blue-200", // New Standard
    confirmado: "bg-blue-50 text-blue-700 ring-blue-200", // Legacy support
    aceptado: "bg-sky-50 text-sky-700 ring-sky-200",
    en_camino: "bg-purple-50 text-purple-700 ring-purple-200",
    entregado: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    cancelado: "bg-red-50 text-red-700 ring-red-200",
    error_procesamiento: "bg-red-50 text-red-700 ring-red-200",
  };
  const label = statusLabel(status);
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs ring-1 ${map[status] || "bg-gray-50 text-gray-500 ring-gray-200"}`}>
      {label || status}
    </span>
  );
}

// 🔥 NUEVO COMPONENTE: Selector con botón de guardar manual
function StatusUpdater({
  current,
  onSave,
  loading,
}: {
  current?: Status;
  onSave: (val: Status) => void;
  loading: boolean;
}) {
  // Safe default
  const [selected, setSelected] = useState<Status | "">(
    (current && STATUS_OPTIONS.some(o => o.value === current)) ? current : ""
  );

  // Sincronizar si cambia desde fuera
  useEffect(() => {
    if (current && STATUS_OPTIONS.some(o => o.value === current)) {
      setSelected(current);
    } else {
      setSelected("");
    }
  }, [current]);

  const hasChanged = selected !== (current || "");

  // Handler local para confirmar antes de llamar a onSave
  const handleSaveClick = () => {
    if (!selected) return;

    // 1. Confirmación General
    if (!window.confirm(`¿Estás seguro de cambiar el estado a "${statusLabel(selected)}"?`)) {
      return;
    }

    // 2. Doble Confirmación para Cancelado
    if (selected === "cancelado") {
      if (!window.confirm("⚠️ ADVERTENCIA: Estás a punto de marcar este pedido como CANCELADO. ¿Estás realmente seguro?")) {
        return;
      }
    }

    onSave(selected);
  };

  return (
    <div className="flex items-center gap-2">
      <select
        className="rounded-lg border border-[#e6dbde] px-2 py-1 text-sm bg-white hover:bg-gray-50 focus:border-[#9acbee] focus:outline-none max-w-[140px]"
        value={selected}
        onChange={(e) => setSelected(e.target.value as Status)}
        disabled={loading}
      >
        <option value="" disabled hidden>
          Elegir...
        </option>
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      {hasChanged && selected && (
        <button
          onClick={handleSaveClick}
          disabled={loading}
          className={`text-white text-xs px-2 py-1.5 rounded-lg transition-colors font-bold shadow-sm ${selected === 'cancelado' ? 'bg-red-600 hover:bg-red-700' : 'bg-[#9acbee] hover:bg-[#8abde0]'
            }`}
        >
          {loading ? "..." : "Guardar"}
        </button>
      )}
    </div>
  );
}

function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute inset-0 m-auto max-w-3xl w-[92%] max-h-[85vh] overflow-auto rounded-2xl bg-white shadow-2xl animate-in zoom-in-95">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 bg-white sticky top-0 z-10">
          <h3 className="text-lg font-bold text-[#181113]">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-500 hover:bg-gray-200 transition"
          >
            ✕
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ---------- Page ---------- //
export default function PedidosPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<Pedido | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showInPayment, setShowInPayment] = useState(false);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setLoading(false);
        return;
      }
      const q = query(collection(db, "pedidos"), orderBy("createdAt", "desc"));
      const unsubFS = onSnapshot(
        q,
        (snap) => {
          const lista = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Pedido, "id">),
          }));
          setPedidos(lista);
          setLoading(false);
        },
        (err) => {
          console.error("Error escuchando pedidos:", err);
          setLoading(false);
        }
      );
      return () => unsubFS();
    });
    return () => unsubAuth();
  }, []);

  const empty = useMemo(() => !pedidos.length && !loading, [pedidos, loading]);

  const filteredPedidos = useMemo(() => {
    let list = pedidos.filter((p) => !p.deleted);
    if (!showInPayment) {
      list = list.filter((p) => p.status !== "capturando");
    }
    return list;
  }, [pedidos, showInPayment]);

  const pedidosActivos = filteredPedidos;

  // ---- Email Logic ----
  async function sendStatusEmail(pedido: Pedido, newStatus: Status) {
    const email = (pedido.buyerEmail || "").trim();
    if (!email) return;

    const num = (pedido.orderNumber ?? shortOrderId(pedido.id)).toString();
    const label = statusLabel(newStatus);

    const html = `
      <div style="font-family:sans-serif;color:#181113;">
        <h2 style="color:#9acbee;">Actualización de Pedido</h2>
        <p>Tu pedido <strong>#${num}</strong> ahora está: <strong>${label}</strong>.</p>
        <p>Gracias por tu compra.</p>
      </div>
    `;

    try {
      await addDoc(collection(db, "mail"), {
        to: [email],
        message: {
          subject: `Pedido #${num} – ${label}`,
          html,
        },
      });
    } catch (e) {
      console.error("Error correo:", e);
    }
  }

  async function updateStatus(pedido: Pedido, status: Status) {
    setSavingId(pedido.id);
    try {
      await updateDoc(doc(db, "pedidos", pedido.id), {
        status,
        updatedAt: serverTimestamp(),
      });

      // Send email for significant status changes
      if (["pendiente", "aceptado", "en_camino", "entregado", "cancelado"].includes(status)) {
        if (["en_camino", "entregado", "cancelado"].includes(status)) {
          await sendStatusEmail(pedido, status);
        }
      }
    } catch (e) {
      console.error(e);
      alert("Error al actualizar estatus.");
    } finally {
      setSavingId(null);
    }
  }

  async function deletePedido(p: Pedido) {
    if (!window.confirm(`¿Eliminar pedido #${p.orderNumber ?? shortOrderId(p.id)}?`)) return;
    setSavingId(p.id);
    try {
      await updateDoc(doc(db, "pedidos", p.id), {
        deleted: true,
        deletedAt: serverTimestamp(),
      });
      setSel(null);
    } catch (e) {
      console.error(e);
    } finally {
      setSavingId(null);
    }
  }

  if (loading) return <p className="p-6 text-center text-gray-500">Cargando pedidos…</p>;
  if (empty) return <p className="p-6 text-center text-gray-500">No hay pedidos aún.</p>;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-[#181113]">Backoffice de Pedidos</h1>

        <div className="flex items-center gap-3 bg-white border border-[#e6dbde] px-4 py-2 rounded-xl shadow-sm">
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={showInPayment}
              onChange={() => setShowInPayment(!showInPayment)}
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#9acbee]"></div>
          </label>
          <span className="text-sm font-medium text-gray-700">
            {showInPayment ? "Ocultar 'En Pago'" : "Mostrar 'En Pago'"}
          </span>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {pedidosActivos.map((pedido) => {
          const num = (pedido.orderNumber ?? shortOrderId(pedido.id)).toString();
          const created = formatDateTime(pedido.createdAt);

          return (
            <div
              key={pedido.id}
              className="border border-[#e6dbde] rounded-2xl p-5 shadow-sm hover:shadow-md bg-white transition-shadow"
            >
              {/* Cabecera */}
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-[#181113]">#{num}</h2>
                  {!pedido.status && <NewBadge />}
                </div>
                <div className="flex bg-gray-50 rounded-lg p-1 items-center gap-2">
                  {/* AQUÍ EL NUEVO COMPONENTE DE ESTATUS */}
                  <StatusUpdater
                    current={pedido.status}
                    loading={savingId === pedido.id}
                    onSave={(val) => updateStatus(pedido, val)}
                  />
                  <StatusBadge status={pedido.status} />
                </div>
              </div>

              {/* Fecha + correo */}
              <div className="text-sm text-gray-500 font-medium">{created}</div>
              <div className="text-sm text-[#9acbee]">{pedido.buyerEmail || "—"}</div>

              {/* Resumen de productos */}
              <div className="mt-3 text-sm text-gray-700 line-clamp-2 bg-[#f4f0f1] p-2 rounded-lg border border-gray-100">
                {pedido.items.map((i) => `${i.cantidad}× ${i.nombre}`).join(", ")}
              </div>

              {/* Dirección */}
              <div className="mt-3 text-sm text-gray-600">
                <span className="font-bold text-[#181113]">Dirección: </span>
                <span className="line-clamp-2">{pedido.address.full}</span>
              </div>

              {/* Pie */}
              <div className="mt-3 flex justify-between text-sm text-gray-600 border-t border-gray-100 pt-3">
                <span className="font-medium">
                  Entrega: {formatDateTime(pedido.deliveryDate, false)}
                  {pedido.timeSlot ? ` • ${pedido.timeSlot}` : ""}
                </span>
                <span className="text-[#181113] font-bold">{pedido.address.name || "Sin nombre"}</span>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => setSel(pedido)}
                  className="rounded-lg border border-[#e6dbde] px-4 py-2 text-sm hover:bg-[#f4f0f1] font-medium text-[#181113] transition-colors"
                >
                  Ver detalle
                </button>
                <button
                  onClick={() => deletePedido(pedido)}
                  disabled={savingId === pedido.id}
                  className="rounded-lg border border-red-100 px-4 py-2 text-sm hover:bg-red-50 text-red-600 transition-colors ml-auto"
                >
                  Eliminar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {sel && (
        <Modal
          open={!!sel}
          onClose={() => setSel(null)}
          title={`Pedido #${(sel.orderNumber ?? shortOrderId(sel.id)).toString()}`}
        >
          <div className="flex justify-between items-center mb-6">
            <p className="text-sm text-gray-500">{formatDateTime(sel.createdAt)}</p>
            <StatusBadge status={sel.status} />
          </div>

          <div className="space-y-6">
            {/* Estatus editable */}
            <div className="bg-[#f4f0f1] p-4 rounded-xl flex items-center justify-between">
              <span className="text-sm font-bold text-[#181113]">Cambiar Estatus:</span>
              <StatusUpdater
                current={sel.status}
                loading={savingId === sel.id}
                onSave={(val) => updateStatus(sel, val)}
              />
            </div>

            {/* Totales */}
            <div className="grid grid-cols-2 gap-3 text-sm bg-white border border-[#e6dbde] p-4 rounded-xl">
              <div className="text-gray-600">Subtotal</div>
              <div className="font-medium text-right">{money(sel.subtotal)}</div>

              <div className="text-gray-600">Envío</div>
              <div className="font-medium text-right">{money(sel.shipping)}</div>

              {sel.discountAmount > 0 && (
                <>
                  <div className="text-gray-600">Descuento</div>
                  <div className="font-medium text-green-700 text-right">
                    -{money(sel.discountAmount)}
                  </div>
                </>
              )}

              <div className="text-[#181113] font-bold pt-2 border-t border-gray-100 mt-2">Total</div>
              <div className="font-bold text-[#181113] text-lg text-right pt-2 border-t border-gray-100 mt-2">{money(sel.total)}</div>
            </div>

            {/* Productos */}
            <div>
              <h4 className="font-bold text-[#181113] mb-3">Productos</h4>
              <ul className="divide-y divide-gray-100 border border-[#e6dbde] rounded-xl overflow-hidden">
                {sel.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-4 p-3 bg-white">
                    {i.imagen ? (
                      <img
                        src={i.imagen}
                        alt={i.nombre}
                        className="w-12 h-12 rounded-lg object-cover border border-gray-100"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-gray-100" />
                    )}
                    <div className="flex-1">
                      <p className="font-bold text-[#181113] text-sm">{i.nombre}</p>
                      <p className="text-xs text-gray-500">
                        {i.cantidad} × {money(i.precio)}
                      </p>
                    </div>
                    <div className="font-semibold text-[#181113] text-sm">
                      {money(i.cantidad * i.precio)}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Envío + Datos completos */}
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-2 text-sm text-gray-700">
                <h4 className="font-bold text-[#181113] mb-2">Datos de envío</h4>
                <p><strong className="text-gray-900">Destinatario:</strong> {sel.address.name || "—"}</p>
                <p><strong className="text-gray-900">Teléfono:</strong> {sel.address.phone || "—"}</p>
                <p><strong className="text-gray-900">Email:</strong> {sel.buyerEmail || "—"}</p>
                <p><strong className="text-gray-900">Dirección:</strong> {sel.address.full}</p>
                <p><strong className="text-gray-900">Referencias:</strong> {sel.address.references?.trim() || "—"}</p>
                <p className="bg-[#eef6fc] p-2 rounded-lg text-[#181113]">
                  <strong>Entrega:</strong> {formatDateTime(sel.deliveryDate, false)}
                  {sel.timeSlot ? ` • ${sel.timeSlot}` : ""}
                </p>

                {sel.sender && (
                  <div className="bg-[#f0fdf4] p-3 rounded-lg border border-[#dcfce7] mt-3">
                    <p className="font-bold text-[#166534] text-xs uppercase mb-1">Quien envía:</p>
                    <p className="font-medium text-gray-800">{sel.sender.name || "—"}</p>
                    {sel.sender.phone && <p className="text-xs text-gray-600 mt-0.5">Tel: {sel.sender.phone}</p>}
                  </div>
                )}

                {(sel.mensaje || sel.dedicatoria) && (
                  <div className="mt-3 bg-[#fff9db] p-3 rounded-lg border border-[#fef3c7]">
                    <p className="font-bold text-[#181113] text-xs uppercase mb-1">Dedicatoria:</p>
                    <p className="whitespace-pre-wrap font-medium italic text-gray-800">
                      "{sel.mensaje ?? sel.dedicatoria}"
                    </p>
                  </div>
                )}
              </div>
              <div className="rounded-xl overflow-hidden border border-[#e6dbde] bg-gray-100 h-full min-h-[200px]">
                <iframe
                  title="Ubicación de entrega"
                  src={buildMapSrc(sel.address)}
                  className="w-full h-full"
                  loading="lazy"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-gray-100">
              <button
                onClick={() => deletePedido(sel)}
                disabled={savingId === sel.id}
                className="rounded-lg px-4 py-2 text-sm bg-red-50 text-red-600 hover:bg-red-100 transition-colors font-medium"
              >
                Eliminar Pedido
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}