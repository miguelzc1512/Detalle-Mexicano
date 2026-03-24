import React, { useEffect, useState } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import { Package, Truck, User, CheckCircle2, Clock, XCircle, Info } from "lucide-react";

interface OrderItem {
  name?: string;
  nombre?: string;
  quantity?: number;
  cantidad?: number;
}

interface Order {
  id: string;
  orderNumber?: string;
  buyerEmail: string;
  createdAt: string;
  total: number;
  status?: string;
  address?: {
    full: string;
    street?: string;
    city?: string;
    postalCode?: string;
    neighborhood?: string;
    state?: string;
  };
  items?: OrderItem[];
  deliveryDate?: string;
  deliverySlot?: string;
  driverName?: string;
}

interface OrdersSectionProps {
  userEmail: string | null | undefined;
}

export default function OrdersSection({ userEmail }: OrdersSectionProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [infoId, setInfoId] = useState<string | null>(null);

  useEffect(() => {
    if (!userEmail) return;

    const fetchOrders = async () => {
      try {
        const q = query(
          collection(db, "pedidos"),
          where("buyerEmail", "==", userEmail)
        );

        const querySnapshot = await getDocs(q);
        const ordersData: Order[] = [];

        querySnapshot.forEach((doc) => {
          const data = doc.data();
          const statusRaw = (data.status || "pending").toLowerCase().trim();

          // Ocultar pedidos en proceso de captura (no finalizados)
          if (statusRaw === "capturando") return;

          // Filtro opcional para ocultar rechazados (descomentar si se desea)
          // if (statusRaw === "rechazado_por_stock") return;

          ordersData.push({
            id: doc.id,
            orderNumber: data.orderNumber,
            buyerEmail: data.buyerEmail,
            createdAt: data.createdAt || "",
            total: data.total || 0,
            status: data.status || "pending",
            address: data.address || {},
            items: data.items || [],
            deliveryDate: data.deliveryDate,
            deliverySlot: data.deliverySlot,
            driverName: data.driverName
          } as Order);
        });

        ordersData.sort((a, b) => {
          const dateA = new Date(a.createdAt).getTime();
          const dateB = new Date(b.createdAt).getTime();
          const safeDateA = isNaN(dateA) ? 0 : dateA;
          const safeDateB = isNaN(dateB) ? 0 : dateB;
          return safeDateB - safeDateA;
        });

        setOrders(ordersData);
      } catch (error) {
        console.error("Error cargando pedidos:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [userEmail]);

  // 👇 LÓGICA DE ESTADOS MEJORADA (Usamos .includes para ser más flexibles)
  const getStatusStyle = (status: string = "pending") => {
    const s = status.toLowerCase().trim();

    // 1. ENTREGADO (Verde)
    if (s.includes("entregado") || s.includes("delivered")) {
      return {
        bg: "bg-emerald-50 text-emerald-700 border border-emerald-200",
        label: "Entregado",
        icon: <CheckCircle2 size={14} />
      };
    }

    // 2. EN CAMINO / ENVIADO (Azul)
    // Ahora detecta "en_camino", "en ruta", "shipped", "enviado", etc.
    if (s.includes("camino") || s.includes("enviado") || s.includes("shipped") || s.includes("ruta") || s.includes("transit")) {
      return {
        bg: "bg-blue-50 text-blue-700 border border-blue-200",
        label: "En Camino",
        icon: <Truck size={14} />
      };
    }

    // 3. CONFIRMADO / PROCESANDO (Índigo/Morado - Ya pagado y validado)
    if (s.includes("confirmado") || s.includes("confirmed") || s.includes("pagado") || s.includes("aceptado") || s.includes("procesando")) {
      let label = "Confirmado";
      if (s.includes("procesando")) label = "Procesando";
      if (s.includes("aceptado")) label = "Aceptado";

      return {
        bg: "bg-indigo-50 text-indigo-700 border border-indigo-200",
        label: label,
        icon: <CheckCircle2 size={14} />
      };
    }

    // 4. CANCELADO (Rojo) - Solo si fue cancelado manualmente desde Backoffice
    // Los errores automáticos (rechazado_por_stock, error_procesamiento) caerán en default (Procesando)
    if (s === "cancelado") {
      return {
        bg: "bg-red-50 text-red-700 border border-red-200",
        label: "Cancelado",
        icon: <XCircle size={14} />
      };
    }

    // 5. DEFAULT / PENDIENTE (Naranja)
    return {
      bg: "bg-amber-50 text-amber-700 border border-amber-200",
      label: "Procesando",
      icon: <Clock size={14} />
    };
  };

  const formatCreatedDate = (dateString: string) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "";
      return new Intl.DateTimeFormat("es-MX", {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true
      }).format(date);
    } catch { return ""; }
  };

  const formatDeliveryDate = (dateString: string) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      return date.toLocaleDateString("es-MX", {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch { return dateString; }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-[#7E9FD0] rounded-full animate-spin"></div>
        <p className="text-sm">Buscando tus pedidos...</p>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="text-center py-16 px-4 border-2 border-dashed border-gray-100 rounded-2xl bg-gray-50/50">
        <div className="w-16 h-16 bg-[#B9D3EE]/20 text-[#7E9FD0] rounded-full flex items-center justify-center mx-auto mb-4">
          <Package size={32} />
        </div>
        <h3 className="text-lg font-bold text-[#181113] mb-1">Aún no tienes pedidos activos</h3>
        <p className="text-gray-500 text-sm max-w-xs mx-auto">
          No encontramos pedidos recientes.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-[#181113] mb-6">Mis Pedidos</h2>

      <div className="space-y-6">
        {orders.map((order) => {
          const statusStyle = getStatusStyle(order.status || "pending");

          return (
            <div
              key={order.id}
              className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-200"
            >
              {/* === HEADER === */}
              <div className="flex flex-wrap items-start justify-between gap-4 mb-2">
                <div>
                  <h3 className="text-lg font-extrabold text-[#181113]">
                    #{order.orderNumber ? order.orderNumber.toUpperCase() : order.id.slice(0, 6).toUpperCase()}
                  </h3>
                  <div className="text-sm text-gray-500 mt-1">
                    {formatCreatedDate(order.createdAt)}
                  </div>
                  <div className="text-xs text-[#7E9FD0] mt-0.5 font-medium">
                    {order.buyerEmail}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  {/* Badge Estatus */}
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 ${statusStyle.bg}`}>
                      {statusStyle.icon}
                      {statusStyle.label}
                    </span>
                    {statusStyle.label === "Cancelado" && (
                      <button
                        onClick={() => setInfoId(infoId === order.id ? null : order.id)}
                        className="text-red-400 hover:text-red-600 transition-colors"
                        title="Más información"
                      >
                        <Info size={16} />
                      </button>
                    )}
                  </div>

                  {/* Mensaje de Cancelación */}
                  {infoId === order.id && statusStyle.label === "Cancelado" && (
                    <div className="text-xs text-red-600 text-right bg-red-50 p-2 rounded-lg border border-red-100 max-w-[250px] animate-in slide-in-from-right-2">
                      Lamentamos que tu pedido haya sido cancelado.
                      <br />
                      Por favor ponte en contacto con nosotros para mayor información:
                      <a href="mailto:contacto@detallemexicano.com" className="font-bold hover:underline block mt-1">
                        contacto@detallemexicano.com
                      </a>
                    </div>
                  )}

                  {/* Precio */}
                  <span className="text-lg font-bold text-[#181113]">
                    ${Number(order.total || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* === PRODUCTOS === */}
              <div className="bg-gray-50 rounded-xl p-4 my-4">
                {order.items && order.items.length > 0 ? (
                  <div className="space-y-2">
                    {order.items.map((item, index) => (
                      <div key={index} className="text-sm text-gray-700 font-medium flex items-start gap-2">
                        <span className="text-gray-400 font-normal">
                          {item.cantidad || item.quantity || 1}x
                        </span>
                        <span>
                          {item.nombre || item.name || "Producto sin nombre"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 italic">Detalle de productos no disponible</p>
                )}
              </div>

              {/* === DIRECCIÓN === */}
              <div className="mb-4">
                <h4 className="text-sm font-bold text-[#181113] mb-1">Dirección:</h4>
                <p className="text-sm text-gray-600 leading-relaxed">
                  {order.address?.full || (
                    <>
                      {order.address?.street} {order.address?.neighborhood}, {order.address?.city}, {order.address?.state}, CP {order.address?.postalCode}
                    </>
                  ) || "Dirección no registrada"}
                </p>
              </div>

              {/* === FOOTER DE ENTREGA === */}
              {(order.deliveryDate || order.driverName) && (
                <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4">

                  {order.deliveryDate && (
                    <div className="flex items-center gap-1.5 text-sm text-gray-700 font-medium">
                      <Truck size={16} className="text-gray-400" />
                      <span>
                        Entrega: <span className="font-bold">{formatDeliveryDate(order.deliveryDate)}</span>
                        {order.deliverySlot && <span className="text-gray-500 font-normal"> • {order.deliverySlot}</span>}
                      </span>
                    </div>
                  )}

                  {order.driverName && (
                    <div className="flex items-center gap-1.5 text-sm text-gray-900 font-bold ml-auto">
                      <User size={16} className="text-gray-400" />
                      {order.driverName}
                    </div>
                  )}
                </div>
              )}

            </div>
          );
        })}
      </div>
    </div>
  );
}