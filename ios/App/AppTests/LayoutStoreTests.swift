import XCTest
import UIKit
import Capacitor
@testable import App

final class LayoutStoreTests: XCTestCase {
    private let suite = "LayoutStoreTests"
    private var defaults: UserDefaults!
    private var store: LayoutStore!

    override func setUp() {
        super.setUp()
        UserDefaults().removePersistentDomain(forName: suite)
        defaults = UserDefaults(suiteName: suite)
        store = LayoutStore(defaults: defaults)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suite)
        defaults = nil
        store = nil
        super.tearDown()
    }

    private func snapshot(
        width: CGFloat = 390,
        height: CGFloat = 844,
        insets: LayoutSnapshot.Insets = LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3),
        chip: LayoutSnapshot.Chip? = nil
    ) -> LayoutSnapshot {
        return LayoutSnapshot(width: width, viewportHeight: height, insets: insets, statusChip: chip)
    }

    func testLoadIsNilWhenNothingWasSaved() {
        XCTAssertNil(store.load())
    }

    func testSaveThenLoadRoundTripsASnapshot() {
        let saved = snapshot()

        store.save(saved)

        XCTAssertEqual(store.load(), saved)
    }

    func testSaveThenLoadRoundTripsAChipAndItsAxis() {
        let saved = snapshot(chip: LayoutSnapshot.Chip(x: 867, y: 0, width: 84, height: 84, axisX: 909.25))

        store.save(saved)

        XCTAssertEqual(store.load(), saved)
    }

    func testALaterSaveReplacesTheEarlierSnapshot() {
        store.save(snapshot(width: 390))
        store.save(snapshot(width: 430))

        XCTAssertEqual(store.load()?.width, 430)
    }

    func testTheSnapshotIsStoredUnderItsKey() {
        store.save(snapshot(chip: LayoutSnapshot.Chip(x: 1, y: 2, width: 3, height: 4, axisX: 5)))

        XCTAssertEqual(LayoutStore.snapshotKey, "LayoutContext.snapshot")
        XCTAssertNotNil(defaults.data(forKey: "LayoutContext.snapshot"))
    }

    func testLoadReadsASnakeCaseJSONStoredUnderTheKey() {
        let json = #"{"width":390,"viewport_height":844,"insets":{"top":1,"right":2,"bottom":3,"left":4}}"#
        defaults.set(Data(json.utf8), forKey: "LayoutContext.snapshot")

        XCTAssertEqual(store.load()?.viewportHeight, 844)
    }

    func testSaveRejectsAZeroOrNegativeWidth() {
        store.save(snapshot(width: 0))
        XCTAssertNil(defaults.data(forKey: LayoutStore.snapshotKey))

        store.save(snapshot(width: -390))
        XCTAssertNil(defaults.data(forKey: LayoutStore.snapshotKey))
    }

    func testSaveRejectsAZeroOrNegativeHeight() {
        store.save(snapshot(height: 0))
        XCTAssertNil(defaults.data(forKey: LayoutStore.snapshotKey))

        store.save(snapshot(height: -1))
        XCTAssertNil(defaults.data(forKey: LayoutStore.snapshotKey))
    }

    func testSaveRejectsANonFiniteWidthOrHeight() {
        for bad in [CGFloat.nan, CGFloat.infinity] {
            store.save(snapshot(width: bad))
            store.save(snapshot(height: bad))
        }

        XCTAssertNil(defaults.data(forKey: LayoutStore.snapshotKey))
    }

    func testSaveRejectsANonFiniteInsetOnAnyEdge() {
        for bad in [CGFloat.nan, CGFloat.infinity, -CGFloat.infinity] {
            store.save(snapshot(insets: LayoutSnapshot.Insets(top: bad, right: 0, bottom: 0, left: 0)))
            store.save(snapshot(insets: LayoutSnapshot.Insets(top: 0, right: bad, bottom: 0, left: 0)))
            store.save(snapshot(insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: bad, left: 0)))
            store.save(snapshot(insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: 0, left: bad)))
        }

        XCTAssertNil(defaults.data(forKey: LayoutStore.snapshotKey))
    }

    func testSavingAnInvalidSnapshotKeepsThePreviousValidOne() {
        let valid = snapshot()
        store.save(valid)

        store.save(snapshot(width: 0))

        XCTAssertEqual(store.load(), valid)
    }

    func testLoadIgnoresCorruptStoredData() {
        defaults.set(Data("not json".utf8), forKey: "LayoutContext.snapshot")

        XCTAssertNil(store.load())
    }

    func testLoadIgnoresAStoredValueOfTheWrongType() {
        defaults.set("not data", forKey: "LayoutContext.snapshot")

        XCTAssertNil(store.load())
    }

    func testLoadRejectsAStoredSnapshotWithAnUnusableWidth() {
        let json = #"{"width":0,"viewport_height":844,"insets":{"top":1,"right":2,"bottom":3,"left":4}}"#
        defaults.set(Data(json.utf8), forKey: "LayoutContext.snapshot")

        XCTAssertNil(store.load())
    }

    func testLoadRejectsAStoredSnapshotMissingItsInsets() {
        let json = #"{"width":390,"viewport_height":844}"#
        defaults.set(Data(json.utf8), forKey: "LayoutContext.snapshot")

        XCTAssertNil(store.load())
    }

    func testOffsetLoadIsNilWhenNothingWasSaved() {
        XCTAssertNil(store.loadOffset())
    }

    func testOffsetSaveThenLoadRoundTrips() throws {
        store.saveOffset(47.83)

        XCTAssertEqual(try XCTUnwrap(store.loadOffset()), 47.83, accuracy: 0.001)
    }

    func testTheOffsetIsStoredUnderItsKey() {
        store.saveOffset(12)

        XCTAssertEqual(defaults.object(forKey: LayoutStore.offsetKey) as? Double, 12)
    }

    func testALaterOffsetReplacesTheEarlierOne() throws {
        store.saveOffset(40)
        store.saveOffset(50)

        XCTAssertEqual(try XCTUnwrap(store.loadOffset()), 50, accuracy: 0.001)
    }

    func testOffsetSaveIgnoresZeroNegativeAndNonFiniteValues() throws {
        store.saveOffset(40)

        for bad in [CGFloat(0), -3, .nan, .infinity, -.infinity] {
            store.saveOffset(bad)
        }

        XCTAssertEqual(try XCTUnwrap(store.loadOffset()), 40, accuracy: 0.001)
    }

    func testOffsetLoadIgnoresACorruptStoredValue() {
        for bad: Any in ["wide", 0.0, -4.0, Double.nan, Double.infinity] {
            defaults.set(bad, forKey: LayoutStore.offsetKey)

            XCTAssertNil(store.loadOffset(), "\(bad)")
        }
    }

    func testSaveStillSavesWhenTheChipHasANonFiniteField() throws {
        let fields: [(CGFloat) -> LayoutSnapshot.Chip] = [
            { LayoutSnapshot.Chip(x: $0, y: 11, width: 126, height: 37, axisX: 418.5) },
            { LayoutSnapshot.Chip(x: 120, y: $0, width: 126, height: 37, axisX: 418.5) },
            { LayoutSnapshot.Chip(x: 120, y: 11, width: $0, height: 37, axisX: 418.5) },
            { LayoutSnapshot.Chip(x: 120, y: 11, width: 126, height: $0, axisX: 418.5) },
            { LayoutSnapshot.Chip(x: 120, y: 11, width: 126, height: 37, axisX: $0) }
        ]
        let insets = LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3)

        for make in fields {
            for bad in [CGFloat.nan, CGFloat.infinity, -CGFloat.infinity] {
                store.save(snapshot(width: 390, height: 844, insets: insets, chip: make(bad)))

                let loaded = try XCTUnwrap(store.load(), "\(bad)")
                XCTAssertEqual(loaded.width, 390)
                XCTAssertEqual(loaded.viewportHeight, 844)
                XCTAssertEqual(loaded.insets, insets)
                XCTAssertNil(loaded.statusChip)

                defaults.removeObject(forKey: LayoutStore.snapshotKey)
            }
        }
    }
}
