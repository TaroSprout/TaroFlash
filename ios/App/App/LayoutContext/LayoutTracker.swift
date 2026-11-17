import UIKit

struct LayoutTracker {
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

    private(set) var latest: Revised?
    private(set) var activeTransitions = 0

    let store: LayoutStore

    var isTransitioning: Bool { return activeTransitions > 0 }

    init(store: LayoutStore) {
        self.store = store
    }

    @discardableResult
    mutating func adopt(_ snapshot: LayoutSnapshot) -> Revised? {
        return record(snapshot) ?? latest
    }

    mutating func layoutPass(
        bounds: CGRect,
        insets: UIEdgeInsets,
        isActive: Bool,
        animationDuration: TimeInterval,
        regions: () -> [CGRect]
    ) -> Change? {
        guard bounds.width > 0, bounds.height > 0 else { return nil }
        guard
            bounds.width.isFinite, bounds.height.isFinite,
            insets.top.isFinite, insets.right.isFinite, insets.bottom.isFinite, insets.left.isFinite
        else { return nil }

        let location = locateChip(bounds: bounds, insets: insets, isActive: isActive, regions: regions)

        if let offset = location?.learnedOffset { store.saveOffset(offset) }

        let snapshot = LayoutSnapshot(
            width: bounds.width,
            viewportHeight: bounds.height,
            insets: LayoutSnapshot.Insets(
                top: insets.top,
                right: insets.right,
                bottom: insets.bottom,
                left: insets.left
            ),
            statusChip: location?.chip
        )

        guard let revised = record(snapshot) else { return nil }

        let duration = animationDuration.isFinite && animationDuration > 0 ? animationDuration : 0
        let cause: Cause = isTransitioning ? .rotation : .layout

        return Change(revision: revised.revision, snapshot: revised.snapshot, cause: cause, duration: duration)
    }

    mutating func transitionDidBegin() -> Change? {
        activeTransitions += 1

        guard var snapshot = latest?.snapshot else { return nil }
        guard snapshot.statusChip != nil else { return nil }

        snapshot.statusChip = nil

        guard let revised = record(snapshot) else { return nil }

        return Change(revision: revised.revision, snapshot: revised.snapshot, cause: .rotation, duration: 0)
    }

    mutating func transitionDidEnd() {
        activeTransitions = max(0, activeTransitions - 1)
    }

    private func locateChip(
        bounds: CGRect,
        insets: UIEdgeInsets,
        isActive: Bool,
        regions: () -> [CGRect]
    ) -> ChipLocator.Location? {
        guard !isTransitioning, isActive else { return nil }

        return ChipLocator.locate(in: regions(), bounds: bounds, insets: insets, offset: store.loadOffset())
    }

    private mutating func record(_ snapshot: LayoutSnapshot) -> Revised? {
        guard snapshot != latest?.snapshot else { return nil }

        let revised = Revised(revision: (latest?.revision ?? 0) + 1, snapshot: snapshot)
        latest = revised
        store.save(snapshot)

        return revised
    }
}
