import UIKit
import WebKit
import Capacitor

enum StatusChip {
    static let reportKey = "status_chip"
    static let durationKey = "duration"
    static let axisKey = "axis_x"

    private static let frameKeys = ["x", "y", "width", "height"]

    static func pick(from regions: [CGRect]) -> CGRect? {
        guard regions.count > 1 else { return nil }

        let largest = regions.max { $0.width * $0.height < $1.width * $1.height }

        guard let chip = largest, regions.allSatisfy({ chip.contains($0) }) else { return nil }

        return chip
    }

    static func axisX(of chip: CGRect, in regions: [CGRect]) -> CGFloat {
        let inner = regions.filter { $0 != chip && chip.contains($0) && $0.width > 0 && $0.height > 0 }
        let camera = inner.min { $0.width * $0.height < $1.width * $1.height }

        return (camera ?? chip).midX
    }

    static func make(frame: CGRect, axisX: CGFloat? = nil) -> [String: Any] {
        var chip: [String: Any] = [
            "x": Double(frame.origin.x),
            "y": Double(frame.origin.y),
            "width": Double(frame.width),
            "height": Double(frame.height)
        ]

        if let axisX = axisX, axisX.isFinite { chip[axisKey] = Double(axisX) }

        return chip
    }

    static func axisX(from value: Any?) -> CGFloat? {
        guard let record = value as? [String: Any], let axis = record[axisKey] as? Double, axis.isFinite else { return nil }

        return CGFloat(axis)
    }

    static func frame(from value: Any?) -> CGRect? {
        guard let record = value as? [String: Any] else { return nil }

        let values = frameKeys.compactMap { record[$0] as? Double }

        guard values.count == frameKeys.count, values.allSatisfy({ $0.isFinite }),
              values[2] > 0, values[3] > 0 else { return nil }

        return CGRect(x: values[0], y: values[1], width: values[2], height: values[3])
    }

    static func withDuration(_ report: [String: Any], _ duration: TimeInterval) -> [String: Any] {
        guard duration > 0, duration.isFinite, var chip = report[reportKey] as? [String: Any] else { return report }

        var timed = report
        chip[durationKey] = Double(duration)
        timed[reportKey] = chip

        return timed
    }

    static func without(_ report: [String: Any]) -> [String: Any] {
        var bare = report
        bare.removeValue(forKey: reportKey)

        return bare
    }
}

struct ChipReading {
    let frame: CGRect
    let axisX: CGFloat
}

enum LayoutReport {
    static let measureEvent = "measure"
    static let rotateEvent = "rotate"
    static let chipEvent = "chip"
    static let viewportHeightKey = "viewport_height"

    static func make(
        width: CGFloat,
        insets: UIEdgeInsets,
        chip: CGRect? = nil,
        axisX: CGFloat? = nil,
        viewportHeight: CGFloat? = nil
    ) -> [String: Any] {
        var report: [String: Any] = [
            "width": Double(width),
            "insets": [
                "top": Double(insets.top),
                "right": Double(insets.right),
                "bottom": Double(insets.bottom),
                "left": Double(insets.left)
            ]
        ]

        if let chip = chip { report[StatusChip.reportKey] = StatusChip.make(frame: chip, axisX: axisX) }

        if let height = viewportHeight, height.isFinite, height > 0 { report[viewportHeightKey] = Double(height) }

        return report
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

    static func isSameLayout(_ report: [String: Any], as last: [String: Any]?) -> Bool {
        guard let last = last else { return false }

        return isRepeat(StatusChip.without(report), of: StatusChip.without(last))
    }

    static func payload(for report: [String: Any], as event: String, duration: TimeInterval) -> [String: Any] {
        if event == rotateEvent { return StatusChip.without(report) }

        return StatusChip.withDuration(report, duration)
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

        let height = (record[LayoutReport.viewportHeightKey] as? Double).map { CGFloat($0) }

        return LayoutReport.make(
            width: CGFloat(width),
            insets: UIEdgeInsets(top: edges[0], left: edges[3], bottom: edges[2], right: edges[1]),
            chip: StatusChip.frame(from: record[StatusChip.reportKey]),
            axisX: StatusChip.axisX(from: record[StatusChip.reportKey]),
            viewportHeight: height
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

final class StatusChipReader {
    private var lastReading: ChipReading?

    func current(in view: UIView, isTransitioning: Bool) -> ChipReading? {
        guard !isTransitioning, view.window?.windowScene?.activationState == .foregroundActive else { return nil }

        refresh(in: view)

        return lastReading
    }

    private func refresh(in view: UIView) {
        lastReading = nil

        #if compiler(>=6.4)
        guard #available(iOS 27.1, *) else { return }

        let regions = view.reservedRegions(kind: .occlusion).map { $0.frame }

        guard let chip = StatusChip.pick(from: regions) else { return }

        lastReading = ChipReading(frame: chip, axisX: StatusChip.axisX(of: chip, in: regions))
        #endif
    }
}

final class PendingChipReport: NSObject {
    private let onFlush: ([String: Any], TimeInterval) -> Void
    private var report: [String: Any]?
    private var duration: TimeInterval = 0
    private var frameLink: CADisplayLink?

    init(onFlush: @escaping ([String: Any], TimeInterval) -> Void) {
        self.onFlush = onFlush
    }

    func queue(_ report: [String: Any], duration: TimeInterval) {
        self.report = report

        self.duration = duration

        guard frameLink == nil else { return }

        let link = CADisplayLink(target: self, selector: #selector(flush))
        link.add(to: .main, forMode: .common)
        frameLink = link
    }

    @objc private func flush() {
        let report = self.report
        let duration = self.duration

        cancel()

        guard let report = report else { return }

        onFlush(report, duration)
    }

    func cancel() {
        frameLink?.invalidate()
        frameLink = nil
        report = nil
        duration = 0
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
    private let chipReader = StatusChipReader()
    private lazy var pendingChip = PendingChipReport { [weak self] report, duration in
        self?.send(report, as: LayoutReport.chipEvent, duration: duration)
    }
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
        NotificationCenter.default.addObserver(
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
        hostView = view
    }

    private func currentReport() -> [String: Any]? {
        guard let view = hostView, view.window != nil, view.bounds.width > 0 else { return nil }

        let chip = chipReader.current(in: view, isTransitioning: isTransitioning)

        return LayoutReport.make(
            width: view.bounds.width,
            insets: view.safeAreaInsets,
            chip: chip?.frame,
            axisX: chip?.axisX,
            viewportHeight: view.bounds.height
        )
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

    @objc private func sceneDidActivate(_ notification: Notification) {
        guard let scene = notification.object as? UIScene else { return }

        DispatchQueue.main.async {
            guard let view = self.hostView, view.window?.windowScene === scene,
                  let report = self.currentReport() else { return }

            self.send(report, as: LayoutReport.measureEvent)
        }
    }

    func layoutDidChange(animationDuration: TimeInterval) {
        guard let report = currentReport() else { return }

        if LayoutReport.isRepeat(report, of: lastReport) { return }

        if !isTransitioning, LayoutReport.isSameLayout(report, as: lastReport) {
            lastReport = report
            return pendingChip.queue(report, duration: animationDuration)
        }

        send(report, as: LayoutReport.event(isTransitioning: isTransitioning), duration: animationDuration)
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

    private func send(_ report: [String: Any], as event: String, duration: TimeInterval = 0) {
        if event != LayoutReport.chipEvent { pendingChip.cancel() }

        lastReport = report
        notifyListeners(event, data: LayoutReport.payload(for: report, as: event, duration: duration))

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
