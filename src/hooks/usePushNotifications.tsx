import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
// 👇 USAMOS EL PLUGIN CORRECTO SEGÚN TUS LOGS
import { FirebaseMessaging } from '@capacitor-firebase/messaging';
import { NativeSettings, AndroidSettings, IOSSettings } from 'capacitor-native-settings';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/firebase/firebase';
import { useAuth } from '@/context/AuthContext';

export const usePushNotifications = () => {
  const { user } = useAuth();
  const [fcmToken, setFcmToken] = useState<string | null>(null);

  // ========================================================================
  // EFECTO 1: OBTENER TOKEN (Lógica Directa)
  // ========================================================================
  useEffect(() => {
    // 1. Si es Web, adiós.
    if (!Capacitor.isNativePlatform()) return;

    const inicializar = async () => {
      console.log("🚀 [PUSH] Iniciando (Modo: Capacitor-Firebase)...");
      try {
        // 2. Revisar Permisos
        const result = await FirebaseMessaging.checkPermissions();
        console.log("👮‍♂️ [PUSH] Estado permiso:", result.receive);

        // 🔴 CASO A: Bloqueado
        if (result.receive === 'denied') {
          const yaPreguntamos = localStorage.getItem('push_denied_asked');
          if (!yaPreguntamos) {
            const irAConfig = window.confirm("📢 Para recibir avisos de tus pedidos, activa las notificaciones en Configuración.");
            if (irAConfig) {
               await NativeSettings.open({ 
                 optionAndroid: AndroidSettings.ApplicationDetails, 
                 optionIOS: IOSSettings.App 
               }).catch(() => {});
            }
            localStorage.setItem('push_denied_asked', 'true');
          }
          return;
        }

        // 🟡 CASO B: Pedir Permiso
        if (result.receive === 'prompt') {
          console.log("🗣️ [PUSH] Solicitando...");
          await FirebaseMessaging.requestPermissions();
        }

        // 🟢 CASO C: Obtener Token (AWAIT directo, ¡más seguro!)
        // No dependemos de un listener fantasma, lo pedimos explícitamente.
        console.log("🔄 [PUSH] Solicitando Token a FCM...");
        const tokenResult = await FirebaseMessaging.getToken();
        
        console.log("🎟️ [PUSH] ¡TOKEN CAPTURADO!:", tokenResult.token);
        setFcmToken(tokenResult.token);

      } catch (error) {
        console.error("🔥 [PUSH ERROR] Fallo crítico:", error);
      }
    };

    inicializar();

    // --- LISTENERS (Solo para eventos extra) ---
    
    // 1. Notificación en Primer Plano
    FirebaseMessaging.addListener('notificationReceived', (event) => {
      console.log('🔔 [PUSH] Mensaje en primer plano:', event.notification);
    });

    // 2. Click en notificación
    FirebaseMessaging.addListener('notificationActionPerformed', (event) => {
      console.log('👆 [PUSH] Click detectado:', event.notification);
    });

    return () => {
      FirebaseMessaging.removeAllListeners();
    };
  }, []);

  // ========================================================================
  // EFECTO 2: EL CASAMIENTO (Token + Usuario -> Firestore)
  // ========================================================================
  useEffect(() => {
    const guardarEnFirestore = async () => {
      // Solo procedemos si YA tenemos el token en la mano
      if (!fcmToken) return;

      console.log("💾 [DB SYNC] Iniciando guardado...");
      console.log(`   👤 Usuario: ${user ? user.email : "Invitado"}`);
      console.log(`   🔑 Token: ${fcmToken.substring(0, 10)}...`);

      try {
        const tokenRef = doc(db, "fcm_tokens", fcmToken);
        
        // ¡AQUÍ OCURRE EL CASAMIENTO!
        await setDoc(tokenRef, {
          token: fcmToken,
          usuario: user?.email || "Invitado",  // <--- Se actualiza si haces login
          userId: user?.uid || null,           // <--- Se actualiza si haces login
          platform: Capacitor.getPlatform(),
          fecha: serverTimestamp(),
          lastUpdate: new Date().toISOString(),
          userAgent: navigator.userAgent
        }, { merge: true }); // 'merge' es vital para no borrar datos
        
        console.log("🎉 [DB SUCCESS] ¡Token guardado y casado correctamente!");
        
      } catch (error: any) {
        console.error("🔥 [DB ERROR] No se pudo guardar:", error);
      }
    };

    guardarEnFirestore();
  }, [fcmToken, user]); // Se dispara cuando obtenemos token O cuando cambia el usuario
};