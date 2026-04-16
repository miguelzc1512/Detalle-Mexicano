import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { auth, db } from "@/firebase/firebase";
import { doc, getDoc, deleteDoc } from "firebase/firestore";
import { 
  updatePassword, 
  reauthenticateWithCredential, 
  EmailAuthProvider,
  verifyBeforeUpdateEmail,
  deleteUser
} from "firebase/auth"; 
import { useNavigate } from "react-router-dom";
import { User, Package, MapPin, LogOut, Lock, Calendar, Mail, Save, X, Heart, CreditCard, ChevronRight, AlertTriangle } from "lucide-react";

import OrdersSection from "./OrdersSection"; 
import AddressesSection from "./AddressesSection";
import PaymentMethodsSection from "./PaymentMethodsSection"; 

export default function UserDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  const [activeTab, setActiveTab] = useState("profile");
  const [userData, setUserData] = useState<any>(null);
  const [loadingAction, setLoadingAction] = useState(false);

  // Estados Email
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState("");
  const [currentPasswordForEmail, setCurrentPasswordForEmail] = useState("");
  
  // Estados Password
  const [isEditingPass, setIsEditingPass] = useState(false);
  const [currentPasswordForPass, setCurrentPasswordForPass] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  
  // Estados Eliminar Cuenta
  const [isDeleting, setIsDeleting] = useState(false);
  const [passwordForDelete, setPasswordForDelete] = useState("");
  
  const [daysMember, setDaysMember] = useState<number>(0);

  useEffect(() => {
    if (!user?.uid) return;
    const fetchUser = async () => {
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        if (snap.exists()) {
          const data = snap.data();
          setUserData(data);
          if (data.createdAt) {
             const start = new Date(data.createdAt);
             const now = new Date();
             const diff = now.getTime() - start.getTime();
             const days = Math.floor(diff / (1000 * 60 * 60 * 24));
             setDaysMember(days);
          }
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };
    fetchUser();
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  // ... (Lógica de handleUpdateEmail y handleUpdatePassword se mantiene igual) ...
  const handleUpdateEmail = async () => {
    const cleanEmail = newEmailInput.trim();
    if (!user || !cleanEmail) return;
    if (!currentPasswordForEmail) {
      alert("Por favor, escribe tu contraseña actual para confirmar.");
      return;
    }
    if (cleanEmail === user.email) {
        alert("El nuevo correo es igual al actual.");
        return;
    }

    setLoadingAction(true);
    try {
      const credential = EmailAuthProvider.credential(user.email!, currentPasswordForEmail);
      await reauthenticateWithCredential(user, credential);
      await verifyBeforeUpdateEmail(user, cleanEmail);
      
      alert(`Hemos enviado un correo de verificación a ${cleanEmail}.`);
      
      setIsEditingEmail(false);
      setNewEmailInput("");
      setCurrentPasswordForEmail("");
      
    } catch (error: any) {
      console.error("Error updating email", error);
      alert(`Error: ${error.message}`);
    } finally {
      setLoadingAction(false);
    }
  };
  
  const handleUpdatePassword = async () => {
    if (!user || !newPasswordInput) return;
    if (newPasswordInput.length < 6) {
        alert("La nueva contraseña debe tener al menos 6 caracteres.");
        return;
    }
    if (!currentPasswordForPass) {
        alert("Necesitas escribir tu contraseña actual por seguridad.");
        return;
    }

    setLoadingAction(true);
    try {
        const credential = EmailAuthProvider.credential(user.email!, currentPasswordForPass);
        await reauthenticateWithCredential(user, credential);
        await updatePassword(user, newPasswordInput);

        alert("¡Tu contraseña ha sido cambiada exitosamente!");
        setIsEditingPass(false);
        setNewPasswordInput("");
        setCurrentPasswordForPass("");

    } catch (error: any) {
        console.error("Error updating password", error);
        alert(`Error: ${error.message}`);
    } finally {
        setLoadingAction(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    const confirm = window.confirm("¿Estás completamente seguro de que deseas eliminar tu cuenta? Esta acción no se puede deshacer y perderás tu historial de pedidos e información guardada de forma permanente.");
    if (!confirm) return;

    setLoadingAction(true);
    try {
        // Confirmar con contraseña si usa autenticación tradicional
        const isPasswordProvider = user.providerData.some(p => p.providerId === 'password');
        if (isPasswordProvider) {
            if (!passwordForDelete) {
               alert("Por seguridad, ingresa tu contraseña actual en el campo que acaba de aparecer para confirmar la eliminación de la cuenta.");
               setIsDeleting(true);
               setLoadingAction(false);
               return;
            }
            const credential = EmailAuthProvider.credential(user.email!, passwordForDelete);
            await reauthenticateWithCredential(user, credential);
        }
        
        // Borrar datos de Firestore primero 
        await deleteDoc(doc(db, "users", user.uid));
        
        // Borrar usuario de Firebase Auth
        await deleteUser(user);
        
        alert("Tu cuenta ha sido eliminada exitosamente. Lamentamos verte partir.");
        // El onAuthStateChanged en App.tsx lo expulsará y redirigirá al home
        navigate("/");
        
    } catch (e: any) {
        console.error("Error eliminando cuenta:", e);
        if (e.code === 'auth/requires-recent-login') {
            alert("Por motivos de extrema seguridad para proteger tus datos, debes cerrar sesión y volver a iniciarla inmediatamente. Después de hacerlo, vuelve a presionar 'Eliminar Cuenta'.");
        } else if (e.code === 'auth/wrong-password') {
            alert("La contraseña ingresada no es correcta.");
        } else {
            alert("Ocurrió un error al intentar eliminar la cuenta: " + e.message);
        }
    } finally {
        setLoadingAction(false);
    }
  };

  const displayName = userData?.name?.split(" ")[0] || "Usuario";
  const formatBirthDate = (dateString: string) => {
    if (!dateString) return "No agregada";
    const [year, month, day] = dateString.split('-');
    return `${day}/${month}/${year}`;
  };

  // --- COMPONENTE DE MENÚ MÓVIL (PESTAÑAS) ---
  const MobileNav = () => (
    <div className="flex overflow-x-auto pb-4 gap-2 mb-4 md:hidden no-scrollbar">
       {[
         { id: 'profile', icon: User, label: 'Perfil' },
         { id: 'orders', icon: Package, label: 'Pedidos' },
         { id: 'payments', icon: CreditCard, label: 'Pagos' },
         { id: 'addresses', icon: MapPin, label: 'Direcciones' },
       ].map((item) => (
         <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all
              ${activeTab === item.id 
                ? "bg-[#7E9FD0] text-white shadow-md shadow-blue-100" 
                : "bg-white text-gray-600 border border-gray-100"}`}
         >
           <item.icon size={16} />
           {item.label}
         </button>
       ))}
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-4 md:py-8 relative min-h-screen bg-[#f9fafb] md:bg-transparent">
       
       {/* Encabezado Responsivo */}
       <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#181113]">Hola, {displayName}!</h1>
          <p className="text-sm md:text-base text-gray-500">Bienvenido a tu espacio personal.</p>
        </div>

        {/* Insignia Móvil/Desktop */}
        {userData?.createdAt && (
          <div className="flex items-center gap-3 bg-white md:bg-[#B9D3EE]/15 border border-gray-100 md:border-[#B9D3EE] px-4 py-3 rounded-2xl shadow-sm w-full md:max-w-sm">
            <div className="p-2 bg-[#f0f7ff] md:bg-white rounded-full text-[#7E9FD0]">
                <Heart size={20} fill="currentColor" className="opacity-80"/>
            </div>
            <div>
                <p className="text-[10px] md:text-xs font-bold text-[#7E9FD0] uppercase tracking-wide">
                    ¡Qué alegría tenerte aquí!
                </p>
                <p className="text-xs md:text-sm text-gray-600 leading-tight mt-0.5">
                    Llevas <span className="font-bold text-[#7E9FD0]">{daysMember} días</span> con nosotros.
                </p>
            </div>
          </div>
        )}
      </div>

      {/* Menú de Pestañas Horizontal (SOLO MÓVIL) */}
      <MobileNav />

      <div className="flex flex-col md:flex-row gap-6 md:gap-8">
        
        {/* === SIDEBAR (SOLO DESKTOP) === */}
        <aside className="hidden md:block w-64 flex-shrink-0">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden sticky top-24">
            <nav className="flex flex-col">
              <button onClick={() => setActiveTab("profile")} className={`flex items-center gap-3 px-5 py-4 text-left transition-colors ${activeTab === "profile" ? "bg-[#B9D3EE]/20 text-[#7E9FD0] border-l-4 border-[#7E9FD0]" : "hover:bg-gray-50 text-gray-600"}`}>
                <User size={20} /> Mis Datos
              </button>
              <button onClick={() => setActiveTab("orders")} className={`flex items-center gap-3 px-5 py-4 text-left transition-colors ${activeTab === "orders" ? "bg-[#B9D3EE]/20 text-[#7E9FD0] border-l-4 border-[#7E9FD0]" : "hover:bg-gray-50 text-gray-600"}`}>
                <Package size={20} /> Mis Pedidos
              </button>
              <button onClick={() => setActiveTab("payments")} className={`flex items-center gap-3 px-5 py-4 text-left transition-colors ${activeTab === "payments" ? "bg-[#B9D3EE]/20 text-[#7E9FD0] border-l-4 border-[#7E9FD0]" : "hover:bg-gray-50 text-gray-600"}`}>
                <CreditCard size={20} /> Métodos de Pago
              </button>
              <button onClick={() => setActiveTab("addresses")} className={`flex items-center gap-3 px-5 py-4 text-left transition-colors ${activeTab === "addresses" ? "bg-[#B9D3EE]/20 text-[#7E9FD0] border-l-4 border-[#7E9FD0]" : "hover:bg-gray-50 text-gray-600"}`}>
                <MapPin size={20} /> Direcciones
              </button>
              <hr className="border-gray-100" />
              <button onClick={handleLogout} className="flex items-center gap-3 px-5 py-4 text-left text-red-500 hover:bg-red-50 transition-colors">
                <LogOut size={20} /> Cerrar Sesión
              </button>
            </nav>
          </div>
        </aside>

        {/* === CONTENIDO PRINCIPAL === */}
        <div className="flex-1 bg-white md:p-6 p-4 rounded-2xl shadow-sm border border-gray-100 min-h-[400px]">
          
          {/* --- PERFIL --- */}
          {activeTab === "profile" && (
            <div className="animate-fade-in">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg md:text-xl font-bold text-[#181113]">Mis Datos Personales</h2>
                <button onClick={handleLogout} className="md:hidden text-xs text-red-500 font-bold bg-red-50 px-3 py-1.5 rounded-lg">
                  Cerrar Sesión
                </button>
              </div>

              <div className="space-y-4 md:space-y-6">
                
                {/* Tarjeta Simple: Nombre */}
                <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="p-2.5 bg-white rounded-full shadow-sm text-gray-500"><User size={18} /></div>
                  <div>
                    <label className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-wider">Nombre Completo</label>
                    <div className="text-[#181113] font-medium text-sm md:text-base">{userData?.name || "Sin nombre"}</div>
                  </div>
                </div>

                {/* Tarjeta Editable: Email */}
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="flex justify-between items-start">
                     <div className="flex gap-4">
                        <div className="p-2.5 bg-white rounded-full shadow-sm text-gray-500 h-fit"><Mail size={18} /></div>
                        <div className="flex-1 min-w-0">
                           <label className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-wider">Email</label>
                           {!isEditingEmail ? (
                               <div className="text-[#181113] font-medium text-sm md:text-base break-words mt-0.5">{user?.email}</div>
                           ) : (
                               <div className="mt-3 space-y-3 w-full">
                                  <input type="email" className="w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:border-[#7E9FD0]" placeholder="Nuevo correo..." value={newEmailInput} onChange={(e) => setNewEmailInput(e.target.value)} />
                                  <input type="password" className="w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:border-[#7E9FD0]" placeholder="Contraseña actual..." value={currentPasswordForEmail} onChange={(e) => setCurrentPasswordForEmail(e.target.value)} />
                               </div>
                           )}
                        </div>
                     </div>
                     {!isEditingEmail && (
                        <button onClick={() => { setIsEditingEmail(true); setNewEmailInput(user?.email || ""); setIsEditingPass(false); }} className="text-xs font-bold text-[#7E9FD0] hover:text-[#5c8ab5] py-2">
                           Editar
                        </button>
                     )}
                  </div>
                  
                  {isEditingEmail && (
                     <div className="flex gap-2 mt-4 justify-end">
                        <button onClick={() => setIsEditingEmail(false)} className="px-4 py-2 text-sm text-gray-500 font-medium">Cancelar</button>
                        <button onClick={handleUpdateEmail} disabled={loadingAction} className="px-4 py-2 bg-[#181113] text-white text-sm rounded-lg font-bold">Guardar</button>
                     </div>
                  )}
                </div>

                {/* Tarjeta Simple: Cumpleaños */}
                <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="p-2.5 bg-white rounded-full shadow-sm text-gray-500"><Calendar size={18} /></div>
                  <div>
                    <label className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-wider">Cumpleaños</label>
                    <div className="text-[#181113] font-medium text-sm md:text-base">{formatBirthDate(userData?.birthDate)}</div>
                  </div>
                </div>

                {/* Tarjeta Editable: Password */}
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="flex justify-between items-start">
                     <div className="flex gap-4">
                        <div className="p-2.5 bg-white rounded-full shadow-sm text-gray-500 h-fit"><Lock size={18} /></div>
                        <div className="flex-1 min-w-0">
                           <label className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-wider">Contraseña</label>
                           {!isEditingPass ? (
                               <div className="text-[#181113] font-medium text-lg tracking-widest mt-0.5">••••••</div>
                           ) : (
                               <div className="mt-3 space-y-3 w-full">
                                  <input type="password" className="w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:border-[#7E9FD0]" placeholder="Nueva contraseña..." value={newPasswordInput} onChange={(e) => setNewPasswordInput(e.target.value)} />
                                  <input type="password" className="w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:border-[#7E9FD0]" placeholder="Contraseña actual..." value={currentPasswordForPass} onChange={(e) => setCurrentPasswordForPass(e.target.value)} />
                               </div>
                           )}
                        </div>
                     </div>
                     {!isEditingPass && (
                        <button onClick={() => { setIsEditingPass(true); setNewPasswordInput(""); setIsEditingEmail(false); }} className="text-xs font-bold text-[#7E9FD0] hover:text-[#5c8ab5] py-2">
                           Editar
                        </button>
                     )}
                  </div>
                  
                  {isEditingPass && (
                     <div className="flex gap-2 mt-4 justify-end">
                        <button onClick={() => setIsEditingPass(false)} className="px-4 py-2 text-sm text-gray-500 font-medium">Cancelar</button>
                        <button onClick={handleUpdatePassword} disabled={loadingAction} className="px-4 py-2 bg-[#181113] text-white text-sm rounded-lg font-bold">Actualizar</button>
                     </div>
                  )}
                </div>

                {/* Tarjeta de Zona de Peligro: Eliminar Cuenta */}
                <div className="p-4 bg-red-50/50 rounded-xl border border-red-100 mt-8">
                  <div className="flex justify-between items-start">
                     <div className="flex gap-4">
                        <div className="p-2.5 bg-red-100 text-red-600 rounded-full shadow-sm h-fit"><AlertTriangle size={18} /></div>
                        <div className="flex-1 min-w-0">
                           <h3 className="text-red-700 font-bold text-sm md:text-base mb-1">Zona de Peligro</h3>
                           <p className="text-xs md:text-sm text-red-600/80 mb-3">Una vez que elimines tu cuenta, no hay vuelta atrás. Todos tus datos y pedidos serán borrados.</p>
                           
                           {isDeleting && (
                               <div className="mt-3 space-y-3 w-full max-w-sm">
                                  <input 
                                      type="password" 
                                      className="w-full text-sm p-3 bg-white border border-red-200 rounded-lg outline-none focus:border-red-400" 
                                      placeholder="Ingresa tu contraseña actual..." 
                                      value={passwordForDelete} 
                                      onChange={(e) => setPasswordForDelete(e.target.value)} 
                                  />
                               </div>
                           )}
                        </div>
                     </div>
                  </div>
                  
                  <div className="flex gap-2 mt-4 md:ml-[3.25rem]">
                      {isDeleting && (
                          <button onClick={() => { setIsDeleting(false); setPasswordForDelete(""); }} className="px-4 py-2 text-sm text-gray-500 font-medium">Cancelar</button>
                      )}
                      <button onClick={handleDeleteAccount} disabled={loadingAction} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded-lg font-bold transition-colors">
                          {isDeleting ? "Confirmar Eliminación" : "Eliminar mi cuenta"}
                      </button>
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === "orders" && <OrdersSection userEmail={user?.email} />}
          {activeTab === "payments" && <PaymentMethodsSection userId={user?.uid} userEmail={user?.email} />}
          {activeTab === "addresses" && <AddressesSection userId={user?.uid} />}

        </div>
      </div>
    </div>
  );
}