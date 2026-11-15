import UIKit
import WebKit
import Capacitor

enum StatusChip {
    static let reportKey = "status_chip"
    static let durationKey = "duration"
    static let axisKey = "axis_x"

    private static let frameKeys = ["x", "y", "width", "height"]

    static func pick(from regions: [CGRect]) -> CGRect? {
        guard !regions.isEmpty else { return nil }

        let largest = regions.max { $0.width * $0.height < $1.width * $1.height }

        guard let chip = largest, regions.allSatisfy({ chip.contains($0) }) else { return nil }

        return chip
    }

    static let topTolerance: CGFloat = 2

    static func isPlausible(_ chip: CGRect, bounds: CGRect, insets: UIEdgeInsets) -> Bool {
        let lane = insets.right > 0
            ? CGRect(x: bounds.width - insets.right, y: 0, width: insets.right, height: bounds.height)
            : CGRect(x: 0, y: 0, width: insets.left, height: bounds.height)

        return lane.width > 0 && abs(chip.minY) <= topTolerance
            && chip.minX >= lane.minX - topTolerance && chip.maxX <= lane.maxX + topTolerance
    }

    static func camera(in chip: CGRect, from regions: [CGRect]) -> CGRect? {
        let inner = regions.filter { $0 != chip && chip.contains($0) && $0.width > 0 && $0.height > 0 }

        return inner.min { $0.width * $0.height < $1.width * $1.height }
    }

    static func offset(of camera: CGRect, in chip: CGRect, isRightLane: Bool) -> CGFloat {
        return isRightLane ? chip.maxX - camera.midX : camera.midX - chip.minX
    }

