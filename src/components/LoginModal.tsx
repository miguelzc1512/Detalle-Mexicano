import React, { useState } from "react";
import { auth } from "@/firebase/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { AuthService } from "@/lib/auth-service";
import { Phone, Mail, User } from "lucide-react";

interface Props {
  onClose: () => void;
}

export default function LoginModal({ onClose }: Props) {
  const [view, setView] = useState<"menu" | "email" | "phone">("menu");

  // Email State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Phone State
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [verificationId, setVerificationId] = useState<any>(null);
  const [phoneStep, setPhoneStep] = useState<"input" | "otp">("input");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // --- HANDLERS ---

  const handleSocialLogin = async (provider: "google" | "apple" | "facebook") => {
    setError("");
    setLoading(true);
    try {
      if (provider === "google") await AuthService.loginWithGoogle();
      if (provider === "apple") await AuthService.loginWithApple();
      if (provider === "facebook") await AuthService.loginWithFacebook();
      onClose();
    } catch (err: any) {
      console.error(err);
      setError("Error al iniciar sesión con " + provider);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      onClose();
    } catch (err: any) {
      console.error(err);
      setError("Correo o contraseña incorrectos.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // En Web necesitamos el RecaptchaVerifier
      const appVerifier = AuthService.setupRecaptcha("recaptcha-container");
      const vid = await AuthService.signInWithPhone(phone, appVerifier);
      setVerificationId(vid);
      setPhoneStep("otp");
    } catch (err: any) {
      console.error(err);
      setError("Error enviando SMS. Verifica el número.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await AuthService.verifyPhoneCode(verificationId, otp);
      onClose();
    } catch (err: any) {
      console.error(err);
      setError("Código incorrecto.");
    } finally {
      setLoading(false);
    }
  };

  // --- RENDER ---

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-3xl p-6 w-full max-w-sm relative overflow-hidden transition-all">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-black z-10 text-2xl">&times;</button>

        {/* --- MENU PRINCIPAL --- */}
        {view === "menu" && (
          <div className="space-y-4 text-center py-4">
            <h2 className="text-2xl font-bold mb-6">Bienvenido</h2>

            {/* <button onClick={() => handleSocialLogin("google")} className="w-full py-3 rounded-2xl border border-gray-200 flex items-center justify-center gap-3 hover:bg-gray-50 font-medium transition-colors">
              <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="G" />
              Continuar con Google
            </button>

            <button onClick={() => handleSocialLogin("apple")} className="w-full py-3 rounded-2xl bg-black text-white flex items-center justify-center gap-3 hover:opacity-90 font-medium transition-opacity">
              <img src="https://www.svgrepo.com/show/445136/apple.svg" className="w-5 h-5 invert" alt="A" />
              Continuar con Apple
            </button>

            <button onClick={() => handleSocialLogin("facebook")} className="w-full py-3 rounded-2xl bg-[#1877F2] text-white flex items-center justify-center gap-3 hover:bg-[#166fe5] font-medium transition-colors">
              <img src="https://www.svgrepo.com/show/475647/facebook-color.svg" className="w-5 h-5 brightness-200 contrast-200" alt="F" />
              Continuar con Facebook
            </button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-100"></div></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-gray-400">o usa</span></div>
            </div> */}

            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setView("phone")} className="py-3 rounded-xl border border-gray-200 hover:border-gray-400 hover:bg-gray-50 flex flex-col items-center gap-1 text-xs font-bold text-gray-600 transition-all">
                <Phone size={20} className="text-gray-400" /> Teléfono
              </button>
              <button onClick={() => setView("email")} className="py-3 rounded-xl border border-gray-200 hover:border-gray-400 hover:bg-gray-50 flex flex-col items-center gap-1 text-xs font-bold text-gray-600 transition-all">
                <Mail size={20} className="text-gray-400" /> Correo
              </button>
            </div>
          </div>
        )}

        {/* --- EMAIL --- */}
        {view === "email" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <button onClick={() => setView("menu")} className="text-gray-400 hover:text-black text-sm">← Volver</button>
              <h2 className="text-xl font-bold">Correo</h2>
            </div>
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <input type="email" placeholder="nombre@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border rounded-xl p-3 bg-gray-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-100" required />
              <input type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border rounded-xl p-3 bg-gray-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-100" required />
              {error && <p className="text-red-500 text-sm text-center">{error}</p>}
              <button type="submit" disabled={loading} className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold shadow-lg hover:shadow-xl hover:bg-emerald-700 transition-all active:scale-[0.98]">
                {loading ? "Entrando..." : "Iniciar Sesión"}
              </button>
            </form>
          </div>
        )}

        {/* --- PHONE --- */}
        {view === "phone" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <button onClick={() => setView("menu")} className="text-gray-400 hover:text-black text-sm">← Volver</button>
              <h2 className="text-xl font-bold">Teléfono</h2>
            </div>

            {phoneStep === "input" ? (
              <form onSubmit={handleSendCode} className="space-y-4">
                <p className="text-sm text-gray-500">Te enviaremos un código SMS para verificar tu número.</p>
                <div className="flex gap-2">
                  <span className="p-3 bg-gray-100 rounded-xl border border-gray-200 font-bold text-gray-500">+52</span>
                  <input type="tel" placeholder="10 dígitos" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} className="flex-1 w-full border rounded-xl p-3 bg-gray-50 focus:bg-white transition-colors outline-none font-bold tracking-widest" required />
                </div>
                <div id="recaptcha-container"></div>
                {error && <p className="text-red-500 text-sm text-center">{error}</p>}
                <button type="submit" disabled={loading || phone.length < 10} className="w-full bg-black text-white py-3 rounded-xl font-bold shadow-lg hover:opacity-80 transition-all active:scale-[0.98]">
                  {loading ? "Enviando..." : "Enviar Código"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyCode} className="space-y-4">
                <p className="text-sm text-gray-500">Ingresa el código enviado a +52 {phone}</p>
                <input type="text" placeholder="123456" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} className="w-full border rounded-xl p-3 bg-gray-50 focus:bg-white transition-colors outline-none font-bold text-center text-2xl tracking-[0.5em]" autoFocus />
                {error && <p className="text-red-500 text-sm text-center">{error}</p>}
                <button type="submit" disabled={loading || otp.length < 6} className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-emerald-700 transition-all active:scale-[0.98]">
                  {loading ? "Verificando..." : "Confirmar"}
                </button>
                <button type="button" onClick={() => setPhoneStep("input")} className="w-full text-sm text-gray-400 hover:text-gray-600">Cambiar número</button>
              </form>
            )}
          </div>
        )}

      </div>
    </div>
  );
}