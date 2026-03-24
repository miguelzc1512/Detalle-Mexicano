import React, { useEffect, useState } from "react";
import { 
  collection, 
  query, 
  onSnapshot, 
  orderBy, 
  getDocs,
  where 
} from "firebase/firestore";
import { db } from "@/firebase/firebase"; 
import { 
  Search, User, MapPin, Shield, X, Eye, Phone, Mail, 
  ShoppingBag, Calendar, Package, Monitor, Smartphone, Globe,
  Bell, Cake 
} from "lucide-react";

// --- TIPOS ---
interface UserData {
  id: string;
  email: string;
  name?: string;
  role?: string;
  createdAt?: string | any;
  lastLogin?: string | any;
  platform?: string;
  birthDate?: string;
  phone?: string;
  stripeId?: string; // Agregado basado en tu imagen
  [key: string]: any; 
}

interface AddressData {
  id: string;
  alias: string;
  street: string;
  number: string;
  neighborhood: string;
  postalCode: string;
  city: string;
  state: string;
  phone: string;
  recipient: string;
}

interface OrderItem {
  nombre?: string;
  name?: string;
  cantidad?: number;
  quantity?: number;
  precio?: number;
  price?: number;
  imagen?: string;
}

interface OrderFull {
  id: string;
  createdAt: string;
  total: number;
  status: string;
  items: OrderItem[];
  address: {
    full?: string;
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  };
}

