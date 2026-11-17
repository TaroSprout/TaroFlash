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

        let encoded = try object(XCTUnwrap(LayoutMessage(change)))

        XCTAssertEqual(Set(encoded.keys), ["revision", "snapshot", "cause", "duration"])
        XCTAssertEqual(encoded["revision"] as? Int, 4)
        XCTAssertEqual(encoded["cause"] as? String, "rotation")
        XCTAssertEqual(encoded["duration"] as? Double, 0.4)
    }

    func testALayoutChangeEncodesTheLayoutCause() throws {
        let change = LayoutObserver.Change(revision: 2, snapshot: snapshot, cause: .layout, duration: 0)

        let encoded = try object(XCTUnwrap(LayoutMessage(change)))

        XCTAssertEqual(encoded["cause"] as? String, "layout")
        XCTAssertEqual(encoded["duration"] as? Double, 0)
    }

    func testARevisedSnapshotEncodesNoCauseAndNoDuration() throws {
        let revised = LayoutObserver.Revised(revision: 1, snapshot: snapshot)

        let encoded = try object(XCTUnwrap(LayoutMessage(revised)))

        XCTAssertEqual(Set(encoded.keys), ["revision", "snapshot"])
        XCTAssertEqual(encoded["revision"] as? Int, 1)
    }

    func testTheSnapshotIsNestedInSnakeCase() throws {
        let encoded = try object(XCTUnwrap(LayoutMessage(LayoutObserver.Revised(revision: 1, snapshot: snapshot))))
        let nested = try XCTUnwrap(encoded["snapshot"] as? [String: Any])
        let chip = try XCTUnwrap(nested["status_chip"] as? [String: Any])

        XCTAssertEqual(Set(nested.keys), ["width", "viewport_height", "insets", "status_chip"])
        XCTAssertEqual(Set(chip.keys), ["x", "y", "width", "height", "axis_x"])
    }

    private static let nonFinite = [CGFloat.nan, .infinity, -.infinity]

    private func snapshot(
        width: CGFloat = 390,
        viewportHeight: CGFloat = 844,
        insets: LayoutSnapshot.Insets = LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3),
        chip: LayoutSnapshot.Chip? = LayoutSnapshot.Chip(x: 120, y: 11, width: 126, height: 37, axisX: 183)
    ) -> LayoutSnapshot {
        LayoutSnapshot(width: width, viewportHeight: viewportHeight, insets: insets, statusChip: chip)
    }

    private func nonFiniteSnapshots(_ bad: CGFloat) -> [LayoutSnapshot] {
        [
            snapshot(width: bad),
            snapshot(viewportHeight: bad),
            snapshot(insets: LayoutSnapshot.Insets(top: bad, right: 5, bottom: 34, left: 3)),
            snapshot(insets: LayoutSnapshot.Insets(top: 47, right: bad, bottom: 34, left: 3)),
            snapshot(insets: LayoutSnapshot.Insets(top: 47, right: 5, bottom: bad, left: 3)),
            snapshot(insets: LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: bad))
        ]
    }

    private func nonFiniteChips(_ bad: CGFloat) -> [LayoutSnapshot.Chip] {
        [
            LayoutSnapshot.Chip(x: bad, y: 11, width: 126, height: 37, axisX: 183),
            LayoutSnapshot.Chip(x: 120, y: bad, width: 126, height: 37, axisX: 183),
            LayoutSnapshot.Chip(x: 120, y: 11, width: bad, height: 37, axisX: 183),
            LayoutSnapshot.Chip(x: 120, y: 11, width: 126, height: bad, axisX: 183),
            LayoutSnapshot.Chip(x: 120, y: 11, width: 126, height: 37, axisX: bad)
        ]
    }

    private func emitted(_ message: LayoutMessage) throws -> [String: Any] {
        try XCTUnwrap(JSValueEncoder().encodeJSObject(message) as [String: Any])
    }

    func testAMessageIsNilWhenAnyNonChipSnapshotValueIsNonFinite() {
        for bad in Self.nonFinite {
            for broken in nonFiniteSnapshots(bad) {
                XCTAssertNil(LayoutMessage(LayoutObserver.Revised(revision: 1, snapshot: broken)))
                XCTAssertNil(LayoutMessage(LayoutObserver.Change(revision: 1, snapshot: broken, cause: .layout, duration: 0)))
            }
        }
    }

    func testANonFiniteChipIsDroppedFromTheEmittedObject() throws {
        for bad in Self.nonFinite {
            for chip in nonFiniteChips(bad) {
                let broken = snapshot(chip: chip)
                let revised = try XCTUnwrap(LayoutMessage(LayoutObserver.Revised(revision: 1, snapshot: broken)))
                let change = try XCTUnwrap(LayoutMessage(LayoutObserver.Change(revision: 1, snapshot: broken, cause: .layout, duration: 0.2)))

                for message in [revised, change] {
                    let nested = try XCTUnwrap(try emitted(message)["snapshot"] as? [String: Any])

                    XCTAssertNil(nested["status_chip"])
                    XCTAssertEqual(nested["width"] as? Double, 390)
                }
            }
        }
    }

    func testANonFiniteChipIsDroppedFromTheJSONEncodedObject() throws {
        for bad in Self.nonFinite {
            for chip in nonFiniteChips(bad) {
                let message = try XCTUnwrap(LayoutMessage(LayoutObserver.Revised(revision: 1, snapshot: snapshot(chip: chip))))
                let nested = try XCTUnwrap(try object(message)["snapshot"] as? [String: Any])

                XCTAssertNil(nested["status_chip"])
            }
        }
    }

    func testANonFiniteChangeDurationEncodesAsZero() throws {
        for bad in Self.nonFinite {
            let change = LayoutObserver.Change(revision: 1, snapshot: snapshot(), cause: .layout, duration: TimeInterval(bad))
            let message = try XCTUnwrap(LayoutMessage(change))

            XCTAssertEqual(try emitted(message)["duration"] as? Double, 0)
        }
    }

    func testFiniteChangeDurationsPassThroughUnchanged() throws {
        for value in [0.35, -0.5] {
            let change = LayoutObserver.Change(revision: 1, snapshot: snapshot(), cause: .layout, duration: value)
            let message = try XCTUnwrap(LayoutMessage(change))

            XCTAssertEqual(try emitted(message)["duration"] as? Double, value)
        }
    }
}
