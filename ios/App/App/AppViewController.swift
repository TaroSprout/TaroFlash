import UIKit
import Capacitor

class AppViewController: CAPBridgeViewController {
    private let layoutContextPlugin = LayoutContextPlugin()
    private var hasLoadedWebView = false

    override func capacitorDidLoad() {
        // Register the app's own Swift plugins here with bridge?.registerPluginInstance(_:)
        bridge?.registerPluginInstance(RefreshPlugin())
        bridge?.registerPluginInstance(FileSharePlugin())
        bridge?.registerPluginInstance(AudioSessionPlugin())
        bridge?.registerPluginInstance(WebAuthSessionPlugin())
        bridge?.registerPluginInstance(layoutContextPlugin)
        layoutContextPlugin.attach(to: view)
    }

    override func viewDidLoad() {}

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        loadWebViewOnFirstLayout()
        layoutContextPlugin.layoutDidChange()
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        layoutContextPlugin.willTransition(with: coordinator)
    }

    private func loadWebViewOnFirstLayout() {
        guard !hasLoadedWebView, view.window != nil, view.bounds.width > 0 else { return }

        hasLoadedWebView = true
        layoutContextPlugin.installStartScript()
        loadWebView()
    }
}
