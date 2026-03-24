// functions/src/stripe/controller.js
const express = require("express");
const cors = require("cors");
const Stripe = require("stripe");
const { defineSecret } = require("firebase-functions/params");
const { db } = require("../../firebase");

const STRIPE_SECRET_KEY = defineSecret("STRIPE_SECRET_KEY");

let _stripe = null;
function getStripe() {
  if (_stripe) return _stripe;
  const key = STRIPE_SECRET_KEY.value() || process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe secret key no disponible");
  _stripe = new Stripe(key, { apiVersion: "2024-06-20" });
  return _stripe;
}

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// ==================================================================
// 1. PAYMENT SHEET (Cobrar)
// ==================================================================
async function createPaymentSheet(req, res) {
  try {
    const { amount, currency = "mxn", email, metadata = {}, userId } = req.body || {};
    const stripe = getStripe();
    let customerId;

    if (userId) {
      const userRef = db.collection("users").doc(userId);
      const userDoc = await userRef.get();
      customerId = userDoc.exists ? userDoc.data().stripeId : null;
      if (!customerId) {
        const newCustomer = await stripe.customers.create({ email, metadata: { firebaseId: userId } });
        customerId = newCustomer.id;
        await userRef.set({ stripeId: customerId }, { merge: true });
      }
    } else {
      customerId = (await stripe.customers.create()).id;
    }

    // ✅ CORRECCIÓN: Stripe OBLIGA a poner la versión aquí.
    const ephemeralKey = await stripe.ephemeralKeys.create(
      { customer: customerId },
      { apiVersion: "2024-06-20" } // <--- ESTA LÍNEA ES OBLIGATORIA
    );

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency,
      customer: customerId,
      payment_method_types: ['card'],
      setup_future_usage: userId ? 'on_session' : undefined,
      metadata // ✅ Pasamos la metadata (incluye firestoreOrderId)
    });

    return res.json({
      paymentIntent: paymentIntent.client_secret,
      ephemeralKey: ephemeralKey.secret,
      customer: customerId
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err?.message || err) });
  }
}

// ==================================================================
// 2. SETUP INTENT (Guardar tarjeta)
// ==================================================================
async function createSetupIntent(req, res) {
  try {
    const { userId, email } = req.body;
    const stripe = getStripe();

    const userRef = db.collection("users").doc(userId);
    const userDoc = await userRef.get();
    let stripeCustomerId = userDoc.exists ? userDoc.data().stripeId : null;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({ email, metadata: { firebaseId: userId } });
      stripeCustomerId = customer.id;
      await userRef.set({ stripeId: stripeCustomerId }, { merge: true });
    }

    // ✅ CORRECCIÓN: Aquí también es obligatoria
    const ephemeralKey = await stripe.ephemeralKeys.create(
      { customer: stripeCustomerId },
      { apiVersion: "2024-06-20" } // <--- RESTAURADO
    );

    const setupIntent = await stripe.setupIntents.create({
      customer: stripeCustomerId,
      payment_method_types: ['card'],
      usage: 'off_session'
    });

    res.json({
      setupIntent: setupIntent.client_secret,
      ephemeralKey: ephemeralKey.secret,
      customer: stripeCustomerId
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// ... Resto de funciones (getPaymentMethods, detach) iguales ...
async function getPaymentMethods(req, res) {
  try {
    const { userId } = req.body;
    const stripe = getStripe();
    const userRef = db.collection("users").doc(userId);
    const userDoc = await userRef.get();
    let stripeCustomerId = userDoc.exists ? userDoc.data().stripeId : null;

    if (!stripeCustomerId) return res.json({ methods: [] });

    try {
      const paymentMethods = await stripe.paymentMethods.list({ customer: stripeCustomerId, type: 'card' });
      const methods = paymentMethods.data.map(pm => ({
        id: pm.id, brand: pm.card.brand, last4: pm.card.last4,
        exp_month: pm.card.exp_month, exp_year: pm.card.exp_year, metadata: pm.metadata
      }));
      return res.json({ methods });
    } catch (stripeError) {
      if (stripeError.code === 'resource_missing') {
        // userRef.update no necesita importarse si usamos db directamente, pero para FieldValue.delete() 
        // a veces es mejor usar el string si no importamos admin. 
        // Dejémoslo simple:
        await userRef.update({ stripeId: require('firebase-admin/firestore').FieldValue.delete() });
        return res.json({ methods: [] });
      }
      throw stripeError;
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function detachPaymentMethod(req, res) {
  try {
    const { paymentMethodId } = req.body;
    const stripe = getStripe();
    await stripe.paymentMethods.detach(paymentMethodId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// --- RUTAS ---
app.post("/stripe/payment-sheet", createPaymentSheet);
app.post("/stripe/setup-intent", createSetupIntent);
app.post("/stripe/get-payment-methods", getPaymentMethods);
app.post("/stripe/detach-payment-method", detachPaymentMethod);

module.exports = { stripeApp: app, STRIPE_SECRET_KEY };