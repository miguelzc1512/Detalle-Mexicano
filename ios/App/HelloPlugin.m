@import Capacitor;

CAP_PLUGIN(HelloPlugin, "Hello",
  CAP_PLUGIN_METHOD(ping, CAPPluginReturnPromise);
)