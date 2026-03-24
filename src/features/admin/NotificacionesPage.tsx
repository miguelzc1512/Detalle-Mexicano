import React, { useEffect, useState, useRef } from "react";
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  Timestamp
} from "firebase/firestore";
import { db } from "@/firebase/firebase";
import { 
  Loader2, Send, Users, 
  CalendarClock, Radio, Smartphone, Search, Monitor, 
  Variable, MousePointerClick, History, CheckCircle, AlertCircle, Clock,
  X, GripVertical, Mail, Globe, LayoutList, Repeat, CalendarDays, Check
} from "lucide-react";

// --- TIPOS ---
type Broadcast = {
  id?: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  link?: string | null;
  status?: "pending" | "sending" | "sent" | "error" | "scheduled" | "finished";
  sentCount?: number;
  scheduledAt?: any;
  targetUserId?: string | null;
  targetEmail?: string | null;
  variables?: boolean;
  type?: string;
  
  // 🔁 Campos para repetición AVANZADA
  isRecurring?: boolean;
  repeatDays?: number[]; // [1, 3, 5] -> Lunes, Miércoles, Viernes
  repeatUntil?: any;
  
  createdAt?: any;
};

type ActiveUser = {
  id: string;
  userId: string;
  usuario: string; // email
  platform: string;
  fecha: any;
};

export default function NotificacionesPage() {
  const [activeTab, setActiveTab] = useState<"smart" | "individual" | "scheduled" | "history">("smart");

  return (
    <div className="space-y-8 pb-10">
      <header className="border-b border-[#B9D3EE]/50 pb-4">
        <h1 className="text-2xl font-bold text-[#181113]">Centro de Notificaciones</h1>
        <p className="text-sm text-gray-500">
          Gestiona envíos masivos inteligentes, mensajes directos, campañas programadas y revisa el historial.
        </p>
      </header>

      {/* TABS DE NAVEGACIÓN */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-[#F0F7FF] rounded-xl w-fit border border-[#B9D3EE]">
        <button
          onClick={() => setActiveTab("smart")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === "smart" 
              ? "bg-[#7E9FD0] text-white shadow-md shadow-blue-100" 
              : "text-[#7E9FD0] hover:bg-[#B9D3EE]/30"
          }`}
        >
          <Radio size={16} />
          Masivo Inteligente
        </button>
        <button
          onClick={() => setActiveTab("individual")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === "individual" 
              ? "bg-[#7E9FD0] text-white shadow-md shadow-blue-100" 
              : "text-[#7E9FD0] hover:bg-[#B9D3EE]/30"
          }`}
        >
          <Users size={16} />
          Mensaje Directo
        </button>
        <button
          onClick={() => setActiveTab("scheduled")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === "scheduled" 
              ? "bg-[#7E9FD0] text-white shadow-md shadow-blue-100" 
              : "text-[#7E9FD0] hover:bg-[#B9D3EE]/30"
          }`}
        >
          <CalendarClock size={16} />
          Programados
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === "history" 
              ? "bg-[#7E9FD0] text-white shadow-md shadow-blue-100" 
              : "text-[#7E9FD0] hover:bg-[#B9D3EE]/30"
          }`}
        >
          <LayoutList size={16} />
          Historial
        </button>
      </div>

      {/* ÁREA DE CONTENIDO */}
      <div className="bg-white border border-[#B9D3EE] rounded-2xl p-6 shadow-sm min-h-[500px]">
        {activeTab === "smart" && <SmartBroadcast />}
        {activeTab === "individual" && <IndividualSender />}
        {activeTab === "scheduled" && <ScheduledManager />}
        {activeTab === "history" && <HistorySection />}
      </div>
    </div>
  );
}

// ... (Componentes SmartBroadcast e IndividualSender se mantienen IGUAL que antes, no los pego para ahorrar espacio) ...
// PEGA AQUÍ LOS COMPONENTES SmartBroadcast e IndividualSender DE LA RESPUESTA ANTERIOR SI LOS BORRASTE

