import XCTest
import UIKit
import Capacitor
@testable import App

final class LayoutReportTests: XCTestCase {
    private let insets = UIEdgeInsets(top: 47, left: 3, bottom: 34, right: 5)

    private func insetsDict(_ report: [String: Any]) -> [String: Double]? {
        return report["insets"] as? [String: Double]
    }

    func testMakeProducesWidthAndInsetsKeysOnly() {
        let report = LayoutReport.make(width: 390, insets: insets)

        XCTAssertEqual(Set(report.keys), ["width", "insets"])
        XCTAssertEqual(Set(insetsDict(report)?.keys.map { $0 } ?? []), ["top", "right", "bottom", "left"])
    }

    func testMakeConvertsWidthToDouble() {
        let report = LayoutReport.make(width: 393.5, insets: insets)

        XCTAssertEqual(report["width"] as? Double, 393.5)
    }

    func testMakeMapsEachInsetToItsOwnKey() {
        let report = LayoutReport.make(width: 390, insets: insets)

        XCTAssertEqual(insetsDict(report), ["top": 47, "right": 5, "bottom": 34, "left": 3])
    }

    func testMakeMatchesShapeAcceptedByParseReport() throws {
        let report = LayoutReport.make(width: 390, insets: insets)
        let width = try XCTUnwrap(report["width"] as? Double)
        let parsedInsets = try XCTUnwrap(insetsDict(report))

        XCTAssertTrue(width.isFinite && width > 0)
        XCTAssertEqual(parsedInsets.count, 4)
        XCTAssertTrue(parsedInsets.values.allSatisfy { $0.isFinite })
    }

    func testStartScriptSourceWrapsReportJSON() throws {
        let report = LayoutReport.make(width: 390.25, insets: insets)
        let source = try XCTUnwrap(LayoutReport.startScriptSource(for: report))
        let prefix = "window.__LAYOUT_START__ = "

        XCTAssertTrue(source.hasPrefix(prefix))
        XCTAssertTrue(source.hasSuffix(";"))

        let body = String(source.dropFirst(prefix.count).dropLast())
        let parsed = try XCTUnwrap(
            JSONSerialization.jsonObject(with: Data(body.utf8)) as? [String: Any]
        )

        XCTAssertTrue(NSDictionary(dictionary: parsed).isEqual(to: report))
    }

    func testStartScriptSourceIsNilForNonSerialisableReport() {
        XCTAssertNil(LayoutReport.startScriptSource(for: ["width": Date()]))
    }

    func testStartScriptSourceIsNilForNaNWidth() {
        let report = LayoutReport.make(width: .nan, insets: insets)

        XCTAssertNil(LayoutReport.startScriptSource(for: report))
    }

    func testStartScriptSourceIsNilForInfiniteWidth() {
        let report = LayoutReport.make(width: .infinity, insets: insets)

        XCTAssertNil(LayoutReport.startScriptSource(for: report))
    }

    func testStartScriptSourceIsNilForNegativeInfiniteWidth() {
        let report = LayoutReport.make(width: -.infinity, insets: insets)

        XCTAssertNil(LayoutReport.startScriptSource(for: report))
    }

    func testStartScriptSourceIsNilForNaNInset() {
        let broken = UIEdgeInsets(top: .nan, left: 3, bottom: 34, right: 5)
        let report = LayoutReport.make(width: 390, insets: broken)

        XCTAssertNil(LayoutReport.startScriptSource(for: report))
    }

    func testStartScriptSourceIsNilForInfiniteInset() {
        let broken = UIEdgeInsets(top: 47, left: 3, bottom: .infinity, right: 5)
        let report = LayoutReport.make(width: 390, insets: broken)

        XCTAssertNil(LayoutReport.startScriptSource(for: report))
    }

    func testEventIsRotateWhileTransitioning() {
        XCTAssertEqual(LayoutReport.event(isTransitioning: true), "rotate")
    }

    func testEventIsMeasureWhenNotTransitioning() {
        XCTAssertEqual(LayoutReport.event(isTransitioning: false), "measure")
    }

    func testIsRepeatIsFalseWithoutALastReport() {
        let report = LayoutReport.make(width: 390, insets: insets)

        XCTAssertFalse(LayoutReport.isRepeat(report, of: nil))
    }

    func testIsRepeatIsTrueForIdenticalReport() {
        let report = LayoutReport.make(width: 390, insets: insets)
        let same = LayoutReport.make(width: 390, insets: insets)

        XCTAssertTrue(LayoutReport.isRepeat(report, of: same))
    }

    func testIsRepeatIsFalseWhenWidthDiffers() {
        let last = LayoutReport.make(width: 390, insets: insets)
        let next = LayoutReport.make(width: 844, insets: insets)

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
    }

    func testIsRepeatIsFalseWhenOneInsetDiffers() {
        let last = LayoutReport.make(width: 390, insets: insets)
        let changed = UIEdgeInsets(top: 47, left: 3, bottom: 0, right: 5)
        let next = LayoutReport.make(width: 390, insets: changed)

        XCTAssertFalse(LayoutReport.isRepeat(next, of: last))
    }
}
