// functions/firebase.js
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging"); // <--- AGREGADO

const app = initializeApp(); // Guardamos la instancia de la app

const db = getFirestore(app);
const messaging = getMessaging(app); // <--- AGREGADO

module.exports = { db, messaging }; // <--- AGREGADOs