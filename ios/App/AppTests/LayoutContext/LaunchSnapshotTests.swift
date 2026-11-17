import XCTest
import UIKit
import Capacitor
@testable import App

final class LaunchSnapshotTests: XCTestCase {
    private let rightInsets = LayoutSnapshot.Insets(top: 0, right: 84, bottom: 0, left: 0)
    private let laneChip = LayoutSnapshot.Chip(x: 867, y: 100, width: 84, height: 84, axisX: 909)

    private func snapshot(chip: LayoutSnapshot.Chip?, width: CGFloat = 951, height: CGFloat = 669) -> LayoutSnapshot {
        return LayoutSnapshot(width: width, viewportHeight: height, insets: rightInsets, statusChip: chip)
    }

    func testALiveChipWinsOverASavedOne() {
        let live = snapshot(chip: LayoutSnapshot.Chip(x: 867, y: 300, width: 84, height: 84, axisX: 900))
        let saved = snapshot(chip: laneChip)

        XCTAssertEqual(LaunchSnapshot.merge(live: live, saved: saved), live)
    }

    func testAPlausibleSavedChipFillsAChiplessLiveRead() {
        let live = snapshot(chip: nil)
        let saved = snapshot(chip: laneChip)

        let merged = LaunchSnapshot.merge(live: live, saved: saved)

        XCTAssertEqual(merged.statusChip, laneChip)
        XCTAssertEqual(merged.width, live.width)
        XCTAssertEqual(merged.viewportHeight, live.viewportHeight)
        XCTAssertEqual(merged.insets, live.insets)
    }

    func testAnImplausibleSavedChipIsDropped() {
        let live = snapshot(chip: nil)
        let rotated = LayoutSnapshot.Chip(x: 777, y: 382, width: 174, height: 84, axisX: 864)
        let saved = snapshot(chip: rotated)

        XCTAssertEqual(LaunchSnapshot.merge(live: live, saved: saved), live)
    }

    func testASavedChipOutsideTheLiveLaneIsDroppedAfterTheInsetsChange() {
        let live = LayoutSnapshot(
            width: 951,
            viewportHeight: 669,
            insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: 0, left: 0),
            statusChip: nil
        )

        XCTAssertEqual(LaunchSnapshot.merge(live: live, saved: snapshot(chip: laneChip)), live)
    }

    func testNoSavedSnapshotLeavesTheLiveOne() {
        let live = snapshot(chip: nil)

        XCTAssertEqual(LaunchSnapshot.merge(live: live, saved: nil), live)
    }

    func testASavedSnapshotWithoutAChipLeavesTheLiveOne() {
        let live = snapshot(chip: nil)

        XCTAssertEqual(LaunchSnapshot.merge(live: live, saved: snapshot(chip: nil)), live)
    }
}
