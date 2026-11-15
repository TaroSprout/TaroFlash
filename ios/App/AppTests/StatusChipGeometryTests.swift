import XCTest
import UIKit
import Capacitor
@testable import App

final class StatusChipGeometryTests: XCTestCase {
    private let accuracy: CGFloat = 0.001
    private let capturedOffset: CGFloat = 47.83

    private let rotatedChip = CGRect(x: 777, y: 382, width: 174, height: 84)
    private let rotatedBounds = CGRect(x: 0, y: 0, width: 951, height: 669)
    private let rightInset = UIEdgeInsets(top: 0, left: 0, bottom: 0, right: 84)

    private let rightLaneBounds = CGRect(x: 0, y: 0, width: 466, height: 951)
    private let rightLaneChip = CGRect(x: 382, y: 0, width: 84, height: 174)
    private let leftLaneChip = CGRect(x: 0, y: 0, width: 84, height: 174)

    private func camera(midX: CGFloat, in chip: CGRect) -> CGRect {
        return CGRect(x: midX - 12, y: chip.minY + 20, width: 24, height: 24)
    }

    func testIsPlausibleRejectsTheRotatedChipThatIsFarFromTheTop() {
        XCTAssertFalse(StatusChip.isPlausible(rotatedChip, bounds: rotatedBounds, insets: rightInset))
    }

    func testIsPlausibleAcceptsAChipAtTheTopFillingTheRightLane() {
        XCTAssertTrue(StatusChip.isPlausible(rightLaneChip, bounds: rightLaneBounds, insets: rightInset))
    }

    func testIsPlausibleAcceptsAChipAtTheTopFillingTheLeftLane() {
        let leftInset = UIEdgeInsets(top: 0, left: 84, bottom: 0, right: 0)

        XCTAssertTrue(StatusChip.isPlausible(leftLaneChip, bounds: rightLaneBounds, insets: leftInset))
    }

    func testIsPlausibleRejectsZeroInsets() {
        XCTAssertFalse(StatusChip.isPlausible(rightLaneChip, bounds: rightLaneBounds, insets: .zero))
    }

    func testIsPlausibleToleratesATopEdgeWithinTwoPoints() {
        let nearTop = rightLaneChip.offsetBy(dx: 0, dy: StatusChip.topTolerance)
        let pastTolerance = rightLaneChip.offsetBy(dx: 0, dy: StatusChip.topTolerance + 1)

        XCTAssertTrue(StatusChip.isPlausible(nearTop, bounds: rightLaneBounds, insets: rightInset))
        XCTAssertFalse(StatusChip.isPlausible(pastTolerance, bounds: rightLaneBounds, insets: rightInset))
    }

    func testIsPlausibleRejectsAChipOutsideTheLaneColumns() {
        let outside = CGRect(x: 100, y: 0, width: 84, height: 174)

        XCTAssertFalse(StatusChip.isPlausible(outside, bounds: rightLaneBounds, insets: rightInset))
    }

    func testCameraIsTheSmallestRegionInsideTheChip() throws {
        let small = camera(midX: 418, in: rightLaneChip)
        let larger = CGRect(x: 390, y: 60, width: 60, height: 60)

        let found = try XCTUnwrap(StatusChip.camera(in: rightLaneChip, from: [rightLaneChip, larger, small]))

        XCTAssertEqual(found, small)
    }

    func testCameraIsNilWhenTheChipHasNoInnerRegion() {
        XCTAssertNil(StatusChip.camera(in: rightLaneChip, from: [rightLaneChip]))
    }

    func testCameraIgnoresRegionsOutsideTheChipAndEmptyOnes() {
        let outside = CGRect(x: 0, y: 300, width: 10, height: 10)
        let empty = CGRect(x: 400, y: 10, width: 0, height: 10)

        XCTAssertNil(StatusChip.camera(in: rightLaneChip, from: [rightLaneChip, outside, empty]))
    }

    func testOffsetIsLearnedFromACameraOnTheRightLane() {
        let lens = camera(midX: rightLaneChip.maxX - capturedOffset, in: rightLaneChip)

        let offset = StatusChip.offset(of: lens, in: rightLaneChip, isRightLane: true)

        XCTAssertEqual(offset, capturedOffset, accuracy: accuracy)
    }

    func testOffsetIsLearnedFromACameraOnTheLeftLane() {
        let lens = camera(midX: leftLaneChip.minX + capturedOffset, in: leftLaneChip)

        let offset = StatusChip.offset(of: lens, in: leftLaneChip, isRightLane: false)

        XCTAssertEqual(offset, capturedOffset, accuracy: accuracy)
    }

