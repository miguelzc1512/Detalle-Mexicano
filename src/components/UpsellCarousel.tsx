// src/components/UpsellCarousel.tsx
import React from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";
import { Plus } from "lucide-react";

import "swiper/css";
import "swiper/css/pagination";

type UpsellItem = {
  id: string;
  nombre: string;
  precio: number;
  imagen?: string;    // Campo simple (Souvenirs)
  imagenes?: string[]; // Array (Productos tienda)
  imagenes360?: string[]; // Arrays de cuadros 360
};

type Props = {
  items: UpsellItem[];
  onAdd: (item: UpsellItem) => void;
};

export default function UpsellCarousel({ items, onAdd }: Props) {
  if (!items || items.length === 0) return null;

  // Función para obtener la URL válida
  const getImageUrl = (item: UpsellItem) => {
    if (item.imagen) return item.imagen;
    if (item.imagenes && item.imagenes.length > 0) return item.imagenes[0];
    if (item.imagenes360 && item.imagenes360.length > 0) return item.imagenes360[0];
    return null;
  };

  return (
    <div className="bg-white rounded-[24px] p-5 md:p-6 shadow-sm border border-gray-100 overflow-hidden">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-1 h-5 bg-[#9acbee] rounded-full"></div>
        <h3 className="text-base md:text-lg font-bold text-[#181113]">Un detalle más para hacerlo inolvidable</h3>
      </div>

      <div className="relative">
        <Swiper
          modules={[Autoplay, Pagination]}
          autoplay={{ delay: 5000, disableOnInteraction: false }}
          slidesPerView={1.5}
          spaceBetween={12}
          breakpoints={{
            480: { slidesPerView: 2.2 },
            768: { slidesPerView: 3.2 },
            1024: { slidesPerView: 4.2 },
          }}
          pagination={{ clickable: true, dynamicBullets: true }}
          className="!pb-6"
        >
          {items.map((p) => {
            const currentImg = getImageUrl(p); // Extraemos la imagen

            return (
              <SwiperSlide key={p.id}>
                <div className="group h-full flex flex-col bg-white border border-gray-100 rounded-2xl p-2.5 transition-all hover:shadow-lg hover:border-blue-100 relative">

                  <div className="aspect-[3/4] bg-gray-50 rounded-xl overflow-hidden mb-2.5 relative">
                    {currentImg ? (
                      <img
                        src={currentImg}
                        alt={p.nombre}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-gray-300 font-medium italic">Sin foto</div>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col justify-between">
                    <h4 className="text-xs md:text-sm font-bold text-[#181113] leading-snug line-clamp-2 mb-2 min-h-[2.5em]">
                      {p.nombre}
                    </h4>

                    <div className="flex items-center justify-between mt-auto pt-1 border-t border-gray-50">
                      <span className="text-xs md:text-sm font-bold text-[#9acbee]">
                        ${p.precio.toLocaleString()}
                      </span>

                      <button
                        onClick={() => onAdd(p)}
                        className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-[#9acbee] text-white hover:bg-[#579dd5] transition-all shadow-sm active:scale-90"
                      >
                        <Plus size={14} strokeWidth={3} />
                      </button>
                    </div>
                  </div>
                </div>
              </SwiperSlide>
            );
          })}
        </Swiper>
      </div>
    </div>
  );
}