import UIKit
import WebKit
import Capacitor

enum StatusChip {
    static let reportKey = "status_chip"
    static let durationKey = "duration"
    static let axisKey = "axis_x"

    static func pick(from regions: [CGRect]) -> CGRect? {
        guard !regions.isEmpty else { return nil }

        let largest = regions.max { $0.width * $0.height < $1.width * $1.height }

        guard let chip = largest else { return nil }
        guard regions.allSatisfy(chip.contains) else { return nil }

        return chip
    }

    static let edgeTolerance: CGFloat = 2

    static func lane(in bounds: CGRect, insets: UIEdgeInsets) -> CGRect {
        return insets.right > 0
            ? CGRect(x: bounds.width - insets.right, y: 0, width: insets.right, height: bounds.height)
            : CGRect(x: 0, y: 0, width: insets.left, height: bounds.height)
    }

    static func isPlausible(_ chip: CGRect, bounds: CGRect, insets: UIEdgeInsets) -> Bool {
        let lane = lane(in: bounds, insets: insets)
        let slack = edgeTolerance

        return lane.width > 0
            && chip.minX >= lane.minX - slack && chip.maxX <= lane.maxX + slack
            && chip.minY >= bounds.minY - slack && chip.maxY <= bounds.maxY + slack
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
        ChipRecord.make(frame: frame, axisX: axisX)
    }

    static func axisX(from value: Any?) -> CGFloat? { ChipRecord.axisX(from: value) }

    static func frame(from value: Any?) -> CGRect? { ChipRecord.frame(from: value) }

    static func withDuration(_ report: [String: Any], _ duration: TimeInterval) -> [String: Any] {
        ChipRecord.withDuration(report, duration)
    }

    static func without(_ report: [String: Any]) -> [String: Any] { ChipRecord.without(report) }
}

enum ChipRecord {
    private static let frameKeys = ["x", "y", "width", "height"]

    static func make(frame: CGRect, axisX: CGFloat? = nil) -> [String: Any] {
        var chip: [String: Any] = [
            "x": Double(frame.origin.x),
            "y": Double(frame.origin.y),
            "width": Double(frame.width),
            "height": Double(frame.height)
        ]

        if let axisX = axisX {
            if axisX.isFinite { chip[StatusChip.axisKey] = Double(axisX) }
        }

        return chip
    }

    static func axisX(from value: Any?) -> CGFloat? {
        guard let record = value as? [String: Any] else { return nil }
        guard let axis = record[StatusChip.axisKey] as? Double else { return nil }
        guard axis.isFinite else { return nil }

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
        guard duration > 0, duration.isFinite else { return report }
        guard var chip = report[StatusChip.reportKey] as? [String: Any] else { return report }

        var timed = report
        chip[StatusChip.durationKey] = Double(duration)
        timed[StatusChip.reportKey] = chip

        return timed
    }

    static func without(_ report: [String: Any]) -> [String: Any] {
        var bare = report
        bare.removeValue(forKey: StatusChip.reportKey)

        return bare
    }
}

enum ChipOffset {
    static let defaultsKey = "LayoutContext.chipOffset"

    static func load(from defaults: UserDefaults) -> CGFloat? {
        guard let value = defaults.object(forKey: defaultsKey) as? Double else { return nil }
        guard value.isFinite, value > 0 else { return nil }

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

        if let height = viewportHeight {
            if height.isFinite, height > 0 { report[viewportHeightKey] = Double(height) }
        }

        return report
    }

    static func startScriptSource(for report: [String: Any]) -> String? {
        guard JSONSerialization.isValidJSONObject(report) else { return nil }
        guard let data = try? JSONSerialization.data(withJSONObject: report),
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
        guard let record = value as? [String: Any] else { return nil }
        guard let width = record["width"] as? Double else { return nil }
        guard width.isFinite, width > 0 else { return nil }
        guard let insets = record["insets"] as? [String: Any] else { return nil }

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

        guard let reading = lastReading else {
            lastReading = nil
            return nil
        }
        guard StatusChip.isPlausible(reading.frame, bounds: view.bounds, insets: view.safeAreaInsets) else {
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

        lastReading = reading(from: regions, in: view)
        #endif
    }

    private func reading(from regions: [CGRect], in view: UIView) -> ChipReading? {
        guard let chip = StatusChip.pick(from: regions) else { return nil }

        let insets = view.safeAreaInsets
        let isRightLane = insets.right > 0
        let camera = StatusChip.camera(in: chip, from: regions)

        if StatusChip.isPlausible(chip, bounds: view.bounds, insets: insets) {
            if let camera = camera {
                ChipOffset.save(StatusChip.offset(of: camera, in: chip, isRightLane: isRightLane), to: defaults)
            }
        }

        let axis = StatusChip.axisX(
            of: chip,
            camera: camera,
            offset: ChipOffset.load(from: defaults),
            isRightLane: isRightLane
        )

        return ChipReading(frame: chip, axisX: axis)
    }
}

protocol FrameSource: AnyObject {
    func start()
    func stop()
}

final class FrameTicker: NSObject, FrameSource {
    private let onTick: () -> Bool
    private var frameLink: CADisplayLink?

    var isRunning: Bool { return frameLink != nil }

    init(whileAlive onTick: @escaping () -> Bool) {
        self.onTick = onTick
    }

    convenience init(onTick: @escaping () -> Void) {
        self.init(whileAlive: {
            onTick()
            return true
        })
    }

