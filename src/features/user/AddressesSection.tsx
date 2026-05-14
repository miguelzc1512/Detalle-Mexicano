import React, { useEffect, useState, useRef } from "react";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
  getDocs,
  collectionGroup
} from "firebase/firestore";
import { db } from "@/firebase/firebase";
import { MapPin, Plus, Edit2, Trash2, X, Save, Phone, Home, User, Info } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import Modal from "@/components/Modal";

// --- IMPORTACIONES DEL MAPA ---
import {
  GoogleMap,
  Marker,
  useLoadScript,
  Autocomplete,
} from "@react-google-maps/api";

// --- CONFIGURACIÓN ---
const isNative = Capacitor.isNativePlatform();
const libs = ["places"] as const;
const center = { lat: 19.4326, lng: -99.1332 };
const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY;

const MX_STATES = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Coahuila", "Colima",
  "Chiapas", "Chihuahua", "Ciudad de México", "Durango", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco",
  "Estado de México", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro",
  "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz",
  "Yucatán", "Zacatecas"
] as const;

function inferStateFromCP(cp: string): "Ciudad de México" | "Estado de México" | "" {
  const onlyDigits = (cp || "").replace(/\D/g, "");
  if (onlyDigits.length !== 5) return "";
  const n = parseInt(onlyDigits, 10);
  if (n >= 1000 && n <= 16999) return "Ciudad de México";
  return "Estado de México";
}

// --- TIPOS ---
type AddressData = {
  alias: string;
  recipient: string;
  phone: string;
  street: string;
  number: string;
  neighborhood: string;
  state: string;
  city: string;
  postalCode: string;
  references: string;
  lat?: number;
  lng?: number;
};

interface SavedAddress extends AddressData {
  id: string;
}

const initialForm: AddressData = {
  alias: "",
  recipient: "",
  phone: "",
  street: "",
  number: "",
  neighborhood: "",
  state: "",
  city: "",
  postalCode: "",
  references: "",
  lat: undefined,
  lng: undefined
};

