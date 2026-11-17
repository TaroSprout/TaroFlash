import UIKit
import WebKit
import Capacitor

@objc(LayoutContextPlugin)
public class LayoutContextPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LayoutContextPlugin"
    public let jsName = "LayoutContext"
    public let pluginMethods: [CAPPluginMethod] = []

    private var isAwaitingLaunchNavigation = false
    private let startScript = StartScript()
    private let defaults = UserDefaults.standard
    private lazy var sender = ReportSender(
        defaults: defaults,
        hasListeners: { [weak self] in self?.hasListeners(LayoutReport.measureEvent) ?? false },
        emit: { [weak self] event, payload in self?.notifyListeners(event, data: payload) }
    )
    private lazy var reporter = LayoutReporter(sender: sender)

    var onPageReport: (() -> Void)? {
        get { return sender.onPageReport }
        set { sender.onPageReport = newValue }
    }

    var hasSavedReport: Bool {
        return SavedLayout.load(from: defaults) != nil
    }

    override public func load() {
        let center = NotificationCenter.default
        center.addObserver(
            self,
            selector: #selector(willNavigate(_:)),
            name: .capacitorDecidePolicyForNavigationAction,
            object: nil
        )
        center.addObserver(
            self,
            selector: #selector(sceneDidActivate(_:)),
            name: UIScene.didActivateNotification,
            object: nil
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    func attach(to view: UIView) {
        reporter.hostView = view
    }

    func layoutDidChange(animationDuration: TimeInterval) {
        reporter.layoutDidChange(animationDuration: animationDuration)
    }

    func willTransition(with coordinator: UIViewControllerTransitionCoordinator) {
        reporter.willTransition(with: coordinator)
    }

    func installLaunchStartScript() {
        isAwaitingLaunchNavigation = true
        installStartScript(with: SavedLayout.load(from: defaults) ?? reporter.currentReport())
    }

    func installStartScript() {
        installStartScript(with: reporter.currentReport())
    }

    private func installStartScript(with report: [String: Any]?) {
        guard let controller = bridge?.webView?.configuration.userContentController else { return }

        startScript.install(report, into: controller)
    }

    @objc private func willNavigate(_ notification: Notification) {
        guard let action = notification.object as? WKNavigationAction else { return }
        guard action.targetFrame?.isMainFrame == true else { return }

        if isAwaitingLaunchNavigation {
            isAwaitingLaunchNavigation = false
            return
        }

        installStartScript()
    }

    @objc private func sceneDidActivate(_ notification: Notification) {
        guard let scene = notification.object as? UIScene else { return }

        DispatchQueue.main.async {
            guard let view = self.reporter.hostView else { return }
            guard view.window?.windowScene === scene else { return }
            guard let report = self.reporter.currentReport() else { return }

            self.sender.send(report, as: LayoutReport.measureEvent, persist: true)
        }
    }

    override public func addEventListener(_ eventName: String, listener: CAPPluginCall) {
        super.addEventListener(eventName, listener: listener)

        guard eventName == LayoutReport.measureEvent else { return }

        DispatchQueue.main.async {
            guard let report = self.reporter.currentReport() ?? self.sender.last else { return }
            self.sender.send(report, as: LayoutReport.measureEvent, persist: !self.reporter.isTransitioning)
        }
    }
}