export default function UsersManagement() {
  // Estados de Usuarios
  const [users, setUsers] = useState<UserData[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Estado para cruzar información: UserId -> Lista de plataformas
  const [activeTokens, setActiveTokens] = useState<Record<string, string[]>>({});

  // Estados de Selección
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderFull | null>(null);
  const [userAddresses, setUserAddresses] = useState<AddressData[]>([]);
  const [userOrders, setUserOrders] = useState<OrderFull[]>([]); 
  const [loadingDetails, setLoadingDetails] = useState(false);

  // 1. CARGAR USUARIOS
  useEffect(() => {
    const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      })) as UserData[];
      setUsers(docs);
      setFilteredUsers(docs);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. CARGAR TOKENS (BLINDADO CONTRA ERRORES)
  useEffect(() => {
    const qTokens = query(collection(db, "fcm_tokens"));
    
    const unsubscribe = onSnapshot(qTokens, (snapshot) => {
      const tokenMap: Record<string, string[]> = {};
      
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        if (data.userId) {
          if (!tokenMap[data.userId]) {
            tokenMap[data.userId] = [];
          }
          const plat = data.platform || 'unknown';
          
          // PROTECCIÓN: Aseguramos que sea array antes de usar includes
          if (Array.isArray(tokenMap[data.userId]) && !tokenMap[data.userId].includes(plat)) {
             tokenMap[data.userId].push(plat);
          }
        }
      });
      
      setActiveTokens(tokenMap);
    });

    return () => unsubscribe();
  }, []);

  // 3. FILTRADO
  useEffect(() => {
    const lowerTerm = searchTerm.toLowerCase();
    const filtered = users.filter(
      (u) => 
        (u.name || "").toLowerCase().includes(lowerTerm) || 
        (u.email || "").toLowerCase().includes(lowerTerm) ||
        u.id.toLowerCase().includes(lowerTerm)
    );
    setFilteredUsers(filtered);
  }, [searchTerm, users]);

  // 4. CARGAR DETALLES
  const handleOpenUser = async (user: UserData) => {
    setSelectedUser(user);
    setLoadingDetails(true);
    setUserAddresses([]);
    setUserOrders([]);

    try {
      const addressesRef = collection(db, "users", user.id, "addresses");
      const addrSnapshot = await getDocs(addressesRef);
      const addressesList = addrSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AddressData[];
      setUserAddresses(addressesList);

      if (user.email) {
        const ordersQuery = query(collection(db, "pedidos"), where("buyerEmail", "==", user.email));
        const ordersSnapshot = await getDocs(ordersQuery);
        
        const ordersList = ordersSnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                createdAt: data.createdAt,
                total: data.total || 0,
                status: data.status || "pending",
                items: data.items || [], 
                address: data.address || {} 
            } as OrderFull;
        });
        ordersList.sort((a, b) => {
            const dateA = a.createdAt?.seconds ? new Date(a.createdAt.seconds * 1000) : new Date(a.createdAt);
            const dateB = b.createdAt?.seconds ? new Date(b.createdAt.seconds * 1000) : new Date(b.createdAt);
            return dateB.getTime() - dateA.getTime();
        });
        setUserOrders(ordersList);
      }
    } catch (error) {
      console.error("Error cargando detalles:", error);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCloseModal = () => {
    setSelectedUser(null);
    setUserAddresses([]);
    setUserOrders([]);
  };

  // --- HELPERS ---

  const formatDateCustom = (dateVal: any) => {
    if (!dateVal) return "No registrado";
    try {
        let date: Date;
        if (dateVal.seconds) {
            date = new Date(dateVal.seconds * 1000);
        } else {
            const str = String(dateVal);
            date = new Date(str.includes('T') || str.includes('-') ? str : `${str}T12:00:00`);
        }
        if (isNaN(date.getTime())) return String(dateVal);
        
        const day = date.getDate();
        const year = date.getFullYear();
        const monthShort = date.toLocaleString('es-MX', { month: 'short' }); 
        const monthCapitalized = monthShort.charAt(0).toUpperCase() + monthShort.slice(1);
        return `${day}/${monthCapitalized}/${year}`;
    } catch { return "Inválida"; }
  };

  const getStatusColor = (status: string) => {
      const s = status.toLowerCase();
      if (s.includes("entregado") || s.includes("delivered")) return "bg-green-100 text-green-700 border-green-200";
      if (s.includes("enviado") || s.includes("shipped")) return "bg-blue-100 text-blue-700 border-blue-200";
      return "bg-orange-100 text-orange-700 border-orange-200";
  };

  const getPlatformIcon = (platform?: string) => {
    if (!platform) return <Globe size={14} className="text-gray-300" />;
    const p = platform.toLowerCase();
    if (p === 'web') return <Monitor size={14} className="text-blue-500" title="Web" />;
    if (p === 'ios') return <Smartphone size={14} className="text-gray-800" title="iOS" />;
    if (p === 'android') return <Smartphone size={14} className="text-green-600" title="Android" />;
    return <Globe size={14} className="text-gray-400" />;
  };

  const renderActiveDevices = (platforms: string[]) => {
      // PROTECCIÓN: Si platforms no es array, no renderizamos nada
      if (!Array.isArray(platforms)) return null; 
      
      return (
          <div className="flex items-center gap-1">
              {platforms.map(p => {
                  if (p === 'android') return <Smartphone key={p} size={12} className="text-green-600 fill-green-100" title="Android" />;
                  if (p === 'ios') return <Smartphone key={p} size={12} className="text-gray-800 fill-gray-200" title="iOS" />;
                  if (p === 'web') return <Monitor key={p} size={12} className="text-blue-500" title="Web" />;
                  return null;
              })}
          </div>
      );
  };

  if (loading) return <div className="p-10 text-center text-gray-500">Cargando usuarios...</div>;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-[#181113]">Gestión de Usuarios</h1>
          <p className="text-gray-500 text-sm">Administración de clientes ({users.length})</p>
        </div>
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input 
            type="text"
            placeholder="Buscar por nombre, correo..."
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:border-[#7E9FD0] transition"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* TABLA PRINCIPAL */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
                <th className="px-6 py-4">Usuario</th>
                <th className="px-6 py-4">Registro</th>
                <th className="px-6 py-4">Último Acceso</th>
                <th className="px-6 py-4 text-center">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredUsers.length === 0 ? (
                <tr><td colSpan={4} className="px-6 py-10 text-center text-gray-400">Sin resultados.</td></tr>
              ) : (
                filteredUsers.map((user) => {
                  // PROTECCIÓN: Checar si es array antes de usar .length
                  const userPlatforms = Array.isArray(activeTokens[user.id]) ? activeTokens[user.id] : [];
                  const hasToken = userPlatforms.length > 0;

                  return (
                    <tr key={user.id} className="hover:bg-blue-50/30 transition">
                        <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <div className="w-10 h-10 rounded-full bg-[#B9D3EE]/30 flex items-center justify-center text-[#7E9FD0] font-bold">
                                    {user.name ? user.name.charAt(0).toUpperCase() : <User size={18} />}
                                </div>
                                {hasToken && (
                                    <div className="absolute -top-1 -right-1 bg-green-500 text-white rounded-full p-1 border-2 border-white shadow-sm" title="Notificaciones Activas">
                                        <Bell size={10} fill="currentColor" />
                                    </div>
                                )}
                            </div>
                            <div>
                                <div className="font-bold text-[#181113] flex items-center gap-2">
                                    {user.name || "Sin nombre"}
                                    {hasToken && (
                                        <div className="bg-gray-50 border border-gray-200 rounded-full px-1.5 py-0.5 flex items-center gap-1">
                                            {renderActiveDevices(userPlatforms)}
                                        </div>
                                    )}
                                </div>
                                <div className="text-xs text-gray-500">{user.email}</div>
                            </div>
                        </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 font-medium">
                            {formatDateCustom(user.createdAt)}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                            <div className="flex items-center gap-2">
                                {getPlatformIcon(user.platform)}
                                {formatDateCustom(user.lastLogin)}
                            </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                        <button onClick={() => handleOpenUser(user)} className="p-2 hover:bg-[#B9D3EE]/20 rounded-lg text-gray-500 hover:text-[#7E9FD0] transition">
                            <Eye size={20} />
                        </button>
                        </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DETALLE USUARIO */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto flex flex-col relative">
            
            <div className="shrink-0 p-6 border-b border-gray-100 flex items-start justify-between bg-gray-50/50">
              <div className="flex items-center gap-4">
                 <div className="w-16 h-16 rounded-full bg-[#7E9FD0] text-white flex items-center justify-center text-3xl font-bold shadow-md relative">
                    {selectedUser.name ? selectedUser.name.charAt(0).toUpperCase() : <User />}
                    {/* PROTECCIÓN ARRAY */}
                    {Array.isArray(activeTokens[selectedUser.id]) && activeTokens[selectedUser.id].length > 0 && (
                        <div className="absolute bottom-0 right-0 bg-green-500 border-4 border-white w-6 h-6 rounded-full flex items-center justify-center">
                            <Bell size={12} fill="white" />
                        </div>
                    )}
                 </div>
                 <div>
                    <h2 className="text-2xl font-bold text-[#181113]">{selectedUser.name || "Usuario"}</h2>
                    <div className="flex items-center gap-2 text-sm text-gray-500 mt-1"><Mail size={14} /> {selectedUser.email}</div>
                 </div>
              </div>
              <button onClick={handleCloseModal} className="p-2 hover:bg-gray-200 rounded-full transition"><X size={24} className="text-gray-500" /></button>
            </div>

            <div className="p-8 space-y-8">
              
              <div>
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2"><User size={16} /> Datos de Cuenta</h3>
                {/* GRID DE DATOS */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                   <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="block text-xs text-gray-500 mb-1">Registrado el</span>
                      <span className="font-bold text-[#181113]">{formatDateCustom(selectedUser.createdAt)}</span>
                   </div>
                   
                   <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="block text-xs text-gray-500 mb-1">Cumpleaños</span>
                      <div className="flex items-center gap-2 font-bold text-[#181113]">
                         <Cake size={16} className="text-pink-400" />
                         {selectedUser.birthDate ? formatDateCustom(selectedUser.birthDate) : "No registrado"}
                      </div>
                   </div>

                   <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="block text-xs text-gray-500 mb-1">Dispositivos Activos</span>
                      {Array.isArray(activeTokens[selectedUser.id]) && activeTokens[selectedUser.id].length > 0 ? (
                          <div className="flex flex-col gap-1">
                              <span className="font-bold text-green-600 flex items-center gap-1 text-sm">
                                  <Bell size={12} fill="currentColor" /> Notificaciones ON
                              </span>
                              <div className="flex gap-2 mt-1">
                                  {activeTokens[selectedUser.id].includes('android') && (
                                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded border border-green-200 flex items-center gap-1">
                                          <Smartphone size={10} /> Android
                                      </span>
                                  )}
                                  {activeTokens[selectedUser.id].includes('ios') && (
                                      <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded border border-gray-200 flex items-center gap-1">
                                          <Smartphone size={10} /> iOS
                                      </span>
                                  )}
                              </div>
                          </div>
                      ) : (
                          <span className="font-bold text-gray-400 text-sm">Ninguno</span>
                      )}
                   </div>
                   
                   <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="block text-xs text-gray-500 mb-1">Último Ingreso Desde</span>
                      <div className="flex items-center gap-2 font-bold text-[#181113] capitalize">
                           {getPlatformIcon(selectedUser.platform)}
                           {selectedUser.platform || "Web"}
                      </div>
                   </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                  {/* Direcciones */}
                  <div>
                    <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2"><MapPin size={16} /> Direcciones ({userAddresses.length})</h3>
                    {loadingDetails ? <div className="text-sm text-gray-400">Cargando...</div> : (
                        <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                            {userAddresses.length === 0 && <div className="text-sm text-gray-400 italic border-l-2 border-gray-200 pl-3">Sin direcciones.</div>}
                            {userAddresses.map((addr) => (
                                <div key={addr.id} className="border border-gray-100 p-3 rounded-xl bg-white shadow-sm text-sm">
                                    <div className="flex justify-between mb-1">
                                        <span className="font-bold text-[#181113]">{addr.alias}</span>
                                        <span className="text-xs bg-gray-100 px-2 rounded-full text-gray-600">{addr.postalCode}</span>
                                    </div>
                                    <p className="text-gray-600 text-xs leading-snug">{addr.street} #{addr.number}, {addr.neighborhood}, {addr.city}</p>
                                </div>
                            ))}
                        </div>
                    )}
                  </div>
                  {/* Pedidos */}
                  <div>
                    <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2"><ShoppingBag size={16} /> Historial ({userOrders.length})</h3>
                    {loadingDetails ? <div className="text-sm text-gray-400">Cargando...</div> : (
                        <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                            {userOrders.length === 0 && <div className="text-sm text-gray-400 italic border-l-2 border-gray-200 pl-3">Sin compras.</div>}
                            {userOrders.map((order) => (
                                <div key={order.id} onClick={() => setSelectedOrder(order)} className="flex items-center justify-between border border-gray-100 p-3 rounded-xl bg-white shadow-sm hover:border-[#B9D3EE] cursor-pointer transition">
                                    <div>
                                        <div className="font-bold text-[#181113] text-sm">#{order.id.slice(0, 8).toUpperCase()}</div>
                                        <div className="text-xs text-gray-500 mt-0.5">{formatDateCustom(order.createdAt)}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-bold">${Number(order.total).toFixed(2)}</div>
                                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${getStatusColor(order.status)}`}>{order.status}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                  </div>
              </div>
              
              {/* Metadata JSON COMPLETADA */}
              <div>
                 <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2"><Shield size={16} /> Admin Metadata</h3>
                 <pre className="bg-slate-900 text-green-400 p-4 rounded-xl text-xs overflow-x-auto font-mono shadow-inner">
                    {JSON.stringify({ 
                        uid: selectedUser.id, 
                        name: selectedUser.name,
                        email: selectedUser.email,
                        role: selectedUser.role || "customer",
                        stripeId: selectedUser.stripeId || "N/A",
                        
                        // Estado de notificaciones
                        PUSH_DEVICES: Array.isArray(activeTokens[selectedUser.id]) ? activeTokens[selectedUser.id] : [],
                        
                        // Fechas crudas
                        dates: {
                            created: selectedUser.createdAt,
                            lastLogin: selectedUser.lastLogin,
                            birthday: selectedUser.birthDate
                        },

                        stats: {
                           addresses: userAddresses.length,
                           orders: userOrders.length,
                        }
                    }, null, 2)}
                 </pre>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* MODAL PEDIDO */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh]">
                <div className="bg-[#B9D3EE]/20 p-6 flex items-center justify-between border-b border-[#B9D3EE]/30">
                    <div>
                        <h3 className="text-lg font-bold text-[#181113]">Resumen de Pedido</h3>
                        <p className="text-sm text-[#7E9FD0] font-mono">#{selectedOrder.id.toUpperCase()}</p>
                    </div>
                    <button onClick={() => setSelectedOrder(null)} className="p-2 bg-white hover:bg-red-50 text-gray-500 hover:text-red-500 rounded-full transition shadow-sm"><X size={20} /></button>
                </div>
                <div className="p-6 overflow-y-auto space-y-6">
                    <div className="flex justify-between items-center bg-gray-50 p-3 rounded-xl border border-gray-100">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Calendar size={16} />
                            {formatDateCustom(selectedOrder.createdAt)}
                        </div>
                        <span className={`text-xs uppercase font-bold px-3 py-1 rounded-full border ${getStatusColor(selectedOrder.status)}`}>{selectedOrder.status}</span>
                    </div>
                    <div>
                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2"><MapPin size={14} /> Dirección de Entrega</h4>
                        <div className="text-sm text-gray-700 bg-white border border-gray-100 p-3 rounded-xl shadow-sm">
                            {selectedOrder.address?.full || (
                                <>{selectedOrder.address?.street}<br />{selectedOrder.address?.city}, {selectedOrder.address?.state}, CP {selectedOrder.address?.postalCode}</>
                            )}
                        </div>
                    </div>
                    <div>
                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2"><Package size={14} /> Productos ({selectedOrder.items.length})</h4>
                        <div className="space-y-3">
                            {selectedOrder.items.map((item, idx) => {
                                const name = item.nombre || item.name || "Producto sin nombre";
                                const qty = item.cantidad || item.quantity || 1;
                                const price = item.precio || item.price || 0;
                                return (
                                    <div key={idx} className="flex justify-between items-start text-sm border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                                        <div className="flex items-start gap-3">
                                            {item.imagen && <img src={item.imagen} alt={name} className="w-10 h-10 object-cover rounded-lg bg-gray-100" />}
                                            <div>
                                              <span className="text-gray-800 font-medium block">{name}</span>
                                              <span className="text-xs text-gray-400 font-bold">x{qty}</span>
                                            </div>
                                        </div>
                                        <span className="text-gray-600 font-medium">${(price * qty).toFixed(2)}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                        <span className="text-lg font-bold text-gray-900">Total Pagado</span>
                        <span className="text-2xl font-bold text-[#7E9FD0]">${Number(selectedOrder.total).toFixed(2)}</span>
                    </div>
                </div>
            </div>
        </div>
      )}

    </div>
  );
}