    func start() {
        guard frameLink == nil else { return }

        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        frameLink = link
    }

    @objc private func tick() {
        if !onTick() { stop() }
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
    private var ticker: FrameTicker?

    init(onFlush: @escaping ([String: Any], TimeInterval) -> Void) {
        self.onFlush = onFlush
    }

    deinit {
        ticker?.stop()
    }

    func queue(_ report: [String: Any], duration: TimeInterval) {
        self.report = report
        self.duration = duration

        let ticker = self.ticker ?? FrameTicker(whileAlive: { [weak self] in
            guard let self = self else { return false }
            self.flush()
            return true
        })
        self.ticker = ticker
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
        ticker?.stop()
        report = nil
        duration = 0
    }
}

final class ChipRetry {
    typealias MakeSource = (@escaping () -> Void) -> FrameSource

    private static let defaultTimeout: CFTimeInterval = 1.5

    private let attempt: () -> Bool
    private let now: () -> CFTimeInterval
    private let timeout: CFTimeInterval
    private var deadline: CFTimeInterval = 0
    private let makeSource: MakeSource
    private var source: FrameSource?

    init(
        timeout: CFTimeInterval = ChipRetry.defaultTimeout,
        now: @escaping () -> CFTimeInterval = CACurrentMediaTime,
        makeSource: @escaping MakeSource = { FrameTicker(onTick: $0) },
        attempt: @escaping () -> Bool
    ) {
        self.attempt = attempt
        self.now = now
        self.timeout = timeout
        self.makeSource = makeSource
    }

    deinit {
        source?.stop()
    }

    func start() {
        deadline = now() + timeout

        let source = self.source ?? makeSource { [weak self] in self?.step() }
        self.source = source
        source.start()
    }

    private func step() {
        if attempt() || now() >= deadline { cancel() }
    }

    func cancel() {
        source?.stop()
    }
}

final class ReportSender {
    private(set) var last: [String: Any]?
    var onPageReport: (() -> Void)?

    private let defaults: UserDefaults
    private let emit: (String, [String: Any]) -> Void
    private let hasListeners: () -> Bool
    private lazy var pendingChip = PendingChipReport { [weak self] report, duration in
        self?.send(report, as: LayoutReport.chipEvent, duration: duration, persist: true)
    }

    init(defaults: UserDefaults, hasListeners: @escaping () -> Bool, emit: @escaping (String, [String: Any]) -> Void) {
        self.defaults = defaults
        self.hasListeners = hasListeners
        self.emit = emit
    }

    func queueChip(_ report: [String: Any], duration: TimeInterval) {
        last = report
        pendingChip.queue(report, duration: duration)
    }

    func send(_ report: [String: Any], as event: String, duration: TimeInterval = 0, persist: Bool = false) {
        if event != LayoutReport.chipEvent { pendingChip.cancel() }

        last = report
        emit(event, LayoutReport.payload(for: report, as: event, duration: duration))

        guard hasListeners() else { return }

        if persist { SavedLayout.save(report, to: defaults) }

        onPageReport?()
    }
}

final class LayoutReporter {
    weak var hostView: UIView?
    private(set) var isTransitioning = false

    private let sender: ReportSender
    private let chipReader = StatusChipReader()
    private lazy var chipRetry = ChipRetry { [weak self] in self?.retryChip() ?? true }

    init(sender: ReportSender) {
        self.sender = sender
    }

    func currentReport() -> [String: Any]? {
        guard let view = hostView else { return nil }
        guard view.window != nil, view.bounds.width > 0 else { return nil }

        let chip = chipReader.current(in: view, isTransitioning: isTransitioning)

        return LayoutReport.make(
            width: view.bounds.width,
            insets: view.safeAreaInsets,
            chip: chip?.frame,
            axisX: chip?.axisX,
            viewportHeight: view.bounds.height
        )
    }

    func layoutDidChange(animationDuration: TimeInterval) {
        guard let report = currentReport() else { return }

        if LayoutReport.isRepeat(report, of: sender.last) { return }

        if !isTransitioning, LayoutReport.isSameLayout(report, as: sender.last) {
            return sender.queueChip(report, duration: animationDuration)
        }

        sender.send(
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
            self.sender.send(report, as: LayoutReport.rotateEvent)
        }, completion: { _ in
            self.isTransitioning = false
            guard let report = self.currentReport() else { return }
            self.sender.send(report, as: LayoutReport.measureEvent, persist: true)

            if report[StatusChip.reportKey] == nil, StatusChipReader.isSupported { self.chipRetry.start() }
        })
    }

    private func retryChip() -> Bool {
        guard !isTransitioning else { return false }
        guard let report = currentReport() else { return false }
        guard report[StatusChip.reportKey] != nil else { return false }

        let isSame = LayoutReport.isSameLayout(report, as: sender.last)
        sender.send(report, as: isSame ? LayoutReport.chipEvent : LayoutReport.measureEvent, persist: true)

        return true
    }
}

final class StartScript {
    private var script: WKUserScript?

    func install(_ report: [String: Any]?, into controller: WKUserContentController) {
        let others = controller.userScripts.filter { $0 !== script }
        controller.removeAllUserScripts()
        others.forEach { controller.addUserScript($0) }
        script = nil

        guard let report = report, let source = LayoutReport.startScriptSource(for: report) else { return }

        let installed = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        controller.addUserScript(installed)
        script = installed
    }
}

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
