import XCTest
import UIKit
import Capacitor
@testable import App

final class LayoutSnapshotTests: XCTestCase {
    private let chip = LayoutSnapshot.Chip(x: 120, y: 11, width: 126, height: 37, axisX: 418.5)

    private func snapshot(chip: LayoutSnapshot.Chip? = nil) -> LayoutSnapshot {
        return LayoutSnapshot(
            width: 390,
            viewportHeight: 844,
            insets: LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3),
            statusChip: chip
        )
    }

    private func object(_ snapshot: LayoutSnapshot) throws -> [String: Any] {
        let data = try JSONEncoder().encode(snapshot)

        return try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    }

    func testEncodesTheKeysTheWebParserReadsInSnakeCase() throws {
        let encoded = try object(snapshot(chip: chip))

        XCTAssertEqual(Set(encoded.keys), ["width", "insets", "viewport_height", "status_chip"])
        XCTAssertEqual(encoded["width"] as? Double, 390)
        XCTAssertEqual(encoded["viewport_height"] as? Double, 844)
    }

    func testEncodesEachInsetUnderItsOwnEdgeKey() throws {
        let encoded = try object(snapshot())
        let insets = try XCTUnwrap(encoded["insets"] as? [String: Double])

        XCTAssertEqual(insets, ["top": 47, "right": 5, "bottom": 34, "left": 3])
    }

    func testEncodesTheChipFrameAndAxisAsNumbersUnderSnakeCaseKeys() throws {
        let encoded = try object(snapshot(chip: chip))
        let status_chip = try XCTUnwrap(encoded["status_chip"] as? [String: Double])

        XCTAssertEqual(status_chip, ["x": 120, "y": 11, "width": 126, "height": 37, "axis_x": 418.5])
    }

    func testLeavesOutTheChipKeyWhenThereIsNoChip() throws {
        let encoded = try object(snapshot())

        XCTAssertNil(encoded["status_chip"])
    }

    func testDecodesWhatItEncodes() throws {
        let original = snapshot(chip: chip)
        let data = try JSONEncoder().encode(original)

        XCTAssertEqual(try JSONDecoder().decode(LayoutSnapshot.self, from: data), original)
    }

    func testDecodesAWebShapedPayloadWithoutAChip() throws {
        let json = #"{"width":390,"viewport_height":844,"insets":{"top":1,"right":2,"bottom":3,"left":4}}"#

        let decoded = try JSONDecoder().decode(LayoutSnapshot.self, from: Data(json.utf8))

        XCTAssertNil(decoded.statusChip)
        XCTAssertEqual(decoded.insets, LayoutSnapshot.Insets(top: 1, right: 2, bottom: 3, left: 4))
    }

    func testSnapshotsWithADifferentChipAreNotEqual() {
        XCTAssertNotEqual(snapshot(chip: chip), snapshot())
    }

    private let nonFinite: [CGFloat] = [.nan, .infinity, -.infinity]

    private func chip(replacing field: Int, with value: CGFloat) -> LayoutSnapshot.Chip {
        var fields: [CGFloat] = [120, 11, 126, 37, 418.5]
        fields[field] = value

        return LayoutSnapshot.Chip(x: fields[0], y: fields[1], width: fields[2], height: fields[3], axisX: fields[4])
    }

    func testAChipWithEveryFieldFiniteIsFinite() {
        XCTAssertTrue(chip.isFinite)
    }

    func testAChipIsNotFiniteWhenAnyOneFieldIsNonFinite() {
        let names = ["x", "y", "width", "height", "axisX"]

        for (index, name) in names.enumerated() {
            for bad in nonFinite {
                XCTAssertFalse(chip(replacing: index, with: bad).isFinite, "\(name) = \(bad)")
            }
        }
    }

    func testASnapshotWithNoChipAndFiniteValuesEncodes() throws {
        let data = try JSONEncoder().encode(snapshot())

        XCTAssertFalse(data.isEmpty)
    }
}