    func testAxisXOnTheRightLaneIsTheChipMaxXMinusTheOffset() {
        let axis = StatusChip.axisX(of: rightLaneChip, camera: nil, offset: capturedOffset, isRightLane: true)

        XCTAssertEqual(axis, rightLaneChip.maxX - capturedOffset, accuracy: accuracy)
    }

    func testAxisXOnTheLeftLaneIsTheChipMinXPlusTheOffset() {
        let axis = StatusChip.axisX(of: leftLaneChip, camera: nil, offset: capturedOffset, isRightLane: false)

        XCTAssertEqual(axis, leftLaneChip.minX + capturedOffset, accuracy: accuracy)
    }

    func testAxisXWithNoLearnedOffsetIsTheChipMidX() {
        let axis = StatusChip.axisX(of: rightLaneChip, camera: nil, offset: nil, isRightLane: true)

        XCTAssertEqual(axis, rightLaneChip.midX, accuracy: accuracy)
    }

    func testAxisXPrefersTheMeasuredCameraOverALearnedOffset() {
        let lens = camera(midX: 420, in: rightLaneChip)

        let axis = StatusChip.axisX(of: rightLaneChip, camera: lens, offset: capturedOffset, isRightLane: true)

        XCTAssertEqual(axis, lens.midX, accuracy: accuracy)
    }

    func testTheOffsetLearnedFromACameraRecoversTheAxisWhenTheCameraIsGone() {
        let lens = camera(midX: rightLaneChip.maxX - capturedOffset, in: rightLaneChip)
        let learned = StatusChip.offset(of: lens, in: rightLaneChip, isRightLane: true)

        let withCamera = StatusChip.axisX(of: rightLaneChip, camera: lens, offset: learned, isRightLane: true)
        let withoutCamera = StatusChip.axisX(of: rightLaneChip, camera: nil, offset: learned, isRightLane: true)

        XCTAssertEqual(withCamera, withoutCamera, accuracy: accuracy)
    }

    func testMakeCarriesAFiniteAxisAsADouble() {
        let chip = StatusChip.make(frame: rightLaneChip, axisX: 418.17)

        XCTAssertEqual(chip[StatusChip.axisKey] as? Double, 418.17)
        XCTAssertEqual(Set(chip.keys), ["x", "y", "width", "height", StatusChip.axisKey])
    }

    func testMakeDropsANonFiniteAxis() {
        for bad in [CGFloat.nan, CGFloat.infinity, -CGFloat.infinity] {
            XCTAssertNil(StatusChip.make(frame: rightLaneChip, axisX: bad)[StatusChip.axisKey])
        }
    }

    func testAxisXFromReadsTheAxisKeyAndRejectsNonFiniteOrMissing() {
        XCTAssertEqual(StatusChip.axisX(from: ["axis_x": 418.17]), 418.17)
        XCTAssertNil(StatusChip.axisX(from: ["axis_x": Double.nan]))
        XCTAssertNil(StatusChip.axisX(from: ["axis_x": Double.infinity]))
        XCTAssertNil(StatusChip.axisX(from: [:]))
        XCTAssertNil(StatusChip.axisX(from: "chip"))
    }

    func testAnAxisSurvivesTheSavedLayoutRoundTrip() throws {
        let report = LayoutReport.make(
            width: 466,
            insets: rightInset,
            chip: rightLaneChip,
            axisX: 418.17,
            viewportHeight: 951
        )

        let saved = try XCTUnwrap(SavedLayout.report(from: report))
        let chip = try XCTUnwrap(LayoutFixtures.chipDict(saved))

        XCTAssertEqual(chip[StatusChip.axisKey] as? Double, 418.17)
        XCTAssertEqual(saved[LayoutReport.viewportHeightKey] as? Double, 951)
    }

    func testMakeIncludesTheViewportHeightOnlyWhenFiniteAndPositive() {
        let valid = LayoutReport.make(width: 390, insets: .zero, viewportHeight: 844)
        let zero = LayoutReport.make(width: 390, insets: .zero, viewportHeight: 0)
        let nan = LayoutReport.make(width: 390, insets: .zero, viewportHeight: .nan)

        XCTAssertEqual(valid[LayoutReport.viewportHeightKey] as? Double, 844)
        XCTAssertNil(zero[LayoutReport.viewportHeightKey])
        XCTAssertNil(nan[LayoutReport.viewportHeightKey])
    }

    func testStartScriptSourceIsNilForANonFiniteViewportHeight() {
        let report: Report = ["width": 390.0, LayoutReport.viewportHeightKey: Double.nan]

        XCTAssertNil(LayoutReport.startScriptSource(for: report))
    }
}
