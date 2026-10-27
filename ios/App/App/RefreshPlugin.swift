import UIKit
import Capacitor

@objc(RefreshPlugin)
public class RefreshPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RefreshPlugin"
    public let jsName = "Refresh"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setRefreshable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endRefreshing", returnType: CAPPluginReturnPromise)
    ]

    private var control: UIRefreshControl?

    @objc func setRefreshable(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            guard let scrollView = self.bridge?.webView?.scrollView else { return call.resolve() }
            if on {
                if self.control == nil {
                    let control = UIRefreshControl()
                    control.tintColor = .white
                    control.addTarget(self, action: #selector(self.valueChanged), for: .valueChanged)
                    self.control = control
                }
                scrollView.refreshControl = self.control
            } else {
                self.control?.endRefreshing()
                scrollView.refreshControl = nil
            }
            call.resolve()
        }
    }

    @objc func endRefreshing(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.control?.endRefreshing()
            call.resolve()
        }
    }

    @objc private func valueChanged() {
        notifyListeners("refresh", data: [:])
    }
}
