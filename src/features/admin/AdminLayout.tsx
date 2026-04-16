// src/features/admin/AdminLayout.tsx
import React, { useEffect, useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  LogOut,
  ChevronDown,
} from "lucide-react";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/firebase/firebase";

/* =======================
   TIPOS
======================= */
type Role = "admin" | "observer" | null;

type MenuGroupProps = {
  title: string;
  children: React.ReactNode;
};

/* =======================
   COMPONENTE MENU GROUP
======================= */
function MenuGroup({ title, children }: MenuGroupProps) {
  const [open, setOpen] = useState(false);

  // Truco: Abrimos el menú por defecto si no es "Ventas" (opcional)
  // O simplemente lo dejamos cerrado. Aquí lo dejo como state simple.

  return (
    <div className="space-y-1">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-2 text-xs font-semibold uppercase text-[#9acbee] hover:text-[#579DD5] transition"
      >
        <span>{title}</span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${open ? "rotate-180" : "rotate-0"
            }`}
        />
      </button>

      {/* Si quieres que los menús estén abiertos por defecto, cambia useState(true) arriba */}
      {open && (
        <div className="flex flex-col gap-1 pl-2">
          {children}
        </div>
      )}
    </div>
  );
}

/* =======================
   ADMIN LAYOUT
======================= */
export default function AdminLayout() {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>(null);

  /* ===== Obtener rol ===== */
  useEffect(() => {
    if (!auth) return;

    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setRole(null);
        return;
      }

      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (!snap.exists()) {
          setRole(null);
          return;
        }

        const r = String((snap.data() as any).role || "")
          .trim()
          .toLowerCase();

        setRole(r === "admin" || r === "observer" ? (r as Role) : null);
      } catch {
        setRole(null);
      }
    });

    return () => unsub();
  }, []);

  const handleLogout = async () => {
    if (auth) await signOut(auth);
    navigate("/");
  };

  const isAdmin = role === "admin";
  const isObserver = role === "observer";

  return (
    <div className="min-h-screen flex bg-gray-50">
      {/* ================= SIDEBAR ================= */}
      <aside className="w-64 bg-white border-r border-[#f4f0f1] p-6 flex flex-col justify-between shadow-sm h-screen sticky top-0 overflow-y-auto">
        <div className="space-y-6">
          {/* Volver a tienda */}
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-sm text-[#181113] hover:text-[#579DD5]"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a tienda
          </button>

          {/* Header */}
          <div>
            <h2 className="text-2xl font-bold text-[#181113]">Backoffice</h2>
            <p className="text-sm text-[#9acbee]">
              {isObserver ? "Vista de solo lectura" : "Gestión interna"}
            </p>
          </div>

          {/* ================= NAV ================= */}
          <nav className="flex flex-col gap-4 text-sm font-medium text-[#181113]">
            {/* Dashboard - siempre visible */}
            <Link
              to="/admin"
              className="px-4 py-2 rounded-xl hover:bg-[#dbedf9] transition"
            >
              Dashboard
            </Link>

            {/* ================= Ventas ================= */}
            <MenuGroup title="Ventas">
              <Link
                to="/admin/pedidos"
                className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
              >
                Pedidos
              </Link>

              {isAdmin && (
                <>
                  <Link
                    to="/admin/descuentos"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Descuentos
                  </Link>
                  <Link
                    to="/admin/condicionantes"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Condicionantes
                  </Link>
                </>
              )}
            </MenuGroup>

            {/* ================= SOLO ADMIN ================= */}
            {isAdmin && (
              <>
                {/* Productos */}
                <MenuGroup title="Productos">
                  <Link
                    to="/admin/productos"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Productos
                  </Link>

                  <Link
                    to="/admin/last-chance"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Productos de último momento
                  </Link>

                  <Link
                    to="/admin/inventario"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Inventario
                  </Link>
                </MenuGroup>

                {/* Contenido */}
                <MenuGroup title="Contenido">
                  <Link
                    to="/admin/inicio"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Página de inicio
                  </Link>

                  <Link
                    to="/admin/ai-banners"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Generador IA
                  </Link>

                  <Link
                    to="/admin/noticias"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Noticias
                  </Link>
                </MenuGroup>

                {/* Logística */}
                <MenuGroup title="Logística">
                  <Link
                    to="/admin/codigos-postales"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Códigos postales
                  </Link>

                  <Link
                    to="/admin/delivery-disabled-days"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Fechas de entrega
                  </Link>
                </MenuGroup>

                {/* Comunicación */}
                <MenuGroup title="Comunicación">
                  <Link
                    to="/admin/mensajes"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Mensajes
                  </Link>



                  <Link
                    to="/admin/notificaciones"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Notificaciones
                  </Link>
                </MenuGroup>

                {/* Herramientas */}
                <MenuGroup title="Herramientas">
                  <Link
                    to="/admin/email-manual"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Email Manual
                  </Link>
                  <Link
                    to="/admin/order-tools"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Gestor de Pedidos
                  </Link>
                  <Link
                    to="/admin/storage-manager"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9]"
                  >
                    Gestor de Imágenes
                  </Link>
                </MenuGroup>

                {/* Usuarios (AHORA ACTIVO) */}
                <MenuGroup title="Usuarios">
                  <Link
                    to="/admin/usuarios"
                    className="px-4 py-2 rounded-xl hover:bg-[#dbedf9] text-[#181113]"
                  >
                    Cuentas de usuario
                  </Link>
                </MenuGroup>
              </>
            )}
          </nav>
        </div>

        {/* ================= LOGOUT ================= */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-sm text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl transition mt-auto"
        >
          <LogOut className="w-4 h-4" />
          Salir
        </button>
      </aside>

      {/* ================= MAIN ================= */}
      <main className="flex-1 p-8 overflow-y-auto h-screen">
        <div className="max-w-7xl mx-auto bg-white rounded-2xl shadow p-6 min-h-[calc(100vh-4rem)]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}