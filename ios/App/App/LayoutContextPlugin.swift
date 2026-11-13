import UIKit
import WebKit
import Capacitor

enum StatusChip {
    static let reportKey = "status_chip"
    static let durationKey = "duration"

    private static let frameKeys = ["x", "y", "width", "height"]

    static func pick(from regions: [CGRect]) -> CGRect? {
        guard regions.count > 1 else { return nil }

        let largest = regions.max { $0.width * $0.height < $1.width * $1.height }

        guard let chip = largest, regions.allSatisfy({ chip.contains($0) }) else { return nil }

        return chip
    }

    static func make(frame: CGRect) -> [String: Any] {
        return [
            "x": Double(frame.origin.x),
            "y": Double(frame.origin.y),
            "width": Double(frame.width),
            "height": Double(frame.height)
        ]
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

enum LayoutReport {
    static let measureEvent = "measure"
    static let rotateEvent = "rotate"
    static let chipEvent = "chip"

    static func make(width: CGFloat, insets: UIEdgeInsets, chip: CGRect? = nil) -> [String: Any] {
        var report: [String: Any] = [
            "width": Double(width),
            "insets": [
                "top": Double(insets.top),
                "right": Double(insets.right),
                "bottom": Double(insets.bottom),
                "left": Double(insets.left)
            ]
        ]

        if let chip = chip { report[StatusChip.reportKey] = StatusChip.make(frame: chip) }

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
            insets: UIEdgeInsets(top: edges[0], left: edges[3], bottom: edges[2], right: edges[1]),
            chip: StatusChip.frame(from: record[StatusChip.reportKey])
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
    private var chipFrame: CGRect?
    private var pendingChipReport: [String: Any]?
    private var pendingChipDuration: TimeInterval = 0
    private var chipFrameLink: CADisplayLink?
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
        chipFrame = SavedLayout.load(from: defaults)
            .flatMap { StatusChip.frame(from: $0[StatusChip.reportKey]) }
    }

    private func currentReport() -> [String: Any]? {
        guard let view = hostView, view.window != nil, view.bounds.width > 0 else { return nil }

        refreshChipFrame(in: view)

        return LayoutReport.make(width: view.bounds.width, insets: view.safeAreaInsets, chip: chipFrame)
    }

    private func refreshChipFrame(in view: UIView) {
        guard #available(iOS 27.1, *) else { return }
        guard !isTransitioning, view.window?.windowScene?.activationState == .foregroundActive else { return }

        let regions = view.reservedRegions(kind: .occlusion).map { $0.frame }

        guard let chip = StatusChip.pick(from: regions) else { return }

        chipFrame = chip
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

    func layoutDidChange(animationDuration: TimeInterval) {
        guard let report = currentReport() else { return }

        if LayoutReport.isRepeat(report, of: lastReport) { return }

        if !isTransitioning, LayoutReport.isSameLayout(report, as: lastReport) {
            return queueChip(report, duration: animationDuration)
        }

        send(report, as: LayoutReport.event(isTransitioning: isTransitioning), duration: animationDuration)
    }

    private func queueChip(_ report: [String: Any], duration: TimeInterval) {
        lastReport = report
        pendingChipReport = report

        if duration > 0 { pendingChipDuration = duration }

        guard chipFrameLink == nil else { return }

        let link = CADisplayLink(target: self, selector: #selector(flushChip))
        link.add(to: .main, forMode: .common)
        chipFrameLink = link
    }

    @objc private func flushChip() {
        let report = pendingChipReport
        let duration = pendingChipDuration

        cancelPendingChip()

        guard let report = report else { return }

        send(report, as: LayoutReport.chipEvent, duration: duration)
    }

    private func cancelPendingChip() {
        chipFrameLink?.invalidate()
        chipFrameLink = nil
        pendingChipReport = nil
        pendingChipDuration = 0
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
        if event != LayoutReport.chipEvent { cancelPendingChip() }

        lastReport = report
        notifyListeners(event, data: payload(for: report, as: event, duration: duration))

        guard hasListeners(LayoutReport.measureEvent) else { return }

        SavedLayout.save(report, to: defaults)
        onPageReport?()
    }

    private func payload(for report: [String: Any], as event: String, duration: TimeInterval) -> [String: Any] {
        if event == LayoutReport.rotateEvent { return StatusChip.without(report) }

        return StatusChip.withDuration(report, duration)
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
