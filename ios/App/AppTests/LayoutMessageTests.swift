import XCTest
import UIKit
import Capacitor
@testable import App

final class LayoutMessageTests: XCTestCase {
    private let snapshot = LayoutSnapshot(
        width: 390,
        viewportHeight: 844,
        insets: LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3),
        statusChip: LayoutSnapshot.Chip(x: 120, y: 11, width: 126, height: 37, axisX: 183)
    )

    private func object(_ message: LayoutMessage) throws -> [String: Any] {
        let data = try JSONEncoder().encode(message)

        return try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    }

    func testAChangeEncodesRevisionSnapshotCauseAndDuration() throws {
        let change = LayoutObserver.Change(revision: 4, snapshot: snapshot, cause: .rotation, duration: 0.4)

        let encoded = try object(LayoutMessage(change))

        XCTAssertEqual(Set(encoded.keys), ["revision", "snapshot", "cause", "duration"])
        XCTAssertEqual(encoded["revision"] as? Int, 4)
        XCTAssertEqual(encoded["cause"] as? String, "rotation")
        XCTAssertEqual(encoded["duration"] as? Double, 0.4)
    }

    func testALayoutChangeEncodesTheLayoutCause() throws {
        let change = LayoutObserver.Change(revision: 2, snapshot: snapshot, cause: .layout, duration: 0)

        let encoded = try object(LayoutMessage(change))

        XCTAssertEqual(encoded["cause"] as? String, "layout")
        XCTAssertEqual(encoded["duration"] as? Double, 0)
    }

    func testARevisedSnapshotEncodesNoCauseAndNoDuration() throws {
        let revised = LayoutObserver.Revised(revision: 1, snapshot: snapshot)

        let encoded = try object(LayoutMessage(revised))

        XCTAssertEqual(Set(encoded.keys), ["revision", "snapshot"])
        XCTAssertEqual(encoded["revision"] as? Int, 1)
    }

    func testTheSnapshotIsNestedInSnakeCase() throws {
        let encoded = try object(LayoutMessage(LayoutObserver.Revised(revision: 1, snapshot: snapshot)))
        let nested = try XCTUnwrap(encoded["snapshot"] as? [String: Any])
        let chip = try XCTUnwrap(nested["status_chip"] as? [String: Any])

        XCTAssertEqual(Set(nested.keys), ["width", "viewport_height", "insets", "status_chip"])
        XCTAssertEqual(Set(chip.keys), ["x", "y", "width", "height", "axis_x"])
    }

    func testANonFiniteDurationFailsToEncodeInsteadOfEmittingInvalidJSON() {
        for bad in [TimeInterval.nan, .infinity, -.infinity] {
            let change = LayoutObserver.Change(revision: 1, snapshot: snapshot, cause: .layout, duration: bad)

            XCTAssertThrowsError(try JSONEncoder().encode(LayoutMessage(change)))
        }
    }

    func testNonFiniteInsetsFailToEncode() {
        for bad in [CGFloat.nan, .infinity, -.infinity] {
            var broken = snapshot
            broken.insets.top = bad

            XCTAssertThrowsError(try JSONEncoder().encode(LayoutMessage(LayoutObserver.Revised(revision: 1, snapshot: broken))))
        }
    }

    func testANonFiniteChipFailsToEncode() {
        for bad in [CGFloat.nan, .infinity, -.infinity] {
            var broken = snapshot
            broken.statusChip = LayoutSnapshot.Chip(x: bad, y: 0, width: 1, height: 1, axisX: 0)

            XCTAssertThrowsError(try JSONEncoder().encode(LayoutMessage(LayoutObserver.Revised(revision: 1, snapshot: broken))))
        }
    }
}
