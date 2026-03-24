import React, { useEffect, useState, ChangeEvent } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { db, storage } from "@/firebase/firebase";
import Cropper from "react-easy-crop";
import {
  ComputerDesktopIcon,
  DevicePhoneMobileIcon,
  PhotoIcon
} from "@heroicons/react/24/outline";

/* =======================
   TIPOS
======================= */
type Destacado = {
  title: string;
  imagePath: string;
};

type Categoria = {
  title: string;
  imagePath: string;
};

type Config = {
  headerImagePath: string;
  headerCrop?: { x: number; y: number };
  headerZoom?: number;
  destacados: Destacado[];
  categorias: Categoria[];
};

/* =======================
   DEFAULTS
======================= */
const DEFAULT_DESTACADOS: Destacado[] = [
  { title: "Tejidos de México", imagePath: "" },
  { title: "Arte en Barro", imagePath: "" },
  { title: "Muñecas de Trapo", imagePath: "" },
  { title: "Sabores Mexicanos", imagePath: "" },
  { title: "Pétalos y Raíces", imagePath: "" },
  { title: "Trago & Tradición", imagePath: "" },
];

const DEFAULT_CATEGORIAS: Categoria[] = [
  { title: "Madera", imagePath: "" },
  { title: "Cerámica", imagePath: "" },
  { title: "Decoración", imagePath: "" },
];

