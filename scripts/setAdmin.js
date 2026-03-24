// setAdmin.js (en la raíz del proyecto)
const admin = require("firebase-admin");
const serviceAccount = require("./service-account-key.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const uid = "EL_UID_DEL_USUARIO";

admin
  .auth()
  .setCustomUserClaims(uid, { isAdmin: true })
  .then(() => {
    console.log(`Usuario ${uid} es ahora ADMIN`);
    process.exit(0);
  })
  .catch(console.error);
