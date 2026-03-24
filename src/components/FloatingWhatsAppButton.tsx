import { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";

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
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                menuRef.current &&
                !menuRef.current.contains(event.target as Node) &&
                buttonRef.current &&
                !buttonRef.current.contains(event.target as Node)
            ) {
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
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
            {/* Options Menu */}
            <div
                ref={menuRef}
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
                ref={buttonRef}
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
    );
}
