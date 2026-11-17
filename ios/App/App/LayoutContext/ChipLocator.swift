import UIKit

enum ChipLocator {
    struct Location: Equatable {
        let chip: LayoutSnapshot.Chip
        let learnedOffset: CGFloat?
    }

    static let edgeTolerance: CGFloat = 2

    static func pick(from regions: [CGRect]) -> CGRect? {
        guard !regions.isEmpty else { return nil }

        let largest = regions.max { $0.width * $0.height < $1.width * $1.height }

        guard let chip = largest else { return nil }
        guard regions.allSatisfy(chip.contains) else { return nil }

        return chip
    }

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

    static func locate(in regions: [CGRect], bounds: CGRect, insets: UIEdgeInsets, offset: CGFloat?) -> Location? {
        guard let chip = pick(from: regions) else { return nil }
        guard isPlausible(chip, bounds: bounds, insets: insets) else { return nil }

        let isRightLane = insets.right > 0
        let camera = camera(in: chip, from: regions)
        let learned = camera.map { self.offset(of: $0, in: chip, isRightLane: isRightLane) }
        let axis = axisX(of: chip, camera: camera, offset: offset, isRightLane: isRightLane)

        let located = LayoutSnapshot.Chip(
            x: chip.minX,
            y: chip.minY,
            width: chip.width,
            height: chip.height,
            axisX: axis
        )

        guard located.isFinite else { return nil }

        return Location(chip: located, learnedOffset: learned)
    }
}
