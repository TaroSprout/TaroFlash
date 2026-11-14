import XCTest
import UIKit
import Capacitor
@testable import App

final class SavedLayoutTests: XCTestCase {
    private var suiteName = ""
    private var defaults: UserDefaults!

    private let valid: [String: Any] = [
        "width": 390.0,
        "insets": ["top": 47.0, "right": 5.0, "bottom": 34.0, "left": 3.0]
    ]

    override func setUp() {
        super.setUp()
        suiteName = "SavedLayoutTests.\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suiteName)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suiteName)
        defaults = nil
        super.tearDown()
    }

    private func report(width: Any? = 390.0, insets: Any? = ["top": 47.0, "right": 5.0, "bottom": 34.0, "left": 3.0]) -> [String: Any] {
        var record: [String: Any] = [:]
        if let width = width { record["width"] = width }
        if let insets = insets { record["insets"] = insets }
        return record
    }

    func testReportAcceptsValidReportAndRebuildsIt() throws {
        let rebuilt = try XCTUnwrap(SavedLayout.report(from: valid))

        XCTAssertTrue(NSDictionary(dictionary: rebuilt).isEqual(to: valid))
    }

    func testReportMapsEachInsetToItsOwnEdge() throws {
        let distinct: [String: Any] = [
            "width": 320.0,
            "insets": ["top": 11.0, "right": 22.0, "bottom": 33.0, "left": 44.0]
        ]

        let rebuilt = try XCTUnwrap(SavedLayout.report(from: distinct))
        let insets = try XCTUnwrap(rebuilt["insets"] as? [String: Double])

        XCTAssertEqual(insets["top"], 11)
        XCTAssertEqual(insets["right"], 22)
        XCTAssertEqual(insets["bottom"], 33)
        XCTAssertEqual(insets["left"], 44)
    }

    func testReportRejectsNilAndNonDictionary() {
        XCTAssertNil(SavedLayout.report(from: nil))
        XCTAssertNil(SavedLayout.report(from: "390"))
        XCTAssertNil(SavedLayout.report(from: [390.0]))
    }

    func testReportRejectsMissingWidth() {
        XCTAssertNil(SavedLayout.report(from: report(width: nil)))
    }

    func testReportRejectsNonNumericWidth() {
        XCTAssertNil(SavedLayout.report(from: report(width: "390")))
    }

    func testReportRejectsZeroAndNegativeWidth() {
        XCTAssertNil(SavedLayout.report(from: report(width: 0.0)))
        XCTAssertNil(SavedLayout.report(from: report(width: -10.0)))
    }

    func testReportRejectsNaNAndInfiniteWidth() {
        XCTAssertNil(SavedLayout.report(from: report(width: Double.nan)))
        XCTAssertNil(SavedLayout.report(from: report(width: Double.infinity)))
    }

    func testReportRejectsMissingInsets() {
        XCTAssertNil(SavedLayout.report(from: report(insets: nil)))
    }

    func testReportRejectsEachMissingInsetEdge() {
        for edge in ["top", "right", "bottom", "left"] {
            var insets: [String: Double] = ["top": 47, "right": 5, "bottom": 34, "left": 3]
            insets.removeValue(forKey: edge)

            XCTAssertNil(SavedLayout.report(from: report(insets: insets)), "missing \(edge)")
        }
    }

    func testReportRejectsNonNumericInsetEdge() {
        let insets: [String: Any] = ["top": "47", "right": 5.0, "bottom": 34.0, "left": 3.0]

        XCTAssertNil(SavedLayout.report(from: report(insets: insets)))
    }

    func testReportRejectsNaNAndInfiniteInsetEdge() {
        for bad in [Double.nan, Double.infinity, -Double.infinity] {
            let insets: [String: Double] = ["top": bad, "right": 5, "bottom": 34, "left": 3]

            XCTAssertNil(SavedLayout.report(from: report(insets: insets)))
        }
    }

    private let chip: [String: Any] = ["x": 120.0, "y": 11.0, "width": 126.0, "height": 37.0]

    func testReportWithoutAChipHasNoChipKey() throws {
        let rebuilt = try XCTUnwrap(SavedLayout.report(from: valid))

        XCTAssertNil(rebuilt[StatusChip.reportKey])
    }

    func testReportKeepsAValidChip() throws {
        var withChip = valid
        withChip[StatusChip.reportKey] = chip

        let rebuilt = try XCTUnwrap(SavedLayout.report(from: withChip))

        XCTAssertTrue(NSDictionary(dictionary: rebuilt).isEqual(to: withChip))
    }

    func testReportDropsAMalformedChipButKeepsTheMeasurement() throws {
        for bad: Any in ["chip", ["x": 1.0], ["x": 1.0, "y": 1.0, "width": 0.0, "height": 10.0],
                         ["x": Double.nan, "y": 1.0, "width": 10.0, "height": 10.0]] {
            var withChip = valid
            withChip[StatusChip.reportKey] = bad

            let rebuilt = try XCTUnwrap(SavedLayout.report(from: withChip))

            XCTAssertNil(rebuilt[StatusChip.reportKey])
            XCTAssertTrue(NSDictionary(dictionary: rebuilt).isEqual(to: valid))
        }
    }

    func testReportRejectsAnInvalidMeasurementEvenWithAValidChip() {
        var withChip = report(width: 0.0)
        withChip[StatusChip.reportKey] = chip

        XCTAssertNil(SavedLayout.report(from: withChip))
    }

    func testSaveThenLoadRoundTripsAChip() throws {
        var withChip = valid
        withChip[StatusChip.reportKey] = chip
        SavedLayout.save(withChip, to: defaults)

        let loaded = try XCTUnwrap(SavedLayout.load(from: defaults))

        XCTAssertTrue(NSDictionary(dictionary: loaded).isEqual(to: withChip))
    }

    func testLoadIsNilWhenNothingSaved() {
        XCTAssertNil(SavedLayout.load(from: defaults))
    }

    func testSaveThenLoadRoundTrips() throws {
        SavedLayout.save(valid, to: defaults)

        let loaded = try XCTUnwrap(SavedLayout.load(from: defaults))

        XCTAssertTrue(NSDictionary(dictionary: loaded).isEqual(to: valid))
    }

    func testSaveIgnoresInvalidReport() {
        SavedLayout.save(report(width: 0.0), to: defaults)
        SavedLayout.save(report(width: Double.nan), to: defaults)

        XCTAssertNil(defaults.object(forKey: SavedLayout.defaultsKey))
        XCTAssertNil(SavedLayout.load(from: defaults))
    }

    func testSaveIgnoringInvalidKeepsPreviousValidReport() throws {
        SavedLayout.save(valid, to: defaults)
        SavedLayout.save(report(width: -1.0), to: defaults)

        let loaded = try XCTUnwrap(SavedLayout.load(from: defaults))

        XCTAssertTrue(NSDictionary(dictionary: loaded).isEqual(to: valid))
    }

    func testLoadIgnoresCorruptStoredValue() {
        defaults.set("garbage", forKey: SavedLayout.defaultsKey)

        XCTAssertNil(SavedLayout.load(from: defaults))
    }
}
