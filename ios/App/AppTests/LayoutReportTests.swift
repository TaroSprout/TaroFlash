import XCTest
import UIKit
import Capacitor
@testable import App

final class LayoutReportTests: XCTestCase {
    private let insets = LayoutFixtures.insets

    func testMakeProducesWidthAndInsetsKeysOnly() {
        let report = LayoutFixtures.report()

        XCTAssertEqual(Set(report.keys), ["width", "insets"])
        XCTAssertEqual(Set(LayoutFixtures.insetsDict(report)?.keys.map { $0 } ?? []), ["top", "right", "bottom", "left"])
    }

    func testMakeConvertsWidthToDouble() {
        let report = LayoutFixtures.report(width: 393.5)

        XCTAssertEqual(report["width"] as? Double, 393.5)
    }

    func testMakeMapsEachInsetToItsOwnKey() {
        let report = LayoutFixtures.report()

        XCTAssertEqual(LayoutFixtures.insetsDict(report), ["top": 47, "right": 5, "bottom": 34, "left": 3])
    }

    func testMakeMatchesShapeAcceptedByParseReport() throws {
        let report = LayoutFixtures.report()
        let width = try XCTUnwrap(report["width"] as? Double)
        let parsedInsets = try XCTUnwrap(LayoutFixtures.insetsDict(report))

        XCTAssertTrue(width.isFinite && width > 0)
        XCTAssertEqual(parsedInsets.count, 4)
        XCTAssertTrue(parsedInsets.values.allSatisfy { $0.isFinite })
    }

    func testStartScriptSourceWrapsReportJSON() throws {
        let report = LayoutFixtures.report(width: 390.25)
        let source = try XCTUnwrap(LayoutReport.startScriptSource(for: report))
        let prefix = "window.__LAYOUT_START__ = "

        XCTAssertTrue(source.hasPrefix(prefix))
        XCTAssertTrue(source.hasSuffix(";"))

        let body = String(source.dropFirst(prefix.count).dropLast())
        let parsed = try XCTUnwrap(
            JSONSerialization.jsonObject(with: Data(body.utf8)) as? [String: Any]
        )

        assertSameReport(parsed, report)
    }

    func testStartScriptSourceIsNilForNonSerialisableReport() {
        XCTAssertNil(LayoutReport.startScriptSource(for: ["width": Date()]))
    }

    func testStartScriptSourceIsNilForNonFiniteWidth() {
        for bad in [CGFloat.nan, .infinity, -.infinity] {
            XCTAssertNil(LayoutReport.startScriptSource(for: LayoutFixtures.report(width: bad)), "\(bad)")
        }
    }

    func testStartScriptSourceIsNilForNonFiniteInset() {
        let broken = [
            UIEdgeInsets(top: .nan, left: 3, bottom: 34, right: 5),
            UIEdgeInsets(top: 47, left: 3, bottom: .infinity, right: 5)
        ]

        for insets in broken {
            XCTAssertNil(LayoutReport.startScriptSource(for: LayoutFixtures.report(insets: insets)), "\(insets)")
        }
    }

    func testEventIsRotateWhileTransitioning() {
        XCTAssertEqual(LayoutReport.event(isTransitioning: true), "rotate")
    }

    func testEventIsMeasureWhenNotTransitioning() {
        XCTAssertEqual(LayoutReport.event(isTransitioning: false), "measure")
    }

    func testIsRepeatIsFalseWithoutALastReport() {
        let report = LayoutFixtures.report()

        XCTAssertFalse(LayoutReport.isRepeat(report, of: nil))
    }

    func testIsRepeatIsTrueForIdenticalReport() {
        XCTAssertTrue(LayoutReport.isRepeat(LayoutFixtures.report(), of: LayoutFixtures.report()))
    }

    func testIsRepeatIsFalseWhenWidthDiffers() {
        let last = LayoutFixtures.report()
        let next = LayoutFixtures.report(width: 844)

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
    }

    func testIsRepeatIsFalseWhenOneInsetDiffers() {
        let last = LayoutFixtures.report()
        let changed = UIEdgeInsets(top: 47, left: 3, bottom: 0, right: 5)
        let next = LayoutFixtures.report(insets: changed)

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
    }

    func testPayloadStripsTheChipOnRotate() {
        let report = LayoutFixtures.report(chip: LayoutFixtures.island)

        let payload = LayoutReport.payload(for: report, as: LayoutReport.rotateEvent, duration: 0.3)

        assertSameReport(payload, LayoutFixtures.report())
    }

    func testPayloadAddsAPositiveDurationToTheChipOnMeasure() {
        let report = LayoutFixtures.report(chip: LayoutFixtures.island)

        let payload = LayoutReport.payload(for: report, as: LayoutReport.measureEvent, duration: 0.3)

        XCTAssertEqual(LayoutFixtures.chipDict(payload)?[StatusChip.durationKey] as? Double, 0.3)
        XCTAssertEqual(LayoutFixtures.insetsDict(payload), LayoutFixtures.insetsDict(report))
    }

    func testPayloadAddsAPositiveDurationToTheChipOnChip() {
        let report = LayoutFixtures.report(chip: LayoutFixtures.island)

        let payload = LayoutReport.payload(for: report, as: LayoutReport.chipEvent, duration: 0.3)

        XCTAssertEqual(LayoutFixtures.chipDict(payload)?[StatusChip.durationKey] as? Double, 0.3)
    }

    func testPayloadLeavesTheReportUntouchedForAZeroDuration() {
        let report = LayoutFixtures.report(chip: LayoutFixtures.island)

        let payload = LayoutReport.payload(for: report, as: LayoutReport.measureEvent, duration: 0)

        assertSameReport(payload, report)
        XCTAssertNil(LayoutFixtures.chipDict(payload)?[StatusChip.durationKey])
    }

    func testPayloadLeavesAChiplessReportUntouchedOnMeasure() {
        let report = LayoutFixtures.report()

        let payload = LayoutReport.payload(for: report, as: LayoutReport.measureEvent, duration: 0.3)

        assertSameReport(payload, report)
    }
}
