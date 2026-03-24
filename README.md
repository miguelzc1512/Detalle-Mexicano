# 🇲🇽 Detalle Mexicano (Corazón María)

¡Bienvenido al repositorio de **Detalle Mexicano**! Este proyecto es una aplicación web y móvil (híbrida) diseñada para ofrecer una experiencia premium de compra de regalos y detalles artesanales mexicanos, incluyendo visualización en 3D/AR y una gestión logística avanzada.

Este archivo ha sido diseñado como una "**Cápsula del Tiempo**" para que cualquier desarrollador futuro (o tú mismo en unos años) pueda levantar el proyecto desde cero sin fricciones.

---

## 🚀 Stack Tecnológico

### Frontend & Web
- **Core:** [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool:** [Vite 7](https://vitejs.dev/)
- **Estilos:** [Tailwind CSS](https://tailwindcss.com/)
- **Enrutado:** [React Router 7](https://reactrouter.com/)

### Mobile (Híbrido)
- **Framework:** [Capacitor 7](https://capacitorjs.com/)
- **Plataformas:** iOS (nativo con Swift/CocoaPods) y Android (nativo con Kotlin/Gradle).

### Backend & Integraciones
- **BaaS:** [Firebase](https://firebase.google.com/) (Auth, Firestore, Cloud Messaging para notificaciones, Storage).
- **Pagos:** [Stripe](https://stripe.com/) y [PayPal](https://www.paypal.com/).
- **Maps:** [Google Maps API](https://developers.google.com/maps).
- **IA/3D:** [Hugging Face](https://huggingface.co/) para modelos generativos y [Google Model Viewer](https://modelviewer.dev/) para modelos 3D y Realidad Aumentada (AR).

---

## 🛠️ Configuración Inicial

### Requisitos Previos
- **Node.js:** Versión 20 o superior.
- **Administrador de paquetes:** `npm`.
- **Para iOS:** macOS, Xcode v15+, CocoaPods (`sudo gem install cocoapods`).
- **Para Android:** Android Studio, JDK 17+.

### Instalación
1. Clona el repositorio:
   ```bash
   git clone https://github.com/miguelzc1512/Detalle-Mexicano.git
   cd detalle-mexicano
   ```
2. Instala las dependencias:
   ```bash
   npm install
   ```

---

## 🔐 Variables de Entorno (.env)

El proyecto requiere un archivo `.env` en la raíz. Puedes usar el archivo `.env.example` como base:

```bash
cp .env.example .env
```

### ¿De dónde sacar cada clave?

| Variable | Proveedor | Ubicación en el Dashboard |
| :--- | :--- | :--- |
| `VITE_FIREBASE_*` | [Firebase Console](https://console.firebase.google.com/) | Project Settings > General > Your Apps (Web App config). |
| `VITE_STRIPE_PUBLISHABLE_KEY` | [Stripe Dashboard](https://dashboard.stripe.com/) | Developers > API Keys (Usa la `pk_live` para producción). |
| `VITE_PAYPAL_CLIENT_ID` | [PayPal Developer](https://developer.paypal.com/) | Apps & Credentials > REST API Apps. |
| `VITE_GOOGLE_MAPS_KEY` | [Google Cloud Console](https://console.cloud.google.com/) | APIs & Services > Credentials. |
| `VITE_HUGGING_FACE_TOKEN` | [Hugging Face Settings](https://huggingface.co/settings/tokens) | Access Tokens > Create New Token (Read access). |

---

## 💻 Comandos de Desarrollo

- **Entorno Local (Web):**
  ```bash
  npm run dev
  ```
- **Construir para Producción:**
  ```bash
  npm run build
  ```
- **Sincronizar con Mobile (Capacitor):**
  ```bash
  npm run build
  npx cap sync
  ```
- **Abrir en Xcode (iOS):**
  ```bash
  npx cap open ios
  ```
- **Abrir en Android Studio:**
  ```bash
  npx cap open android
  ```

---

## 📦 Estructura del Proyecto

- `src/features/`: Lógica de negocio dividida por módulos (Carrito, Tienda, Pago, Usuario).
- `src/firebase/`: Configuración y servicios de Firebase.
- `src/hooks/`: Hooks personalizados de React.
- `src/lib/`: Utilidades comunes y servicios externos (Stripe, Auth).
- `src/plugins/`: Extensiones específicas para el navegador o nativo (AR, Quicklook).
- `public/`: Activos estáticos, imágenes y modelos 3D (.glb).

---

## 📝 Notas de Mantenimiento

1. **Reglas de Seguridad:** Siempre revisa `firestore.rules` y `storage.rules` antes de subir cambios a producción mediante `firebase deploy`.
2. **Capacitor Android/iOS:** Si instalas un plugin nuevo de npm que use código nativo, recuerda ejecutar `npx cap update` para que iOS y Android reconozcan las nuevas librerías.
3. **Imágenes:** El proyecto usa optimización de imágenes. Asegúrate de que las fotos nuevas en `public/` no sean excesivamente pesadas.

---
*Hecho con ❤️ para elevar el Detalle Mexicano al siguiente nivel.*

