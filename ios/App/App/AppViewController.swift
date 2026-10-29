import UIKit
import Capacitor

class AppViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        // Register the app's own Swift plugins here with bridge?.registerPluginInstance(_:)
        bridge?.registerPluginInstance(RefreshPlugin())
        bridge?.registerPluginInstance(FileSharePlugin())
        bridge?.registerPluginInstance(AudioSessionPlugin())
        bridge?.registerPluginInstance(WebAuthSessionPlugin())
    }
}
