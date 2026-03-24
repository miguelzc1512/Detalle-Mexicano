import Foundation
import Capacitor
import QuickLook

@objc(ARQuickLookPlugin)
public class ARQuickLookPlugin: CAPPlugin, QLPreviewControllerDataSource {
    private var localFileURL: URL?

    // Se llama cuando Capacitor carga el plugin
    public override func load() {
        print("✅ [ARQuickLook] Plugin cargado (load())")
    }

    @objc func present(_ call: CAPPluginCall) {
        guard let urlString = call.getString("url"),
              let remoteURL = URL(string: urlString) else {
            print("❌ [ARQuickLook] URL inválida o ausente")
            call.reject("Missing or invalid 'url'")
            return
        }

        print("🌐 [ARQuickLook] Descargando USDZ desde: \(remoteURL.absoluteString)")

        URLSession.shared.downloadTask(with: remoteURL) { [weak self] tempURL, _, error in
            if let error = error {
                print("❌ [ARQuickLook] Error de descarga: \(error.localizedDescription)")
                call.reject("Download failed: \(error.localizedDescription)")
                return
            }
            guard let tempURL = tempURL else {
                print("❌ [ARQuickLook] No se generó archivo temporal")
                call.reject("No temp file")
                return
            }

            let destURL = URL(fileURLWithPath: NSTemporaryDirectory())
                .appendingPathComponent(UUID().uuidString)
                .appendingPathExtension("usdz")

            do {
                if FileManager.default.fileExists(atPath: destURL.path) {
                    try FileManager.default.removeItem(at: destURL)
                    print("⚠️ [ARQuickLook] Archivo existente eliminado en destino")
                }
                try FileManager.default.moveItem(at: tempURL, to: destURL)
                print("✅ [ARQuickLook] Archivo movido a: \(destURL.path)")
            } catch {
                print("❌ [ARQuickLook] Fallo al mover archivo: \(error.localizedDescription)")
                call.reject("Move failed: \(error.localizedDescription)")
                return
            }

            DispatchQueue.main.async { [weak self] in
                guard let self = self else { return }
                self.localFileURL = destURL

                let preview = QLPreviewController()
                preview.dataSource = self
                preview.modalPresentationStyle = .formSheet

                print("📱 [ARQuickLook] Presentando Quick Look…")
                self.bridge?.viewController?.present(preview, animated: true) {
                    print("🎉 [ARQuickLook] Quick Look abierto")
                    call.resolve()
                }
            }
        }.resume()
    }

    // MARK: - QLPreviewControllerDataSource
    public func numberOfPreviewItems(in controller: QLPreviewController) -> Int {
        return localFileURL != nil ? 1 : 0
    }

    public func previewController(_ controller: QLPreviewController,
                                  previewItemAt index: Int) -> QLPreviewItem {
        print("🔎 [ARQuickLook] previewItem: \(localFileURL?.path ?? "nil")")
        return (localFileURL! as NSURL)
    }
}