import React from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/firebase/firebase";  // <-- ruta corregida
import { useNavigate } from "react-router-dom";

const MyAccountPage = () => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      if (auth) {
  await signOut(auth);
 } else {
   console.warn("Auth no disponible en nativo.");
 }
      navigate("/");
    } catch (err) {
      console.error("Error al cerrar sesión", err);
    }
  };

  return (
    <div className="flex min-h-screen bg-white">
      <aside className="w-80 p-6 border-r border-[#f4f0f1] bg-white">
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-[#181113] text-base font-medium">Corazón María</h1>
            <p className="text-[#89616b] text-sm">Artesanías Mexicanas</p>
          </div>
          <nav className="flex flex-col gap-2">
            <a className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#f4f0f1] text-sm font-medium text-[#181113]">
              Mi cuenta
            </a>
            <a className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-[#181113]">
              Direcciones
            </a>
            <a className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-[#181113]">
              Pedidos
            </a>
            <a className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-[#181113]">
              Seguimiento
            </a>
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-[#181113] hover:bg-[#f4f0f1] rounded-xl"
            >
              Cerrar sesión
            </button>
          </nav>
        </div>
      </aside>

      <main className="flex-1 p-6 max-w-[960px] mx-auto">
        <h2 className="text-[#181113] text-[32px] font-bold leading-tight mb-6">Mi cuenta</h2>

        <section className="mb-10">
          <h3 className="text-lg font-bold text-[#181113] mb-4">Información personal</h3>
          <div className="space-y-4 max-w-[480px]">
            <input
              type="text"
              placeholder="Nombre"
              className="form-input w-full h-14 rounded-xl border border-[#e6dbde] p-4 placeholder:text-[#89616b]"
            />
            <input
              type="email"
              placeholder="Correo electrónico"
              className="form-input w-full h-14 rounded-xl border border-[#e6dbde] p-4 placeholder:text-[#89616b]"
            />
            <input
              type="tel"
              placeholder="Teléfono"
              className="form-input w-full h-14 rounded-xl border border-[#e6dbde] p-4 placeholder:text-[#89616b]"
            />
            <button className="h-10 px-4 rounded-xl bg-[#d41142] text-white font-bold text-sm">
              Guardar cambios
            </button>
          </div>
        </section>

        <section>
          <h3 className="text-lg font-bold text-[#181113] mb-4">Cambiar contraseña</h3>
          <div className="space-y-4 max-w-[480px]">
            <input
              type="password"
              placeholder="Contraseña actual"
              className="form-input w-full h-14 rounded-xl border border-[#e6dbde] p-4 placeholder:text-[#89616b]"
            />
            <input
              type="password"
              placeholder="Nueva contraseña"
              className="form-input w-full h-14 rounded-xl border border-[#e6dbde] p-4 placeholder:text-[#89616b]"
            />
            <input
              type="password"
              placeholder="Confirmar nueva contraseña"
              className="form-input w-full h-14 rounded-xl border border-[#e6dbde] p-4 placeholder:text-[#89616b]"
            />
            <button className="h-10 px-4 rounded-xl bg-[#d41142] text-white font-bold text-sm">
              Cambiar contraseña
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default MyAccountPage;
