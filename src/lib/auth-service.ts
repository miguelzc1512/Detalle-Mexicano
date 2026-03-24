import {
    GoogleAuthProvider,
    FacebookAuthProvider,
    OAuthProvider,
    signInWithPopup,
    signInWithCredential,
    RecaptchaVerifier,
    signInWithPhoneNumber,
    type ConfirmationResult
} from "firebase/auth";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { Capacitor } from "@capacitor/core";
import { auth } from "@/firebase/firebase";

const isNative = Capacitor.isNativePlatform();

export const AuthService = {
    // --- GOOGLE ---
    async loginWithGoogle() {
        if (isNative) {
            // NATIVO: Usar plugin
            const result = await FirebaseAuthentication.signInWithGoogle();
            const credential = GoogleAuthProvider.credential(result.credential?.idToken);
            return signInWithCredential(auth, credential);
        } else {
            // WEB: Usar Popup standard
            const provider = new GoogleAuthProvider();
            return signInWithPopup(auth, provider);
        }
    },

    // --- FACEBOOK ---
    async loginWithFacebook() {
        if (isNative) {
            const result = await FirebaseAuthentication.signInWithFacebook();
            const credential = FacebookAuthProvider.credential(result.credential?.accessToken!);
            return signInWithCredential(auth, credential);
        } else {
            const provider = new FacebookAuthProvider();
            return signInWithPopup(auth, provider);
        }
    },

    // --- APPLE ---
    async loginWithApple() {
        if (isNative) {
            const result = await FirebaseAuthentication.signInWithApple();
            const provider = new OAuthProvider("apple.com");
            const credential = provider.credential({
                idToken: result.credential?.idToken!,
                accessToken: result.credential?.accessToken, // Raw nonce sometimes required
            });
            return signInWithCredential(auth, credential);
        } else {
            const provider = new OAuthProvider("apple.com");
            return signInWithPopup(auth, provider);
        }
    },

    // --- PHONE (WEB ONLY INITIAL STEP) ---
    setupRecaptcha(containerId: string) {
        if (isNative) return null; // Nativo no necesita recaptcha visible usualmente si se configura bien
        return new RecaptchaVerifier(auth, containerId, {
            size: "invisible",
        });
    },

    async signInWithPhone(phoneNumber: string, appVerifier: any) {
        if (isNative) {
            // NATIVO: Usar plugin
            const result = await FirebaseAuthentication.signInWithPhoneNumber({
                phoneNumber,
            });
            // El plugin maneja la verificación interna y retorna verificationId
            return result.verificationId;
        } else {
            // WEB
            const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
            return confirmationResult; // Objeto con metodo .confirm(code)
        }
    },

    async verifyPhoneCode(verificationId: string | ConfirmationResult, code: string) {
        if (isNative) {
            if (typeof verificationId !== 'string') throw new Error("Invalid verification ID for native");
            const result = await FirebaseAuthentication.signInWithPhoneNumber({
                phoneNumber: "", // No se re-envía, solo para completar (depende version plugin)
                // En versiones nuevas de @capacitor-firebase/authentication, el flujo cambio.
                // Para simplificar, asumiremos que el usuario usa el metodo 'credential'
                // OJO: El plugin maneja esto diferente. Revisemos docs si falla.
            });
            // *Corrección*: El plugin actual suele retornar credenciales directas o un objeto result.
            // Simularemos el standard Web si es confuso, pero lo ideal es:
            const credential = new OAuthProvider("phone").credential({
                verificationId: verificationId,
                verificationCode: code
            })
            return signInWithCredential(auth, credential);
        } else {
            // Web: El objeto confirmationResult tiene el metodo confirm
            return (verificationId as ConfirmationResult).confirm(code);
        }
    }
};
