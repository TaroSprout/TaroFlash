import UIKit
import WebKit
import Capacitor

enum LayoutReport {
    static let measureEvent = "measure"
    static let rotateEvent = "rotate"

    static func make(width: CGFloat, insets: UIEdgeInsets) -> [String: Any] {
        return [
            "width": Double(width),
            "insets": [
                "top": Double(insets.top),
                "right": Double(insets.right),
                "bottom": Double(insets.bottom),
                "left": Double(insets.left)
            ]
        ]
    }

    static func startScriptSource(for report: [String: Any]) -> String? {
        guard JSONSerialization.isValidJSONObject(report),
              let data = try? JSONSerialization.data(withJSONObject: report),
              let json = String(data: data, encoding: .utf8) else { return nil }

        return "window.__LAYOUT_START__ = \(json);"
    }

    static func event(isTransitioning: Bool) -> String {
        return isTransitioning ? rotateEvent : measureEvent
    }

    static func isRepeat(_ report: [String: Any], of last: [String: Any]?) -> Bool {
        guard let last = last else { return false }

        return NSDictionary(dictionary: last).isEqual(to: report)
    }
}

enum SavedLayout {
    static let defaultsKey = "LayoutContext.savedReport"

    private static let insetEdges = ["top", "right", "bottom", "left"]

    static func report(from value: Any?) -> [String: Any]? {
        guard let record = value as? [String: Any],
              let width = record["width"] as? Double, width.isFinite, width > 0,
              let insets = record["insets"] as? [String: Any] else { return nil }

        let edges = insetEdges.compactMap { insets[$0] as? Double }

        guard edges.count == insetEdges.count, edges.allSatisfy({ $0.isFinite }) else { return nil }

        return LayoutReport.make(
            width: CGFloat(width),
            insets: UIEdgeInsets(top: edges[0], left: edges[3], bottom: edges[2], right: edges[1])
        )
    }

    static func load(from defaults: UserDefaults) -> [String: Any]? {
        return report(from: defaults.object(forKey: defaultsKey))
    }

    static func save(_ report: [String: Any], to defaults: UserDefaults) {
        guard let valid = self.report(from: report) else { return }

        defaults.set(valid, forKey: defaultsKey)
    }
}

@objc(LayoutContextPlugin)
public class LayoutContextPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LayoutContextPlugin"
    public let jsName = "LayoutContext"
    public let pluginMethods: [CAPPluginMethod] = []

    private weak var hostView: UIView?
    private var startScript: WKUserScript?
    private var lastReport: [String: Any]?
    private var isTransitioning = false
    private var isAwaitingLaunchNavigation = false
    private let defaults = UserDefaults.standard

    var onPageReport: (() -> Void)?

    var hasSavedReport: Bool {
        return SavedLayout.load(from: defaults) != nil
    }

    override public func load() {
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(willNavigate(_:)),
            name: .capacitorDecidePolicyForNavigationAction,
            object: nil
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    func attach(to view: UIView) {
        hostView = view
    }

    private func currentReport() -> [String: Any]? {
        guard let view = hostView, view.window != nil, view.bounds.width > 0 else { return nil }

        return LayoutReport.make(width: view.bounds.width, insets: view.safeAreaInsets)
    }

    func installLaunchStartScript() {
        isAwaitingLaunchNavigation = true
        installStartScript(with: SavedLayout.load(from: defaults) ?? currentReport())
    }

    func installStartScript() {
        installStartScript(with: currentReport())
    }

    private func installStartScript(with report: [String: Any]?) {
        guard let controller = bridge?.webView?.configuration.userContentController else { return }

        let others = controller.userScripts.filter { $0 !== startScript }
        controller.removeAllUserScripts()
        others.forEach { controller.addUserScript($0) }
        startScript = nil

        guard let report = report, let source = LayoutReport.startScriptSource(for: report) else { return }

        let script = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        controller.addUserScript(script)
        startScript = script
    }

    @objc private func willNavigate(_ notification: Notification) {
        guard let action = notification.object as? WKNavigationAction,
              action.targetFrame?.isMainFrame == true else { return }

        if isAwaitingLaunchNavigation {
            isAwaitingLaunchNavigation = false
            return
        }

        installStartScript()
    }

    func layoutDidChange() {
        guard let report = currentReport() else { return }

        if LayoutReport.isRepeat(report, of: lastReport) { return }

        send(report, as: LayoutReport.event(isTransitioning: isTransitioning))
    }

    func willTransition(with coordinator: UIViewControllerTransitionCoordinator) {
        isTransitioning = true

        coordinator.animate(alongsideTransition: { _ in
            guard let report = self.currentReport() else { return }
            self.send(report, as: LayoutReport.rotateEvent)
        }, completion: { _ in
            self.isTransitioning = false
            guard let report = self.currentReport() else { return }
            self.send(report, as: LayoutReport.measureEvent)
        })
    }

    private func send(_ report: [String: Any], as event: String) {
        lastReport = report
        notifyListeners(event, data: report)

        guard hasListeners(LayoutReport.measureEvent) else { return }

        SavedLayout.save(report, to: defaults)
        onPageReport?()
    }

    override public func addEventListener(_ eventName: String, listener: CAPPluginCall) {
        super.addEventListener(eventName, listener: listener)

        guard eventName == LayoutReport.measureEvent else { return }

        DispatchQueue.main.async {
            guard let report = self.currentReport() ?? self.lastReport else { return }
            self.send(report, as: LayoutReport.measureEvent)
        }
    }
}
