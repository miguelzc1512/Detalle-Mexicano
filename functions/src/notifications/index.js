const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
// ASEGÚRATE DE QUE ESTE IMPORT APUNTE A TU ARCHIVO CORREGIDO
const { db, messaging } = require("../../firebase"); 

// ==================================================================
// 1. FUNCIONES AUXILIARES (Lógica interna)
// ==================================================================

function replaceVariables(text, userData) {
  if (!text) return "";
  let result = text;
  
  const map = {
    "{{nombre}}": userData.name || userData.displayName || userData.nombre || "Cliente",
    "{{email}}": userData.email || "",
    "{{plataforma}}": userData.platform ? (userData.platform === 'ios' ? 'iOS' : 'Android') : "nuestra app",
    "{{dias_sin_login}}": "varios", 
    "{{total_compras}}": "$0.00"    
  };

  for (const [key, value] of Object.entries(map)) {
    result = result.replace(new RegExp(key, 'g'), value);
  }
  return result;
}

// ESTA ES LA FUNCIÓN QUE CORREGIMOS PARA QUE NO DE ERROR
async function processBroadcast(data, ref) {
  try {
    // Si es un borrador o está programado a futuro, no enviar aún
    if (data.status === 'scheduled') return; 

    // Marcar como enviando
    await ref.update({ status: "sending", error: null, startedAt: new Date().toISOString() });

    // Config base
    const baseNotification = {
        title: data.title || "Nuevo mensaje", 
        body: data.body || "", 
    };
    if (data.imageUrl) baseNotification.imageUrl = data.imageUrl;

    // Datos (Strings obligatorios)
    const messageData = {};
    if (data.link) messageData.link = String(data.link);

    const androidConfig = { notification: { sound: 'default', priority: 'high', channelId: 'default' } };
    const apnsConfig = { payload: { aps: { sound: 'default', contentAvailable: true, badge: 1 } } };

    let messagesPayload = [];

    // --- A. Mensaje Directo ---
    if (data.type === 'direct_message' && data.targetUserId) {
        const tokensSnap = await db.collection("fcm_tokens").where("userId", "==", data.targetUserId).get();
        tokensSnap.forEach(tDoc => {
            const token = tDoc.data().token;
            if (token) {
                messagesPayload.push({
                    token, notification: baseNotification, data: messageData, android: androidConfig, apns: apnsConfig
                });
            }
        });
    }
    // --- B. Smart Broadcast (Variables) ---
    else if (data.type === 'smart_broadcast') {
        const tokensSnap = await db.collection("fcm_tokens").get();
        const usersCache = {}; 

        for (const tDoc of tokensSnap.docs) {
            const tData = tDoc.data();
            const token = tData.token;
            const uid = tData.userId;
            
            if (!token) continue;

            let userData = {};
            if (uid) {
                if (!usersCache[uid]) {
                    const uSnap = await db.collection("users").doc(uid).get();
                    usersCache[uid] = uSnap.exists ? uSnap.data() : {};
                }
                userData = usersCache[uid];
            }
            
            const personalTitle = replaceVariables(data.title, userData);
            const personalBody = replaceVariables(data.body, userData);

            messagesPayload.push({
                token,
                notification: { ...baseNotification, title: personalTitle, body: personalBody },
                data: messageData, android: androidConfig, apns: apnsConfig
            });
        }
    } 
    // --- C. Broadcast General ---
    else {
        const tokensSnap = await db.collection("fcm_tokens").get();
        tokensSnap.forEach((doc) => { 
            const t = doc.data().token; 
            if (t) {
                messagesPayload.push({
                    token: t, notification: baseNotification, data: messageData, android: androidConfig, apns: apnsConfig
                });
            }
        });
    }

    // ENVÍO POR LOTES
    let successCount = 0;
    let failureCount = 0;

    if (messagesPayload.length > 0) {
        const chunkSize = 500; 
        for (let i = 0; i < messagesPayload.length; i += chunkSize) {
            const chunk = messagesPayload.slice(i, i + chunkSize);
            try {
                // AQUÍ ESTABA EL ERROR ANTES: Usamos sendEach
                const batchResponse = await messaging.sendEach(chunk);
                successCount += batchResponse.successCount;
                failureCount += batchResponse.failureCount;
            } catch (batchError) {
                console.error("Error enviando lote:", batchError);
            }
        }
    }

    await ref.update({ 
        status: "sent", 
        sentCount: successCount, 
        failureCount: failureCount,
        finishedAt: new Date().toISOString() 
    });

  } catch (err) {
    console.error("CRITICAL Error processing broadcast:", err);
    await ref.update({ status: "error", error: String(err?.message || err) });
  }
}

// ==================================================================
// 2. EXPORTS / TRIGGERS (Lo que Firebase ejecuta)
// ==================================================================

