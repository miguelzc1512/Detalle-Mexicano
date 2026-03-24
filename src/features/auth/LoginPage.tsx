import React, { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "@/firebase/firebase";
import { doc, setDoc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { AuthService } from "@/lib/auth-service";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const from = location.state?.from?.pathname || "/";

  useEffect(() => {
    if (user) {
      navigate(from, { replace: true });
    }
  }, [user, navigate, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const currentUser = userCredential.user;
      const platform = Capacitor.getPlatform();

      const userRef = doc(db, "users", currentUser.uid);
      await setDoc(userRef, {
        lastLogin: new Date().toISOString(),
        platform: platform
      }, { merge: true });

    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError("Correo o contraseña incorrectos.");
      } else if (err.code === 'auth/too-many-requests') {
        setError("Demasiados intentos. Intenta más tarde.");
      } else {
        setError("Ocurrió un error. Verifica tu conexión.");
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f9fafb] p-4 relative overflow-hidden">

      {/* --- FONDO MOSAICO --- */}
      <div
        className="absolute inset-0 z-0 opacity-10"
        style={{
          backgroundImage: "url('/fondo-login.svg')",
          backgroundRepeat: "repeat",
          backgroundSize: "400px",
          transform: "rotate(-12deg) scale(1.5)",
          transformOrigin: "center"
        }}
      />

      {/* 🔥 CORRECCIÓN: Área Segura para el Botón Volver 
          Usamos 'pt-[env(safe-area-inset-top)]' para bajarlo del Notch automáticamente.
          Y cambiamos 'absolute' a una posición más controlada o aumentamos el 'top'.
      */}
      <div className="absolute top-0 left-0 w-full z-20 pt-[env(safe-area-inset-top)]">
        <div className="p-4 md:p-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-[#181113] transition font-medium bg-white/50 backdrop-blur-md px-3 py-2 rounded-full shadow-sm border border-gray-100/50">
            <ArrowLeft size={16} />
            <span>Volver a la tienda</span>
          </Link>
        </div>
      </div>

      {/* 3. TARJETA DE LOGIN (z-10) */}
      <div className="w-full max-w-md bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 border border-gray-100 relative z-10 mt-10 md:mt-0">
        <div className="text-center mb-8">
          <img src="/logo-solo.svg" alt="Detalle Mexicano" className="h-16 w-auto mx-auto mb-4 object-contain" />

          <h1 className="text-2xl font-bold text-[#181113]">¡Hola de nuevo!</h1>
          <p className="text-gray-500 text-sm mt-2">
            Ingresa para ver tus pedidos y direcciones guardadas
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm text-center font-medium">
            {error}
          </div>
        )}

        {/* <div className="space-y-4 mb-6">
          <button
            type="button"
            onClick={async () => {
              setLoading(true);
              try { await AuthService.loginWithGoogle(); }
              catch (e) { console.error(e); setError("Error con Google"); }
              finally { setLoading(false); }
            }}
            className="w-full py-3 rounded-xl border border-gray-200 flex items-center justify-center gap-3 hover:bg-gray-50 font-medium transition-colors bg-white text-black"
          >
            <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="G" />
            Continuar con Google
          </button>

          <button
            type="button"
            onClick={async () => {
              setLoading(true);
              try { await AuthService.loginWithApple(); }
              catch (e) { console.error(e); setError("Error con Apple"); }
              finally { setLoading(false); }
            }}
            className="w-full py-3 rounded-xl bg-black text-white flex items-center justify-center gap-3 hover:opacity-90 font-medium transition-opacity"
          >
            <img src="https://www.svgrepo.com/show/445136/apple.svg" className="w-5 h-5 invert" alt="A" />
            Continuar con Apple
          </button>

          <button
            type="button"
            onClick={async () => {
              setLoading(true);
              try { await AuthService.loginWithFacebook(); }
              catch (e) { console.error(e); setError("Error con Facebook"); }
              finally { setLoading(false); }
            }}
            className="w-full py-3 rounded-xl bg-[#1877F2] text-white flex items-center justify-center gap-3 hover:bg-[#166fe5] font-medium transition-colors"
          >
            <img src="https://www.svgrepo.com/show/475647/facebook-color.svg" className="w-5 h-5 brightness-200 contrast-200" alt="F" />
            Continuar con Facebook
          </button>
        </div>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-100"></div></div>
          <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-gray-400">o con correo</span></div>
        </div> */}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#181113] mb-2">
              Correo Electrónico
            </label>
            <input
              type="email"
              required
              className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#9acbee] focus:border-transparent outline-none transition-all placeholder:text-gray-400"
              placeholder="nombre@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-semibold text-[#181113]">
                Contraseña
              </label>
            </div>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#9acbee] focus:border-transparent outline-none transition-all placeholder:text-gray-400 pr-12"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#7E9FD0] transition-colors focus:outline-none"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#9acbee] hover:bg-[#8bbcdb] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-blue-100 hover:shadow-xl disabled:opacity-70 disabled:cursor-not-allowed mt-2 transform active:scale-[0.98]"
          >
            {loading ? "Entrando..." : "Iniciar Sesión"}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-gray-100 text-center">
          <p className="text-gray-500 text-sm">
            ¿No tienes cuenta?{" "}
            <Link
              to="/registro"
              className="text-[#579dd5] font-bold hover:text-[#9acbee] hover:underline transition-colors"
            >
              Crear cuenta gratis
            </Link>
          </p>

          <div className="mt-6 text-xs text-gray-400">
            <Link to="/politica-de-privacidad" className="hover:text-gray-600 underline">Política de Privacidad</Link> &bull; <Link to="/politica-de-privacidad" className="hover:text-gray-600 underline">Términos y Condiciones</Link>
          </div>
        </div>
      </div>
    </div>
  );
}