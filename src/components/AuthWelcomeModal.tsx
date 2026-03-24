import { useNavigate } from "react-router-dom";

interface Props {
    onClose: () => void;
    onGuestDismiss?: () => void;
}

export default function AuthWelcomeModal({ onClose, onGuestDismiss }: Props) {
    const navigate = useNavigate();

    const handleContinueAsGuest = () => {
        if (onGuestDismiss) onGuestDismiss();
        else onClose();
    };

    const goToLogin = () => {
        onClose();
        navigate("/login");
    };

    const goToRegister = () => {
        onClose();
        navigate("/registro");
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[70] p-4">
            <div
                className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl relative animate-fade-up-1"
                style={{ animationDuration: '0.4s' }}
            >
                {/* Decoración Superior */}
                <div className="bg-gradient-to-br from-[#9acbee] to-[#579dd5] p-8 text-center relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full blur-2xl transform translate-x-10 -translate-y-10" />
                    <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/20 rounded-full blur-xl transform -translate-x-10 translate-y-10" />

                    <div className="relative z-10 flex flex-col items-center">
                        <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-lg mb-4 text-[#579dd5] p-2">
                            <img src="/logo-solo.svg" alt="Detalle Mexicano" className="w-full h-full object-contain" />
                        </div>
                        <h2 className="text-2xl font-extrabold text-white">¡Bienvenido!</h2>
                    </div>
                </div>

                {/* Contenido / Copywriting que incita a crear cuenta */}
                <div className="p-8 text-center space-y-6">
                    <p className="text-gray-600 text-[15px] leading-relaxed">
                        Únete a <strong className="text-[#181113]">Detalle Mexicano</strong> y disfruta de <strong>beneficios exclusivos</strong>, guarda tus direcciónes y lleva un historial de todos tus regalos.
                    </p>

                    <div className="space-y-3 pt-2">
                        <button
                            onClick={goToRegister}
                            className="w-full bg-[#579dd5] text-white font-bold py-3.5 rounded-xl hover:bg-[#4a8bc0] transition-all shadow-lg active:scale-[0.98] flex items-center justify-center gap-2"
                        >
                            Crear cuenta gratis
                        </button>
                        <button
                            onClick={goToLogin}
                            className="w-full bg-white text-[#181113] border border-gray-200 font-bold py-3.5 rounded-xl hover:bg-gray-50 transition-all active:scale-[0.98]"
                        >
                            Ya tengo cuenta
                        </button>
                    </div>

                    <div className="pt-4 border-t border-gray-100">
                        <button
                            onClick={handleContinueAsGuest}
                            className="text-gray-400 hover:text-gray-600 text-sm font-medium underline-offset-4 hover:underline transition-colors"
                        >
                            Continuar como invitado
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
