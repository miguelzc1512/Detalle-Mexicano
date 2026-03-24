import UIKit
import Capacitor
import UserNotifications
import FirebaseCore
import FirebaseMessaging
import WebKit
import QuickLook
import ARKit // <- importante para comprobar soporte

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate, MessagingDelegate, QLPreviewControllerDataSource, WKScriptMessageHandler {

  var window: UIWindow?

  // Guardamos un QLPreviewItem “normal”
  private var arPreviewItem: QLPreviewItem?

  // Pequeño wrapper para QLPreviewItem
  final class USDZItem: NSObject, QLPreviewItem {
    let url: URL
    init(_ url: URL) { self.url = url }
    var previewItemURL: URL? { url }
    var previewItemTitle: String? { "Vista AR" }
  }

  func application(_ application: UIApplication,
                   didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {

    if FirebaseApp.app() == nil { FirebaseApp.configure() }

    UNUserNotificationCenter.current().delegate = self
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert,.badge,.sound]) { granted, _ in
      if granted { DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() } }
    }
    Messaging.messaging().delegate = self

    // Registrar handler WK
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { [weak self] in
      guard
        let self = self,
        let bridgeVC = self.window?.rootViewController as? CAPBridgeViewController,
        let webView  = bridgeVC.bridge?.webView
      else { return }
      webView.configuration.userContentController.add(self, name: "arQuickLook")
      print("✅ [AR] WK handler 'arQuickLook' registrado")
    }

    return true
  }

  // MARK: WKScriptMessageHandler
  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    guard message.name == "arQuickLook" else { return }
    guard let urlString = message.body as? String, let remoteURL = URL(string: urlString) else {
      print("❌ [AR] Mensaje inválido:", message.body); return
    }
    presentQuickLook(from: remoteURL)
  }

  // MARK: Presentación Quick Look
  private func presentQuickLook(from remoteURL: URL) {
    // Verifica soporte AR (opcional, solo para dar mejor error)
    guard ARWorldTrackingConfiguration.isSupported else {
      print("❌ [AR] El dispositivo no soporta ARKit"); return
    }

    print("🌐 [AR] Descargando USDZ:", remoteURL.absoluteString)

    URLSession.shared.downloadTask(with: remoteURL) { [weak self] tempURL, _, error in
      if let error = error { print("❌ [AR] Descarga falló:", error.localizedDescription); return }
      guard let self = self, let tempURL = tempURL else { print("❌ [AR] No hay archivo temporal"); return }

      let destURL = URL(fileURLWithPath: NSTemporaryDirectory())
        .appendingPathComponent(UUID().uuidString)
        .appendingPathExtension("usdz")

      do {
        if FileManager.default.fileExists(atPath: destURL.path) {
          try FileManager.default.removeItem(at: destURL)
        }
        try FileManager.default.moveItem(at: tempURL, to: destURL)
        print("✅ [AR] Archivo listo:", destURL.path)
      } catch {
        print("❌ [AR] Mover archivo falló:", error.localizedDescription); return
      }

      DispatchQueue.main.async {
        self.arPreviewItem = USDZItem(destURL)

        let ql = QLPreviewController()
        ql.dataSource = self
        ql.modalPresentationStyle = .fullScreen // <- evita los avisos de constraints y muestra el botón AR

        self.window?.rootViewController?.present(ql, animated: true)
        print("📱 [AR] Presentando Quick Look…")
      }
    }.resume()
  }

  // MARK: QLPreviewControllerDataSource
  func numberOfPreviewItems(in controller: QLPreviewController) -> Int { arPreviewItem == nil ? 0 : 1 }
  func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem { arPreviewItem! }

  // MARK: FCM (igual que ya tenías)
  func messaging(_ messaging: Messaging, didReceiveRegistrationToken fcmToken: String?) {
    if let token = fcmToken { print("🔥 FCM token:", token) }
  }
  func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    Messaging.messaging().apnsToken = deviceToken
    let tokenHex = deviceToken.map { String(format: "%02.2hhx", $0) }.joined()
    print("📬 APNs device token:", tokenHex)
  }
  func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
    print("❌ APNs register error:", error)
  }
}