import UIKit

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
