import XCTest
import UIKit
import Capacitor
@testable import App

final class StatusChipTests: XCTestCase {
    private let insets = UIEdgeInsets(top: 47, left: 3, bottom: 34, right: 5)
    private let island = CGRect(x: 120, y: 11, width: 126, height: 37)

    private func chipDict(_ report: [String: Any]) -> [String: Any]? {
        return report[StatusChip.reportKey] as? [String: Any]
    }

    func testPickIsNilForNoRegions() {
        XCTAssertNil(StatusChip.pick(from: []))
    }

    func testPickIsNilForASingleRegion() {
        XCTAssertNil(StatusChip.pick(from: [island]))
    }

    func testPickReturnsTheLargestRegionWhenItContainsTheRest() {
        let inner = CGRect(x: 130, y: 15, width: 20, height: 20)

        XCTAssertEqual(StatusChip.pick(from: [inner, island]), island)
        XCTAssertEqual(StatusChip.pick(from: [island, inner]), island)
    }

    func testPickIsNilWhenTheLargestRegionDoesNotContainTheOthers() {
        let apart = CGRect(x: 0, y: 0, width: 20, height: 20)

        XCTAssertNil(StatusChip.pick(from: [island, apart]))
    }

    func testPickAcceptsIdenticalRegions() {
        XCTAssertEqual(StatusChip.pick(from: [island, island]), island)
    }

    func testMakeProducesExactlyTheFourFrameKeysAsDoubles() {
        let chip = StatusChip.make(frame: island)

        XCTAssertEqual(Set(chip.keys), ["x", "y", "width", "height"])
        XCTAssertEqual(chip["x"] as? Double, 120)
        XCTAssertEqual(chip["y"] as? Double, 11)
        XCTAssertEqual(chip["width"] as? Double, 126)
        XCTAssertEqual(chip["height"] as? Double, 37)
    }

    func testFrameRoundTripsMake() {
        XCTAssertEqual(StatusChip.frame(from: StatusChip.make(frame: island)), island)
    }

    func testFrameIsNilForNilAndNonDictionary() {
        XCTAssertNil(StatusChip.frame(from: nil))
        XCTAssertNil(StatusChip.frame(from: "chip"))
        XCTAssertNil(StatusChip.frame(from: [1.0, 2.0, 3.0, 4.0]))
    }

    func testFrameIsNilForEachMissingKey() {
        for key in ["x", "y", "width", "height"] {
            var chip = StatusChip.make(frame: island)
            chip.removeValue(forKey: key)

            XCTAssertNil(StatusChip.frame(from: chip), "missing \(key)")
        }
    }

    func testFrameIsNilForNonNumericValue() {
        var chip = StatusChip.make(frame: island)
        chip["width"] = "126"

        XCTAssertNil(StatusChip.frame(from: chip))
    }

    func testFrameIsNilForNaNAndInfiniteValues() {
        for key in ["x", "y", "width", "height"] {
            for bad in [Double.nan, Double.infinity, -Double.infinity] {
                var chip = StatusChip.make(frame: island)
                chip[key] = bad

                XCTAssertNil(StatusChip.frame(from: chip), "\(key) = \(bad)")
            }
        }
    }

    func testFrameIsNilForZeroOrNegativeSize() {
        for key in ["width", "height"] {
            for bad in [0.0, -5.0] {
                var chip = StatusChip.make(frame: island)
                chip[key] = bad

                XCTAssertNil(StatusChip.frame(from: chip), "\(key) = \(bad)")
            }
        }
    }

    func testFrameAcceptsZeroAndNegativeOrigin() {
        var chip = StatusChip.make(frame: island)
        chip["x"] = 0.0
        chip["y"] = -4.0

        XCTAssertEqual(StatusChip.frame(from: chip), CGRect(x: 0, y: -4, width: 126, height: 37))
    }

    func testWithDurationAddsDurationToTheChip() throws {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)
        let timed = StatusChip.withDuration(report, 0.35)
        let chip = try XCTUnwrap(chipDict(timed))

