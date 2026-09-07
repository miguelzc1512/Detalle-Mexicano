// src/features/checkout/AddressSelectorPage.tsx
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { createPortal } from "react-dom";
import { getDocs, collectionGroup, doc, getDoc, collection, addDoc } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import { useAuth } from "@/context/AuthContext";

// Iconos
import { MapPin, Star, Plus, LogIn, Save, X, Bookmark, Home, Phone, Briefcase, ChevronDown, ChevronUp, Search, Map as MapIcon } from "lucide-react";

// ========== WEB (escritorio) ==========
import {
  GoogleMap as WebGoogleMap,
  Marker,
  useLoadScript,
  Autocomplete,
} from "@react-google-maps/api";

import { Capacitor } from "@capacitor/core";

const isNative = Capacitor.isNativePlatform();
const libs = ["places", "geocoding"] as const; // Agregamos geocoding
const center = { lat: 19.4326, lng: -99.1332 };

// --- Tipos ---
type AddressForm = {
  street: string;
  number: string;
  neighborhood: string;
  state: string;
  city: string;
  postalCode: string;
};

type SavedAddress = AddressForm & {
  id: string;
  alias: string;
  recipient: string;
  phone: string;
  references: string;
  lat?: number;
  lng?: number;
};

const MX_STATES = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Coahuila", "Colima",
  "Chiapas", "Chihuahua", "Ciudad de México", "Durango", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco",
  "Estado de México", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro",
  "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz",
  "Yucatán", "Zacatecas"
] as const;

// --- Componente Autocomplete (Ahora recibe props, no carga script) ---
function WebAddressAutocomplete({
  onLoadAuto,
  onPlaceChanged,
}: {
  onLoadAuto: (a: google.maps.places.Autocomplete) => void;
  onPlaceChanged: () => void;
}) {
  return (
    <Autocomplete
      onLoad={onLoadAuto}
      onPlaceChanged={onPlaceChanged}
      options={{ componentRestrictions: { country: "mx" }, types: ["address"] }}
    >
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        <input
          type="search"
          placeholder="Buscar dirección (Calle, número, colonia...)"
          autoComplete="new-password"
          className="w-full border border-gray-200 bg-gray-50 focus:bg-white p-3 pl-10 rounded-xl text-sm transition-all focus:ring-2 focus:ring-[#9acbee] outline-none shadow-sm"
        />
      </div>
    </Autocomplete>
  );
}

function inferStateFromCP(cp: string): "Ciudad de México" | "Estado de México" | "" {
  const onlyDigits = (cp || "").replace(/\D/g, "");
  if (onlyDigits.length !== 5) return "";
  const n = parseInt(onlyDigits, 10);
  if (n >= 1000 && n <= 16999) return "Ciudad de México";
  return "Estado de México";
}