function SmartBroadcast() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastFocused, setLastFocused] = useState<"title" | "body">("body");
  const [previewMode, setPreviewMode] = useState<"user" | "guest">("user");
  
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const variables = [
    { label: "Nombre", code: "{{nombre}}", icon: <Variable size={10}/> },
    { label: "Email", code: "{{email}}", icon: <Mail size={10}/> },
    { label: "Plataforma", code: "{{plataforma}}", icon: <Globe size={10}/> },
    { label: "Días Ausente", code: "{{dias_sin_login}}", icon: <Clock size={10}/> },
    { label: "Gastado", code: "{{total_compras}}", icon: <CheckCircle size={10}/> },
  ];

  const insertVariable = (code: string) => {
    if (lastFocused === "title" && titleRef.current) {
      const start = titleRef.current.selectionStart || 0;
      const end = titleRef.current.selectionEnd || 0;
      const text = title;
      setTitle(text.substring(0, start) + code + text.substring(end));
      setTimeout(() => {
        titleRef.current?.focus();
        titleRef.current?.setSelectionRange(start + code.length, start + code.length);
      }, 0);
    } else if (bodyRef.current) { 
      const start = bodyRef.current.selectionStart || 0;
      const end = bodyRef.current.selectionEnd || 0;
      const text = body;
      setBody(text.substring(0, start) + code + text.substring(end));
      setTimeout(() => {
        bodyRef.current?.focus();
        bodyRef.current?.setSelectionRange(start + code.length, start + code.length);
      }, 0);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!title || !body) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, "broadcasts"), {
        title,
        body,
        imageUrl: imageUrl || null,
        status: "pending",
        sentCount: 0,
        type: "smart_broadcast",
        variables: (title.includes("{{") || body.includes("{{")),
        createdAt: serverTimestamp(),
      });
      alert("Campaña creada. Se enviará a TODOS.");
      setTitle(""); setBody(""); setImageUrl("");
    } catch (error) {
      alert("Error creando campaña");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-8 items-start animate-in fade-in duration-300">
      <form onSubmit={handleSend} className="space-y-6">
        <div>
           <h3 className="font-bold text-lg text-[#181113] mb-1 flex items-center gap-2">
             <Variable className="text-[#7E9FD0]"/> 
             Redactar Mensaje Masivo
           </h3>
           <p className="text-xs text-[#181113]">
             Se enviará a todos. Si usas variables, los invitados verán un texto genérico.
           </p>
        </div>

        <div className="flex flex-wrap gap-2 p-3 bg-[#F0F7FF] rounded-xl border border-dashed border-[#B9D3EE]">
             <span className="text-[10px] text-[#7E9FD0] flex items-center gap-1 w-full mb-1 font-bold uppercase tracking-wider">
               <GripVertical size={12}/> Variables Disponibles
             </span>
             {variables.map(v => (
               <button
                 key={v.code} 
                 type="button"
                 onClick={() => insertVariable(v.code)}
                 className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#181113] border border-[#B9D3EE] hover:bg-[#B9D3EE] hover:text-[#181113] transition-all select-none flex items-center gap-2 shadow-sm"
               >
                 {v.icon} {v.label}
               </button>
             ))}
        </div>

        <div>
          <label className="block text-sm font-bold text-[#181113] mb-1">Título</label>
          <input 
            ref={titleRef}
            value={title} 
            onChange={e => setTitle(e.target.value)}
            onFocus={() => setLastFocused("title")}
            className="w-full border border-gray-200 p-3 rounded-xl focus:border-[#7E9FD0] focus:ring-2 focus:ring-[#B9D3EE] outline-none transition font-medium text-[#181113]" 
            placeholder="Ej. ¡Hola {{nombre}}!" 
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-[#181113] mb-2">Mensaje</label>
          <textarea 
            ref={bodyRef}
            value={body} 
            onChange={e => setBody(e.target.value)}
            onFocus={() => setLastFocused("body")}
            className="w-full border border-gray-200 p-3 rounded-xl h-32 text-sm focus:border-[#7E9FD0] focus:ring-2 focus:ring-[#B9D3EE] outline-none transition resize-none text-[#181113]" 
            placeholder="Te extrañamos..." 
          />
        </div>
        
        <div>
           <label className="block text-sm font-bold text-[#181113] mb-1">URL Imagen (Opcional)</label>
           <input 
             value={imageUrl} onChange={e => setImageUrl(e.target.value)}
             className="w-full border border-gray-200 p-3 rounded-xl focus:border-[#7E9FD0] outline-none text-xs text-[#7E9FD0]" 
             placeholder="https://..." 
           />
        </div>

        <button type="submit" disabled={submitting} className="bg-[#7E9FD0] text-white px-6 py-3.5 rounded-xl w-full font-bold hover:bg-[#688dbd] transition flex justify-center gap-2 shadow-lg shadow-blue-100">
           {submitting ? <Loader2 className="animate-spin"/> : <Send size={18} />}
           Enviar a Todos
        </button>
      </form>

      <div className="lg:pl-8 pt-4">
        <div className="sticky top-6">
           <div className="flex justify-center gap-4 mb-4">
              <button 
                onClick={() => setPreviewMode("user")}
                className={`text-xs font-bold px-3 py-1 rounded-full transition ${previewMode === 'user' ? 'bg-[#7E9FD0] text-white' : 'text-gray-400 bg-gray-100'}`}
              >
                Ver como Usuario
              </button>
              <button 
                onClick={() => setPreviewMode("guest")}
                className={`text-xs font-bold px-3 py-1 rounded-full transition ${previewMode === 'guest' ? 'bg-[#7E9FD0] text-white' : 'text-gray-400 bg-gray-100'}`}
              >
                Ver como Invitado
              </button>
           </div>
           
           <div className="bg-white/90 backdrop-blur-sm p-4 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-[#B9D3EE] max-w-sm mx-auto transform transition hover:scale-105 duration-300">
              <div className="flex gap-3">
                  <div className="w-10 h-10 bg-[#7E9FD0] rounded-xl shrink-0 flex items-center justify-center text-white shadow-md">
                     <span className="font-bold text-xs">DM</span>
                  </div>
                  <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-0.5">
                         <h5 className="font-bold text-sm text-[#181113] truncate">
                            {previewMode === 'user' 
                                ? title.replace("{{nombre}}", "Miguel").replace("{{email}}", "m@gmail.com") 
                                : title.replace("{{nombre}}", "Cliente").replace("{{email}}", "invitado") || "Título..."}
                         </h5>
                         <span className="text-[10px] text-[#7E9FD0]">ahora</span>
                      </div>
                      
                      <p className="text-xs text-gray-600 leading-relaxed break-words">
                         {previewMode === 'user'
                            ? body.replace("{{nombre}}", "Miguel").replace("{{plataforma}}", "Android").replace("{{dias_sin_login}}", "15") 
                            : body.replace("{{nombre}}", "Cliente").replace("{{plataforma}}", "la app").replace("{{dias_sin_login}}", "varios") || "Cuerpo del mensaje..."}
                      </p>

                      {imageUrl && (
                        <div className="mt-3 rounded-lg overflow-hidden border border-gray-100 relative h-32 bg-gray-50">
                            <img src={imageUrl} className="w-full h-full object-cover" alt="Preview" />
                        </div>
                      )}
                  </div>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}

function IndividualSender() {
  const [users, setUsers] = useState<ActiveUser[]>([]);
  const [filtered, setFiltered] = useState<ActiveUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<ActiveUser | null>(null);
  const [messageTitle, setMessageTitle] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "fcm_tokens"), orderBy("fecha", "desc"), limit(50));
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as ActiveUser));
      const uniqueUsers = Array.from(new Map(data.map(item => [item.userId, item])).values());
      setUsers(uniqueUsers);
      setFiltered(uniqueUsers);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if(!search) setFiltered(users);
    else setFiltered(users.filter(u => u.usuario?.toLowerCase().includes(search.toLowerCase())));
  }, [search, users]);

  const handleSendDirect = async () => {
    if(!selectedUser || !messageTitle || !messageBody) return;
    setSending(true);
    try {
      await addDoc(collection(db, "broadcasts"), {
        title: messageTitle,
        body: messageBody,
        targetUserId: selectedUser.userId,
        targetEmail: selectedUser.usuario,
        status: "pending",
        sentCount: 0,
        type: "direct_message",
        createdAt: serverTimestamp(),
      });
      alert(`Mensaje enviado a ${selectedUser.usuario}`);
      setSelectedUser(null); setMessageTitle(""); setMessageBody("");
    } catch (e) { alert("Error enviando"); } finally { setSending(false); }
  };

  return (
    <div className="animate-in fade-in duration-300">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-lg text-[#181113]">Usuarios con App Activa</h3>
        <div className="relative">
          <Search className="absolute left-3 top-2.5 text-[#7E9FD0]" size={16}/>
          <input 
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar usuario..." 
            className="pl-9 pr-4 py-2 border border-[#B9D3EE] rounded-xl text-sm w-64 focus:border-[#7E9FD0] focus:ring-1 focus:ring-[#7E9FD0] outline-none placeholder-gray-400 text-[#181113]"
          />
        </div>
      </div>

      <div className="border border-[#B9D3EE]/50 rounded-xl overflow-hidden max-h-[400px] overflow-y-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#F0F7FF] text-[#7E9FD0] font-bold sticky top-0 shadow-sm">
            <tr>
               <th className="p-3">Usuario</th>
               <th className="p-3">Plataforma</th>
               <th className="p-3">Conexión</th>
               <th className="p-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(u => (
              <tr key={u.id} className="hover:bg-[#F0F7FF] transition">
                <td className="p-3 font-medium text-[#181113]">{u.usuario || "Invitado"}</td>
                <td className="p-3">
                   {u.platform === "android" && <span className="flex items-center gap-1 text-green-700 bg-green-50 px-2 py-0.5 rounded-full text-xs font-bold border border-green-200"><Smartphone size={12}/> Android</span>}
                   {u.platform === "ios" && <span className="flex items-center gap-1 text-gray-700 bg-gray-100 px-2 py-0.5 rounded-full text-xs font-bold border border-gray-200"><Smartphone size={12}/> iOS</span>}
                </td>
                <td className="p-3 text-[#7E9FD0]">
                  {u.fecha?.toDate ? u.fecha.toDate().toLocaleDateString() : "N/A"}
                </td>
                <td className="p-3 text-right">
                  <button onClick={() => setSelectedUser(u)} className="bg-[#7E9FD0] text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-[#688dbd] flex items-center gap-1 ml-auto transition shadow-sm">
                    <Send size={12} /> Mensaje
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedUser && (
        <div className="fixed inset-0 bg-[#181113]/20 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95 border border-[#B9D3EE]">
             <div className="flex justify-between items-center mb-4 border-b border-[#B9D3EE]/50 pb-2">
                <h3 className="font-bold text-lg text-[#181113]">Enviar a {selectedUser.usuario}</h3>
                <button onClick={() => setSelectedUser(null)} className="p-1 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-full"><X size={20}/></button>
             </div>
             <div className="space-y-4">
                <input 
                  value={messageTitle} onChange={e => setMessageTitle(e.target.value)}
                  placeholder="Título..." className="w-full border p-3 rounded-xl outline-none focus:border-[#7E9FD0]"
                />
                <textarea 
                  value={messageBody} onChange={e => setMessageBody(e.target.value)}
                  placeholder="Escribe el mensaje privado..." className="w-full border p-3 rounded-xl h-24 outline-none focus:border-[#7E9FD0]"
                />
                <button 
                  onClick={handleSendDirect} disabled={sending || !messageTitle || !messageBody}
                  className="w-full bg-[#7E9FD0] text-white py-3 rounded-xl font-bold hover:bg-[#688dbd] disabled:opacity-50 transition"
                >
                  {sending ? "Enviando..." : "Enviar Ahora"}
                </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 3. PROGRAMADOS (Con Selección de Días Específicos)
// ==========================================
function ScheduledManager() {
  const [scheduledDate, setScheduledDate] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [items, setItems] = useState<Broadcast[]>([]);
  
  // 🔁 Estados para Repetición
  const [isRecurring, setIsRecurring] = useState(false);
  const [selectedDays, setSelectedDays] = useState<number[]>([]); // [1, 3] para Lun, Mié
  const [endDate, setEndDate] = useState("");

  const daysOptions = [
    { label: "Dom", value: 0 },
    { label: "Lun", value: 1 },
    { label: "Mar", value: 2 },
    { label: "Mié", value: 3 },
    { label: "Jue", value: 4 },
    { label: "Vie", value: 5 },
    { label: "Sáb", value: 6 },
  ];

  const toggleDay = (val: number) => {
    setSelectedDays(prev => 
        prev.includes(val) ? prev.filter(d => d !== val) : [...prev, val].sort()
    );
  };

  useEffect(() => {
    const q = query(
        collection(db, "broadcasts"), 
        where("status", "==", "scheduled"),
        orderBy("scheduledAt", "asc")
    );
    const unsub = onSnapshot(q, (snap) => setItems(snap.docs.map(d => ({id: d.id, ...d.data()}) as Broadcast)));
    return () => unsub();
  }, []);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!scheduledDate || !title || !body) return;
    
    // Validación de repetición
    if(isRecurring && (!endDate || selectedDays.length === 0)) {
        alert("Por favor selecciona al menos un día y una fecha de fin.");
        return;
    }

    try {
      const payload: any = {
        title, body,
        status: "scheduled",
        sentCount: 0,
        scheduledAt: Timestamp.fromDate(new Date(scheduledDate)),
        type: "smart_broadcast", 
        variables: (title.includes("{{") || body.includes("{{")),
        createdAt: serverTimestamp()
      };

      if(isRecurring) {
          payload.isRecurring = true;
          payload.repeatDays = selectedDays; // [1, 4]
          payload.repeatUntil = Timestamp.fromDate(new Date(endDate));
      }

      await addDoc(collection(db, "broadcasts"), payload);
      alert("Programado con éxito");
      setTitle(""); setBody(""); setScheduledDate(""); 
      setIsRecurring(false); setEndDate(""); setSelectedDays([]);
    } catch (e) { alert("Error programando"); }
  };

  return (
    <div className="grid md:grid-cols-2 gap-8 animate-in fade-in duration-300">
      <div className="bg-[#F0F7FF] p-6 rounded-2xl border border-[#B9D3EE]">
        <h3 className="font-bold text-[#7E9FD0] mb-4 flex items-center gap-2">
           <CalendarClock /> Programar / Repetir
        </h3>
        <form onSubmit={handleSchedule} className="space-y-4">
           <div>
             <label className="text-xs font-bold text-[#7E9FD0] uppercase">Inicio (Fecha y Hora)</label>
             <input type="datetime-local" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} className="w-full mt-1 p-3 border border-[#B9D3EE] rounded-xl focus:border-[#7E9FD0] outline-none bg-white text-[#181113]"/>
           </div>
           
           <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Título..." className="w-full p-3 border border-[#B9D3EE] rounded-xl outline-none focus:border-[#7E9FD0] text-[#181113]" required />
           <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Mensaje..." className="w-full p-3 border border-[#B9D3EE] rounded-xl h-24 outline-none focus:border-[#7E9FD0] text-[#181113]" required />
           
           {/* OPCIONES DE REPETICIÓN POR DÍAS */}
           <div className="bg-white p-4 rounded-xl border border-[#B9D3EE]">
               <label className="flex items-center gap-2 cursor-pointer mb-3">
                   <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} className="w-5 h-5 text-[#7E9FD0] rounded focus:ring-[#7E9FD0] border-gray-300" />
                   <span className="font-bold text-sm text-[#181113] flex items-center gap-2"><Repeat size={14}/> Repetir semanalmente</span>
               </label>
               
               {isRecurring && (
                   <div className="space-y-3 pl-1 animate-in slide-in-from-top-2">
                       <div>
                           <label className="text-[10px] font-bold text-gray-400 uppercase mb-2 block">Días de Envío</label>
                           <div className="flex gap-1 flex-wrap">
                               {daysOptions.map(day => (
                                   <button
                                     key={day.value}
                                     type="button"
                                     onClick={() => toggleDay(day.value)}
                                     className={`w-9 h-9 rounded-full text-xs font-bold transition-all ${
                                         selectedDays.includes(day.value) 
                                         ? "bg-[#7E9FD0] text-white scale-110 shadow-sm" 
                                         : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                                     }`}
                                   >
                                     {day.label}
                                   </button>
                               ))}
                           </div>
                       </div>
                       <div>
                           <label className="text-[10px] font-bold text-gray-400 uppercase">Terminar el día</label>
                           <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full mt-1 p-2 border border-gray-200 rounded-lg text-sm" />
                       </div>
                   </div>
               )}
           </div>

           <button type="submit" className="w-full bg-[#7E9FD0] text-white font-bold py-3 rounded-xl hover:bg-[#688dbd] transition shadow-md">Guardar en Agenda</button>
        </form>
      </div>

      <div>
         <h3 className="font-bold text-[#181113] mb-4">Agenda Activa ({items.length})</h3>
         <div className="space-y-3">
            {items.length === 0 && <p className="text-[#7E9FD0] text-sm italic">No hay nada en la agenda.</p>}
            {items.map(item => (
              <div key={item.id} className="border border-gray-100 p-4 rounded-xl flex gap-3 items-start bg-white shadow-sm hover:border-[#B9D3EE] transition">
                 <div className="bg-[#B9D3EE] text-[#181113] p-2 rounded-lg"><CalendarClock size={20} /></div>
                 <div>
                    <h4 className="font-bold text-sm text-[#181113]">{item.title}</h4>
                    <p className="text-xs text-gray-500 line-clamp-1">{item.body}</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                        <div className="text-xs font-bold text-[#7E9FD0] bg-[#F0F7FF] px-2 py-1 rounded w-fit">
                           🗓️ {item.scheduledAt?.toDate().toLocaleString()}
                        </div>
                        {item.isRecurring && (
                            <div className="text-xs font-bold text-purple-600 bg-purple-50 px-2 py-1 rounded w-fit flex items-center gap-1">
                               <Repeat size={10}/> Días: {item.repeatDays?.map(d => daysOptions.find(o => o.value === d)?.label).join(", ")}
                            </div>
                        )}
                    </div>
                 </div>
              </div>
            ))}
         </div>
      </div>
    </div>
  );
}

// ==========================================
// 4. HISTORIAL
// ==========================================
function HistorySection() {
  const [history, setHistory] = useState<Broadcast[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, "broadcasts"), 
      orderBy("createdAt", "desc"), 
      limit(20)
    );
    const unsub = onSnapshot(q, (snap) => {
       const items = snap.docs.map(d => ({id: d.id, ...d.data()}) as Broadcast);
       setHistory(items.filter(i => i.status !== 'scheduled'));
    });
    return () => unsub();
  }, []);

  return (
    <div className="animate-in fade-in duration-300">
      <h2 className="text-xl font-bold text-[#181113] mb-4 flex items-center gap-2">
         <History className="text-[#7E9FD0]" /> Historial de Envíos
      </h2>
      <div className="border border-[#B9D3EE]/50 rounded-2xl overflow-hidden bg-white shadow-sm">
        <table className="w-full text-sm text-left">
           <thead className="bg-[#7E9FD0] text-white">
              <tr>
                 <th className="p-4">Fecha</th>
                 <th className="p-4">Mensaje</th>
                 <th className="p-4">Tipo</th>
                 <th className="p-4 text-center">Estado</th>
                 <th className="p-4 text-center">Alcance</th>
              </tr>
           </thead>
           <tbody className="divide-y divide-gray-100">
              {history.map(h => (
                 <tr key={h.id} className="hover:bg-[#F0F7FF] transition-colors">
                    <td className="p-4 text-[#181113]/70">
                       {h.createdAt?.toDate ? h.createdAt.toDate().toLocaleString("es-MX") : "—"}
                    </td>
                    <td className="p-4">
                       <div className="font-bold text-[#181113]">{h.title}</div>
                       <div className="text-xs text-gray-500 truncate max-w-[200px]">{h.body}</div>
                    </td>
                    <td className="p-4">
                       {h.targetUserId ? (
                         <span className="text-xs font-bold bg-blue-50 text-blue-600 px-2 py-1 rounded border border-blue-100">Directo</span>
                       ) : h.variables ? (
                         <span className="text-xs font-bold bg-purple-50 text-purple-600 px-2 py-1 rounded border border-purple-100">Smart</span>
                       ) : (
                         <span className="text-xs font-bold bg-gray-100 text-gray-600 px-2 py-1 rounded border border-gray-200">General</span>
                       )}
                    </td>
                    <td className="p-4 text-center">
                       {h.status === 'sent' && <span className="inline-flex items-center gap-1 text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded-full"><CheckCircle size={10}/> Enviado</span>}
                       {h.status === 'pending' && <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-full"><Clock size={10}/> Pendiente</span>}
                       {h.status === 'error' && <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded-full"><AlertCircle size={10}/> Error</span>}
                    </td>
                    <td className="p-4 text-center">
                       <span className="font-mono font-bold text-lg text-[#181113]">
                          {h.sentCount !== undefined ? h.sentCount : "—"}
                       </span>
                    </td>
                 </tr>
              ))}
              {history.length === 0 && (
                 <tr><td colSpan={5} className="p-8 text-center text-gray-400">No hay historial disponible.</td></tr>
              )}
           </tbody>
        </table>
      </div>
    </div>
  );
}