import Foundation
import Capacitor

@objc(HelloPlugin)
public class HelloPlugin: CAPPlugin {
  @objc func ping(_ call: CAPPluginCall) {
    print("👋 [HelloPlugin] ping() llamado")
    call.resolve()
  }
}