// src/features/auth/RegisterPage.tsx
import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/firebase/firebase";
import { useAuth } from "@/context/AuthContext";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { AuthService } from "@/lib/auth-service";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Newsletter activo por defecto
  const [newsletter, setNewsletter] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (!birthDate) {
      setError("Por favor ingresa tu fecha de nacimiento.");
      return;
    }
    if (!acceptTerms) {
      setError("Debes aceptar los términos y condiciones para continuar.");
      return;
    }

    setLoading(true);

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const newUser = userCredential.user;
      const platform = Capacitor.getPlatform();

      await updateProfile(newUser, { displayName: name });

      await setDoc(doc(db, "users", newUser.uid), {
        uid: newUser.uid,
        name: name,
        email: email,
        birthDate: birthDate,
        role: "customer",
        newsletter: newsletter,
        createdAt: new Date().toISOString(),
        platform: platform
      });

      navigate("/");

    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setError("Este correo ya está registrado.");
      } else if (err.code === "auth/weak-password") {
        setError("La contraseña es muy débil.");
      } else if (err.code === "auth/invalid-email") {
        setError("El correo no es válido.");
      } else {
        setError("Error al crear la cuenta. Intenta nuevamente.");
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

      {/* 🔥 CORRECCIÓN: Botón Volver con Área Segura (Safe Area) */}
      <div className="absolute top-0 left-0 w-full z-20 pt-[env(safe-area-inset-top)]">
        <div className="p-4 md:p-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-[#181113] transition font-medium bg-white/50 backdrop-blur-md px-3 py-2 rounded-full shadow-sm border border-gray-100/50">
            <ArrowLeft size={16} />
            <span>Volver a la tienda</span>
          </Link>
        </div>
      </div>

      {/* TARJETA DE REGISTRO (Agregamos mt-16 para separarla del botón en móviles) */}
      <div className="w-full max-w-md bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 border border-gray-100 relative z-10 my-8 mt-20 md:mt-8">
        <div className="text-center mb-6">
          <img src="/logo-solo.svg" alt="Logo" className="h-14 w-auto mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-[#181113]">Crear Cuenta</h1>
          <p className="text-gray-500 text-sm mt-2">
            Únete para gestionar tus pedidos fácilmente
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
            Registrarme con Google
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

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* NOMBRE */}
          <div>
            <label className="block text-sm font-semibold text-[#181113] mb-2">Nombre Completo</label>
            <input
              type="text"
              required
              className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#9acbee] focus:border-transparent outline-none transition-all placeholder:text-gray-400"
              placeholder="Ej. Juan Pérez"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* EMAIL */}
          <div>
            <label className="block text-sm font-semibold text-[#181113] mb-2">Correo Electrónico</label>
            <input
              type="email"
              required
              className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#9acbee] focus:border-transparent outline-none transition-all placeholder:text-gray-400"
              placeholder="nombre@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {/* FECHA NACIMIENTO */}
          <div>
            <label className="block text-sm font-semibold text-[#181113] mb-2">Fecha de Nacimiento</label>
            <input
              type="date"
              required
              className={`w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#9acbee] focus:border-transparent outline-none transition-all ${!birthDate ? 'text-gray-400' : 'text-[#181113]'}`}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>

          {/* CONTRASEÑA */}
          <div>
            <label className="block text-sm font-semibold text-[#181113] mb-2">Contraseña</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#9acbee] focus:border-transparent outline-none transition-all placeholder:text-gray-400 pr-12"
                placeholder="Mínimo 6 caracteres"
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

          {/* CONFIRMAR CONTRASEÑA */}
          <div>
            <label className="block text-sm font-semibold text-[#181113] mb-2">Confirmar Contraseña</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#9acbee] focus:border-transparent outline-none transition-all placeholder:text-gray-400 pr-12"
                placeholder="Repite tu contraseña"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#7E9FD0] transition-colors focus:outline-none"
              >
                {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {/* CHECKBOXES */}
          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3">
              <div className="flex items-center h-5">
                <input
                  id="newsletter"
                  type="checkbox"
                  checked={newsletter}
                  onChange={(e) => setNewsletter(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-[#9acbee] focus:ring-[#9acbee]"
                />
              </div>
              <label htmlFor="newsletter" className="text-sm text-gray-600 select-none cursor-pointer">
                Quiero recibir ofertas y novedades por correo electrónico.
              </label>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex items-center h-5">
                <input
                  id="terms"
                  type="checkbox"
                  required
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-[#9acbee] focus:ring-[#9acbee]"
                />
              </div>
              <label htmlFor="terms" className="text-sm text-gray-600 select-none">
                He leído y acepto la <Link to="/politica-de-privacidad" className="text-[#579dd5] font-bold hover:underline">Política de Privacidad</Link> y los términos de servicio.
              </label>
            </div>
          </div>

          {/* BOTÓN REGISTRARME */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#9acbee] hover:bg-[#8bbcdb] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-blue-100 hover:shadow-xl disabled:opacity-70 disabled:cursor-not-allowed mt-4 transform active:scale-[0.98]"
          >
            {loading ? "Creando cuenta..." : "Registrarme"}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-gray-100 text-center">
          <p className="text-gray-500 text-sm">
            ¿Ya tienes cuenta?{" "}
            <Link
              to="/login"
              className="text-[#579dd5] font-bold hover:text-[#9acbee] hover:underline transition-colors"
            >
              Inicia Sesión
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