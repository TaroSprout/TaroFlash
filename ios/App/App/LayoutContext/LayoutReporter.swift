import UIKit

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
