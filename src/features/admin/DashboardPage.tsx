// src/features/admin/DashboardPage.tsx
import React, { useEffect, useState } from "react";
import { db } from "@/firebase/firebase";
import { collection, getDocs, doc, getDoc } from "firebase/firestore"; // 👈 Agregamos doc y getDoc
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format } from "date-fns";
import es from "date-fns/locale/es";

/* ----------------------------------------------------- */
/* TYPES */
/* ----------------------------------------------------- */

type FirestoreTimestamp = { seconds: number; nanoseconds: number };

type Pedido = {
  id: string;
  total?: number;
  status?: string;
  createdAt?: any;
  buyerEmail?: string;
  buyerId?: string; // 👈 Agregamos el ID del comprador
  addressName?: string;
  deleted?: boolean;
  // Campo calculado para mostrar en la tabla:
  displayName?: string;
};

type Resumen = {
  ventasTotales: number;
  pedidosPendientes: number;
  productosActivos: number;
};

type PuntoGrafica = {
  fecha: string;
  pedidos: number;
};

type CuponDashboard = {
  id: string;
  code: string;
  percent: number;
  freeShipping?: boolean;
  expiresAt?: any;
};

type PuntoVisitante = {
  fecha: string;
  total: number;
  web: number;
  ios: number;
  android: number;
};

type TopProducto = {
  id: string;
  nombre: string;
  count: number;
};

/* ----------------------------------------------------- */
/* HELPERS */
/* ----------------------------------------------------- */

function toDateSafe(input: any): Date | null {
  if (!input) return null;
  if (typeof input === "object" && "seconds" in input)
    return new Date((input as FirestoreTimestamp).seconds * 1000);
  if (input instanceof Date && !isNaN(input.valueOf())) return input;
  if (typeof input === "number")
    return new Date(input < 1e10 ? input * 1000 : input);

  const d = new Date(input);
  return isNaN(d.valueOf()) ? null : d;
}

function formatDateTime(input: any, withTime = true) {
  const d = toDateSafe(input);
  if (!d) return "—";
  const fecha = format(d, "dd/MM/yyyy");
  if (!withTime) return fecha;
  const hora = format(d, "HH:mm");
  return `${fecha} ${hora}`;
}

