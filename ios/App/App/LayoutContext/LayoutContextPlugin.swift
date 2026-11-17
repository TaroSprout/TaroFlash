import UIKit
import WebKit
import Capacitor

struct LayoutMessage: Encodable, Equatable {
    let revision: Int
    let snapshot: LayoutSnapshot
    let cause: String?
    let duration: TimeInterval?

    init?(_ revised: LayoutObserver.Revised) {
        guard let snapshot = Self.finite(revised.snapshot) else { return nil }

        revision = revised.revision
        self.snapshot = snapshot
        cause = nil
        duration = nil
    }

    init?(_ change: LayoutObserver.Change) {
        guard let snapshot = Self.finite(change.snapshot) else { return nil }

        revision = change.revision
        self.snapshot = snapshot
        cause = change.cause.rawValue
        duration = change.duration.isFinite ? change.duration : 0
    }

    private static func finite(_ snapshot: LayoutSnapshot) -> LayoutSnapshot? {
        let insets = snapshot.insets
        let values = [snapshot.width, snapshot.viewportHeight, insets.top, insets.right, insets.bottom, insets.left]

        guard values.allSatisfy({ $0.isFinite }) else { return nil }

        var snapshot = snapshot
        if snapshot.statusChip?.isFinite == false { snapshot.statusChip = nil }

        return snapshot
    }
}

enum LaunchSnapshot {
    static func merge(live: LayoutSnapshot, saved: LayoutSnapshot?) -> LayoutSnapshot {
        guard live.statusChip == nil else { return live }
        guard let chip = saved?.statusChip else { return live }

        let frame = CGRect(x: chip.x, y: chip.y, width: chip.width, height: chip.height)
        let bounds = CGRect(x: 0, y: 0, width: live.width, height: live.viewportHeight)
        let edges = live.insets
        let insets = UIEdgeInsets(top: edges.top, left: edges.left, bottom: edges.bottom, right: edges.right)

        guard ChipLocator.isPlausible(frame, bounds: bounds, insets: insets) else { return live }

        var merged = live
        merged.statusChip = chip

        return merged
    }
}

final class StartScript {
    private var script: WKUserScript?

    static func source(for revised: LayoutObserver.Revised) -> String? {
        guard let message = LayoutMessage(revised),
              let data = try? JSONEncoder().encode(message),
              let json = String(data: data, encoding: .utf8) else { return nil }

        return "window.__LAYOUT_START__ = \(json);"
    }

    func install(_ revised: LayoutObserver.Revised?, into controller: WKUserContentController) {
        let others = controller.userScripts.filter { $0 !== script }
        controller.removeAllUserScripts()
        others.forEach { controller.addUserScript($0) }
        script = nil

        guard let revised = revised, let source = Self.source(for: revised) else { return }

        let installed = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        controller.addUserScript(installed)
        script = installed
    }
}

@objc(LayoutContextPlugin)
public class LayoutContextPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LayoutContextPlugin"
    public let jsName = "LayoutContext"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getSnapshot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "didPaint", returnType: CAPPluginReturnPromise)
    ]

    static let layoutEvent = "layout"

    var onPaintProgress: (() -> Void)?

    private(set) var paintGate = PaintGate()

    private let store: LayoutStore
    private let savedSnapshot: LayoutSnapshot?
    private let startScript = StartScript()
    @MainActor private lazy var observer = makeObserver()

    var hasSavedSnapshot: Bool {
        return savedSnapshot != nil
    }

    init(store: LayoutStore = LayoutStore()) {
        self.store = store
        savedSnapshot = store.load()
        super.init()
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

    @MainActor func attach(to view: UIView) {
        observer.hostView = view
    }

    @MainActor func layoutDidChange(animationDuration: TimeInterval) {
        observer.layoutDidChange(animationDuration: animationDuration)
        recordActiveRevision()
    }

    @MainActor func willTransition(with coordinator: UIViewControllerTransitionCoordinator) {
        observer.willTransition(with: coordinator)
    }

    @MainActor func adoptLaunchSnapshot() {
        guard !observer.isTransitioning else { return }
        guard let live = observer.latest?.snapshot else { return }

        observer.adopt(LaunchSnapshot.merge(live: live, saved: savedSnapshot))
    }

    @objc func getSnapshot(_ call: CAPPluginCall) {
        Task { @MainActor [weak self] in
            guard let latest = self?.observer.latest, let message = LayoutMessage(latest) else { return call.resolve() }

            call.resolve(with: message)
        }
    }

    @objc func didPaint(_ call: CAPPluginCall) {
        guard let revision = call.getInt("revision") else { return call.reject("didPaint requires a revision") }

        Task { @MainActor [weak self] in
            self?.recordPaint(revision)

            call.resolve()
        }
    }

    @MainActor private func makeObserver() -> LayoutObserver {
        let observer = LayoutObserver(store: store)
        observer.onChange = { [weak self] change in self?.send(change) }

        return observer
    }

    private func send(_ change: LayoutObserver.Change) {
        guard let message = LayoutMessage(change),
              let payload = try? JSValueEncoder().encodeJSObject(message) else { return }

        notifyListeners(Self.layoutEvent, data: payload)
    }

    @MainActor private func recordActiveRevision() {
        guard let latest = observer.latest else { return }
        guard observer.hostView?.window?.windowScene?.activationState == .foregroundActive else { return }
        guard paintGate.recordActive(latest.revision) else { return }

        onPaintProgress?()
    }

    @MainActor private func recordPaint(_ revision: Int) {
        paintGate.recordPaint(revision)
        onPaintProgress?()
    }

    @MainActor @objc private func willNavigate(_ notification: Notification) {
        guard let action = notification.object as? WKNavigationAction else { return }
        guard action.targetFrame?.isMainFrame == true else { return }
        guard let controller = bridge?.webView?.configuration.userContentController else { return }

        startScript.install(observer.latest, into: controller)
    }
}
