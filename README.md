# 🇲🇽 Detalle Mexicano - Guía Completa de Instalación y Ejecución

¡Bienvenido al repositorio de **Detalle Mexicano**! Este proyecto es una plataforma e-commerce híbrida (Web, iOS y Android) para la venta de detalles y regalos artesanales mexicanos, con experiencias 3D/AR, integración de pasarelas de pago (Stripe, PayPal), mapas e inteligencia artificial.

Esta guía está diseñada como una **instrucción a prueba de fallos** para que cualquier persona o desarrollador pueda descargar, configurar y ejecutar el proyecto desde cero en **cualquier computadora (Windows, Mac o Linux)** en menos de 5 minutos.

---

## ⚡ Inicio Rápido (En 3 Pasos)

Si ya tienes **Node.js** y **Git** instalados, ejecuta estos 3 comandos en tu terminal:

```bash
git clone https://github.com/miguelzc1512/Detalle-Mexicano.git
cd Detalle-Mexicano
npm install && cp .env.example .env && npm run dev
```
> Abre tu navegador en **`http://localhost:5173`** ¡y listo!

---

## 📋 Requisitos Previos

Antes de comenzar, asegúrate de tener instalado en tu computadora:

1. **Node.js:** Versión `20.x` o superior (Recomendado [Node LTS](https://nodejs.org/)).
   - Verifica tu versión ejecutando: `node -v`
2. **Git:** Para clonar el proyecto ([Descargar Git](https://git-scm.com/)).
3. **Editor de Código:** [VS Code](https://code.visualstudio.com/) (Recomendado).

---

## 🚀 Guía Paso a Paso para Cualquier Computadora

### Paso 1: Clonar o Descargar el Repositorio
Abre tu terminal (PowerShell/CMD en Windows, Terminal en Mac/Linux) y ejecuta:

```bash
git clone https://github.com/miguelzc1512/Detalle-Mexicano.git
cd Detalle-Mexicano
```

---

### Paso 2: Instalar las Dependencias
Ejecuta el siguiente comando para descargar las librerías del proyecto:

```bash
npm install
```

> **Nota:** Si ves advertencias (*warnings*) de npm durante la instalación, no te preocupes, es completamente normal.

---

### Paso 3: Configurar el Archivo de Variables de Entorno (`.env`)
El proyecto necesita un archivo de configuración llamado `.env`. En la raíz del proyecto ya se incluye una plantilla `.env.example`.

1. **Crear el archivo `.env`:**
   - En **Mac / Linux / Git Bash:**
     ```bash
     cp .env.example .env
     ```
   - En **Windows (PowerShell):**
     ```powershell
     copy .env.example .env
     ```
   - O simplemente duplica el archivo `.env.example` en tu explorador de archivos y renombralo como `.env`.

2. **(Opcional) Llenar las claves del entorno:**
   Si deseas conectar servicios reales (Firebase, Stripe, Google Maps), abre el archivo `.env` con VS Code y llena las claves correspondientes. *(Ver tabla detallada más abajo)*.

---

### Paso 4: Iniciar el Servidor Local de Desarrollo

Ejecuta:
```bash
npm run dev
```

Verás una salida similar a esta en tu terminal:
```text
  VITE v7.1.3  ready in 450 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

Abre la dirección `http://localhost:5173` en tu navegador. ¡El proyecto ya estará funcionando completamente!

---

## 🔐 Guía de Variables de Entorno (`.env`)

A continuación se explica el propósito de cada variable contenida en el archivo `.env` y dónde obtenerla si requieres conectarte a entornos de producción o pruebas:

| Variable | Descripción | ¿Dónde obtenerla? |
| :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Clave API de Firebase | [Firebase Console](https://console.firebase.google.com/) > Configuración del Proyecto > General > Apps Web. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Dominio de Autenticación | Proporcionado en la consola de Firebase. |
| `VITE_FIREBASE_PROJECT_ID` | ID del proyecto en Firebase | Proporcionado en la consola de Firebase. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Bucket de almacenamiento | Proporcionado en la consola de Firebase. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | ID remitente de mensajería | Proporcionado en la consola de Firebase. |
| `VITE_FIREBASE_APP_ID` | ID de la App Web Firebase | Proporcionado en la consola de Firebase. |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Clave pública de Stripe | [Stripe Dashboard](https://dashboard.stripe.com/) > Claves API (Usa `pk_test_...` para pruebas). |
| `VITE_PAYPAL_CLIENT_ID` | Client ID de PayPal | [PayPal Developer](https://developer.paypal.com/) > Apps & Credentials. |
| `VITE_GOOGLE_MAPS_KEY` | Clave de API de Google Maps | [Google Cloud Console](https://console.cloud.google.com/) > APIs & Services. |
| `VITE_HUGGING_FACE_TOKEN` | Token de modelos IA | [Hugging Face Tokens](https://huggingface.co/settings/tokens). |

---

## 📱 Sincronización y Compilación Móvil (iOS & Android)

Este proyecto utiliza **Capacitor 7** para funcionar como aplicación móvil nativa.

### 1. Sincronizar cambios web a nativo:
Cada vez que realices cambios en el código web y quieras probarlos en iOS/Android, ejecuta:
```bash
npm run build
npx cap sync
```

### 2. Abrir en iOS (Requiere macOS con Xcode):
```bash
npx cap open ios
```

### 3. Abrir en Android (Requiere Android Studio):
```bash
npx cap open android
```

---

## 💻 Comandos npm Disponibles

- `npm run dev` - Inicia el servidor de desarrollo local con recarga rápida (HMR).
- `npm run build` - Compila el proyecto para producción en la carpeta `dist/`.
- `npm run preview` - Sirve localmente la build de producción compilada.
- `npm run lint` - Ejecuta ESLint para revisar el estilo y la calidad del código.

---

## ❓ Solución de Problemas Comunes (FAQ)

### 1. `npm install` da error de permisos o fallos
- **Solución:** Limpia la caché de npm ejecutando `npm cache clean --force` e intenta nuevamente. Si estás en Mac/Linux, asegúrate de no usar `sudo` para instalar paquetes de npm en la carpeta del usuario.

### 2. La página aparece en blanco o da error de Firebase al iniciar
- **Solución:** Revisa que el archivo `.env` exista en la raíz del proyecto. Asegúrate de que los nombres de las variables empiecen obligatoriamente con `VITE_`.

### 3. El puerto `5173` está ocupado
- **Solución:** Vite utilizará automáticamente el siguiente puerto libre (ej. `5173`, `5174`, `5175`). Revisa el número exacto que muestra la terminal al ejecutar `npm run dev`.

---
*🇲🇽 Detalle Mexicano - Desarrollado con React 19, Vite, Tailwind CSS y Capacitor*