        XCTAssertEqual(chip["duration"] as? Double, 0.35)
        XCTAssertEqual(chip["x"] as? Double, 120)
    }

    func testWithDurationLeavesMeasurementKeysUntouched() {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)
        let timed = StatusChip.withDuration(report, 0.35)

        XCTAssertEqual(timed["width"] as? Double, 390)
        XCTAssertTrue(NSDictionary(dictionary: timed["insets"] as! [String: Any])
            .isEqual(to: report["insets"] as! [String: Any]))
    }

    func testWithDurationOfZeroReturnsTheReportUnchanged() {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)

        XCTAssertTrue(NSDictionary(dictionary: StatusChip.withDuration(report, 0)).isEqual(to: report))
    }

    func testWithDurationOfNegativeReturnsTheReportUnchanged() {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)

        XCTAssertTrue(NSDictionary(dictionary: StatusChip.withDuration(report, -0.3)).isEqual(to: report))
    }

    func testWithDurationOfNaNReturnsTheReportUnchanged() {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)
        let timed = StatusChip.withDuration(report, .nan)

        XCTAssertNil(chipDict(timed)?["duration"])
        XCTAssertNotNil(LayoutReport.startScriptSource(for: timed))
        XCTAssertTrue(NSDictionary(dictionary: timed).isEqual(to: report))
    }

    func testWithDurationOfInfinityReturnsTheReportUnchanged() {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)
        let timed = StatusChip.withDuration(report, .infinity)

        XCTAssertNil(chipDict(timed)?["duration"])
        XCTAssertNotNil(LayoutReport.startScriptSource(for: timed))
        XCTAssertTrue(NSDictionary(dictionary: timed).isEqual(to: report))
    }

    func testWithDurationWithoutAChipReturnsTheReportUnchanged() {
        let report = LayoutReport.make(width: 390, insets: insets)
        let timed = StatusChip.withDuration(report, 0.35)

        XCTAssertNil(timed[StatusChip.reportKey])
        XCTAssertTrue(NSDictionary(dictionary: timed).isEqual(to: report))
    }

    func testWithoutRemovesTheChipOnly() {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)
        let bare = StatusChip.without(report)

        XCTAssertEqual(Set(bare.keys), ["width", "insets"])
    }

    func testMakeWithAChipEmitsTheShapeParseStatusChipAccepts() throws {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)
        let chip = try XCTUnwrap(chipDict(report))

        XCTAssertEqual(Set(report.keys), ["width", "insets", "status_chip"])
        XCTAssertTrue(chip.values.allSatisfy { ($0 as? Double)?.isFinite == true })
        XCTAssertGreaterThan(chip["width"] as? Double ?? 0, 0)
        XCTAssertGreaterThan(chip["height"] as? Double ?? 0, 0)
    }

    func testStartScriptSourceCarriesTheChip() throws {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)
        let source = try XCTUnwrap(LayoutReport.startScriptSource(for: report))

        XCTAssertTrue(source.contains("\"status_chip\""))
    }

    func testChipEventNameIsChip() {
        XCTAssertEqual(LayoutReport.chipEvent, "chip")
    }

    func testIsSameLayoutIsFalseWithoutALastReport() {
        let report = LayoutReport.make(width: 390, insets: insets, chip: island)

        XCTAssertFalse(LayoutReport.isSameLayout(report, as: nil))
    }

    func testIsSameLayoutIgnoresAChipOnlyDifference() {
        let last = LayoutReport.make(width: 390, insets: insets, chip: island)
        let next = LayoutReport.make(width: 390, insets: insets, chip: island.offsetBy(dx: 10, dy: 0))

        XCTAssertTrue(LayoutReport.isSameLayout(next, as: last))
    }

    func testIsSameLayoutIgnoresAChipAppearingOrVanishing() {
        let bare = LayoutReport.make(width: 390, insets: insets)
        let chipped = LayoutReport.make(width: 390, insets: insets, chip: island)

        XCTAssertTrue(LayoutReport.isSameLayout(chipped, as: bare))
        XCTAssertTrue(LayoutReport.isSameLayout(bare, as: chipped))
    }

    func testIsSameLayoutIsFalseWhenWidthDiffers() {
        let last = LayoutReport.make(width: 390, insets: insets, chip: island)
        let next = LayoutReport.make(width: 844, insets: insets, chip: island)

        XCTAssertFalse(LayoutReport.isSameLayout(next, as: last))
    }

    func testIsSameLayoutIsFalseWhenAnInsetDiffers() {
        let changed = UIEdgeInsets(top: 20, left: 3, bottom: 34, right: 5)
        let last = LayoutReport.make(width: 390, insets: insets, chip: island)
        let next = LayoutReport.make(width: 390, insets: changed, chip: island)

        XCTAssertFalse(LayoutReport.isSameLayout(next, as: last))
    }

    func testIsRepeatSeesAChipOnlyDifferenceThatIsSameLayoutIgnores() {
        let last = LayoutReport.make(width: 390, insets: insets, chip: island)
        let next = LayoutReport.make(width: 390, insets: insets, chip: island.offsetBy(dx: 10, dy: 0))

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
        XCTAssertTrue(LayoutReport.isSameLayout(next, as: last))
    }

    func testIsRepeatIsTrueForIdenticalReportsWithAChip() {
        let last = LayoutReport.make(width: 390, insets: insets, chip: island)
        let next = LayoutReport.make(width: 390, insets: insets, chip: island)

        XCTAssertTrue(LayoutReport.isRepeat(next, of: last))
    }

    func testIsRepeatIsFalseWhenAChipAppears() {
        let last = LayoutReport.make(width: 390, insets: insets)
        let next = LayoutReport.make(width: 390, insets: insets, chip: island)

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
    }
}
