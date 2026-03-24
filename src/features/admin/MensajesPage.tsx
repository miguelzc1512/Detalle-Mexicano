// src/features/admin/MensajesPage.tsx
import React, { useEffect, useMemo, useState } from "react";
import { db } from "@/firebase/firebase";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";

type Mensaje = {
  id: string;
  nombre: string;
  email: string;
  asunto: string;
  mensaje: string;
  createdAt?: { seconds: number; nanoseconds: number };
  status?: "nuevo" | "abierto" | "cerrado";
};

function fmtDate(ts?: { seconds: number }) {
  if (!ts?.seconds) return "—";
  const d = new Date(ts.seconds * 1000);
  return d.toLocaleString();
}

export default function MensajesPage() {
  const [items, setItems] = useState<Mensaje[]>([]);
  const [loading, setLoading] = useState(true);
  const [qText, setQText] = useState("");
  const [status, setStatus] = useState<"todos" | "nuevo" | "abierto" | "cerrado">("todos");
  const [selected, setSelected] = useState<Mensaje | null>(null);
  const [permError, setPermError] = useState<string | null>(null);

  useEffect(() => {
    const qy = query(collection(db, "contactoMensajes"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      qy,
      (snap) => {
        const rows: Mensaje[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
        setItems(rows);
        setLoading(false);
        setPermError(null);
      },
      (err) => {
        setLoading(false);
        if (String(err).toLowerCase().includes("permission")) {
          setPermError("No tienes permisos para ver esta bandeja. Inicia sesión con un usuario administrador.");
        }
      }
    );
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const t = qText.trim().toLowerCase();
    return items.filter((m) => {
      const okStatus = status === "todos" ? true : (m.status || "nuevo") === status;
      const okText =
        !t ||
        [m.nombre, m.email, m.asunto, m.mensaje]
          .filter(Boolean)
          .some((s) => String(s).toLowerCase().includes(t));
      return okStatus && okText;
    });
  }, [items, qText, status]);

  const changeStatus = async (m: Mensaje, s: Mensaje["status"]) => {
    // Optimista
    const prev = m.status;
    setItems((arr) => arr.map((x) => (x.id === m.id ? { ...x, status: s } : x)));
    if (selected?.id === m.id) setSelected({ ...m, status: s });

    try {
      await updateDoc(doc(db, "contactoMensajes", m.id), { status: s });
    } catch (e: any) {
      console.error(e);
      // Revertir si no se pudo
      setItems((arr) => arr.map((x) => (x.id === m.id ? { ...x, status: prev } : x)));
      if (selected?.id === m.id) setSelected({ ...m, status: prev });
      const msg = String(e?.message || e);
      if (msg.toLowerCase().includes("permission")) {
        alert("No tienes permisos para cambiar el estado. Inicia sesión como admin.");
      } else {
        alert("No se pudo actualizar el estado.");
      }
    }
  };

  const remove = async (m: Mensaje) => {
    if (!confirm(`Eliminar mensaje de ${m.nombre}?`)) return;
    try {
      await deleteDoc(doc(db, "contactoMensajes", m.id));
      if (selected?.id === m.id) setSelected(null);
    } catch (e: any) {
      console.error(e);
      const msg = String(e?.message || e);
      if (msg.toLowerCase().includes("permission")) {
        alert("No tienes permisos para eliminar. Inicia sesión como admin.");
      } else {
        alert("No se pudo eliminar.");
      }
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#181113]">Mensajes</h1>
          <p className="text-sm text-[#89616b]">Bandeja de entrada del formulario de contacto.</p>
        </div>
      </header>

      {permError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 text-amber-800 px-4 py-3 text-sm">
          {permError}
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={qText}
          onChange={(e) => setQText(e.target.value)}
          placeholder="Buscar por nombre, correo, asunto o contenido…"
          className="flex-1 min-w-[280px] border rounded-xl p-2 bg-[#f9f7f8]"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as any)}
          className="border rounded-xl p-2 bg-[#f4f0f1]"
        >
          <option value="todos">Todos</option>
          <option value="nuevo">Nuevos</option>
          <option value="abierto">Abiertos</option>
          <option value="cerrado">Cerrados</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-6">
        {/* Lista */}
        <div className="border rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#faf7f8] text-[#6b555c]">
              <tr>
                <th className="text-left px-4 py-3">Remitente</th>
                <th className="text-left px-4 py-3">Asunto</th>
                <th className="text-left px-4 py-3">Fecha</th>
                <th className="text-left px-4 py-3">Estado</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                    Cargando…
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                    Sin resultados.
                  </td>
                </tr>
              )}
              {filtered.map((m) => (
                <tr
                  key={m.id}
                  className={`border-t hover:bg-[#fafafa] cursor-pointer ${
                    selected?.id === m.id ? "bg-[#fff7fb]" : ""
                  }`}
                  onClick={() => setSelected(m)}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#181113]">{m.nombre}</div>
                    <div className="text-xs text-[#89616b]">{m.email}</div>
                  </td>
                  <td className="px-4 py-3">{m.asunto}</td>
                  <td className="px-4 py-3">{fmtDate(m.createdAt)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        (m.status || "nuevo") === "nuevo"
                          ? "bg-yellow-100 text-yellow-800"
                          : (m.status || "nuevo") === "abierto"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {m.status || "nuevo"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(m);
                      }}
                      className="text-red-600 hover:underline"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Panel de detalle */}
        <aside className="border rounded-2xl p-4">
          {selected ? (
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[#181113]">
                  {selected.asunto}
                </h3>
                <p className="text-xs text-[#89616b]">{fmtDate(selected.createdAt)}</p>
              </div>

              <div className="text-sm">
                <div className="font-medium">{selected.nombre}</div>
                <a
                  href={`mailto:${selected.email}?subject=Re:%20${encodeURIComponent(
                    selected.asunto
                  )}`}
                  className="text-emerald-700 underline"
                >
                  {selected.email}
                </a>
              </div>

              <div className="text-sm text-[#181113] whitespace-pre-wrap border rounded-xl p-3 bg-[#fafafa]">
                {selected.mensaje}
              </div>

              <div className="flex items-center gap-2">
                <label className="text-sm text-[#6b555c]">Estado:</label>
                <select
                  value={selected.status || "nuevo"}
                  onChange={async (e) => {
                    const s = e.target.value as Mensaje["status"];
                    await changeStatus(selected, s);
                    setSelected({ ...selected, status: s });
                  }}
                  className="border rounded-xl p-2 bg-[#f4f0f1] text-sm"
                >
                  <option value="nuevo">nuevo</option>
                  <option value="abierto">abierto</option>
                  <option value="cerrado">cerrado</option>
                </select>

                <a
                  href={`mailto:${selected.email}?subject=Re:%20${encodeURIComponent(
                    selected.asunto
                  )}`}
                  className="ml-auto px-3 py-2 rounded-xl bg-emerald-600 text-white text-sm"
                >
                  Responder
                </a>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#89616b]">Selecciona un mensaje para ver el detalle.</p>
          )}
        </aside>
      </div>
    </div>
  );
}