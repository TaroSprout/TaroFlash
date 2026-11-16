import XCTest
import UIKit
import Capacitor
@testable import App

final class ChipOffsetTests: XCTestCase {
    private var suiteName = ""
    private var defaults: UserDefaults!

    override func setUp() {
        super.setUp()
        suiteName = "ChipOffsetTests.\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suiteName)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suiteName)
        defaults = nil
        super.tearDown()
    }

    func testLoadIsNilWhenNothingWasSaved() {
        XCTAssertNil(ChipOffset.load(from: defaults))
    }

    func testSaveThenLoadRoundTrips() throws {
        ChipOffset.save(47.83, to: defaults)

        let loaded = try XCTUnwrap(ChipOffset.load(from: defaults))

        XCTAssertEqual(loaded, 47.83, accuracy: 0.001)
    }

    func testALaterSaveReplacesTheEarlierOffset() throws {
        ChipOffset.save(47.83, to: defaults)
        ChipOffset.save(50, to: defaults)

        XCTAssertEqual(try XCTUnwrap(ChipOffset.load(from: defaults)), 50, accuracy: 0.001)
    }

    func testSaveIgnoresZeroNegativeAndNonFiniteOffsets() throws {
        ChipOffset.save(47.83, to: defaults)

        for bad in [CGFloat(0), -3, .nan, .infinity, -.infinity] {
            ChipOffset.save(bad, to: defaults)
        }

        XCTAssertEqual(try XCTUnwrap(ChipOffset.load(from: defaults)), 47.83, accuracy: 0.001)
    }

    func testLoadIgnoresACorruptStoredValue() {
        let corrupt: [Any] = ["wide", -4.0, 0.0, Double.nan, Double.infinity]

        for value in corrupt {
            defaults.set(value, forKey: ChipOffset.defaultsKey)

            XCTAssertNil(ChipOffset.load(from: defaults), "\(value)")
        }
    }
}
