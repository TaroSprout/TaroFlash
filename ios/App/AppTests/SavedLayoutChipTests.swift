import XCTest
import UIKit
import Capacitor
@testable import App

final class SavedLayoutChipTests: XCTestCase {
    private var suiteName = ""
    private var defaults: UserDefaults!

    override func setUp() {
        super.setUp()
        suiteName = "SavedLayoutChipTests.\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suiteName)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suiteName)
        defaults = nil
        super.tearDown()
    }

    func testReportWithoutAChipHasNoChipKey() throws {
        let rebuilt = try XCTUnwrap(SavedLayout.report(from: LayoutFixtures.rawReport()))

        XCTAssertNil(rebuilt[StatusChip.reportKey])
    }

    func testReportKeepsAValidChip() throws {
        let withChip = LayoutFixtures.rawReport(chip: LayoutFixtures.rawChip)

        assertSameReport(try XCTUnwrap(SavedLayout.report(from: withChip)), withChip)
    }

    func testReportDropsAMalformedChipButKeepsTheMeasurement() throws {
        let malformed: [Any] = [
            "chip",
            ["x": 1.0],
            LayoutFixtures.rawChip.merging(["width": 0.0]) { _, new in new },
            LayoutFixtures.rawChip.merging(["x": Double.nan]) { _, new in new }
        ]

        for bad in malformed {
            let rebuilt = try XCTUnwrap(SavedLayout.report(from: LayoutFixtures.rawReport(chip: bad)))

            XCTAssertNil(rebuilt[StatusChip.reportKey])
            assertSameReport(rebuilt, LayoutFixtures.rawReport())
        }
    }

    func testReportRejectsAnInvalidMeasurementEvenWithAValidChip() {
        let invalid = LayoutFixtures.rawReport(width: 0.0, chip: LayoutFixtures.rawChip)

        XCTAssertNil(SavedLayout.report(from: invalid))
    }

    func testSaveThenLoadRoundTripsAChip() throws {
        let withChip = LayoutFixtures.rawReport(chip: LayoutFixtures.rawChip)
        SavedLayout.save(withChip, to: defaults)

        assertSameReport(try XCTUnwrap(SavedLayout.load(from: defaults)), withChip)
    }
}