/* ----------------------------------------------------- */
/* COMPONENTE */
/* ----------------------------------------------------- */

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);

  const [resumen, setResumen] = useState<Resumen>({
    ventasTotales: 0,
    pedidosPendientes: 0,
    productosActivos: 0,
  });

  const [chartData, setChartData] = useState<PuntoGrafica[]>([]);
  const [ultimosPedidos, setUltimosPedidos] = useState<Pedido[]>([]);
  const [mensajesPendientes, setMensajesPendientes] = useState(0);
  const [noticiaActiva, setNoticiaActiva] = useState<string | null>(null);

  const [cuponesTotales, setCuponesTotales] = useState(0);
  const [cupones, setCupones] = useState<CuponDashboard[]>([]);

  const [visitasData, setVisitasData] = useState<PuntoVisitante[]>([]);
  const [topProductos, setTopProductos] = useState<TopProducto[]>([]);

  /* ----------------------------------------------------- */
  /* FUNCIÓN loadDashboard */
  /* ----------------------------------------------------- */

  async function loadDashboard() {
    setLoading(true);

    try {
      /* ===================== PEDIDOS ===================== */
      const pedidosSnap = await getDocs(collection(db, "pedidos"));
      const pedidosRaw: Pedido[] = pedidosSnap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          total: Number(data.total ?? 0),
          status: data.status,
          createdAt: data.createdAt,
          buyerEmail: data.buyerEmail ?? "",
          buyerId: data.buyerId ?? null, // Capturamos el ID si existe
          addressName: data.address?.name ?? "",
          deleted: data.deleted === true,
        };
      });

      const pedidos = pedidosRaw.filter((p) => !p.deleted);

      /* ===================== PRODUCTOS ===================== */
      const productosSnap = await getDocs(collection(db, "productos"));
      const productos = productosSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));

      /* ===================== MENSAJES ===================== */
      const mensajesSnap = await getDocs(collection(db, "contactoMensajes"));
      let pendientes = 0;
      mensajesSnap.forEach((d) => {
        const data = d.data() as any;
        if ((data.status ?? "").toLowerCase() === "nuevo") pendientes++;
      });
      setMensajesPendientes(pendientes);

      /* ===================== NOTICIAS ===================== */
      const noticiasSnap = await getDocs(collection(db, "noticias"));
      const noticiasDocs = noticiasSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      const noticia =
        noticiasDocs.length > 0
          ? noticiasDocs[noticiasDocs.length - 1].mensaje
          : null;

      setNoticiaActiva(noticia);

      /* ===================== CUPONES ===================== */
      const cuponesSnap = await getDocs(collection(db, "cupones"));
      const now = new Date();

      const cuponesDocs: CuponDashboard[] = cuponesSnap.docs
        .map((d) => {
          const data = d.data() as any;
          return {
            id: d.id,
            code: data.code ?? data.codigo ?? "",
            percent: Number(data.percent ?? data.descuento ?? 0),
            freeShipping: data.freeShipping ?? data.envioGratis ?? false,
            expiresAt: data.expiresAt ?? null,
          };
        })
        .filter((c) => {
          if (!c.expiresAt) return true;
          const exp = toDateSafe(c.expiresAt);
          if (!exp) return true;
          return exp.getTime() >= now.getTime();
        });

      setCuponesTotales(cuponesDocs.length);

      const proximos = cuponesDocs
        .filter((c) => c.expiresAt)
        .sort((a, b) => {
          const da = toDateSafe(a.expiresAt)!.getTime();
          const db = toDateSafe(b.expiresAt)!.getTime();
          return da - db;
        })
        .slice(0, 3);

      setCupones(proximos);

      /* ===================== RESUMEN ===================== */
      let ventasTotales = 0;
      let pedidosPendientes = 0;

      const dias: Record<string, number> = {};
      for (let i = 0; i < 30; i++) {
        const d = new Date();
        d.setDate(d.getDate() - (29 - i));
        const key = format(d, "yyyy-MM-dd");
        dias[key] = 0;
      }

      pedidos.forEach((p) => {
        const total = Number(p.total ?? 0);
        ventasTotales += total;

        if (p.status !== "entregado" && p.status !== "cancelado")
          pedidosPendientes++;

        const fecha = toDateSafe(p.createdAt);
        if (fecha) {
          const key = format(fecha, "yyyy-MM-dd");
          if (dias[key] !== undefined) dias[key]++;
        }
      });

      const productosActivos = productos.filter(
        (p: any) => p.activo !== false
      ).length;

      setResumen({
        ventasTotales,
        pedidosPendientes,
        productosActivos,
      });

      /* ===================== GRÁFICA PEDIDOS ===================== */
      const grafica: PuntoGrafica[] = Object.entries(dias).map(
        ([key, count]) => ({
          fecha: format(new Date(key), "d MMM", { locale: es }),
          pedidos: count,
        })
      );

      setChartData(grafica);

      /* ===================== ÚLTIMOS PEDIDOS (Con lógica de Nombre Real) ===================== */
      const pedidosOrdenados = pedidos
        .map((p) => ({ ...p, _fechaOrden: toDateSafe(p.createdAt) }))
        .sort((a, b) => {
          const fa = a._fechaOrden?.getTime() ?? 0;
          const fb = b._fechaOrden?.getTime() ?? 0;
          return fb - fa;
        });

      const top5Pedidos = pedidosOrdenados.slice(0, 5);

      // 👇 AQUÍ ESTÁ LA MAGIA: Buscamos el nombre si tiene cuenta
      const pedidosConNombre = await Promise.all(
        top5Pedidos.map(async (p) => {
          let displayName = p.buyerEmail; // Por defecto: Email (Invitado)

          if (p.buyerId) {
            try {
              // Si tiene ID, buscamos en la colección 'users'
              const userSnap = await getDoc(doc(db, "users", p.buyerId));
              if (userSnap.exists()) {
                const uData = userSnap.data();
                // Prioridad: nombre, o displayName, o si no hay, se queda el email
                displayName = uData.nombre || uData.displayName || uData.name || p.buyerEmail;
              }
            } catch (err) {
              console.error("Error fetching user name", err);
            }
          }
          return { ...p, displayName };
        })
      );

      setUltimosPedidos(pedidosConNombre);

      /* ===================== VISITANTES ===================== */
      try {
        const visitasSnap = await getDocs(collection(db, "visitantes"));

        const diasVisitas: Record<
          string,
          { total: number; web: number; ios: number; android: number }
        > = {};

        for (let i = 0; i < 30; i++) {
          const d = new Date();
          d.setDate(d.getDate() - (29 - i));
          const key = format(d, "yyyy-MM-dd");
          diasVisitas[key] = { total: 0, web: 0, ios: 0, android: 0 };
        }

        visitasSnap.forEach((docSnap) => {
          const data = docSnap.data() as any;
          const fecha = toDateSafe(data.createdAt);
          if (!fecha) return;

          const key = format(fecha, "yyyy-MM-dd");
          if (!diasVisitas[key]) return;

          let platform = (data.platform ?? "web").toString().toLowerCase();
          if (platform !== "ios" && platform !== "android" && platform !== "web")
            platform = "web";

          diasVisitas[key].total += 1;
          diasVisitas[key][platform as "web" | "ios" | "android"] += 1;
        });

        const visitasGrafica: PuntoVisitante[] = Object.entries(
          diasVisitas
        ).map(([key, v]) => ({
          fecha: format(new Date(key), "d MMM", { locale: es }),
          total: v.total,
          web: v.web,
          ios: v.ios,
          android: v.android,
        }));

        setVisitasData(visitasGrafica);
      } catch (e) {
        console.error("[Dashboard] Error cargando visitantes:", e);
      }

      /* ===================== PRODUCTOS MÁS VISITADOS ===================== */
      try {
        const visitasProdSnap = await getDocs(
          collection(db, "visitantesProductos")
        );

        const conteo: Record<string, number> = {};

        visitasProdSnap.forEach((docSnap) => {
          const data = docSnap.data() as any;
          const productId = data.productId;
          if (!productId) return;
          conteo[productId] = (conteo[productId] ?? 0) + 1;
        });

        const mapa: Record<string, string> = {};
        productos.forEach((p: any) => (mapa[p.id] = p.nombre));

        const top: TopProducto[] = Object.entries(conteo)
          .map(([id, count]) => ({
            id,
            nombre: mapa[id] ?? "Producto sin nombre",
            count,
          }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10);

        setTopProductos(top);
      } catch (e) {
        console.error("[Dashboard] Error visitantesProductos:", e);
      }
    } catch (e) {
      console.error("Error cargando dashboard", e);
    }

    setLoading(false);
  }

  /* ------------------------------------------------------- */
  /* Cargar al iniciar */
  /* ------------------------------------------------------- */

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div className="space-y-8">

      {/* ======================================================= */}
      {/* HEADER */}
      {/* ======================================================= */}
      <div className="flex items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold text-[#181113]">
            Panel de administración
          </h1>
          <p className="text-sm text-[#9acbee]">Resumen general de la tienda.</p>
        </div>

        {/* ---- FECHA + BOTÓN RECARGAR ---- */}
        <div className="flex items-center gap-3">
          {!loading && (
            <span className="text-xs text-gray-400">
              Actualizado: {formatDateTime(new Date(), true)}
            </span>
          )}

          <button
            onClick={loadDashboard}
            className="text-xs px-3 py-1.5 rounded-lg bg-[#9acbee] text-white hover:bg-[#579DD5] transition font-medium active:scale-95"
          >
            Recargar
          </button>
        </div>
      </div>

      {/* ======================================================= */}
      {/* TARJETAS PRINCIPALES */}
      {/* ======================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

        {/* Ventas */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <p className="text-xs uppercase tracking-wide text-gray-400">
            Ventas totales
          </p>
          <p className="text-2xl font-semibold mt-1">
            ${resumen.ventasTotales.toLocaleString("es-MX")}
          </p>
          <p className="text-xs text-emerald-700 mt-1">
            Ingresos acumulados
          </p>
        </div>

        {/* Pendientes */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <p className="text-xs uppercase tracking-wide text-gray-400">
            Pedidos pendientes
          </p>
          <p className="text-2xl font-semibold mt-1">
            {resumen.pedidosPendientes}
          </p>
          <p className="text-xs text-amber-600 mt-1">
            Requieren atención
          </p>
        </div>

        {/* Productos activos */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <p className="text-xs uppercase tracking-wide text-gray-400">
            Productos activos
          </p>
          <p className="text-2xl font-semibold mt-1">
            {resumen.productosActivos}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Visibles en tienda
          </p>
        </div>

        {/* Cupones */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 md:row-span-2">
          <p className="text-xs uppercase tracking-wide text-gray-400">
            Cupones activos
          </p>

          <p className="text-2xl font-semibold mt-1">{cuponesTotales}</p>

          <p className="text-xs text-sky-700 mt-1 mb-3">
            Próximos a vencer
          </p>

          {cupones.length === 0 ? (
            <p className="text-gray-400 text-sm">No hay cupones próximos a vencer.</p>
          ) : (
            <ul className="space-y-3 mt-2">
              {cupones.map((c) => {
                const expDate = c.expiresAt ? toDateSafe(c.expiresAt) : null;

                return (
                  <li key={c.id} className="flex flex-col">
                    <span className="font-semibold text-[#181113] text-sm">
                      {c.code} — {c.percent > 0 ? `${c.percent}% OFF` : ""}{c.percent > 0 && c.freeShipping ? " + " : ""}{c.percent === 0 && c.freeShipping ? "Envío Gratis" : (c.freeShipping ? "Envío Gratis" : "")}
                    </span>

                    {expDate && (
                      <span className="text-xs text-gray-500 mt-0.5">
                        Expira el {format(expDate, "dd/MM/yyyy")}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Mensajes */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <p className="text-xs uppercase tracking-wide text-gray-400">
            Mensajes sin atender
          </p>
          <p className="text-2xl font-semibold mt-1">{mensajesPendientes}</p>
          <p className="text-xs text-rose-600 mt-1">Requieren respuesta</p>
        </div>

        {/* Noticia */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 md:col-span-2">
          <p className="text-xs uppercase tracking-wide text-gray-400">Noticia activa</p>
          <p className="text-sm font-medium mt-1">
            {noticiaActiva || "No hay noticias publicadas"}
          </p>
          <p className="text-xs text-gray-500 mt-1">Mostrada en la sección de noticias</p>
        </div>
      </div>

      {/* ======================================================= */}
      {/* GRÁFICA DE PEDIDOS + ÚLTIMOS PEDIDOS */}
      {/* ======================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfica pedidos */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 lg:col-span-2">
          <h2 className="text-lg font-semibold text-[#181113] mb-4">
            Pedidos últimos 30 días
          </h2>

          {loading ? (
            <p className="text-gray-400 text-sm">Cargando gráfica…</p>
          ) : chartData.length === 0 ? (
            <p className="text-gray-400 text-sm">Sin actividad reciente.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="fecha" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="pedidos"
                    stroke="#579dd5"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Últimos pedidos */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-[#181113] mb-3">
            Últimos pedidos
          </h2>

          {loading ? (
            <p className="text-gray-400 text-sm">Cargando…</p>
          ) : ultimosPedidos.length === 0 ? (
            <p className="text-gray-400 text-sm">Aún no hay pedidos.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {ultimosPedidos.map((p) => {
                const fechaTexto = formatDateTime(p.createdAt);

                // 👇 USAMOS EL CAMPO CALCULADO displayName
                const cliente = p.displayName || `Cliente ${p.id.slice(-4).toUpperCase()}`;

                return (
                  <li key={p.id} className="py-2 flex flex-col gap-1 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#181113] truncate" title={cliente}>
                        {cliente}
                      </span>
                      <span className="font-semibold text-emerald-700 ml-2">
                        ${Number(p.total ?? 0).toLocaleString("es-MX")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{fechaTexto}</span>
                      <span className="capitalize">
                        {p.status ? p.status.replace("_", " ") : "Sin estatus"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* ======================================================= */}
      {/* GRÁFICA VISITANTES + TARJETA TOP PRODUCTOS */}
      {/* ======================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* --- Gráfica visitantes --- */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 lg:col-span-2">
          <h2 className="text-lg font-semibold text-[#181113] mb-4">
            Visitantes últimos 30 días
          </h2>

          {loading ? (
            <p className="text-gray-400 text-sm">Cargando visitantes…</p>
          ) : visitasData.length === 0 ? (
            <p className="text-gray-400 text-sm">Sin registros de visitas.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={visitasData} margin={{ bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="fecha" />
                  <YAxis allowDecimals={false} />

                  <Tooltip content={() => null} />

                  <Line type="monotone" dataKey="web" stroke="#579dd5" strokeWidth={2} />
                  <Line type="monotone" dataKey="ios" stroke="#ec4899" strokeWidth={2} />
                  <Line type="monotone" dataKey="android" stroke="#10b981" strokeWidth={2} />

                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* --- Tarjeta total + productos más visitados --- */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col gap-6">

          {/* BLOQUE 1 */}
          <div className="text-center pb-4 border-b border-gray-100">
            <p className="text-xs uppercase tracking-wide text-gray-400">Total visitantes</p>

            <p className="text-4xl font-bold text-[#181113] mt-1">
              {visitasData.reduce((a, d) => a + d.total, 0)}
            </p>

            <p className="text-xs text-gray-500 mt-1">Últimos 30 días</p>
          </div>

          {/* BLOQUE 2 */}
          <div>
            <h3 className="text-sm font-semibold text-[#181113] mb-3">
              Productos más visitados
            </h3>

            {loading ? (
              <p className="text-gray-400 text-sm">Cargando…</p>
            ) : topProductos.length === 0 ? (
              <p className="text-gray-400 text-sm">Sin registros de visitas a productos.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {topProductos.slice(0, 10).map((p) => (
                  <li key={p.id} className="py-2 flex items-center justify-between">
                    <span className="font-medium text-sm text-[#181113]">
                      {p.nombre}
                    </span>
                    <span className="text-xs text-gray-500">{p.count} visitas</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}