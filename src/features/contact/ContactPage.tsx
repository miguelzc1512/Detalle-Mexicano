import React, { useState } from "react";
import { db } from "@/firebase/firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";

const ContactPage = () => {
  // Estado del formulario
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setExito(null);

    if (!nombre.trim() || !email.trim() || !asunto.trim() || !mensaje.trim()) {
      setError("Por favor completa todos los campos.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }

    setEnviando(true);
    try {
      await addDoc(collection(db, "contactoMensajes"), {
        nombre: nombre.trim(),
        email: email.trim(),
        asunto: asunto.trim(),
        mensaje: mensaje.trim(),
        createdAt: serverTimestamp(),
        status: "nuevo",
      });
      setExito("¡Gracias! Tu mensaje ha sido enviado. Te contactaremos a la brevedad.");
      setNombre("");
      setEmail("");
      setAsunto("");
      setMensaje("");
    } catch (err) {
      console.error(err);
      setError("Ocurrió un error al enviar tu mensaje. Intenta nuevamente.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-white px-6 md:px-10 py-8">
      <div className="max-w-7xl mx-auto">
        {/* 🔹 Quitamos el h1 "Contacto" */}

        {/* Texto introductorio, tono formal */}
        <section className="mb-10 max-w-4xl mx-auto">
          <h3 className="text-lg font-bold text-[#161314] mb-2">Información de contacto</h3>
          <p className="text-[14px] md:text-base text-[#161314]">
            En Detalle Mexicano® nos encanta escucharte. Si tienes dudas, comentarios o deseas más
            información sobre nuestros productos, por favor completa el formulario a continuación.
            Te responderemos a la brevedad con la atención que mereces.
          </p>
        </section>

        {/* FAQ */}
        <section className="mb-10 max-w-4xl mx-auto">
          <h3 className="text-lg font-bold text-[#161314] mb-4">Preguntas frecuentes</h3>
          <div className="space-y-3">
            <details className="rounded-xl border border-[#e3dedf] p-4">
              <summary className="text-sm font-medium text-[#161314] cursor-pointer">
                ¿Cuáles son los métodos de pago disponibles?
              </summary>
              <p className="text-[14px] md:text-base text-[#9acbee] mt-2">
                Aceptamos tarjetas de crédito y débito, así como pagos a través de PayPal. En algunos
                casos, también transferencias bancarias; ponte en contacto con nosotros para ayudarte en el proceso.
              </p>
            </details>

            <details className="rounded-xl border border-[#e3dedf] p-4">
              <summary className="text-sm font-medium text-[#161314] cursor-pointer">
                ¿Las artesanías son idénticas a las fotos?
              </summary>
              <p className="text-[14px] md:text-base text-[#9acbee] mt-2">
                Cada pieza es elaborada a mano, por lo que pueden existir variaciones sutiles en
                color, forma o tamaño. Estas particularidades no son defectos; son parte de su
                autenticidad y carácter único.
              </p>
            </details>

            <details className="rounded-xl border border-[#e3dedf] p-4">
              <summary className="text-sm font-medium text-[#161314] cursor-pointer">
                ¿Puedo solicitar una personalización?
              </summary>
              <p className="text-[14px] md:text-base text-[#9acbee] mt-2">
                Gestionamos personalizaciones y pedidos especiales según la disponibilidad del taller.
                Comparte los detalles (cantidad, fechas y especificaciones) y te responderemos con una propuesta.
              </p>
            </details>
          </div>
        </section>

        {/* Formulario */}
        <section className="max-w-4xl mx-auto">
          {/* 🔹 Movemos el subtítulo debajo de la tarjeta */}

          {/* Nuevo mensaje para artesanos */}
          <div className="mb-6 rounded-xl border border-[#e3dedf] bg-[#faf9f9] px-4 py-5 text-center">
            <p className="text-[14px] md:text-base font-semibold text-[#161314]">
              ¿Eres artesano?
              <span className="block font-normal text-[#9acbee] mt-1">
                Colabora con nosotros y comparte tu talento. ¡Contáctanos!
              </span>
            </p>
          </div>

          {/* 🔹 Subtítulo movido aquí */}
          <h3 className="text-lg font-bold text-[#161314] mb-4">Formulario de contacto</h3>

          {/* Mensajes de estado */}
          {exito && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 px-4 py-3 text-sm">
              {exito}
            </div>
          )}
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <input
              type="text"
              placeholder="Ingresa tu nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              className="w-full h-14 rounded-xl border border-[#e3dedf] p-4 text-[#161314] placeholder:text-[#babcbe] focus:outline-none focus:ring-2 focus:ring-[#9acbee] focus:border-transparent transition-all"
            />
            <input
              type="email"
              placeholder="Ingresa tu correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full h-14 rounded-xl border border-[#e3dedf] p-4 text-[#161314] placeholder:text-[#babcbe] focus:outline-none focus:ring-2 focus:ring-[#9acbee] focus:border-transparent transition-all"
            />
            <input
              type="text"
              placeholder="Ingresa el asunto"
              value={asunto}
              onChange={(e) => setAsunto(e.target.value)}
              required
              className="w-full h-14 rounded-xl border border-[#e3dedf] p-4 text-[#161314] placeholder:text-[#babcbe] focus:outline-none focus:ring-2 focus:ring-[#9acbee] focus:border-transparent transition-all"
            />
            <textarea
              placeholder="Escribe tu mensaje"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              required
              className="w-full min-h-[144px] rounded-xl border border-[#e3dedf] p-4 text-[#161314] placeholder:text-[#babcbe] focus:outline-none focus:ring-2 focus:ring-[#9acbee] focus:border-transparent transition-all"
            />

            <div className="text-right">
              <button
                type="submit"
                disabled={enviando}
                className="rounded-full bg-[#9acbee] px-6 h-12 text-sm font-bold text-white disabled:opacity-60 hover:shadow-md transition-all uppercase tracking-wide"
              >
                {enviando ? "Enviando..." : "Enviar mensaje"}
              </button>
            </div>
          </form>

          <p className="mt-4 text-xs text-[#806b70]">
            Al enviar este formulario aceptas que podamos contactarte con relación a tu consulta.
          </p>
        </section>
      </div>
    </div>
  );
};

export default ContactPage;