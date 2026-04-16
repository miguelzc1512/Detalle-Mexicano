import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { useLocation } from "react-router-dom";

const WHATSAPP_NUMBER = "525547919860"; // Replace with actual number if provided

const OPTIONS = [
    {
        id: "pedido",
        label: "Tengo problemas con mi pedido",
        message: "Hola, tengo problemas con mi pedido.",
    },
    {
        id: "compra",
        label: "Tengo problemas al realizar mi compra",
        message: "Hola, tengo problemas al intentar realizar mi compra.",
    },
    {
        id: "otra",
        label: "Otra consulta",
        message: "Hola, tengo una consulta.",
    },
];

export default function FloatingWhatsAppButton() {
    const location = useLocation();
    
    // Todos estos pasos del embudo de compra tendrán el bloque estático en móvil (no burbuja)
    const isFunnel = 
        location.pathname.startsWith("/producto") || 
        location.pathname.startsWith("/carrito") ||
        location.pathname.startsWith("/select-address") ||
        location.pathname.startsWith("/checkout");

    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const target = event.target as Element;
            if (target && !target.closest('.whatsapp-container')) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleOptionClick = (message: string) => {
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;
        window.open(whatsappUrl, "_blank", "noopener,noreferrer");
        setIsOpen(false);
    };

    return (
        <>
            {isFunnel && (
                <div className="w-full bg-[#f8faff] py-10 px-6 flex flex-col items-center justify-center border-t border-gray-100 pb-40 md:hidden whatsapp-container">
                    <p className="text-sm text-gray-500 font-medium mb-4">¿Necesitas ayuda con tu pedido?</p>
                    <div className="relative w-full max-w-sm flex flex-col items-center">
                        <button
                            onClick={() => setIsOpen(!isOpen)}
                            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-[#25D366] px-6 py-4 text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95"
                        >
                            <FaWhatsapp size={24} />
                            <span className="font-bold text-base">Contactar por WhatsApp</span>
                        </button>
                        {/* Menu for Funnel */}
                        {isOpen && (
                            <div className="absolute bottom-full mb-4 w-full rounded-2xl bg-white p-3 shadow-xl border border-gray-100 z-50">
                                <div className="mb-2 border-b border-gray-50 px-3 pb-2 pt-1 text-sm font-bold text-gray-700 text-center">
                                    ¿En qué te ayudamos?
                                </div>
                                <div className="flex flex-col gap-1">
                                    {OPTIONS.map((option) => (
                                        <button
                                            key={option.id}
                                            onClick={() => handleOptionClick(option.message)}
                                            className="rounded-xl px-4 py-3 text-center text-sm font-medium text-gray-600 transition-colors hover:bg-[#25D366]/10 hover:text-[#25D366]"
                                        >
                                            {option.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className={`fixed bottom-6 right-6 z-50 flex-col items-end whatsapp-container ${isFunnel ? 'hidden md:flex' : 'flex'}`}>
                {/* Options Menu */}
                <div
                    className={`mb-4 w-64 origin-bottom-right rounded-2xl bg-white p-2 shadow-2xl transition-all duration-300 ease-in-out ${isOpen
                        ? "scale-100 opacity-100"
                        : "pointer-events-none scale-95 opacity-0"
                        }`}
                >
                    <div className="mb-2 border-b border-gray-100 px-3 pb-2 pt-1 text-sm font-semibold text-gray-700">
                        ¿En qué podemos ayudarte?
                    </div>
                    <div className="flex flex-col gap-1">
                        {OPTIONS.map((option) => (
                            <button
                                key={option.id}
                                onClick={() => handleOptionClick(option.message)}
                                className="rounded-xl px-4 py-3 text-left text-[15px] font-medium text-gray-600 transition-colors hover:bg-[#25D366]/10 hover:text-[#25D366]"
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Floating Button */}
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
                    aria-label="Contactar por WhatsApp"
                >
                    <div
                        className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ${isOpen ? "rotate-90 opacity-0" : "rotate-0 opacity-100"
                            }`}
                    >
                        <FaWhatsapp size={32} />
                    </div>
                    <div
                        className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ${isOpen ? "rotate-0 opacity-100" : "-rotate-90 opacity-0"
                            }`}
                    >
                        <X size={28} />
                    </div>
                </button>
            </div>
        </>
    );
}
