// src/components/Navbar.tsx
import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { auth, db } from "@/firebase/firebase";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
// 👇 IMPORTANTE: Agregamos 'Mail' de nuevo para Contacto
import { ShoppingCart, Store, User, Mail, Menu, X } from "lucide-react";

export default function Navbar() {
  const [canAccessBackoffice, setCanAccessBackoffice] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false); // 🍔 Estado del menú
  const [cartCount, setCartCount] = useState(0);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  // 👇 Nuevo estado para el nombre
  const [userName, setUserName] = useState<string>("");
  const location = useLocation();

  // 🔐 Control de autenticación y rol
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setCurrentUser(u);

      if (!u) {
        setCanAccessBackoffice(false);
        setUserName(""); // Limpiar nombre si sale
        return;
      }

      // 👋 Lógica para el nombre
      const name = u.displayName
        ? u.displayName.split(" ")[0]  // Primer nombre
        : (u.email?.split("@")[0] || "Usuario"); // O parte del email
      setUserName(name);

      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) {
          const data = snap.data() as any;
          setCanAccessBackoffice(data.role === "admin" || data.role === "observer");

          // Si el nombre no venía en auth pero sí en DB, lo actualizamos
          if (!u.displayName && data.nombre) {
            setUserName(data.nombre.split(" ")[0]);
          }
        } else {
          setCanAccessBackoffice(false);
        }
      } catch {
        setCanAccessBackoffice(false);
      }
    });

    return () => {
      unsub();
    };
  }, []);

  // 🛒 Contador del carrito
  useEffect(() => {
    const compute = () => {
      try {
        const arr = JSON.parse(localStorage.getItem("cart") || "[]");
        setCartCount(
          Array.isArray(arr)
            ? arr.reduce((n: number, i: any) => n + (i.cantidad || 0), 0)
            : 0
        );
      } catch {
        setCartCount(0);
      }
    };

    compute();

    const onCartCount = (e: Event) => {
      const d = (e as CustomEvent).detail;
      typeof d?.count === "number" ? setCartCount(d.count) : compute();
    };

    const onLegacy = () => compute();
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === "cart") compute();
    };

    window.addEventListener("cart:count", onCartCount as EventListener);
    window.addEventListener("cartUpdated", onLegacy);
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener("cart:count", onCartCount as EventListener);
      window.removeEventListener("cartUpdated", onLegacy);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const isActive = (path: string) => location.pathname.startsWith(path);

  // 👇 Lógica del link: Si está logueado va a "/mi-cuenta", si no, a "/login"
  // 👇 Lógica del link: Si está logueado va a "/mi-cuenta", si no, a "/login"
  const userLink = currentUser ? "/mi-cuenta" : "/login";

  // 👇 Lógica de Scroll (Mobile): Ocultar al bajar, mostrar al subir
  const [showNavbar, setShowNavbar] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  useEffect(() => {
    const controlNavbar = () => {
      if (typeof window !== "undefined") {
        const currentScrollY = window.scrollY;

        if (currentScrollY > lastScrollY && currentScrollY > 50) {
          // Scrolling down & past 50px
          setShowNavbar(false);
        } else {
          // Scrolling up
          setShowNavbar(true);
        }
        setLastScrollY(currentScrollY);
      }
    };

    window.addEventListener("scroll", controlNavbar);
    return () => window.removeEventListener("scroll", controlNavbar);
  }, [lastScrollY]);

  return (
    <>
      {/* ----- Header móvil (Top) ----- */}
      {/* ----- Header móvil (Top) ----- */}
      {/* Removed conditional to allow scroll-aware header on product pages */}
      {/* ----- Header móvil (Top) ----- */}
      {/* Removed conditional to allow scroll-aware header on product pages */}
      <div
        className={`md:hidden fixed top-0 inset-x-0 z-50 bg-white pt-[env(safe-area-inset-top)] transition-transform duration-300 ${showNavbar ? "translate-y-0" : "-translate-y-full"
          }`}
      >
        <div className="h-[56px] flex items-center justify-between px-4 border-b border-gray-100 shadow-sm relative">
          {/* Burger Menu Button */}
          <button
            onClick={() => setIsMenuOpen(true)}
            className="p-2 text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
          >
            <Menu size={24} />
          </button>

          <Link to="/" aria-label="Inicio" className="absolute left-1/2 -translate-x-1/2">
            <img src="/logo.svg" alt="Detalle Mexicano" className="h-10 w-auto" />
          </Link>

          {/* Mobile Cart Icon */}
          <Link
            to="/carrito"
            className="p-2 text-gray-600 relative"
          >
            <ShoppingCart size={24} />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#579DD5] text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full leading-none">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* ----- Mobile Menu Overlay ----- */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-[60] z-50 md:hidden">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsMenuOpen(false)} />

          {/* Drawer */}
          <div className="absolute top-0 left-0 bottom-0 w-[50%] max-w-[260px] bg-white shadow-2xl flex flex-col pt-[env(safe-area-inset-top)] animate-in slide-in-from-left duration-300">

            {/* Header: Just Close Button */}
            <div className="p-5 flex justify-end">
              <button
                onClick={() => setIsMenuOpen(false)}
                className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-50 rounded-full transition-all"
              >
                <X size={28} strokeWidth={1.5} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-6 py-2 space-y-6">
              <Link
                to="/"
                className="flex items-center gap-4 text-[#181113] font-bold text-2xl"
                onClick={() => setIsMenuOpen(false)}
              >
                <img src="/logo-solo.svg" alt="Inicio" className="w-6 h-6 object-contain opacity-50" />
                Inicio
              </Link>

              <Link
                to="/tienda"
                className="flex items-center gap-4 text-[#181113] font-bold text-2xl hover:text-[#9acbee] transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                <Store size={24} strokeWidth={2} className="text-[#9acbee]" />
                Tienda
              </Link>

              <Link
                to="/contacto"
                className="flex items-center gap-4 text-[#181113] font-bold text-2xl hover:text-[#9acbee] transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                <Mail size={24} strokeWidth={2} className="text-[#9acbee]" />
                Contacto
              </Link>
            </nav>

            {/* Login at Bottom */}
            <div className="p-6 border-t border-gray-100 pb-[calc(24px+env(safe-area-inset-bottom))]">
              <Link
                to={userLink}
                className="flex items-center gap-4 text-[#181113] font-bold text-2xl hover:text-[#9acbee] transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                <User size={24} strokeWidth={2} className="text-[#9acbee]" />
                {currentUser ? (userName || "Mi Cuenta") : "Entrar"}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ----- Header Desktop ----- */}
      <header className="hidden md:relative md:flex md:items-center md:justify-between md:border-b md:border-[#f4f0f1] md:px-10 md:py-3 md:bg-white">
        <Link to="/" className="flex items-center gap-2">
          <img src="/logo.svg" alt="Detalle Mexicano" className="h-16 w-auto" />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#181113] absolute left-1/2 transform -translate-x-1/2">
          <Link to="/tienda" className="hover:text-[#9acbee] transition">Tienda</Link>
          <Link to="/contacto" className="hover:text-[#9acbee] transition">Contacto</Link>
          <Link to="/about" className="hover:text-[#9acbee] transition">Nosotros</Link>
          {canAccessBackoffice && (
            <Link to="/admin" className="text-[#9acbee] font-semibold hover:underline">Backoffice</Link>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-3 ml-auto">
          {/* Icono Usuario Desktop */}
          <Link
            to={userLink}
            className={`p-2 rounded-xl hover:bg-[#f4f0f1] transition flex items-center gap-2 ${isActive("/mi-cuenta") ? "bg-gray-100 text-[#9acbee]" : "text-[#181113]"
              }`}
            title={currentUser ? "Mi Cuenta" : "Iniciar Sesión"}
          >
            <User className="w-5 h-5" />

            {/* 👇 AQUÍ EL CAMBIO PARA DESKTOP */}
            <span className="text-xs font-medium max-w-[100px] truncate">
              {currentUser ? `¡Hola, ${userName}!` : "Entrar"}
            </span>
          </Link>

          {/* Carrito Desktop */}
          <Link
            to="/carrito"
            className="relative p-2 rounded-xl hover:bg-[#f4f0f1] transition"
            aria-label="Carrito"
          >
            <ShoppingCart className="w-5 h-5 text-[#181113]" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#579DD5] text-white text-[10px] leading-none font-bold rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* ----- Bottom Bar móvil (OCULTA) ----- */}
      {/* 
      {!location.pathname.startsWith("/producto/") && (
        <nav ...> ... </nav>
      )}
      */}

      {/* ----- Spacer móvil (OCULTO) ----- */}
      {/* 
      {!location.pathname.startsWith("/producto/") && (
        <div className="md:hidden h-20" aria-hidden />
      )}
      */}
    </>
  );
}