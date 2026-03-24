import React, { useEffect, useState } from "react";
import { FaInstagram, FaWhatsapp, FaFacebookF } from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import LoginModal from "./LoginModal";
import { auth, db } from "@/firebase/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

export default function Footer() {
  const year = new Date().getFullYear();
  const navigate = useNavigate();

  const [showLogin, setShowLogin] = useState(false);

  // Redirige a /admin SOLO si el login fue iniciado desde este footer
  useEffect(() => {
    if (!showLogin || !auth) return;

    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) return;

      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        const role = snap.exists() ? (snap.data() as any).role : null;

        setShowLogin(false);

        if (role === "admin" || role === "observer") {
          navigate("/admin", { replace: true });
        }
      } catch {
        setShowLogin(false);
      }
    });

    return () => {
      if (unsub) unsub();
    };
  }, [showLogin, navigate]);

  return (
    <>
      {/* Footer (solo desktop) */}
      <footer className="hidden md:block bg-[#fafafa] border-t border-gray-200 text-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-3">
            {/* Izquierda */}
            <div className="justify-self-start whitespace-nowrap">
              <span className="font-semibold text-gray-800">
                Detalle Mexicano®
              </span>
              <div>
              </div>
            </div>

            {/* Centro */}
            <div className="justify-self-center text-gray-500">
              © {year} Detalle Mexicano®. Todos los derechos reservados.
              <div className="flex gap-2 text-xs mt-1">
                <Link to="/politica-de-privacidad" className="hover:text-gray-700 underline">Política de Privacidad</Link>
                <span>&bull;</span>
                <Link to="/politica-de-privacidad" className="hover:text-gray-700 underline">Términos y Condiciones</Link>
              </div>
            </div>

            {/* Derecha */}
            <div className="justify-self-end flex items-center gap-4 text-gray-600">
              <a
                href="https://www.instagram.com/detalle_mexicano/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-pink-500"
                aria-label="Instagram"
              >
                <FaInstagram size={18} />
              </a>

              <a
                href="https://www.facebook.com/detallemexicanooficial"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-blue-600"
                aria-label="Facebook"
              >
                <FaFacebookF size={18} />
              </a>

              <a
                href="https://wa.me/525547919860"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-green-500"
                aria-label="WhatsApp"
              >
                <FaWhatsapp size={18} />
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* 🔴 Modal FUERA del footer (clave para evitar bugs) */}
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </>
  );
}