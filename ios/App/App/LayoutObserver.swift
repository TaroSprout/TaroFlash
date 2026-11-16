import UIKit

@MainActor
final class LayoutObserver: NSObject {
    enum Cause: String {
        case rotation
        case layout
    }

    struct Revised: Equatable {
        let revision: Int
        let snapshot: LayoutSnapshot
    }

    struct Change: Equatable {
        let revision: Int
        let snapshot: LayoutSnapshot
        let cause: Cause
        let duration: TimeInterval
    }

    private struct Reading {
        let snapshot: LayoutSnapshot
        let learnedOffset: CGFloat?
    }

    weak var hostView: UIView?
    var onChange: ((Change) -> Void)?

    private(set) var latest: Revised?
    private var activeTransitions = 0

    private let source: OcclusionSource
    private let store: LayoutStore

    var isTransitioning: Bool { return activeTransitions > 0 }

    init(
        source: OcclusionSource = SystemOcclusionSource(),
        store: LayoutStore = LayoutStore(),
        center: NotificationCenter = .default
    ) {
        self.source = source
        self.store = store
        super.init()

        center.addObserver(self, selector: #selector(sceneDidActivate(_:)), name: UIScene.didActivateNotification, object: nil)
    }

    @discardableResult
    func adopt(_ snapshot: LayoutSnapshot) -> Revised? {
        return record(snapshot) ?? latest
    }

    func layoutDidChange(animationDuration: TimeInterval) {
        guard let view = hostView, let reading = read(in: view) else { return }

        if let offset = reading.learnedOffset { store.saveOffset(offset) }

        guard let revised = record(reading.snapshot) else { return }

        let duration = animationDuration.isFinite && animationDuration > 0 ? animationDuration : 0
        let cause: Cause = isTransitioning ? .rotation : .layout

        onChange?(Change(revision: revised.revision, snapshot: revised.snapshot, cause: cause, duration: duration))
    }

    func willTransition(with coordinator: UIViewControllerTransitionCoordinator) {
        activeTransitions += 1

        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            self?.transitionDidEnd()
        }
    }

    private func transitionDidEnd() {
        activeTransitions = max(0, activeTransitions - 1)

        hostView?.setNeedsLayout()
    }

    @objc private func sceneDidActivate(_ notification: Notification) {
        guard let scene = notification.object as? UIScene,
              let view = hostView, view.window?.windowScene === scene else { return }

        view.setNeedsLayout()
    }

    private func read(in view: UIView) -> Reading? {
        guard view.window != nil, view.bounds.width > 0, view.bounds.height > 0 else { return nil }

        let insets = view.safeAreaInsets
        let location = locateChip(in: view)

        let snapshot = LayoutSnapshot(
            width: view.bounds.width,
            viewportHeight: view.bounds.height,
            insets: LayoutSnapshot.Insets(top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left),
            statusChip: location?.chip
        )

        return Reading(snapshot: snapshot, learnedOffset: location?.learnedOffset)
    }

    private func locateChip(in view: UIView) -> ChipLocator.Location? {
        guard !isTransitioning, view.window?.windowScene?.activationState == .foregroundActive else { return nil }

        return ChipLocator.locate(
            in: source.regions(in: view),
            bounds: view.bounds,
            insets: view.safeAreaInsets,
            offset: store.loadOffset()
        )
    }

    private func record(_ snapshot: LayoutSnapshot) -> Revised? {
        guard snapshot != latest?.snapshot else { return nil }

        let revised = Revised(revision: (latest?.revision ?? 0) + 1, snapshot: snapshot)
        latest = revised
        store.save(snapshot)

        return revised
    }
}
