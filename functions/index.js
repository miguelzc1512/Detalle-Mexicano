const { onRequest } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");

// 1. Configuración Global (Memoria y CPU)
setGlobalOptions({ region: "us-central1", memory: "512Mi", cpu: 1 });

// 2. Importamos los Módulos
const { stripeApp, STRIPE_SECRET_KEY } = require("./src/stripe/controller");
const { onOrderCreate, onMaterialStockChange } = require("./src/inventory/triggers");
const { checkBirthdaysDaily, onBroadcastCreate, sendScheduledBroadcasts } = require("./src/notifications");
const { refinePrompt, generateImage } = require("./src/ai-banners/controller");
const { generateProductDescription } = require("./src/ai-description/controller");

// 3. Exportamos las Funciones (Esto es lo que Firebase ve)

// --- STRIPE ---
// La URL será: https://.../api/payment-sheet (o la ruta que definas en express)
exports.api = onRequest(
  { region: "us-central1", cors: true, secrets: [STRIPE_SECRET_KEY] },
  stripeApp
);

// --- INVENTARIO ---
exports.onOrderCreate = onOrderCreate;
exports.onMaterialStockChange = onMaterialStockChange;

// --- NOTIFICACIONES ---
exports.checkBirthdaysDaily = checkBirthdaysDaily;
exports.onBroadcastCreate = onBroadcastCreate;
exports.sendScheduledBroadcasts = sendScheduledBroadcasts;

// --- AI BANNERS ---
exports.refinePrompt = refinePrompt;
exports.generateImage = generateImage;

// --- AI DESCRIPTION ---
exports.generateProductDescription = generateProductDescription;

// --- ADMIN MANUAL TOOLS ---
const { sendManualEmail } = require("./src/admin/manualEmail");
exports.sendManualEmail = sendManualEmail;