export default function HomeEditorPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // GLOBAL PREVIEW STATE
  // "desktop" | "mobile"
  const [viewDevice, setViewDevice] = useState<"desktop" | "mobile">("desktop");

  const [config, setConfig] = useState<Config>({
    headerImagePath: "",
    destacados: [],
    categorias: [],
  });

  const [headerUrl, setHeaderUrl] = useState("");
  const [destUrls, setDestUrls] = useState<string[]>([]);
  const [headerFile, setHeaderFile] = useState<File | null>(null);
  const [destFiles, setDestFiles] = useState<Array<File | null>>([]);

  // Modal Header Crop
  const [headerCropModalOpen, setHeaderCropModalOpen] = useState(false);
  const [tempHeaderCrop, setTempHeaderCrop] = useState({ x: 0, y: 0 });
  const [tempHeaderZoom, setTempHeaderZoom] = useState(1);

  // Also track which aspect user is seeing inside modal
  const [modalAspect, setModalAspect] = useState(16 / 9);

  function normalizeConfig(c: Config): Config {
    let destacados = c.destacados?.length ? [...c.destacados] : [];
    if (destacados.length < 6) {
      destacados = [...destacados, ...DEFAULT_DESTACADOS.slice(destacados.length, 6)];
    } else if (destacados.length > 6) {
      destacados = destacados.slice(0, 6);
    }
    return {
      headerImagePath: c.headerImagePath || "",
      headerCrop: c.headerCrop ?? { x: 0, y: 0 },
      headerZoom: c.headerZoom ?? 1,
      destacados,
      categorias: Array.isArray(c.categorias) ? c.categorias : DEFAULT_CATEGORIAS,
    };
  }

  useEffect(() => {
    (async () => {
      const refDoc = doc(db, "config", "homePage");
      const snap = await getDoc(refDoc);
      let cfg: Config;
      if (!snap.exists()) {
        cfg = normalizeConfig({
          headerImagePath: "",
          destacados: DEFAULT_DESTACADOS,
          categorias: DEFAULT_CATEGORIAS,
        });
        await setDoc(refDoc, { ...cfg, updatedAt: serverTimestamp() });
      } else {
        cfg = normalizeConfig(snap.data() as Config);
      }
      setConfig(cfg);

      if (cfg.headerImagePath) {
        getDownloadURL(ref(storage, cfg.headerImagePath)).then(setHeaderUrl);
      }
      setDestUrls(new Array(cfg.destacados.length).fill(""));
      cfg.destacados.forEach((d, i) => {
        if (d.imagePath) {
          getDownloadURL(ref(storage, d.imagePath)).then(url =>
            setDestUrls(prev => {
              const copy = [...prev];
              copy[i] = url;
              return copy;
            })
          );
        }
      });
      setDestFiles(new Array(cfg.destacados.length).fill(null));
      setLoading(false);
    })();
  }, []);

  const onHeaderChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setHeaderFile(f);
    setHeaderUrl(URL.createObjectURL(f));
    // Auto-open modal? No, let user decide.
  };

  const onDestChange = (i: number) => (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setDestFiles(prev => {
      const copy = [...prev];
      copy[i] = f;
      return copy;
    });
    setDestUrls(prev => {
      const copy = [...prev];
      copy[i] = URL.createObjectURL(f);
      return copy;
    });
  };

  const onDestTitleChange = (i: number) => (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setConfig(prev => {
      const destacados = [...prev.destacados];
      destacados[i] = { ...destacados[i], title: value };
      return { ...prev, destacados };
    });
  };

  const onSave = async () => {
    setSaving(true);
    const refDoc = doc(db, "config", "homePage");
    const newCfg = normalizeConfig(config);
    if (headerFile) {
      if (config.headerImagePath) {
        await deleteObject(ref(storage, config.headerImagePath)).catch(() => { });
      }
      const path = `homePage/header_${Date.now()}_${headerFile.name}`;
      await uploadBytes(ref(storage, path), headerFile);
      newCfg.headerImagePath = path;
    }
    for (let i = 0; i < newCfg.destacados.length; i++) {
      const f = destFiles[i];
      if (f) {
        const old = config.destacados[i]?.imagePath;
        if (old) await deleteObject(ref(storage, old)).catch(() => { });
        const path = `homePage/categoriaTop_${i}_${Date.now()}_${f.name}`;
        await uploadBytes(ref(storage, path), f);
        newCfg.destacados[i].imagePath = path;
      }
    }
    await setDoc(refDoc, { ...newCfg, updatedAt: serverTimestamp() });
    setConfig(newCfg);
    setSaving(false);
    alert("¡Cambios guardados!");
  };

  if (loading) return <p className="p-6">Cargando configuración…</p>;

  // --- PREVIEW COMPONENT ---
  // Renders the Hero exactly as HomePage.tsx does
  const HeroPreview = ({ isMobile }: { isMobile: boolean }) => {
    return (
      <section className={`relative overflow-hidden flex items-center justify-center text-white w-full ${isMobile ? 'min-h-[520px]' : 'min-h-[650px]'
        }`}>
        {headerUrl ? (
          <div className="absolute inset-0">
            <img
              src={headerUrl}
              alt="Hero"
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                transform: `
                     scale(${config.headerZoom ?? 1})
                     translate(${config.headerCrop?.x ?? 0}px, ${config.headerCrop?.y ?? 0}px)
                   `,
                transformOrigin: "center",
              }}
            />
            {isMobile && (
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/25 to-transparent" />
            )}
          </div>
        ) : (
          <div className="absolute inset-0 bg-slate-900 flex items-center justify-center text-slate-500">
            Sin Imagen
          </div>
        )}

        <div className={`relative z-10 w-full px-4 text-center ${isMobile ? 'mt-0' : 'px-10'}`}>
          <div className={`${!isMobile && 'absolute inset-0 flex items-center justify-center'}`}>
            <div className={`${!isMobile && 'max-w-3xl mx-auto px-6'}`}>
              <h1 className={`${isMobile ? 'text-[32px] leading-[1.1]' : 'text-5xl'
                } font-extrabold tracking-tight drop-shadow-sm`}>
                Tradición a tu puerta
              </h1>
              <h2 className={`mt-2 font-normal text-white/95 drop-shadow-sm ${isMobile ? 'text-[15px]' : 'text-lg text-white'
                }`}>
                Sorprende con artesanías mexicanas llenas de tradición, hechas a mano y enviadas a quien más quieras.
              </h2>
              <div className="mt-4">
                <button className={`
                          px-5 py-3 bg-[#579DD5] rounded-2xl text-white font-semibold shadow-sm transition
                          ${isMobile ? 'w-full text-sm' : 'w-auto text-base'}
                       `}>
                  Explorar Colección
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div className="flex flex-col bg-slate-50 min-h-screen font-sans">

      {/* HEADER ACTIONS */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur px-8 py-4 border-b flex justify-between items-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-800">Editor de Home</h1>
        <button
          disabled={saving}
          onClick={onSave}
          className="bg-[#9acbee] text-white px-6 py-2 rounded-xl font-bold shadow-lg hover:bg-[#8bbcdb] disabled:opacity-50 transition"
        >
          {saving ? "Guardando..." : "Publicar Cambios"}
        </button>
      </div>

      <div className="p-4 md:p-8 max-w-7xl mx-auto w-full space-y-12 pb-20">

        {/* ===== SECTION: HERO PREVIEW ===== */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-800">Imagen Principal</h2>
              <p className="text-slate-500 text-sm mt-1">
                Previsualiza cómo se verá en diferentes dispositivos.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 items-center">
              {/* Device Toggles */}
              <div className="bg-slate-100 p-1 rounded-lg flex text-sm font-bold mr-4">
                <button
                  onClick={() => setViewDevice("desktop")}
                  className={`px-3 py-1.5 rounded-md flex items-center gap-2 transition ${viewDevice === "desktop" ? "bg-white shadow text-slate-800" : "text-slate-500 hover:text-slate-700"}`}
                >
                  <ComputerDesktopIcon className="w-4 h-4" /> Escritorio
                </button>
                <button
                  onClick={() => setViewDevice("mobile")}
                  className={`px-3 py-1.5 rounded-md flex items-center gap-2 transition ${viewDevice === "mobile" ? "bg-white shadow text-slate-800" : "text-slate-500 hover:text-slate-700"}`}
                >
                  <DevicePhoneMobileIcon className="w-4 h-4" /> Móvil
                </button>
              </div>

              {/* Upload */}
              <label className="cursor-pointer bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-50 transition flex items-center gap-2">
                <PhotoIcon className="w-5 h-5" />
                Cambiar
                <input type="file" accept="image/*" onChange={onHeaderChange} className="hidden" />
              </label>

              {/* Crop Button */}
              {headerUrl && (
                <button
                  onClick={() => {
                    setTempHeaderCrop(config.headerCrop ?? { x: 0, y: 0 });
                    setTempHeaderZoom(config.headerZoom ?? 1);
                    // Sync modal aspect with current view
                    setModalAspect(viewDevice === "desktop" ? 16 / 9 : 9 / 16);
                    setHeaderCropModalOpen(true);
                  }}
                  className="bg-slate-800 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-700 transition"
                >
                  Ajustar Recorte
                </button>
              )}
            </div>
          </div>

          {/* MAIN PREVIEW AREA */}
          <div className="flex justify-center bg-slate-50/50 rounded-xl border border-slate-200 p-8 min-h-[400px] items-center overflow-auto">

            {viewDevice === "desktop" ? (
              // DESKTOP: Full width container
              <div className="w-full max-w-5xl rounded-xl overflow-hidden shadow-lg border border-slate-200 bg-white">
                <HeroPreview isMobile={false} />
              </div>
            ) : (
              // MOBILE: Phone frame
              <div className="w-[375px] h-[700px] rounded-[3rem] border-[8px] border-slate-800 overflow-hidden shadow-2xl bg-white relative shrink-0">
                {/* Notch/Bar */}
                <div className="absolute top-0 w-full h-8 bg-slate-800 z-50 flex justify-center items-center">
                  <div className="w-20 h-4 bg-black rounded-full" />
                </div>

                <div className="w-full h-full overflow-y-auto no-scrollbar pt-8">
                  <HeroPreview isMobile={true} />
                  {/* Fake content below */}
                  <div className="p-4 space-y-4 opacity-40 bg-slate-50">
                    <div className="h-4 w-1/3 bg-slate-200 rounded"></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="aspect-video bg-slate-200 rounded-lg"></div>
                      <div className="aspect-video bg-slate-200 rounded-lg"></div>
                      <div className="aspect-video bg-slate-200 rounded-lg"></div>
                      <div className="aspect-video bg-slate-200 rounded-lg"></div>
                    </div>
                  </div>
                </div>

                {/* Home Indicator */}
                <div className="absolute bottom-2 w-full flex justify-center z-50 pointer-events-none">
                  <div className="w-32 h-1 bg-white/50 rounded-full shadow-sm"></div>
                </div>
              </div>
            )}

          </div>
        </section>

        {/* ===== SECTION: CATEGORÍAS ===== */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h2 className="text-xl font-bold text-slate-800 mb-6">Categorías Destacadas</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-6">
            {config.destacados.map((d, i) => (
              <div key={i} className="group">
                <label
                  className="relative block aspect-[4/3] rounded-xl bg-slate-100 mb-3 cursor-pointer overflow-hidden border border-slate-200 group-hover:border-[#9acbee] transition shadow-sm group-hover:shadow-md"
                  style={{
                    backgroundImage: destUrls[i] ? `url(${destUrls[i]})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={onDestChange(i)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  {!destUrls[i] && (
                    <div className="absolute inset-0 flex items-center justify-center text-slate-300">
                      <PhotoIcon className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold backdrop-blur-sm">
                    Cambiar
                  </div>
                </label>

                <input
                  type="text"
                  value={d.title}
                  onChange={onDestTitleChange(i)}
                  className="w-full text-center text-sm font-semibold text-slate-700 bg-transparent border-b border-transparent focus:border-[#9acbee] outline-none transition px-1 py-1 focus:bg-slate-50 rounded"
                  placeholder="Título..."
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ===== MODAL AJUSTE HEADER ===== */}
      {headerCropModalOpen && headerUrl && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setHeaderCropModalOpen(false)}
          />

          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">

            {/* Modal Header */}
            <div className="p-4 border-b flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-800">Ajustar Recorte y Zoom</h3>
                <p className="text-xs text-slate-500">
                  Ajusta la posición para:
                  <span className="font-bold ml-1 text-slate-700 uppercase">{modalAspect === 16 / 9 ? "Escritorio" : "Móvil"}</span>
                </p>
              </div>

              <div className="flex bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
                <button
                  onClick={() => setModalAspect(16 / 9)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-2 ${modalAspect === 16 / 9 ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  <ComputerDesktopIcon className="w-4 h-4" />
                </button>
                <div className="w-px bg-slate-100 mx-1"></div>
                <button
                  onClick={() => setModalAspect(9 / 16)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-2 ${modalAspect === 9 / 16 ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  <DevicePhoneMobileIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Cropper Area */}
            <div className="relative flex-1 bg-neutral-900 overflow-hidden min-h-[400px]">
              <Cropper
                image={headerUrl}
                crop={tempHeaderCrop}
                zoom={tempHeaderZoom}
                aspect={modalAspect}
                onCropChange={setTempHeaderCrop}
                onZoomChange={setTempHeaderZoom}
                zoomSpeed={0.1}
                restrictPosition={false}
                objectFit="horizontal-cover"
                showGrid={true}
              />
            </div>

            {/* Controls */}
            <div className="p-6 bg-white border-t space-y-6">
              <div className="flex items-center gap-4">
                <span className="text-xs font-bold text-slate-400 w-12 text-right">ZOOM</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={tempHeaderZoom}
                  onChange={(e) => setTempHeaderZoom(Number(e.target.value))}
                  className="flex-1 accent-[#9acbee] h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-600 w-12">{(tempHeaderZoom * 100).toFixed(0)}%</span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  onClick={() => setHeaderCropModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-slate-500 font-bold text-sm hover:bg-slate-50 transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    setConfig(prev => ({
                      ...prev,
                      headerCrop: tempHeaderCrop,
                      headerZoom: tempHeaderZoom,
                    }));
                    setHeaderCropModalOpen(false);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#9acbee] text-white font-bold text-sm shadow-md hover:bg-[#8bbcdb] hover:shadow-lg transition transform active:scale-95"
                >
                  Aplicar Recorte
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
