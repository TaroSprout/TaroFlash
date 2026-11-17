import UIKit

@MainActor
final class LayoutObserver: NSObject {
    typealias Cause = LayoutTracker.Cause
    typealias Revised = LayoutTracker.Revised
    typealias Change = LayoutTracker.Change

    weak var hostView: UIView?
    var onChange: ((Change) -> Void)?

    private var tracker: LayoutTracker
    private let source: OcclusionSource

    var latest: Revised? { return tracker.latest }
    var isTransitioning: Bool { return tracker.isTransitioning }

    init(
        source: OcclusionSource = SystemOcclusionSource(),
        store: LayoutStore = LayoutStore(),
        center: NotificationCenter = .default
    ) {
        self.source = source
        self.tracker = LayoutTracker(store: store)
        super.init()

        center.addObserver(
            self,
            selector: #selector(sceneDidActivate(_:)),
            name: UIScene.didActivateNotification,
            object: nil
        )
    }

    @discardableResult
    func adopt(_ snapshot: LayoutSnapshot) -> Revised? {
        return tracker.adopt(snapshot)
    }

    func layoutDidChange(animationDuration: TimeInterval) {
        guard let view = hostView else { return }
        guard view.window != nil else { return }

        let source = self.source
        let change = tracker.layoutPass(
            bounds: view.bounds,
            insets: view.safeAreaInsets,
            isActive: view.window?.windowScene?.activationState == .foregroundActive,
            animationDuration: animationDuration,
            regions: { source.regions(in: view) }
        )

        if let change { onChange?(change) }
    }

    func willTransition(with coordinator: UIViewControllerTransitionCoordinator) {
        if let change = tracker.transitionDidBegin() { onChange?(change) }

        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            self?.transitionDidEnd()
        }
    }

    private func transitionDidEnd() {
        tracker.transitionDidEnd()

        hostView?.setNeedsLayout()
    }

    @objc private func sceneDidActivate(_ notification: Notification) {
        guard let scene = notification.object as? UIScene else { return }
        guard let view = hostView else { return }
        guard view.window?.windowScene === scene else { return }

        view.setNeedsLayout()
    }
}