// --- COMPONENTE PRINCIPAL ---
export default function AddressesSection({ userId }: { userId?: string }) {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);

  // Estado de Códigos Postales
  const [validZips, setValidZips] = useState<string[]>([]);
  const [zipsReady, setZipsReady] = useState(false);

  // Vistas y Estados UI
  const [viewMode, setViewMode] = useState<"list" | "form">("list");
  const [phoneFocused, setPhoneFocused] = useState(false); // <--- NUEVO: Para el tooltip del teléfono

  // Formulario
  const [form, setForm] = useState<AddressData>(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Mapa
  const [showMap, setShowMap] = useState(false);
  const [mapPosition, setMapPosition] = useState<{ lat: number; lng: number } | null>(null);

  // Cargar Script de Google Maps
  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: GOOGLE_MAPS_KEY,
    libraries: libs,
    language: "es",
  });

  // Ref para Autocomplete
  const autoRef = useRef<google.maps.places.Autocomplete | null>(null);

  const onLoadAuto = (auto: google.maps.places.Autocomplete) => {
    auto.setFields(["address_components", "geometry.location"]);
    autoRef.current = auto;
  };

  const extract = (comps: google.maps.GeocoderAddressComponent[], type: string) =>
    comps.find((c) => c.types.includes(type))?.long_name || "";

  // 1. CARGA DE DATOS
  useEffect(() => {
    const fetchZips = async () => {
      try {
        const snap = await getDocs(collectionGroup(db, "codigos"));
        setValidZips(snap.docs.map((d) => String(d.data().code)));
      } catch (e) { console.error(e); } finally { setZipsReady(true); }
    };
    fetchZips();

    if (!userId) { setLoading(false); return; }
    setLoading(true);

    const unsubscribe = onSnapshot(collection(db, "users", userId, "addresses"), (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as SavedAddress[];
      setAddresses(docs);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [userId]);

  // 2. VALIDACIONES
  const outOfCoverage = zipsReady && (form.postalCode || "").length === 5 && !validZips.includes(form.postalCode);

  useEffect(() => {
    const newErrors: Record<string, string> = {};
    const requiredKeys: (keyof AddressData)[] = ["alias", "recipient", "street", "number", "neighborhood", "state", "postalCode"];
    requiredKeys.forEach(key => { if (!String(form[key]).trim()) newErrors[key] = "Requerido"; });

    const phoneDigits = form.phone.replace(/\D/g, "");
    if (phoneDigits.length !== 10) newErrors.phone = "10 dígitos";

    setErrors(newErrors);
  }, [form]);

  // 3. HANDLERS GOOGLE MAPS
  const onPlaceChanged = () => {
    if (isNative) return;
    const auto = autoRef.current;
    if (!auto) return;
    const place = auto.getPlace();
    if (!place.geometry?.location) return;

    const comps = place.address_components || [];
    const lat = place.geometry.location.lat();
    const lng = place.geometry.location.lng();

    setForm(f => ({
      ...f,
      street: extract(comps, "route"),
      number: extract(comps, "street_number"),
      neighborhood: extract(comps, "sublocality_level_1") || extract(comps, "neighborhood"),
      state: extract(comps, "administrative_area_level_1"),
      city: extract(comps, "locality") || extract(comps, "administrative_area_level_2"),
      postalCode: extract(comps, "postal_code"),
      lat,
      lng
    }));
    setMapPosition({ lat, lng });
  };

  const openMap = () => {
    if (Object.keys(errors).length > 0) return;
    if (form.lat && form.lng) {
      setMapPosition({ lat: form.lat, lng: form.lng });
    } else {
      setMapPosition(center);
    }
    setShowMap(true);
  };

  const confirmMapAndSave = async () => {
    if (!mapPosition) return;
    const finalForm = { ...form, lat: mapPosition.lat, lng: mapPosition.lng };
    await saveToFirestore(finalForm);
    setShowMap(false);
  };

  // 4. HANDLERS FORMULARIO
  const handleInputChange = (field: keyof AddressData, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handlePostalChange = (raw: string) => {
    const value = raw.replace(/\D/g, "").slice(0, 5);
    const guessedState = inferStateFromCP(value);
    setForm(prev => ({ ...prev, postalCode: value, state: guessedState || prev.state }));
  };

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 10);
    let formatted = digits;
    if (digits.length > 2 && digits.length <= 6) formatted = digits.replace(/(\d{2})(\d{1,4})/, "$1 $2");
    else if (digits.length > 6) formatted = digits.replace(/(\d{2})(\d{4})(\d{1,4})/, "$1 $2 $3");
    handleInputChange("phone", formatted);
  };

  const handleMainButton = () => {
    if (Object.keys(errors).length > 0) {
      alert("Por favor corrige los campos en rojo.");
      return;
    }
    if (isNative) { saveToFirestore(form); } else { openMap(); }
  };

  const saveToFirestore = async (dataToSave: AddressData) => {
    if (!userId) return;
    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, "users", userId, "addresses", editingId), dataToSave);
        alert("Dirección actualizada.");
      } else {
        await addDoc(collection(db, "users", userId, "addresses"), dataToSave);
        alert("Dirección guardada.");
      }
      resetAndClose();
    } catch (error) {
      console.error(error);
      alert("Error al guardar.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!userId || !window.confirm("¿Borrar dirección?")) return;
    try { await deleteDoc(doc(db, "users", userId, "addresses", id)); }
    catch (e) { alert("Error al eliminar."); }
  };

  const startEdit = (addr: SavedAddress) => {
    const { id, ...data } = addr;
    setForm(data);
    setEditingId(id);
    setViewMode("form");
  };

  const resetAndClose = () => {
    setForm(initialForm);
    setEditingId(null);
    setErrors({});
    setViewMode("list");
  };

  const redIfEmpty = (hasError: boolean) =>
    `w-full border p-2.5 rounded-lg text-sm outline-none transition-colors focus:ring-1 ${hasError ? "border-red-500 bg-red-50" : "border-gray-300 focus:border-[#7E9FD0]"
    }`;

  // --- RENDER ---
  if (loadError) return <div className="p-4 text-red-500">Error cargando Google Maps</div>;
  if (loading || (!isLoaded && !isNative)) return <div className="py-20 text-center text-gray-400">Cargando...</div>;

  // VISTA FORMULARIO
  if (viewMode === "form") {
    return (
      <div className="bg-white rounded-xl">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
          <h2 className="text-xl font-bold text-[#181113]">
            {editingId ? "Editar Dirección" : "Nueva Dirección"}
          </h2>
          <button onClick={resetAndClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500"><X size={20} /></button>
        </div>

        <div className="space-y-5">
          {/* Buscador Google Maps (Solo Web) */}
          {!isNative && isLoaded && (
            <div className="mb-2">
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Buscar dirección (Autocompletar)</label>
              <Autocomplete onLoad={onLoadAuto} onPlaceChanged={onPlaceChanged} options={{ componentRestrictions: { country: "mx" }, types: ["address"] }}>
                <input type="search" placeholder="Escribe para buscar..." className="w-full border border-blue-200 p-2.5 rounded-lg text-sm bg-blue-50 focus:bg-white transition-colors" />
              </Autocomplete>
            </div>
          )}

          {/* Alias */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Alias</label>
            <input value={form.alias} onChange={(e) => handleInputChange("alias", e.target.value)} className={redIfEmpty(!!errors.alias)} placeholder="Nombre corto para identificarla" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Nombre Recibe */}
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Nombre quien recibe</label>
              <input value={form.recipient} onChange={(e) => handleInputChange("recipient", e.target.value.replace(/[^a-zA-ZÀ-ÿ\s]/g, ""))} className={redIfEmpty(!!errors.recipient)} placeholder="Nombre completo" />
            </div>

            {/* Teléfono CON BURBUJA FLOTANTE */}
            <div className="relative">
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1 flex items-center gap-1">
                Teléfono <Info size={12} className="text-blue-400" />
              </label>
              <input
                value={form.phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                onFocus={() => setPhoneFocused(true)} // Activar burbuja
                onBlur={() => setPhoneFocused(false)} // Desactivar burbuja
                className={redIfEmpty(!!errors.phone)}
                placeholder="10 dígitos"
                maxLength={12}
                inputMode="numeric"
              />
              {/* Mensaje Flotante del Teléfono */}
              {phoneFocused && (
                <div className="mt-2 md:absolute md:top-0 md:left-full md:ml-4 md:w-64 z-30 rounded-lg border border-blue-200 bg-blue-50 p-3 text-blue-800 text-xs shadow-xl animate-in fade-in zoom-in-95 duration-200">
                  <span className="font-bold block mb-1">Información de contacto:</span>
                  Nos comunicaremos a este número en caso de que no encontremos a nadie en el domicilio para recibir la entrega.
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Estado</label>
              <select value={form.state} onChange={(e) => handleInputChange("state", e.target.value)} className={redIfEmpty(!!errors.state)}>
                <option value="">Selecciona</option>
                {MX_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Ciudad / Municipio</label>
              <input value={form.city} onChange={(e) => handleInputChange("city", e.target.value)} className={redIfEmpty(!!errors.city)} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Colonia</label>
              <input value={form.neighborhood} onChange={(e) => handleInputChange("neighborhood", e.target.value)} className={redIfEmpty(!!errors.neighborhood)} />
            </div>
            {/* Código Postal con Aviso de Cobertura */}
            <div className="relative">
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Código Postal</label>
              <input value={form.postalCode} onChange={(e) => handlePostalChange(e.target.value)} className={`${redIfEmpty(!!errors.postalCode)} ${outOfCoverage ? "border-amber-500 bg-amber-50" : ""}`} maxLength={5} inputMode="numeric" />
              {outOfCoverage && (
                <div className="mt-2 md:absolute md:top-0 md:left-full md:ml-4 md:w-64 z-20 rounded border border-amber-300 bg-amber-50 p-2 text-amber-800 text-xs shadow-lg">
                  <span className="font-medium">Aviso:</span>{" "}
                  Actualmente, en el C.P.{" "}
                  <span className="font-mono">{form.postalCode}</span>{" "}
                  no contamos con entregas directas. Para esta dirección se utilizará{" "}
                  <strong>paquetería comercial</strong>.

                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Calle</label>
              <input value={form.street} onChange={(e) => handleInputChange("street", e.target.value)} className={redIfEmpty(!!errors.street)} />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Número</label>
              <input value={form.number} onChange={(e) => handleInputChange("number", e.target.value)} className={redIfEmpty(!!errors.number)} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Referencias</label>
            <textarea value={form.references} onChange={(e) => handleInputChange("references", e.target.value)} className="w-full border border-gray-300 p-2.5 rounded-lg text-sm h-24 resize-none" />
          </div>

          <button
            onClick={handleMainButton}
            disabled={saving || Object.keys(errors).length > 0}
            className={`w-full py-3 rounded-lg font-bold text-white transition mt-2 flex items-center justify-center gap-2 ${Object.keys(errors).length === 0 ? "bg-[#9acbee] hover:bg-[#579dd5]" : "bg-gray-300 cursor-not-allowed"
              }`}
          >
            <Save size={18} />
            {saving ? "Procesando..." : (isNative ? "Guardar Dirección" : "Confirmar ubicación en mapa")}
          </button>
        </div>

        {/* --- MODAL MAPA (Versión Panorámica y Centrada) --- */}
        {showMap && !isNative && (
          <Modal onClose={() => setShowMap(false)}>
            <div className="bg-white w-full flex flex-col">
              <div className="shrink-0 p-5 border-b border-gray-100 bg-white z-10 text-center">
                <h2 className="text-xl font-bold text-[#181113]">Confirma la ubicación</h2>
                <p className="text-sm text-gray-500 mt-1">Arrastra el pin a la zona de entrega</p>
              </div>
              <div className="w-full flex-1 md:flex-none md:h-[500px] relative bg-gray-50">
                <GoogleMap
                  mapContainerStyle={{ width: "100%", height: "100%" }}
                  center={mapPosition || center}
                  zoom={17}
                  onClick={(e) => e.latLng && setMapPosition({ lat: e.latLng.lat(), lng: e.latLng.lng() })}
                  options={{ streetViewControl: false, mapTypeControl: false, fullscreenControl: false, zoomControl: true, clickableIcons: false }}
                >
                  {mapPosition && (
                    <Marker
                      position={mapPosition}
                      draggable={true}
                      onDragEnd={(e) => e.latLng && setMapPosition({ lat: e.latLng.lat(), lng: e.latLng.lng() })}
                      animation={google.maps.Animation.DROP}
                    />
                  )}
                </GoogleMap>
              </div>
              <div className="shrink-0 p-5 border-t border-gray-100 bg-white z-10">
                <button
                  onClick={confirmMapAndSave}
                  className={`w-full py-3.5 rounded-xl font-bold text-white text-lg shadow-md transition-all active:scale-[0.98] ${!mapPosition || saving ? "bg-gray-300 cursor-not-allowed" : "bg-[#9acbee] hover:bg-[#579dd5] hover:shadow-lg"
                    }`}
                  disabled={!mapPosition || saving}
                >
                  {saving ? "Guardando..." : "Confirmar Ubicación"}
                </button>
              </div>
            </div>
          </Modal>
        )}

      </div>
    );
  }

  // VISTA LISTA
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-[#181113]">Mis Direcciones</h2>
        <button onClick={() => { resetAndClose(); setViewMode("form"); }} className="flex items-center gap-2 bg-[#9acbee] text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-[#579dd5] transition shadow-sm">
          <Plus size={18} /> Nueva Dirección
        </button>
      </div>

      {addresses.length === 0 ? (
        <div className="text-center py-12 px-4 border-2 border-dashed border-gray-100 rounded-2xl bg-gray-50/50">
          <div className="w-16 h-16 bg-[#B9D3EE]/20 text-[#7E9FD0] rounded-full flex items-center justify-center mx-auto mb-4"><MapPin size={32} /></div>
          <p className="text-gray-500">No tienes direcciones guardadas.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {addresses.map((addr) => (
            <div key={addr.id} className="border border-gray-200 rounded-2xl p-5 hover:shadow-md transition bg-white relative group flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="bg-[#B9D3EE]/20 p-2 rounded-full text-[#7E9FD0]"><Home size={18} /></div>
                  <span className="font-bold text-lg text-[#181113]">{addr.alias}</span>
                </div>
                <div className="text-sm text-gray-600 space-y-1.5 mb-4 pl-1">
                  <p className="font-semibold text-[#181113]">{addr.recipient}</p>
                  <p>{addr.street} #{addr.number}, {addr.neighborhood}</p>
                  <p>{addr.city}, {addr.state}, CP {addr.postalCode}</p>
                  <div className="flex items-center gap-2 pt-1 text-gray-500 font-mono text-xs"><Phone size={12} /> {addr.phone}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-4 border-t border-gray-50 mt-auto">
                <button onClick={() => startEdit(addr)} className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-gray-600 hover:text-[#7E9FD0] hover:bg-gray-50 py-2 rounded-lg transition"><Edit2 size={14} /> Editar</button>
                <div className="w-px h-4 bg-gray-200"></div>
                <button onClick={() => handleDelete(addr.id)} className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-red-400 hover:text-red-600 hover:bg-red-50 py-2 rounded-lg transition"><Trash2 size={14} /> Eliminar</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}