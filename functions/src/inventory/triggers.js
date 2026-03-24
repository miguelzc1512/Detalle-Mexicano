const { onDocumentCreated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { FieldValue } = require("firebase-admin/firestore");
const { db } = require("../../firebase"); // Importamos la DB compartida
const { getCustomerEmailHtml } = require("./emailTemplate");

// --- FUNCIONES AUXILIARES ---

async function computeUnitsByBOM(productId) {
  const bomSnap = await db.collection("productos").doc(productId).collection("bom").get();
  const rows = bomSnap.docs.map((d) => {
    const x = d.data() || {};
    return { materialId: String(x.materialId ?? ""), qty: Math.max(1, Math.floor(Number(x.qty) || 1)) };
  });
  if (!rows.length) return null;

  const ids = [...new Set(rows.map((r) => r.materialId))];
  const docs = await Promise.all(ids.map((id) => db.collection("materiales").doc(id).get()));

  let units = Infinity;
  for (const row of rows) {
    const doc = docs.find((m) => m.id === row.materialId);
    const stock = doc?.exists ? Math.max(0, Math.floor(Number((doc.data() || {}).stock) || 0)) : 0;
    const possible = Math.floor(stock / Math.max(1, row.qty));
    units = Math.min(units, possible);
  }
  return Number.isFinite(units) ? units : 0;
}

async function recalcProductsUsingMaterial(materialId) {
  const q = db.collectionGroup("bom").where("materialId", "==", String(materialId));
  const snap = await q.get();
  if (snap.empty) return 0;

  let count = 0;
  await Promise.all(
    snap.docs.map(async (bomDoc) => {
      const prodRef = bomDoc.ref.parent.parent;
      if (!prodRef) return;

      // FIX: Verificar existencia del producto antes de calcular/actualizar
      // Evita "No document to update" si el producto fue borrado pero quedó su BOM huérfano
      const pDoc = await prodRef.get();
      if (!pDoc.exists) {
        console.warn(`⚠️ Producto huérfano detectado en recalc (BOM existe, producto no): ${prodRef.id}`);
        return;
      }

      const units = await computeUnitsByBOM(prodRef.id);
      if (units === null) return;

      try {
        await prodRef.update({
          stock: units,
          activo: units > 0,
          updatedAt: FieldValue.serverTimestamp(),
        });
        count++;
      } catch (e) {
        console.error(`Error actualizando producto ${prodRef.id}:`, e);
      }
    })
  );
  return count;
}

async function recalcAllProducts() {
  const psnap = await db.collection("productos").get();
  let count = 0;
  await Promise.all(
    psnap.docs.map(async (p) => {
      // Aquí 'p' ya garantiza existencia porque viene de la colección 'productos'
      const units = await computeUnitsByBOM(p.id);
      if (units === null) return;

      try {
        await p.ref.update({
          stock: units,
          activo: units > 0,
          updatedAt: FieldValue.serverTimestamp(),
        });
        count++;
      } catch (e) { console.error(e); }
    })
  );
  return count;
}

// --- TRIGGERS EXPORTABLES ---

exports.onOrderCreate = onDocumentWritten("pedidos/{orderId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();

  if (!after) return; // Documento borrado

  const statusAfter = after.status;
  const statusBefore = before?.status;

  // Solo procesamos si el estado cambia a uno de los estados válidos (creado, pendiente, etc.)
  // y antes NO era uno de esos estados (para evitar re-procesar pedidos ya confirmados)
  const validReadyStatus = ['creado', 'pendiente', 'pending', 'procesando', 'enviado', 'entregado'];

  // 🔥 IMPORTANTE: Ignorar CLARAMENTE el estado "capturando"
  if (statusAfter === 'capturando') return;

  if (!validReadyStatus.includes(statusAfter)) return;
  if (statusBefore === 'confirmado' || statusBefore === 'error_procesamiento') return;
  if (statusBefore === statusAfter) return; // Si el estado no cambió, no hacemos nada

  const snap = event.data.after;
  const data = after;

  // --- DEBUG LOGS (Temporary) ---
  console.log(`📦 Procesando pedido ${event.params.orderId}`, JSON.stringify(data, null, 2));

  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) {
    console.error("❌ Array 'items' vacío o inválido:", data.items);
    await snap.ref.update({
      status: "rechazado_por_stock",
      reason: `Pedido sin items válidos. Recibido: ${JSON.stringify(data.items)}`
    });
    return;
  }

  const orderLines = items.map((it) => ({
    productId: String(it.id),
    qty: Math.max(1, Math.floor(Number(it.cantidad) || 1)),
  }));

  console.log("🛒 Order Lines:", JSON.stringify(orderLines));

  let changedMaterialIds = [];

  const couponCodeRaw = data.couponCode || data.coupon || null;
  let couponQueryRef = null;
  let couponCode = null;

  if (couponCodeRaw) {
    couponCode = String(couponCodeRaw).trim().toUpperCase();
    console.log(`🔎 Buscando cupón: ${couponCode}`);
    try {
      const q = await db.collection("cupones").where("code", "==", couponCode).limit(1).get();
      if (!q.empty) {
        couponQueryRef = q.docs[0].ref;
      }
    } catch (e) { console.error("Error buscando cupón:", e); }
  }

  try {
    await db.runTransaction(async (tx) => {
      // ✅ FASE 0: VERIFICACIÓN DE IDEMPOTENCIA
      const currentOrderSnap = await tx.get(snap.ref);
      if (!currentOrderSnap.exists) throw new Error("El pedido no existe");

      const currentOrderData = currentOrderSnap.data();
      if (currentOrderData.inventoryProcessed === true) {
        console.log(`⚠️ Pedido ${event.params.orderId} ya procesó inventario previamente. Deteniendo ejecución doble.`);
        throw new Error("ALREADY_PROCESSED"); // Usamos un error específico para capturarlo y no fallar ruidosamente
      }

      // FASE 1: LECTURAS
      let couponDoc = null;
      if (couponQueryRef) {
        couponDoc = await tx.get(couponQueryRef);
      }

      const bomByProduct = new Map();
      const allMaterialIds = new Set();
      const simpleProductsToCheck = [];

      for (const line of orderLines) {
        const prodRef = db.collection("productos").doc(line.productId);

        // 1. Validamos que el producto exista SIEMPRE
        const pDoc = await tx.get(prodRef);
        if (!pDoc.exists) throw new Error(`Producto ID ${line.productId} no existe en la base de datos.`);

        // 2. Buscamos BOM
        const bomSnap = await tx.get(prodRef.collection("bom"));

        if (!bomSnap.empty) {
          const rows = bomSnap.docs.map((d) => {
            const x = d.data() || {};
            return { materialId: String(x.materialId ?? ""), qty: Math.max(1, Math.floor(Number(x.qty) || 1)) };
          });
          bomByProduct.set(line.productId, rows);
          rows.forEach((r) => allMaterialIds.add(r.materialId));
        } else {
          // Es un producto simple (sin BOM, controlamos stock directo)
          const currentStock = Number(pDoc.data().stock) || 0;
          console.log(`🔍 Stock Simple: ${pDoc.data().nombre} (${line.productId}) - Stock: ${currentStock}, Necesita: ${line.qty}`);

          simpleProductsToCheck.push({
            ref: prodRef,
            name: pDoc.data().nombre,
            currentStock: currentStock,
            qtyNeeded: line.qty
          });
        }
      }

      const materialsMap = new Map();
      if (allMaterialIds.size > 0) {
        const matRefs = [...allMaterialIds].map((id) => db.collection("materiales").doc(id));
        const matDocs = await Promise.all(matRefs.map((r) => tx.get(r)));
        for (const doc of matDocs) {
          if (!doc.exists) throw new Error(`Material ID ${doc.id} no encontrado`);
          const matStock = Math.max(0, Number(doc.data().stock) || 0);
          console.log(`🧱 Material Stock: ${doc.id} - Stock: ${matStock}`);
          materialsMap.set(doc.id, { ref: doc.ref, stock: matStock });
        }
      }

      // FASE 2: LÓGICA
      if (couponDoc && couponDoc.exists) {
        const cData = couponDoc.data();
        const isBirthday = couponCode.startsWith("HBD-");

        // Nueva lógica: 
        // 1. Si hay maxUses definido (número > 0), ese es el límite.
        // 2. Si es HBD- y no hay maxUses, el límite es 1.
        // 3. De lo contrario, es Infinity (Ilimitado).
        let limit = Infinity;
        if (typeof cData.maxUses === 'number' && cData.maxUses > 0) {
          limit = cData.maxUses;
        } else if (isBirthday) {
          limit = 1;
        }

        if (cData.usedCount >= limit) throw new Error(`El cupón ${couponCode} ya fue utilizado o se agotó.`);

        if (cData.expiresAt) {
          const now = new Date();
          const exp = cData.expiresAt.toDate ? cData.expiresAt.toDate() : new Date(cData.expiresAt);
          if (now > exp) throw new Error(`El cupón ${couponCode} ha expirado.`);
        }
      }

      for (const item of simpleProductsToCheck) {
        if (item.currentStock < item.qtyNeeded) {
          console.error(`❌ Fallo Stock Simple: ${item.name}. Stock: ${item.currentStock}, Necesita: ${item.qtyNeeded}`);
          throw new Error(`Stock insuficiente: ${item.name} (Disponible: ${item.currentStock}, Solicitado: ${item.qtyNeeded})`);
        }
      }

      const materialDeltas = new Map();
      for (const line of orderLines) {
        const rows = bomByProduct.get(line.productId);
        if (rows) {
          for (const row of rows) {
            const need = row.qty * line.qty;
            materialDeltas.set(row.materialId, (materialDeltas.get(row.materialId) || 0) + need);
          }
        }
      }

      changedMaterialIds = Array.from(materialDeltas.keys());

      for (const [mid, need] of materialDeltas.entries()) {
        const mat = materialsMap.get(mid);
        if (mat.stock < need) {
          console.error(`❌ Fallo Material: ${mid}. Stock: ${mat.stock}, Necesita: ${need}`);
          throw new Error(`Material insuficiente ID: ${mid} (Disponible: ${mat.stock}, Necesario: ${need})`);
        }
      }

      // FASE 3: ESCRITURAS
      for (const item of simpleProductsToCheck) {
        tx.update(item.ref, {
          stock: item.currentStock - item.qtyNeeded,
          updatedAt: FieldValue.serverTimestamp()
        });
      }

      for (const [mid, need] of materialDeltas.entries()) {
        const mat = materialsMap.get(mid);
        tx.update(mat.ref, {
          stock: mat.stock - need,
          updatedAt: FieldValue.serverTimestamp()
        });
      }

      for (const line of orderLines) {
        if (bomByProduct.has(line.productId)) {
          tx.update(db.collection("productos").doc(line.productId), { updatedAt: FieldValue.serverTimestamp() });
        }
      }

      if (couponDoc && couponDoc.exists) {
        tx.update(couponDoc.ref, {
          usedCount: FieldValue.increment(1),
          lastUsedAt: FieldValue.serverTimestamp()
        });
      }

      tx.update(snap.ref, {
        status: "procesando",
        materialsConsumed: materialDeltas.size > 0 ? "Sí" : "No",
        couponApplied: couponDoc ? couponCode : "No",
        inventoryProcessed: true, // ✅ MARCA DE IDEMPOTENCIA
        updatedAt: FieldValue.serverTimestamp()
      });

    });

    let totalTouched = 0;
    for (const id of changedMaterialIds) totalTouched += await recalcProductsUsingMaterial(id);

    // --- ENVIAR CORREOS DE CONFIRMACIÓN ---
    try {
      const emailPromise = [];
      const orderId = snap.id;
      const orderDate = new Date().toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

      // 0. Fetch Productos Recomendados (para el correo)
      let recProducts = [];
      try {
        const recSnap = await db.collection("productos").where("stock", ">", 0).limit(2).get();
        recProducts = recSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (e) { console.warn("Error fetching recs for email", e); }

      // 1. Correo al Cliente
      const recipientEmail = data.buyerEmail || data.email;
      console.log(`📧 Intentando enviar correo al cliente. Email: '${recipientEmail}'`);

      if (recipientEmail) {
        const customerHtml = getCustomerEmailHtml(data, items, recProducts);

        emailPromise.push(db.collection("mail").add({
          to: [recipientEmail],
          message: {
            subject: `Confirmación de Pedido #${orderId} - Detalle Mexicano`,
            html: customerHtml
          }
        }));
      }

      // 2. Correo al Admin (Notificación de Venta)
      // TODO: Configurar email de admin real o mover a configuración
      const adminEmail = "dm@detallemexicano.com";

      const adminHtml = `
        <div style="font-family: sans-serif; color: #181113;">
          <h2 style="color: #4CAF50;">💰 Nueva Venta Recibida</h2>
          <p><strong>Pedido:</strong> #${orderId}</p>
          <p><strong>Cliente:</strong> ${data.customerName || data.name || data.recipient || 'Anónimo'} (${recipientEmail || 'Sin email'})</p>
          <p><strong>Total:</strong> $${Number(data.total || 0).toFixed(2)} MXN</p>
          <p><strong>Items:</strong></p>
          <ul>
            ${items.map(it => `<li>${it.cantidad}x ${it.nombre || it.title || 'Producto'}</li>`).join('')}
          </ul>
          <hr/>
          <p>Revisa el panel de administración para más detalles.</p>
        </div>
      `;

      emailPromise.push(db.collection("mail").add({
        to: [adminEmail],
        message: {
          subject: `💰 Nueva Venta: $${Number(data.total || 0).toFixed(2)} (Pedido #${orderId})`,
          html: adminHtml
        }
      }));

      await Promise.all(emailPromise);
      console.log(`📧 Correos enviados para pedido ${orderId}`);

    } catch (emailErr) {
      console.error("❌ Error enviando correos:", emailErr);
      // No fallamos la función principal si falla el correo, solo lo logueamos
    }

  } catch (err) {
    if (err.message === "ALREADY_PROCESSED") {
      console.log(`✅ Ejecución idempotente abortada sanamente para pedido ${event.params.orderId}. No se hizo nada.`);
      return; // Salimos sin registrar un error real
    }

    console.error("❌ Error procesando pedido:", err);
    await snap.ref.update({ status: "error_procesamiento", reason: String(err.message) });
  }
});

exports.onMaterialStockChange = onDocumentWritten("materiales/{materialId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!before || !after) return;
  if (Number(before.stock) === Number(after.stock)) return;
  try {
    const updated = await recalcProductsUsingMaterial(event.params.materialId);
    if (updated === 0) await recalcAllProducts();
  } catch (e) { console.error(e); }
});