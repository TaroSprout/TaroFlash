import UIKit
import Capacitor

@objc(FileSharePlugin)
public class FileSharePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FileSharePlugin"
    public let jsName = "FileShare"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise)
    ]

    @objc func share(_ call: CAPPluginCall) {
        guard let urlString = call.getString("url"), let url = URL(string: urlString) else {
            call.reject("url is required")
            return
        }

        DispatchQueue.main.async {
            guard let webView = self.bridge?.webView, let presenter = self.bridge?.viewController else {
                call.reject("no view to present from")
                return
            }

            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.completionWithItemsHandler = { _, completed, _, _ in
                call.resolve(["completed": completed])
            }

            if let popover = sheet.popoverPresentationController {
                popover.sourceView = webView
                if let rect = Self.sourceRect(from: call.getObject("rect")) {
                    popover.sourceRect = rect
                } else {
                    popover.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 0, height: 0)
                }
            }

            presenter.present(sheet, animated: true)
        }
    }

    private static func sourceRect(from rect: JSObject?) -> CGRect? {
        guard let rect else { return nil }
        let x = rect["x"] as? Double
        let y = rect["y"] as? Double
        let width = rect["width"] as? Double
        let height = rect["height"] as? Double
        guard let x, let y, let width, let height else { return nil }
        return CGRect(x: x, y: y, width: width, height: height)
    }
}