    static func axisX(of chip: CGRect, camera: CGRect?, offset: CGFloat?, isRightLane: Bool) -> CGFloat {
        if let camera = camera { return camera.midX }

        guard let offset = offset else { return chip.midX }

        return isRightLane ? chip.maxX - offset : chip.minX + offset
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

enum ChipOffset {
    static let defaultsKey = "LayoutContext.chipOffset"

    static func load(from defaults: UserDefaults) -> CGFloat? {
        guard let value = defaults.object(forKey: defaultsKey) as? Double, value.isFinite, value > 0 else { return nil }

        return CGFloat(value)
    }

    static func save(_ offset: CGFloat, to defaults: UserDefaults) {
        guard offset.isFinite, offset > 0 else { return }

        defaults.set(Double(offset), forKey: defaultsKey)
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
    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    static var isSupported: Bool {
        #if compiler(>=6.4)
        if #available(iOS 27.1, *) { return true }
        #endif

        return false
    }

    func current(in view: UIView, isTransitioning: Bool) -> ChipReading? {
        guard !isTransitioning, view.window?.windowScene?.activationState == .foregroundActive else { return nil }

        refresh(in: view)

        guard let reading = lastReading,
              StatusChip.isPlausible(reading.frame, bounds: view.bounds, insets: view.safeAreaInsets) else {
            lastReading = nil
            return nil
        }

        return reading
    }

    private func refresh(in view: UIView) {
        lastReading = nil

        #if compiler(>=6.4)
        guard #available(iOS 27.1, *) else { return }

        let regions = view.reservedRegions(kind: .occlusion).map { $0.frame }

        guard let chip = StatusChip.pick(from: regions) else { return }

        let isRightLane = view.safeAreaInsets.right > 0
        let isPlausible = StatusChip.isPlausible(chip, bounds: view.bounds, insets: view.safeAreaInsets)
        let camera = StatusChip.camera(in: chip, from: regions)

        if isPlausible, let camera = camera {
            ChipOffset.save(StatusChip.offset(of: camera, in: chip, isRightLane: isRightLane), to: defaults)
        }

        let axis = StatusChip.axisX(
            of: chip,
            camera: camera,
            offset: ChipOffset.load(from: defaults),
            isRightLane: isRightLane
        )

        lastReading = ChipReading(frame: chip, axisX: axis)
        #endif
    }
}

final class FrameTicker: NSObject {
    private let onTick: () -> Void
    private var frameLink: CADisplayLink?

    var isRunning: Bool { return frameLink != nil }

    init(onTick: @escaping () -> Void) {
        self.onTick = onTick
    }

    func start() {
        guard frameLink == nil else { return }

        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        frameLink = link
    }

    @objc private func tick() {
        onTick()
    }

    func stop() {
        frameLink?.invalidate()
        frameLink = nil
    }
}

final class PendingChipReport {
    private let onFlush: ([String: Any], TimeInterval) -> Void
    private var report: [String: Any]?
    private var duration: TimeInterval = 0
    private lazy var ticker = FrameTicker { [weak self] in self?.flush() }

    init(onFlush: @escaping ([String: Any], TimeInterval) -> Void) {
        self.onFlush = onFlush
    }

    func queue(_ report: [String: Any], duration: TimeInterval) {
        self.report = report
        self.duration = duration

        ticker.start()
    }

    private func flush() {
        let report = self.report
        let duration = self.duration

        cancel()

        guard let report = report else { return }

        onFlush(report, duration)
    }

    func cancel() {
        ticker.stop()
        report = nil
        duration = 0
    }
}

final class ChipRetry {
    private static let timeout: CFTimeInterval = 1.5

    private let attempt: () -> Bool
    private var deadline: CFTimeInterval = 0
    private lazy var ticker = FrameTicker { [weak self] in self?.step() }

    init(attempt: @escaping () -> Bool) {
        self.attempt = attempt
    }

    func start() {
        deadline = CACurrentMediaTime() + Self.timeout

        ticker.start()
    }

    private func step() {
        if attempt() || CACurrentMediaTime() >= deadline { cancel() }
    }

    func cancel() {
        ticker.stop()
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
        self?.send(report, as: LayoutReport.chipEvent, duration: duration, persist: true)
    }
    private lazy var chipRetry = ChipRetry { [weak self] in
        self?.retryChip() ?? true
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

            self.send(report, as: LayoutReport.measureEvent, persist: true)
        }
    }

    func layoutDidChange(animationDuration: TimeInterval) {
        guard let report = currentReport() else { return }

        if LayoutReport.isRepeat(report, of: lastReport) { return }

        if !isTransitioning, LayoutReport.isSameLayout(report, as: lastReport) {
            lastReport = report
            return pendingChip.queue(report, duration: animationDuration)
        }

        send(
            report,
            as: LayoutReport.event(isTransitioning: isTransitioning),
            duration: animationDuration,
            persist: !isTransitioning
        )
    }

    func willTransition(with coordinator: UIViewControllerTransitionCoordinator) {
        isTransitioning = true
        chipRetry.cancel()

        coordinator.animate(alongsideTransition: { _ in
            guard let report = self.currentReport() else { return }
            self.send(report, as: LayoutReport.rotateEvent)
        }, completion: { _ in
            self.isTransitioning = false
            guard let report = self.currentReport() else { return }
            self.send(report, as: LayoutReport.measureEvent, persist: true)

            if report[StatusChip.reportKey] == nil, StatusChipReader.isSupported { self.chipRetry.start() }
        })
    }

    private func retryChip() -> Bool {
        guard !isTransitioning, let report = currentReport() else { return false }

        guard report[StatusChip.reportKey] != nil else { return false }

        let event = LayoutReport.isSameLayout(report, as: lastReport) ? LayoutReport.chipEvent : LayoutReport.measureEvent
        send(report, as: event, persist: true)

        return true
    }

    private func send(_ report: [String: Any], as event: String, duration: TimeInterval = 0, persist: Bool = false) {
        if event != LayoutReport.chipEvent { pendingChip.cancel() }

        lastReport = report
        notifyListeners(event, data: LayoutReport.payload(for: report, as: event, duration: duration))

        guard hasListeners(LayoutReport.measureEvent) else { return }

        if persist { SavedLayout.save(report, to: defaults) }

        onPageReport?()
    }

    override public func addEventListener(_ eventName: String, listener: CAPPluginCall) {
        super.addEventListener(eventName, listener: listener)

        guard eventName == LayoutReport.measureEvent else { return }

        DispatchQueue.main.async {
            guard let report = self.currentReport() ?? self.lastReport else { return }
            self.send(report, as: LayoutReport.measureEvent, persist: !self.isTransitioning)
        }
    }
}
