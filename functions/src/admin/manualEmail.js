const { onCall } = require("firebase-functions/v2/https");
const { db } = require("../../firebase");
const { getManualEmailHtml } = require("../inventory/emailTemplate");

exports.sendManualEmail = onCall({ cors: true }, async (request) => {
    // 1. Validar Autenticación (Opcional: Si quieres solo admins)
    // if (!request.auth) throw new HttpsError('unauthenticated', 'Debes estar logueado.');

    const { orderId, email, customData } = request.data;
    console.log(`📧 Manual Email Request for Order: ${orderId}, Email: ${email}`);

    try {
        let orderData = {};
        let items = [];

        // CASO A: Usar datos de una orden existente
        if (orderId) {
            const doc = await db.collection("pedidos").doc(orderId).get();
            if (!doc.exists && !customData) {
                return { success: false, error: "Pedido no encontrado y no se proveyeron datos manuales." };
            }
            if (doc.exists) {
                orderData = doc.data();
                items = orderData.items || [];
            }
        }

        // CASO B: Sobreescribir con datos manuales (si se proveyeron)
        if (customData) {
            orderData = { ...orderData, ...customData };
            if (customData.items) items = customData.items;
        }

        // Validaciones mínimas
        if (!email && !orderData.buyerEmail && !orderData.email) {
            return { success: false, error: "No hay email destinatario." };
        }

        const targetEmail = email || orderData.buyerEmail || orderData.email;

        // Generar HTML con la versión MANUAL (RECIBO)
        const html = getManualEmailHtml(orderData, items);

        // Escribir en la colección mail
        await db.collection("mail").add({
            to: [targetEmail],
            message: {
                subject: `Confirmación de Pedido #${orderData.orderNumber || orderId} - Detalle Mexicano`,
                html: html
            },
            createdAt: new Date().toISOString(),
            metadata: { source: "manual_admin", orderId: orderId || null }
        });

        return { success: true, message: `Correo enviado a ${targetEmail}` };

    } catch (error) {
        console.error("Error sending manual email:", error);
        return { success: false, error: error.message };
    }
});
