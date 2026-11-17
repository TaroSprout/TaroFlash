import XCTest
import UIKit
import Capacitor
@testable import App

final class SavedLayoutTests: XCTestCase {
    private var suiteName = ""
    private var defaults: UserDefaults!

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

    private func assertRejected(
        width: Any? = 390.0,
        insets: Any? = LayoutFixtures.rawInsets,
        _ message: String = "",
        line: UInt = #line
    ) {
        XCTAssertNil(
            SavedLayout.report(from: LayoutFixtures.rawReport(width: width, insets: insets)),
            message,
            line: line
        )
    }

    func testReportAcceptsValidReportAndRebuildsIt() throws {
        let valid = LayoutFixtures.rawReport()

        assertSameReport(try XCTUnwrap(SavedLayout.report(from: valid)), valid)
    }

    func testReportMapsEachInsetToItsOwnEdge() throws {
        let distinct = LayoutFixtures.rawReport(
            width: 320.0,
            insets: ["top": 11.0, "right": 22.0, "bottom": 33.0, "left": 44.0]
        )

        let rebuilt = try XCTUnwrap(SavedLayout.report(from: distinct))

        XCTAssertEqual(LayoutFixtures.insetsDict(rebuilt), ["top": 11, "right": 22, "bottom": 33, "left": 44])
    }

    func testReportRejectsNilAndNonDictionary() {
        XCTAssertNil(SavedLayout.report(from: nil))
        XCTAssertNil(SavedLayout.report(from: "390"))
        XCTAssertNil(SavedLayout.report(from: [390.0]))
    }

    func testReportRejectsMissingWidth() {
        assertRejected(width: nil)
    }

    func testReportRejectsNonNumericWidth() {
        assertRejected(width: "390")
    }

    func testReportRejectsZeroAndNegativeWidth() {
        for bad in [0.0, -10.0] { assertRejected(width: bad, "\(bad)") }
    }

    func testReportRejectsNaNAndInfiniteWidth() {
        for bad in LayoutFixtures.nonFinite { assertRejected(width: bad, "\(bad)") }
    }

    func testReportRejectsMissingInsets() {
        assertRejected(insets: nil)
    }

    func testReportRejectsEachMissingInsetEdge() {
        for edge in LayoutFixtures.edges {
            var insets = LayoutFixtures.rawInsets
            insets.removeValue(forKey: edge)

            assertRejected(insets: insets, "missing \(edge)")
        }
    }

    func testReportRejectsNonNumericInsetEdge() {
        assertRejected(insets: LayoutFixtures.rawInsets.merging(["top": "47"]) { _, new in new })
    }

    func testReportRejectsNaNAndInfiniteInsetEdge() {
        for bad in LayoutFixtures.nonFinite {
            assertRejected(insets: LayoutFixtures.rawInsets.merging(["top": bad]) { _, new in new }, "\(bad)")
        }
    }

    func testSaveThenLoadRoundTrips() throws {
        let valid = LayoutFixtures.rawReport()
        SavedLayout.save(valid, to: defaults)

        assertSameReport(try XCTUnwrap(SavedLayout.load(from: defaults)), valid)
    }

    func testLoadIsNilWhenNothingSaved() {
        XCTAssertNil(SavedLayout.load(from: defaults))
    }

    func testSaveIgnoresInvalidReport() {
        SavedLayout.save(LayoutFixtures.rawReport(width: 0.0), to: defaults)
        SavedLayout.save(LayoutFixtures.rawReport(width: Double.nan), to: defaults)

        XCTAssertNil(defaults.object(forKey: SavedLayout.defaultsKey))
        XCTAssertNil(SavedLayout.load(from: defaults))
    }

    func testSaveIgnoringInvalidKeepsPreviousValidReport() throws {
        let valid = LayoutFixtures.rawReport()
        SavedLayout.save(valid, to: defaults)
        SavedLayout.save(LayoutFixtures.rawReport(width: -1.0), to: defaults)

        assertSameReport(try XCTUnwrap(SavedLayout.load(from: defaults)), valid)
    }

    func testLoadIgnoresCorruptStoredValue() {
        defaults.set("garbage", forKey: SavedLayout.defaultsKey)

        XCTAssertNil(SavedLayout.load(from: defaults))
    }
}
