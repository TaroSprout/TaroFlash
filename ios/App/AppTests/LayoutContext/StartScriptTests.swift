import XCTest
import UIKit
import Capacitor
@testable import App

final class StartScriptTests: XCTestCase {
    private let prefix = "window.__LAYOUT_START__ = "

    private func revised(_ revision: Int, width: CGFloat = 390) -> LayoutObserver.Revised {
        let snapshot = LayoutSnapshot(
            width: width,
            viewportHeight: 844,
            insets: LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3),
            statusChip: nil
        )

        return LayoutObserver.Revised(revision: revision, snapshot: snapshot)
    }

    func testSourceAssignsTheMessageJSONToTheStartGlobal() throws {
        let source = try XCTUnwrap(StartScript.source(for: revised(3)))

        XCTAssertTrue(source.hasPrefix(prefix))
        XCTAssertTrue(source.hasSuffix(";"))

        let json = String(source.dropFirst(prefix.count).dropLast())
        let object = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
        let snapshot = try XCTUnwrap(object["snapshot"] as? [String: Any])

        XCTAssertEqual(Set(object.keys), ["revision", "snapshot"])
        XCTAssertEqual(object["revision"] as? Int, 3)
        XCTAssertEqual(snapshot["width"] as? Double, 390)
        XCTAssertEqual(snapshot["viewport_height"] as? Double, 844)
    }

    func testSourceIsNilForNonFiniteInsets() {
        for bad in [CGFloat.nan, .infinity, -.infinity] {
            let snapshot = LayoutSnapshot(
                width: 390,
                viewportHeight: 844,
                insets: LayoutSnapshot.Insets(top: bad, right: 0, bottom: 0, left: 0),
                statusChip: nil
            )

            XCTAssertNil(StartScript.source(for: LayoutObserver.Revised(revision: 1, snapshot: snapshot)))
        }
    }

    func testSourceIsNilForNonFiniteWidth() {
        for bad in [CGFloat.nan, .infinity, -.infinity] {
            XCTAssertNil(StartScript.source(for: revised(1, width: bad)))
        }
    }

    func testSourceDropsANonFiniteChipAndKeepsTheMessage() throws {
        for bad in [CGFloat.nan, .infinity, -.infinity] {
            let chip = LayoutSnapshot.Chip(x: bad, y: 0, width: bad, height: bad, axisX: bad)
            let snapshot = LayoutSnapshot(
                width: 390,
                viewportHeight: 844,
                insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: 0, left: 0),
                statusChip: chip
            )

            let source = try XCTUnwrap(StartScript.source(for: LayoutObserver.Revised(revision: 1, snapshot: snapshot)))
            let json = String(source.dropFirst(prefix.count).dropLast())
            let object = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
            let nested = try XCTUnwrap(object["snapshot"] as? [String: Any])

            XCTAssertNil(nested["status_chip"])
            XCTAssertEqual(nested["width"] as? Double, 390)
        }
    }

    func testSourceIsNilForNonFiniteViewportHeight() {
        for bad in [CGFloat.nan, .infinity, -.infinity] {
            let snapshot = LayoutSnapshot(
                width: 390,
                viewportHeight: bad,
                insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: 0, left: 0),
                statusChip: nil
            )

            XCTAssertNil(StartScript.source(for: LayoutObserver.Revised(revision: 1, snapshot: snapshot)))
        }
    }
}
