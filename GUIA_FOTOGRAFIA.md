# 📸 Guía de Fotografía de Producto - Detalle Mexicano

Para mantener la estética premium que hemos diseñado y optimizar el entrenamiento de IA, sigue esta guía para las sesiones fotográficas.

## 1. Fotografía de Producto (E-Commerce)

Estos requisitos son para las fotos que se muestran en el catálogo (Tienda) y el detalle del producto.

### 📐 Proporción (Aspect Ratio)
*   **Recomendacion Principal:** **4:5 (Vertical)**. Ejemplo: 2000 x 2500 px.
    *   *Por qué:* La grilla de productos en `TiendaPage` usa `aspect-[4/5]`. Si usas fotos cuadradas o horizontales, quedarán espacios vacíos o se cortarán.
*   **Alternativa:** 1:1 (Cuadrada). Ejemplo: 2000 x 2000 px. (Aceptable, pero 4:5 luce más "editorial/premium").

### 🖼 Resolución y Calidad
*   **Tamaño Mínimo:** 2000px en el lado más corto.
*   **Formato:** JPEG (calidad 90-100%) o WEBP.
*   **Fondo:** Preferiblemente un color neutro suave (gris muy claro `f9f9f9`, beige cálido) o ambiente real desenfocado. Evita el blanco puro "quemado" (#FFFFFF) si quieres mantener el look artesanal cálido.

### 📸 Cantidad y Variedad
Se recomienda **3 a 5 fotos por producto**:
1.  **Hero (Principal):** Producto completo, centrado, ángulo frontal o ligeramente 3/4. Esta es la que se ve en la tienda.
2.  **Detalle (Zoom):** Primer plano de la textura, bordado o material (clave para artesanías).
3.  **Escala/Contexto:** El producto en uso o con algún elemento que de referencia de tamaño.
4.  **Ángulo Alternativo:** Reverso o lateral.

---

## 2. Fotografía para Entrenamiento de IA (LoRA)

Estas fotos son para "enseñarle" a la IA cómo se ven tus productos. La IA necesita entender la forma, textura y volumen desde todos los ángulos.

### 📐 Proporción
*   **Estricto:** **1:1 (Cuadrada)**.
*   **Resolución:** 1024 x 1024 px es el estándar ideal para modelos como SDXL/Flux.

### 📸 Cantidad y Variedad
Necesitas **15 a 20 fotos por concepto/producto**:
*   **3x Cuerpo entero:** Frente, Perfil Izq, Perfil Der.
*   **3x Plano medio:** Desde arriba (picado), desde abajo (contrapicado).
*   **5x Close-ups:** Texturas, patrones, detalles únicos.
*   **Variedad de Fondos:** Importante variar el fondo en estas fotos para que la IA no "aprenda" el fondo en lugar del objeto. Usa mesas distintas, telas, exteriores, etc.

---

## 📂 Estructura de Carpetas Sugerida (Google Drive)

Organiza tu Drive para separar claramente el material "Crudo" (RAW/Originales de cámara) del material "Listo para Web".

```text
📁 Detalle Mexicano - Fotografía
│
├── 📁 00_RAW_SESIONES (Originales de cámara - No borrar nunca)
│   ├── 📁 2024-02-14_Sesion_SanValentin
│   └── 📁 2024-03-01_Nuevos_Artesanos
│
├── 📁 01_CATALOGO_WEB (Fotos editadas y cortadas 4:5 - Listas para subir)
│   ├── 📁 01_Textiles
│   │   ├── 📂 Rebozo_Azul_Tenancingo
│   │   │   ├── principal.webp (Foto portada)
│   │   │   ├── detalle.webp
│   │   │   └── uso.webp
│   │   └── 📂 Camino_Mesa_Otomi
│   │
│   ├── 📁 02_Barro
│   │   ├── 📂 Jarron_Negro_Oaxaca
│   │   └── 📂 Arbol_Vida_Metepec
│   │
│   └── 📁 03_Madera
│
└── 📁 02_DATASET_IA (Fotos cortadas 1:1 - Para entrenar modelos)
    ├── 📁 Concepto_Talavera
    │   ├── talavera_01.jpg
    │   ├── talavera_02.jpg
    │   └── ... (20 fotos)
    │
    └── 📁 Concepto_Textil_Chiapas
```

### ✅ Tips de Flujo de Trabajo
1.  Toma las fotos en máxima calidad.
2.  Guarda los originales en `00_RAW_SESIONES`.
3.  Selecciona las mejores para el catálogo.
4.  Edita y recorta a **4:5** para la web -> Guarda en `01_CATALOGO_WEB`.
5.  Si vas a entrenar un modelo de IA de ese producto, selecciona 15-20 variadas y recórtalas a **1:1** -> Guarda en `02_DATASET_IA`.