// --- A. CUMPLEAÑOS (Todos los días a las 9:00 AM) ---
exports.checkBirthdaysDaily = onSchedule("every day 09:00", async (event) => {
  try {
    const configSnap = await db.collection("config").doc("birthday").get();
    if (!configSnap.exists || !configSnap.data().enabled) return;
    const config = configSnap.data();

    const today = new Date();
    const currentMonth = today.getMonth() + 1;
    const currentDay = today.getDate();
    const currentYear = today.getFullYear();

    const usersSnap = await db.collection("users").orderBy("birthDate").get();
    if (usersSnap.empty) return;

    const batch = db.batch();
    const mailBatch = [];
    let count = 0;

    for (const userDoc of usersSnap.docs) {
      const userData = userDoc.data();
      const birthDateString = userData.birthDate; 
      if (!birthDateString || typeof birthDateString !== 'string') continue;

      const parts = birthDateString.split('-');
      if (parts.length !== 3) continue;
      if (parseInt(parts[1], 10) === currentMonth && parseInt(parts[2], 10) === currentDay) {
        
        const userId = userDoc.id;
        const email = userData.email;
        const name = userData.displayName || userData.name || userData.nombre || "Cliente";
        if (!email) continue;

        const couponCode = `HBD-${userId.substring(0, 4).toUpperCase()}-${currentYear}`;
        const existingCheck = await db.collection("cupones").where("code", "==", couponCode).get();
        if (!existingCheck.empty) continue;

        const newCouponRef = db.collection("cupones").doc();
        const expirationDate = new Date();
        expirationDate.setDate(expirationDate.getDate() + (config.validDays || 30));

        batch.set(newCouponRef, {
          code: couponCode,
          percent: Number(config.discountPercent || 15),
          freeShipping: false,
          createdAt: FieldValue.serverTimestamp(),
          expiresAt: expirationDate, 
          ttlDays: config.validDays || 30,
          maxUses: 1, usedCount: 0, appliesTo: "all", productIds: [],
          ownerId: userId, description: `Regalo cumpleaños ${currentYear}`
        });
        
        const htmlEmail = `
           <div style="font-family: sans-serif; text-align: center; color: #181113;">
             <h1 style="color: #9acbee;">¡Feliz Cumpleaños ${name}! 🎂</h1>
             <p>Queremos celebrarte con este cupón especial:</p>
             <div style="background: #f0f9ff; border: 2px dashed #9acbee; padding: 20px; margin: 20px auto; max-width: 300px;">
                <h2 style="margin:0; letter-spacing: 2px;">${couponCode}</h2>
                <p style="margin:5px 0 0;">${config.discountPercent}% OFF</p>
             </div>
             <p>Válido por ${config.validDays || 30} días.</p>
           </div>
        `;

        mailBatch.push({
          to: [email],
          message: { subject: config.emailSubject || "¡Tienes un regalo de cumpleaños!", html: htmlEmail }
        });
        count++;
      }
    }

    if (count > 0) {
      await batch.commit();
      for (const mail of mailBatch) await db.collection("mail").add(mail);
    }
  } catch (error) { console.error(error); }
});

// --- B. AL CREAR UN BROADCAST (Disparador inmediato) ---
exports.onBroadcastCreate = onDocumentCreated("broadcasts/{id}", async (event) => {
  const snap = event.data;
  if (!snap) return;
  const data = snap.data();
  
  // Si dice 'scheduled', no hacemos nada (el cron job de abajo se encargará)
  if (data.status === 'scheduled') {
      console.log(`⏳ Broadcast ${event.params.id} scheduled. Ignoring.`);
      return;
  }
  // Si no está programado, lo enviamos YA
  await processBroadcast(data, snap.ref);
});

// --- C. CRON JOB DE MENSAJES PROGRAMADOS (Cada minuto) ---
exports.sendScheduledBroadcasts = onSchedule("every 1 minutes", async (event) => {
    const now = Timestamp.now();
    // Buscar mensajes que sean 'scheduled' y cuya hora ya pasó
    const q = db.collection("broadcasts")
        .where("status", "==", "scheduled")
        .where("scheduledAt", "<=", now);
        
    const snapshot = await q.get();
    if (snapshot.empty) return;

    for (const doc of snapshot.docs) {
        const data = doc.data();
        
        // Clonamos el mensaje y lo creamos como NUEVO documento
        // Esto disparará 'onBroadcastCreate' automáticamente
        const sentCopy = {
            ...data, 
            status: "pending", // Importante: pending para que onBroadcastCreate lo agarre
            isRecurringInstance: true,
            originalScheduledId: doc.id, 
            createdAt: FieldValue.serverTimestamp()
        };
        // Limpiamos datos de programación en la copia para que no sea recursivo
        delete sentCopy.scheduledAt; delete sentCopy.isRecurring;
        delete sentCopy.repeatDays; delete sentCopy.repeatUntil;

        await db.collection("broadcasts").add(sentCopy);

        // Si es recurrente, calculamos la siguiente fecha
        if (data.isRecurring && Array.isArray(data.repeatDays) && data.repeatUntil) {
            const currentScheduledDate = data.scheduledAt.toDate();
            let nextRun = new Date(currentScheduledDate);
            let foundNext = false;
            
            // Buscar el siguiente día coincidente en los próximos 14 días
            for (let i = 1; i <= 14; i++) {
                nextRun.setDate(nextRun.getDate() + 1); 
                const dayOfWeek = nextRun.getDay(); 
                if (data.repeatDays.includes(dayOfWeek)) { foundNext = true; break; }
            }
            
            if (foundNext && nextRun <= data.repeatUntil.toDate()) {
                await doc.ref.update({ scheduledAt: Timestamp.fromDate(nextRun) });
            } else { 
                await doc.ref.update({ status: "finished" }); 
            }
        } else { 
            // Si no es recurrente, ya terminamos
            await doc.ref.update({ status: "finished" }); 
        }
    }
});