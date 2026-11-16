import XCTest
import UIKit
import Capacitor
@testable import App

final class StatusChipTests: XCTestCase {
    private let island = LayoutFixtures.island

    func testPickIsNilForNoRegions() {
        XCTAssertNil(StatusChip.pick(from: []))
    }

    func testPickReturnsALoneRegion() {
        XCTAssertEqual(StatusChip.pick(from: [island]), island)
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

        XCTAssertEqual(Set(chip.keys), Set(LayoutFixtures.frameKeys))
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
        for key in LayoutFixtures.frameKeys {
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
        for key in LayoutFixtures.frameKeys {
            for bad in LayoutFixtures.nonFinite {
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
        let report = LayoutFixtures.report(chip: island)
        let timed = StatusChip.withDuration(report, 0.35)
        let chip = try XCTUnwrap(LayoutFixtures.chipDict(timed))

        XCTAssertEqual(chip["duration"] as? Double, 0.35)
        XCTAssertEqual(chip["x"] as? Double, 120)
    }

    func testWithDurationLeavesMeasurementKeysUntouched() {
        let report = LayoutFixtures.report(chip: island)
        let timed = StatusChip.withDuration(report, 0.35)

        XCTAssertEqual(timed["width"] as? Double, 390)
        XCTAssertEqual(LayoutFixtures.insetsDict(timed), LayoutFixtures.insetsDict(report))
    }

    func testWithDurationOfZeroNegativeOrNonFiniteReturnsTheReportUnchanged() {
        let report = LayoutFixtures.report(chip: island)

        for bad in [0, -0.3, .nan, .infinity] {
            let timed = StatusChip.withDuration(report, bad)

            XCTAssertNil(LayoutFixtures.chipDict(timed)?["duration"], "\(bad)")
            XCTAssertNotNil(LayoutReport.startScriptSource(for: timed), "\(bad)")
            assertSameReport(timed, report)
        }
    }

    func testWithDurationWithoutAChipReturnsTheReportUnchanged() {
        let report = LayoutFixtures.report()
        let timed = StatusChip.withDuration(report, 0.35)

        XCTAssertNil(timed[StatusChip.reportKey])
        assertSameReport(timed, report)
    }

    func testWithoutRemovesTheChipOnly() {
        let report = LayoutFixtures.report(chip: island)
        let bare = StatusChip.without(report)

        XCTAssertEqual(Set(bare.keys), ["width", "insets"])
    }

    func testMakeWithAChipEmitsTheShapeParseStatusChipAccepts() throws {
        let report = LayoutFixtures.report(chip: island)
        let chip = try XCTUnwrap(LayoutFixtures.chipDict(report))

        XCTAssertEqual(Set(report.keys), ["width", "insets", "status_chip"])
        XCTAssertTrue(chip.values.allSatisfy { ($0 as? Double)?.isFinite == true })
        XCTAssertGreaterThan(chip["width"] as? Double ?? 0, 0)
        XCTAssertGreaterThan(chip["height"] as? Double ?? 0, 0)
    }

    func testStartScriptSourceCarriesTheChip() throws {
        let report = LayoutFixtures.report(chip: island)
        let source = try XCTUnwrap(LayoutReport.startScriptSource(for: report))

        let prefix = "window.__LAYOUT_START__ = "
        let body = String(source.dropFirst(prefix.count).dropLast())
        let parsed = try XCTUnwrap(
            JSONSerialization.jsonObject(with: Data(body.utf8)) as? [String: Any]
        )

        XCTAssertTrue(source.hasPrefix(prefix))
        XCTAssertTrue(source.hasSuffix(";"))
        assertSameReport(parsed, report)
    }

    func testChipEventNameIsChip() {
        XCTAssertEqual(LayoutReport.chipEvent, "chip")
    }

    func testIsSameLayoutIsFalseWithoutALastReport() {
        let report = LayoutFixtures.report(chip: island)

        XCTAssertFalse(LayoutReport.isSameLayout(report, as: nil))
    }

    func testIsSameLayoutIgnoresAChipAppearingOrVanishing() {
        let bare = LayoutFixtures.report()
        let chipped = LayoutFixtures.report(chip: island)

        XCTAssertTrue(LayoutReport.isSameLayout(chipped, as: bare))
        XCTAssertTrue(LayoutReport.isSameLayout(bare, as: chipped))
    }

    func testIsSameLayoutIsFalseWhenWidthDiffers() {
        let last = LayoutFixtures.report(chip: island)
        let next = LayoutFixtures.report(width: 844, chip: island)

        XCTAssertFalse(LayoutReport.isSameLayout(next, as: last))
    }

    func testIsSameLayoutIsFalseWhenAnInsetDiffers() {
        let changed = UIEdgeInsets(top: 20, left: 3, bottom: 34, right: 5)
        let last = LayoutFixtures.report(chip: island)
        let next = LayoutFixtures.report(insets: changed, chip: island)

        XCTAssertFalse(LayoutReport.isSameLayout(next, as: last))
    }

    func testIsRepeatSeesAChipOnlyDifferenceThatIsSameLayoutIgnores() {
        let last = LayoutFixtures.report(chip: island)
        let next = LayoutFixtures.report(chip: island.offsetBy(dx: 10, dy: 0))

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
        XCTAssertTrue(LayoutReport.isSameLayout(next, as: last))
    }

    func testIsRepeatIsTrueForIdenticalReportsWithAChip() {
        let last = LayoutFixtures.report(chip: island)
        let next = LayoutFixtures.report(chip: island)

        XCTAssertTrue(LayoutReport.isRepeat(next, of: last))
    }

    func testIsRepeatIsFalseWhenAChipAppears() {
        let last = LayoutFixtures.report()
        let next = LayoutFixtures.report(chip: island)

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
    }
}
