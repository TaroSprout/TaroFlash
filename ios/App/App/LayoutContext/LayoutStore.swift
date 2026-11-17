import Foundation
import CoreGraphics

struct LayoutStore {
    static let snapshotKey = "LayoutContext.snapshot"
    static let offsetKey = "LayoutContext.chipOffset"

    let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    func load() -> LayoutSnapshot? {
        guard let data = defaults.data(forKey: Self.snapshotKey),
              let snapshot = try? JSONDecoder().decode(LayoutSnapshot.self, from: data),
              Self.isUsable(snapshot) else { return nil }

        return snapshot
    }

    func save(_ snapshot: LayoutSnapshot) {
        var snapshot = snapshot
        if snapshot.statusChip?.isFinite == false { snapshot.statusChip = nil }

        guard Self.isUsable(snapshot), let data = try? JSONEncoder().encode(snapshot) else { return }

        defaults.set(data, forKey: Self.snapshotKey)
    }

    func loadOffset() -> CGFloat? {
        guard let value = defaults.object(forKey: Self.offsetKey) as? Double, value.isFinite, value > 0 else { return nil }

        return CGFloat(value)
    }

    func saveOffset(_ offset: CGFloat) {
        guard offset.isFinite, offset > 0 else { return }

        defaults.set(Double(offset), forKey: Self.offsetKey)
    }

    private static func isUsable(_ snapshot: LayoutSnapshot) -> Bool {
        let insets = snapshot.insets
        let edges = [insets.top, insets.right, insets.bottom, insets.left]

        return snapshot.width.isFinite && snapshot.width > 0
            && snapshot.viewportHeight.isFinite && snapshot.viewportHeight > 0
            && edges.allSatisfy { $0.isFinite }
            && snapshot.statusChip?.isFinite != false
    }
}