export default function AddressSelectorPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as any;
  const { user } = useAuth();

  // --- 1. CARGA DEL SCRIPT AQUÍ (NIVEL SUPERIOR) ---
  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_KEY,
    libraries: libs,
    language: "es",
  });

  const items = Array.isArray(state?.items) ? state.items : [];
  const deliveryDate = state?.deliveryDate || null;
  const timeSlot = state?.timeSlot || "";

  // Estados de datos
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [showAllAddresses, setShowAllAddresses] = useState(false);

  // Estados Modales
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [aliasToSave, setAliasToSave] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [validZips, setValidZips] = useState<string[]>([]);
  const [zipsReady, setZipsReady] = useState(false);

  // Formulario
  const [form, setForm] = useState<AddressForm>({
    street: "", number: "", neighborhood: "", state: "", city: "", postalCode: "",
  });
  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [references, setReferences] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof AddressForm | "recipient" | "phone" | "senderName" | "senderPhone", string>>>({});

  // Mapa
  const [showMap, setShowMap] = useState(false);
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Ref para Autocomplete
  const autoRef = useRef<google.maps.places.Autocomplete | null>(null);
  const onLoadAuto = (auto: google.maps.places.Autocomplete) => {
    auto.setFields(["address_components", "geometry.location"]);
    autoRef.current = auto;
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    (async () => {
      try {
        const snap = await getDocs(collectionGroup(db, "codigos"));
        setValidZips(snap.docs.map((d) => String(d.data().code)));
      } finally { setZipsReady(true); }
    })();

    if (user) {
      setLoadingSaved(true);
      getDocs(collection(db, "users", user.uid, "addresses"))
        .then((snap) => {
          const docs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as SavedAddress[];
          setSavedAddresses(docs);
        })
        .catch(console.error)
        .finally(() => setLoadingSaved(false));
    }
  }, [user]);

  const extract = (comps: google.maps.GeocoderAddressComponent[], type: string) => comps.find((c) => c.types.includes(type))?.long_name || "";

  // Validación
  useEffect(() => {
    const e: typeof errors = {};
    const requiredKeysWeb: (keyof AddressForm)[] = ["street", "number", "neighborhood", "state", "city", "postalCode"];
    const requiredKeysIOS: (keyof AddressForm)[] = ["street", "number", "neighborhood", "state", "postalCode"];
    const required = isNative ? requiredKeysIOS : requiredKeysWeb;
    required.forEach((k) => { if (!String(form[k] || "").trim()) e[k] = "Requerido"; });
    if (!recipient.trim()) e.recipient = "Necesario";
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length !== 10) e.phone = "10 dígitos";

    // Validación del remitente (sender)
    if (!senderName.trim()) e.senderName = "Necesario";
    const sPhoneDigits = senderPhone.replace(/\D/g, "");
    if (sPhoneDigits.length !== 10) e.senderPhone = "10 dígitos";

    setErrors(e);
  }, [form, recipient, phone, senderName, senderPhone]);

  // Handlers Selección
  const handleSelectSavedAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.id);
    setForm({
      street: addr.street, number: addr.number, neighborhood: addr.neighborhood, state: addr.state, city: addr.city, postalCode: addr.postalCode,
    });
    setRecipient(addr.recipient); setPhone(addr.phone); setReferences(addr.references || "");
    setSenderName(""); setSenderPhone(""); // Sender info is usually per-order
    if (addr.lat && addr.lng) { setPosition({ lat: addr.lat, lng: addr.lng }); } else { setPosition(null); }
  };

  const handleClearSelection = () => {
    setSelectedAddressId(null);
    setForm({ street: "", number: "", neighborhood: "", state: "", city: "", postalCode: "" });
    setRecipient(""); setPhone(""); setSenderName(""); setSenderPhone(""); setReferences(""); setPosition(null);
  };

  const onPlaceChanged = () => {
    if (isNative) return;
    const auto = autoRef.current;
    if (!auto) return;
    const place = auto.getPlace();
    if (!place.geometry?.location) return;
    const comps = place.address_components || [];
    setSelectedAddressId(null);
    setForm((f) => ({
      ...f,
      street: extract(comps, "route"), number: extract(comps, "street_number"),
      neighborhood: extract(comps, "sublocality_level_1") || extract(comps, "neighborhood"),
      state: extract(comps, "administrative_area_level_1"), city: extract(comps, "locality") || extract(comps, "administrative_area_level_2"),
      postalCode: extract(comps, "postal_code"),
    }));
    setPosition({ lat: place.geometry.location.lat(), lng: place.geometry.location.lng() });
  };

  // --- LÓGICA INTELIGENTE DE GEOCODIFICACIÓN ---
  const geocodeManualAddress = async () => {
    if (!isLoaded || !window.google) return false;
    setIsGeocoding(true);
    const geocoder = new window.google.maps.Geocoder();
    // Construimos un string de búsqueda con los datos del form
    const addressString = `${form.street} ${form.number}, ${form.neighborhood}, ${form.city}, ${form.state}, CP ${form.postalCode}, México`;

    try {
      const result = await geocoder.geocode({ address: addressString });
      if (result.results && result.results.length > 0) {
        const loc = result.results[0].geometry.location;
        setPosition({ lat: loc.lat(), lng: loc.lng() });
        return true;
      }
    } catch (error) {
      console.error("Error geocoding:", error);
    } finally {
      setIsGeocoding(false);
    }
    return false;
  };

  // Botón Principal: Abre mapa intentando geocodificar si no hay pin
  const handleOpenMapWithValidation = async () => {
    if (Object.keys(errors).length > 0) return;

    // Si ya tenemos posición, abrimos
    if (position) {
      setShowMap(true);
      return;
    }

    // Si NO tenemos posición pero hay dirección, intentamos buscarla
    await geocodeManualAddress();
    // Abrimos el mapa igual (si falló geocode, mostrará centro default y el usuario ajusta)
    setShowMap(true);
  };

  const confirmMap = () => {
    if (!position) return;
    handlePreSubmit(position.lat, position.lng);
  };

  const directConfirm = () => {
    if (Object.keys(errors).length > 0) return;
    handlePreSubmit(position?.lat || null, position?.lng || null);
  };

  const handlePreSubmit = (lat: number | null, lng: number | null) => {
    if (user && !selectedAddressId) {
      if (lat && lng) setPosition({ lat, lng });
      setShowSavePrompt(true);
      setShowMap(false);
    } else {
      finalizeCheckout(lat, lng);
    }
  };

  const finalizeCheckout = (lat: number | null, lng: number | null) => {
    const full = [`${form.street} ${form.number}`.trim(), form.neighborhood, form.city, form.state, form.postalCode ? `CP ${form.postalCode}` : ""].filter(Boolean).join(", ");
    navigate("/checkout", {
      state: {
        items,
        deliveryDate,
        timeSlot,
        address: {
          full,
          name: recipient,
          phone,
          street: form.street,
          number: form.number,
          neighborhood: form.neighborhood,
          city: form.city || "",
          state: form.state,
          postalCode: form.postalCode,
          lat,
          lng,
          references
        },
        sender: {
          name: senderName,
          phone: senderPhone
        }
      }
    });
  };

  const handleSaveAndContinue = async () => {
    if (!aliasToSave.trim() || !user) return;
    setIsSaving(true);
    try {
      const addressData = { ...form, recipient, phone, references, alias: aliasToSave, lat: position?.lat || null, lng: position?.lng || null };
      await addDoc(collection(db, "users", user.uid, "addresses"), addressData);
      finalizeCheckout(position?.lat || null, position?.lng || null);
    } catch (error) { finalizeCheckout(position?.lat || null, position?.lng || null); }
    finally { setIsSaving(false); setShowSavePrompt(false); }
  };

  const redIfEmpty = (ok: boolean) => (ok ? "border-gray-200 focus:border-[#9acbee]" : "border-red-300 focus:border-red-500 bg-red-50");
  const onPostalChange = (raw: string) => {
    const value = raw.replace(/\D/g, "").slice(0, 5);
    if (selectedAddressId) setSelectedAddressId(null);
    if (position) setPosition(null);
    if (!isNative) { setForm((f) => ({ ...f, postalCode: value })); return; }
    const guessed = inferStateFromCP(value);
    setForm((f) => ({ ...f, postalCode: value, state: guessed || f.state }));
  };

  const outOfCoverage = zipsReady && (form.postalCode || "").length === 5 && !validZips.includes(form.postalCode);
  const buttonLabel = outOfCoverage
    ? (isNative ? "Confirmar (paquetería)" : "Confirmar (Envío por paquetería)")
    : (isNative ? "Confirmar dirección" : "Ver en el mapa y Confirmar");

  const displayedAddresses = showAllAddresses ? savedAddresses : savedAddresses.slice(0, 2);

  // ========= RENDER =========
  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-8">

      {/* Header */}
      <div>
        <div className="hidden md:flex flex-wrap gap-1 text-xs text-[#babcbe] mb-2 font-medium">
          <Link to="/" className="hover:text-[#9acbee]">Inicio</Link> <span>/</span>
          <Link to="/carrito" className="hover:text-[#9acbee]">Carrito</Link> <span>/</span>
          <span className="text-[#181113]">Dirección</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-[#181113]">¿A dónde enviamos este detalle?</h1>
      </div>

      {/* SECCIÓN USUARIO / INVITADO */}
      {user ? (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Star size={16} className="text-[#9acbee]" /> Tus Direcciones Guardadas
            </h2>
            <Link to="/mi-cuenta" className="text-xs text-[#9acbee] hover:underline font-bold">Gestionar</Link>
          </div>
          {loadingSaved ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => <div key={i} className="w-full h-32 bg-gray-100 rounded-xl animate-pulse"></div>)}
            </div>
          ) : savedAddresses.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <button onClick={handleClearSelection} className={`flex flex-col items-center justify-center p-4 border-2 border-dashed rounded-xl h-full min-h-[140px] transition-all group ${selectedAddressId === null ? "border-[#9acbee] bg-blue-50/50" : "border-gray-200 hover:border-[#9acbee] hover:bg-gray-50"}`}>
                  <div className={`p-3 rounded-full mb-2 ${selectedAddressId === null ? "bg-[#9acbee] text-white" : "bg-gray-100 text-gray-400 group-hover:bg-[#B9D3EE] group-hover:text-white"}`}><Plus size={20} /></div>
                  <span className={`text-sm font-bold ${selectedAddressId === null ? "text-[#9acbee]" : "text-gray-500"}`}>Usar otra dirección</span>
                </button>
                {displayedAddresses.map((addr) => (
                  <div key={addr.id} onClick={() => handleSelectSavedAddress(addr)} className={`relative p-4 rounded-xl border-2 text-left cursor-pointer transition-all shadow-sm h-full min-h-[140px] flex flex-col justify-between ${selectedAddressId === addr.id ? "border-[#9acbee] bg-white ring-2 ring-[#9acbee]/20 shadow-md" : "border-gray-100 bg-white hover:border-[#B9D3EE] hover:shadow"}`}>
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <span className={`text-xs font-bold px-2 py-1 rounded uppercase ${selectedAddressId === addr.id ? "bg-[#9acbee] text-white" : "bg-gray-100 text-gray-500"}`}>{addr.alias}</span>
                        {selectedAddressId === addr.id && <div className="w-2 h-2 rounded-full bg-[#9acbee] animate-pulse"></div>}
                      </div>
                      <p className="font-bold text-sm text-[#181113] truncate">{addr.recipient}</p>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">{addr.street} #{addr.number}, {addr.neighborhood}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{addr.city}, CP {addr.postalCode}</p>
                    </div>
                  </div>
                ))}
              </div>
              {savedAddresses.length > 2 && (
                <div className="flex justify-center">
                  <button onClick={() => setShowAllAddresses(!showAllAddresses)} className="flex items-center gap-1 text-xs font-bold text-[#9acbee] hover:text-[#579dd5] bg-blue-50 px-4 py-2 rounded-full transition-colors shadow-sm">
                    {showAllAddresses ? (<>Ver menos <ChevronUp size={14} /></>) : (<>Ver todas mis direcciones ({savedAddresses.length}) <ChevronDown size={14} /></>)}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 bg-gray-50 border border-gray-100 rounded-xl text-center"><p className="text-gray-500 text-sm">No tienes direcciones guardadas aún.</p></div>
          )}
        </div>
      ) : (
        <div className="bg-[#f0f7ff] border border-[#dbeafe] rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex gap-3">
            <div className="bg-white p-2 rounded-lg text-[#9acbee] shadow-sm"><LogIn size={20} /></div>
            <div>
              <h3 className="font-bold text-[#1e3a8a] text-sm">¿Ya tienes cuenta?</h3>
              <p className="text-xs text-[#1e40af]">Inicia sesión para usar tus direcciones guardadas y agilizar tu compra.</p>
            </div>
          </div>
          <Link to="/login" state={{ from: location }} className="whitespace-nowrap px-5 py-2.5 bg-white text-[#1e40af] text-xs font-bold rounded-lg border border-[#bfdbfe] hover:bg-[#eff6ff] hover:border-[#9acbee] transition-all shadow-sm active:scale-95">Iniciar Sesión</Link>
        </div>
      )}

      <hr className="border-gray-100" />

      {/* FORMULARIO */}
      <div className="space-y-6">
        <h2 className="text-lg font-bold text-[#181113]">
          {selectedAddressId ? "Verifica los datos de envío" : "Ingresa la dirección de envío"}
        </h2>

        {!isNative && !selectedAddressId && (
          <div className="mb-4">
            {isLoaded ? (
              <WebAddressAutocomplete onLoadAuto={onLoadAuto} onPlaceChanged={onPlaceChanged} />
            ) : loadError ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600">
                Error al cargar el buscador de direcciones: {loadError.message}
              </div>
            ) : (
              <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl text-xs text-gray-400 animate-pulse flex items-center gap-2">
                <Search size={14} className="animate-bounce" /> Cargando buscador de direcciones...
              </div>
            )}
          </div>
        )}

        <div className="space-y-4">
          <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Información de contacto (Quien envía)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase ml-1">Nombre de quien envía</label>
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value.replace(/[^a-zA-ZÀ-ÿ\s]/g, ""))}
                className={`w-full p-3 rounded-xl border outline-none transition-all ${redIfEmpty(!!senderName)}`}
                placeholder="Tu nombre completo"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase ml-1">Teléfono de quien envía</label>
              <input
                value={senderPhone}
                onChange={(e) => {
                  let d = e.target.value.replace(/\D/g, "").slice(0, 10);
                  if (d.length > 6) d = d.replace(/(\d{2})(\d{4})(\d{1,4})/, "$1 $2 $3");
                  else if (d.length > 2) d = d.replace(/(\d{2})(\d{1,4})/, "$1 $2");
                  setSenderPhone(d);
                }}
                className={`w-full p-3 rounded-xl border outline-none transition-all ${redIfEmpty(senderPhone.replace(/\D/g, "").length === 10)}`}
                placeholder="10 dígitos"
                maxLength={12}
                inputMode="numeric"
                autoComplete="off"
              />
              <p className="text-[10px] text-gray-400 mt-1 ml-1">* Cualquier situación del envío nos contactaremos a este número</p>
            </div>
          </div>
        </div>

        <hr className="border-gray-50" />

        <div className="space-y-4">
          <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Datos de quien recibe</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase ml-1">Nombre quien recibe</label>
              <input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value.replace(/[^a-zA-ZÀ-ÿ\s]/g, ""))}
                className={`w-full p-3 rounded-xl border outline-none transition-all ${redIfEmpty(!!recipient)}`}
                placeholder="Nombre completo"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase ml-1">Teléfono de quien recibe</label>
              <input
                value={phone}
                onChange={(e) => {
                  let d = e.target.value.replace(/\D/g, "").slice(0, 10);
                  if (d.length > 6) d = d.replace(/(\d{2})(\d{4})(\d{1,4})/, "$1 $2 $3");
                  else if (d.length > 2) d = d.replace(/(\d{2})(\d{1,4})/, "$1 $2");
                  setPhone(d);
                }}
                className={`w-full p-3 rounded-xl border outline-none transition-all ${redIfEmpty(phone.replace(/\D/g, "").length === 10)}`}
                placeholder="10 dígitos"
                maxLength={12}
                inputMode="numeric"
                autoComplete="off"
              />
            </div>
          </div>
        </div>

        <hr className="border-gray-50" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Estado</label><select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className={`w-full p-3 rounded-xl border outline-none bg-white ${redIfEmpty(!!form.state)}`}><option value="">Selecciona</option>{MX_STATES.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
          <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Ciudad / Municipio</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={`w-full p-3 rounded-xl border outline-none ${redIfEmpty(!!form.city)}`} /></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Colonia</label><input value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} className={`w-full p-3 rounded-xl border outline-none ${redIfEmpty(!!form.neighborhood)}`} /></div>
          <div className="space-y-1 relative"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Código Postal</label><input value={form.postalCode} onChange={(e) => onPostalChange(e.target.value)} className={`w-full p-3 rounded-xl border outline-none ${outOfCoverage ? "border-amber-400 bg-amber-50" : redIfEmpty(!!form.postalCode)}`} maxLength={5} inputMode="numeric" />{outOfCoverage && (<div className="absolute top-0 right-0 md:-right-64 md:top-2 w-full md:w-60 z-10 bg-amber-50 border border-amber-200 p-2 rounded text-[10px] text-amber-800 shadow-sm mt-1 md:mt-0">Actualmente, en el C.P. <span className="font-mono">{form.postalCode}</span> no contamos con entregas directas. El envío se realizará mediante <strong>paquetería comercial</strong>.</div>)}</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Calle</label><input value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} className={`w-full p-3 rounded-xl border outline-none ${redIfEmpty(!!form.street)}`} /></div>
          <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Número</label><input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} className={`w-full p-3 rounded-xl border outline-none ${redIfEmpty(!!form.number)}`} /></div>
        </div>
        <div className="space-y-1"><label className="text-xs font-bold text-gray-500 uppercase ml-1">Referencias</label><textarea value={references} onChange={(e) => setReferences(e.target.value)} className="w-full p-3 rounded-xl border border-gray-200 focus:border-[#9acbee] outline-none h-24 resize-none" placeholder="Fachada color... entre calles..." /></div>

        <button
          onClick={isNative ? directConfirm : handleOpenMapWithValidation}
          disabled={Object.keys(errors).length > 0}
          className={`w-full py-4 text-white font-bold rounded-xl shadow-lg transition-transform active:scale-[0.99] flex items-center justify-center gap-2 ${Object.keys(errors).length === 0 ? "bg-[#9acbee] hover:bg-[#579dd5]" : "bg-gray-300 cursor-not-allowed"}`}
        >
          {isGeocoding ? "Buscando ubicación..." : (<>{!isNative && <MapIcon size={20} />} {buttonLabel}</>)}
        </button>
      </div>

      {/* --- MODAL MAPA (PORTAL AL BODY + ALTURA FIJA) --- */}
      {showMap && !isNative && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowMap(false)} />
          <div className="relative bg-white w-full max-w-4xl rounded-[32px] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-white z-10">
              <div>
                <h2 className="text-xl font-bold text-[#181113]">Confirma la ubicación</h2>
                <p className="text-sm text-gray-500">Arrastra el pin rojo a la entrada exacta</p>
              </div>
              <button onClick={() => setShowMap(false)} className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-[#181113] transition-colors"><X size={20} /></button>
            </div>

            {/* ✅ AQUÍ ESTÁ EL ARREGLO: Altura Fija (h-[500px]) para que el mapa no colapse */}
            <div className="w-full h-[500px] relative bg-gray-50">
              {isLoaded && (
                <WebGoogleMap
                  mapContainerStyle={{ width: "100%", height: "100%" }}
                  center={position || center}
                  zoom={17}
                  onClick={(e) => e.latLng && setPosition({ lat: e.latLng.lat(), lng: e.latLng.lng() })}
                  options={{ streetViewControl: false, mapTypeControl: false, fullscreenControl: false, zoomControl: true, clickableIcons: false }}
                >
                  {position && <Marker position={position} draggable animation={google.maps.Animation.DROP} onDragEnd={(e) => e.latLng && setPosition({ lat: e.latLng.lat(), lng: e.latLng.lng() })} />}
                </WebGoogleMap>
              )}
            </div>

            <div className="p-5 border-t border-gray-100 bg-white z-10">
              <button onClick={confirmMap} className={`w-full py-3.5 rounded-2xl font-bold text-white text-lg shadow-xl transition-all active:scale-[0.98] ${!position ? "bg-gray-300 cursor-not-allowed shadow-none" : "bg-[#9acbee] hover:bg-[#579dd5] shadow-[#9acbee]/30"}`} disabled={!position}>
                Confirmar Ubicación
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* --- MODAL: ¿GUARDAR DIRECCIÓN? (PORTAL AL BODY) --- */}
      {showSavePrompt && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowSavePrompt(false)} />
          <div className="relative bg-white w-full max-w-sm rounded-[32px] shadow-2xl overflow-hidden p-6 text-center transform transition-all">
            <button onClick={() => setShowSavePrompt(false)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-full"><X size={20} /></button>
            <div className="mb-6 mt-2">
              <div className="w-16 h-16 bg-[#B9D3EE]/30 text-[#7E9FD0] rounded-full flex items-center justify-center mx-auto mb-4"><Bookmark size={32} /></div>
              <h2 className="text-xl font-bold text-[#181113]">¿Guardar para después?</h2>
              <p className="text-sm text-gray-500 mt-2 leading-relaxed">Guarda esta dirección en tu cuenta para usarla en futuros pedidos.</p>
            </div>
            <div className="flex flex-col">
              <div className="mb-6"><label className="block text-xs font-bold text-gray-500 uppercase mb-2">Dale un nombre (Alias)</label><input autoFocus value={aliasToSave} onChange={(e) => setAliasToSave(e.target.value)} placeholder="Ej. Casa, Oficina..." className="w-full p-3 border border-gray-200 rounded-xl text-center focus:ring-2 focus:ring-[#9acbee] outline-none transition-all" /></div>
              <button onClick={handleSaveAndContinue} disabled={!aliasToSave.trim() || isSaving} className={`w-full py-3.5 rounded-xl font-bold text-white mb-3 ${!aliasToSave.trim() ? "bg-gray-300" : "bg-[#9acbee] hover:bg-[#579dd5] shadow-lg"}`}>{isSaving ? "Guardando..." : "Guardar y Continuar"}</button>
              <button onClick={() => finalizeCheckout(position?.lat || null, position?.lng || null)} className="text-gray-400 font-medium text-sm hover:text-gray-600 transition">No, solo usar esta vez</button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}