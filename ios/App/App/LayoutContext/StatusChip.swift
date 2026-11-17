import UIKit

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
