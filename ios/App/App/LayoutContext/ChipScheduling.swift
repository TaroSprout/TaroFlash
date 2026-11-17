import UIKit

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
