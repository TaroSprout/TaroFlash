import XCTest
import UIKit
import Capacitor
@testable import App

typealias Report = [String: Any]

enum LayoutFixtures {
    static let insets = UIEdgeInsets(top: 47, left: 3, bottom: 34, right: 5)
    static let island = CGRect(x: 120, y: 11, width: 126, height: 37)
    static let edges = ["top", "right", "bottom", "left"]
    static let frameKeys = ["x", "y", "width", "height"]
    static let nonFinite = [Double.nan, Double.infinity, -Double.infinity]

    static let rawInsets: [String: Any] = ["top": 47.0, "right": 5.0, "bottom": 34.0, "left": 3.0]
    static let rawChip: [String: Any] = ["x": 120.0, "y": 11.0, "width": 126.0, "height": 37.0]

    static func rawReport(width: Any? = 390.0, insets: Any? = rawInsets, chip: Any? = nil) -> Report {
        var record: Report = [:]
        if let width = width { record["width"] = width }
        if let insets = insets { record["insets"] = insets }
        if let chip = chip { record[StatusChip.reportKey] = chip }
        return record
    }

    static func report(
        width: CGFloat = 390,
        insets: UIEdgeInsets = LayoutFixtures.insets,
        chip: CGRect? = nil
    ) -> Report {
        return LayoutReport.make(width: width, insets: insets, chip: chip)
    }

    static func chip(_ overrides: [String: Any] = [:]) -> [String: Any] {
        return StatusChip.make(frame: island).merging(overrides) { _, new in new }
    }

    static func insetsDict(_ report: Report) -> [String: Double]? {
        return report["insets"] as? [String: Double]
    }

    static func chipDict(_ report: Report) -> [String: Any]? {
        return report[StatusChip.reportKey] as? [String: Any]
    }
}

func assertSameReport(_ actual: Report, _ expected: Report, file: StaticString = #filePath, line: UInt = #line) {
    XCTAssertTrue(
        NSDictionary(dictionary: actual).isEqual(to: expected),
        "\(actual) != \(expected)",
        file: file,
        line: line
    )
}
