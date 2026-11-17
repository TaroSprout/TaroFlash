import XCTest
import UIKit
import Capacitor
@testable import App

final class ChipLocatorTests: XCTestCase {
    private let accuracy: CGFloat = 0.001
    private let capturedOffset: CGFloat = 47.83

    private let island = CGRect(x: 120, y: 11, width: 126, height: 37)

    private let rotatedChip = CGRect(x: 777, y: 382, width: 174, height: 84)
    private let rotatedBounds = CGRect(x: 0, y: 0, width: 951, height: 669)
    private let rightInset = UIEdgeInsets(top: 0, left: 0, bottom: 0, right: 84)
    private let leftInset = UIEdgeInsets(top: 0, left: 84, bottom: 0, right: 0)

    private let laneBounds = CGRect(x: 0, y: 0, width: 466, height: 951)
    private let rightLaneChip = CGRect(x: 382, y: 0, width: 84, height: 174)
    private let leftLaneChip = CGRect(x: 0, y: 0, width: 84, height: 174)

    private func camera(midX: CGFloat, in chip: CGRect) -> CGRect {
        return CGRect(x: midX - 12, y: chip.minY + 20, width: 24, height: 24)
    }

    private func assertPlausible(
        _ chip: CGRect,
        _ expected: Bool,
        bounds: CGRect = CGRect(x: 0, y: 0, width: 951, height: 669),
        insets: UIEdgeInsets = UIEdgeInsets(top: 0, left: 0, bottom: 0, right: 84),
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        XCTAssertEqual(ChipLocator.isPlausible(chip, bounds: bounds, insets: insets), expected, file: file, line: line)
    }

    func testPickIsNilForNoRegions() {
        XCTAssertNil(ChipLocator.pick(from: []))
    }

    func testPickReturnsALoneRegion() {
        XCTAssertEqual(ChipLocator.pick(from: [island]), island)
    }

    func testPickReturnsTheLargestRegionWhenItContainsTheRest() {
        let inner = CGRect(x: 130, y: 15, width: 20, height: 20)

        XCTAssertEqual(ChipLocator.pick(from: [inner, island]), island)
        XCTAssertEqual(ChipLocator.pick(from: [island, inner]), island)
    }

    func testPickIsNilWhenTheLargestRegionDoesNotContainTheOthers() {
        let apart = CGRect(x: 0, y: 0, width: 20, height: 20)

        XCTAssertNil(ChipLocator.pick(from: [island, apart]))
    }

    func testPickAcceptsIdenticalRegions() {
        XCTAssertEqual(ChipLocator.pick(from: [island, island]), island)
    }

    func testLaneIsTheRightInsetColumnWhenTheRightInsetIsPositive() {
        let lane = ChipLocator.lane(in: rotatedBounds, insets: rightInset)

        XCTAssertEqual(lane, CGRect(x: 867, y: 0, width: 84, height: 669))
    }

    func testLaneIsTheLeftInsetColumnWhenTheRightInsetIsZero() {
        let lane = ChipLocator.lane(in: laneBounds, insets: leftInset)

        XCTAssertEqual(lane, CGRect(x: 0, y: 0, width: 84, height: 951))
    }

    func testIsPlausibleRejectsTheStaleRotatedChip() {
        assertPlausible(rotatedChip, false)
    }

    func testIsPlausibleAcceptsAChipAtTheTopFillingTheRightLane() {
        assertPlausible(rightLaneChip, true, bounds: laneBounds)
    }

    func testIsPlausibleAcceptsAChipPartwayDownTheLane() {
        assertPlausible(CGRect(x: 867, y: 382, width: 84, height: 84), true)
    }

    func testIsPlausibleAcceptsAChipAtTheFootOfTheLane() {
        assertPlausible(CGRect(x: 867, y: 669 - 84, width: 84, height: 84), true)
    }

    func testIsPlausibleAcceptsAChipFillingTheLeftLaneWhenTheRightInsetIsZero() {
        assertPlausible(leftLaneChip, true, bounds: laneBounds, insets: leftInset)
    }

    func testIsPlausibleChecksTheLeftLaneWhenTheRightInsetIsZero() {
        assertPlausible(rightLaneChip, false, bounds: laneBounds, insets: leftInset)
    }

    func testIsPlausibleRejectsZeroInsets() {
        assertPlausible(rightLaneChip, false, bounds: laneBounds, insets: .zero)
    }

    func testIsPlausibleToleratesTheColumnEdgesWithinTwoPoints() {
        let tolerance = ChipLocator.edgeTolerance
        let width: CGFloat = 84
        let laneMinX: CGFloat = 951 - 84

        assertPlausible(CGRect(x: laneMinX - tolerance, y: 100, width: width, height: 84), true)
        assertPlausible(CGRect(x: laneMinX - tolerance - 1, y: 100, width: width, height: 84), false)
        assertPlausible(CGRect(x: 951 + tolerance - width, y: 100, width: width, height: 84), true)
        assertPlausible(CGRect(x: 951 + tolerance + 1 - width, y: 100, width: width, height: 84), false)
    }

    func testIsPlausibleToleratesTheVerticalEdgesWithinTwoPoints() {
        let tolerance = ChipLocator.edgeTolerance

        assertPlausible(CGRect(x: 867, y: -tolerance, width: 84, height: 84), true)
        assertPlausible(CGRect(x: 867, y: -tolerance - 1, width: 84, height: 84), false)
        assertPlausible(CGRect(x: 867, y: 669 + tolerance - 84, width: 84, height: 84), true)
        assertPlausible(CGRect(x: 867, y: 669 + tolerance + 1 - 84, width: 84, height: 84), false)
    }

    func testIsPlausibleRejectsAChipOutsideTheLaneColumns() {
        assertPlausible(CGRect(x: 100, y: 0, width: 84, height: 174), false, bounds: laneBounds)
    }

    func testCameraIsTheSmallestRegionInsideTheChip() throws {
        let small = camera(midX: 418, in: rightLaneChip)
        let larger = CGRect(x: 390, y: 60, width: 60, height: 60)

        let found = try XCTUnwrap(ChipLocator.camera(in: rightLaneChip, from: [rightLaneChip, larger, small]))

        XCTAssertEqual(found, small)
    }

    func testCameraIsNilWhenTheChipHasNoInnerRegion() {
        XCTAssertNil(ChipLocator.camera(in: rightLaneChip, from: [rightLaneChip]))
    }

    func testCameraIgnoresRegionsOutsideTheChipAndEmptyOnes() {
        let outside = CGRect(x: 0, y: 300, width: 10, height: 10)
        let empty = CGRect(x: 400, y: 10, width: 0, height: 10)

        XCTAssertNil(ChipLocator.camera(in: rightLaneChip, from: [rightLaneChip, outside, empty]))
    }

    func testOffsetIsLearnedFromACameraOnTheRightLane() {
        let lens = camera(midX: rightLaneChip.maxX - capturedOffset, in: rightLaneChip)

        let offset = ChipLocator.offset(of: lens, in: rightLaneChip, isRightLane: true)

        XCTAssertEqual(offset, capturedOffset, accuracy: accuracy)
    }

    func testOffsetIsLearnedFromACameraOnTheLeftLane() {
        let lens = camera(midX: leftLaneChip.minX + capturedOffset, in: leftLaneChip)

        let offset = ChipLocator.offset(of: lens, in: leftLaneChip, isRightLane: false)

        XCTAssertEqual(offset, capturedOffset, accuracy: accuracy)
    }

    func testAxisXOnTheRightLaneIsTheChipMaxXMinusTheOffset() {
        let axis = ChipLocator.axisX(of: rightLaneChip, camera: nil, offset: capturedOffset, isRightLane: true)

        XCTAssertEqual(axis, rightLaneChip.maxX - capturedOffset, accuracy: accuracy)
    }

    func testAxisXOnTheLeftLaneIsTheChipMinXPlusTheOffset() {
        let axis = ChipLocator.axisX(of: leftLaneChip, camera: nil, offset: capturedOffset, isRightLane: false)

        XCTAssertEqual(axis, leftLaneChip.minX + capturedOffset, accuracy: accuracy)
    }

    func testAxisXWithNoLearnedOffsetIsTheChipMidX() {
        let axis = ChipLocator.axisX(of: rightLaneChip, camera: nil, offset: nil, isRightLane: true)

        XCTAssertEqual(axis, rightLaneChip.midX, accuracy: accuracy)
    }

    func testAxisXPrefersTheMeasuredCameraOverALearnedOffset() {
        let lens = camera(midX: 420, in: rightLaneChip)

        let axis = ChipLocator.axisX(of: rightLaneChip, camera: lens, offset: capturedOffset, isRightLane: true)

        XCTAssertEqual(axis, lens.midX, accuracy: accuracy)
    }

    func testLocateIsNilForNoRegions() {
        XCTAssertNil(ChipLocator.locate(in: [], bounds: laneBounds, insets: rightInset, offset: nil))
    }

    func testLocateIsNilWhenTheRegionsAreNotNestedInOnePick() {
        let apart = CGRect(x: 0, y: 500, width: 20, height: 20)

        let located = ChipLocator.locate(
            in: [rightLaneChip, apart],
            bounds: laneBounds,
            insets: rightInset,
            offset: nil
        )

        XCTAssertNil(located)
    }

    func testLocateIsNilForAnImplausibleChip() {
        let located = ChipLocator.locate(in: [rotatedChip], bounds: rotatedBounds, insets: .zero, offset: nil)

        XCTAssertNil(located)
    }

    func testLocateIsNilForAStaleChipOutsideTheLane() {
        let located = ChipLocator.locate(in: [rotatedChip], bounds: rotatedBounds, insets: rightInset, offset: nil)

        XCTAssertNil(located)
    }

    func testLocateWithACameraPutsTheAxisAtTheCameraMiddleAndLearnsTheOffset() throws {
        let lens = camera(midX: rightLaneChip.maxX - capturedOffset, in: rightLaneChip)

        let located = try XCTUnwrap(
            ChipLocator.locate(in: [rightLaneChip, lens], bounds: laneBounds, insets: rightInset, offset: 10)
        )

        XCTAssertEqual(located.chip.axisX, lens.midX, accuracy: accuracy)
        XCTAssertEqual(try XCTUnwrap(located.learnedOffset), capturedOffset, accuracy: accuracy)
    }

    func testLocateWithACameraOnTheLeftLaneLearnsTheOffsetFromTheChipMinX() throws {
        let lens = camera(midX: leftLaneChip.minX + capturedOffset, in: leftLaneChip)

        let located = try XCTUnwrap(
            ChipLocator.locate(in: [leftLaneChip, lens], bounds: laneBounds, insets: leftInset, offset: nil)
        )

        XCTAssertEqual(located.chip.axisX, lens.midX, accuracy: accuracy)
        XCTAssertEqual(try XCTUnwrap(located.learnedOffset), capturedOffset, accuracy: accuracy)
    }

    func testLocateReportsTheChipFrame() throws {
        let located = try XCTUnwrap(
            ChipLocator.locate(in: [rightLaneChip], bounds: laneBounds, insets: rightInset, offset: nil)
        )

        XCTAssertEqual(located.chip.x, rightLaneChip.minX)
        XCTAssertEqual(located.chip.y, rightLaneChip.minY)
        XCTAssertEqual(located.chip.width, rightLaneChip.width)
        XCTAssertEqual(located.chip.height, rightLaneChip.height)
    }

    func testLocateWithoutACameraUsesTheStoredOffsetAndLearnsNothing() throws {
        let located = try XCTUnwrap(
            ChipLocator.locate(in: [rightLaneChip], bounds: laneBounds, insets: rightInset, offset: capturedOffset)
        )

        XCTAssertEqual(located.chip.axisX, rightLaneChip.maxX - capturedOffset, accuracy: accuracy)
        XCTAssertNil(located.learnedOffset)
    }

    func testLocateWithoutACameraOrAnOffsetCentresTheAxisOnTheChip() throws {
        let located = try XCTUnwrap(
            ChipLocator.locate(in: [rightLaneChip], bounds: laneBounds, insets: rightInset, offset: nil)
        )

        XCTAssertEqual(located.chip.axisX, rightLaneChip.midX, accuracy: accuracy)
        XCTAssertNil(located.learnedOffset)
    }

    func testLocateIsNilWhenTheStoredOffsetMakesTheAxisNonFinite() {
        for bad in [CGFloat.nan, CGFloat.infinity, -CGFloat.infinity] {
            XCTAssertNil(
                ChipLocator.locate(in: [rightLaneChip], bounds: laneBounds, insets: rightInset, offset: bad),
                "\(bad)"
            )
        }
    }

    func testLocateIsNilForANonFiniteRegion() {
        let broken = [
            CGRect(x: CGFloat.nan, y: 0, width: 84, height: 174),
            CGRect(x: 382, y: CGFloat.nan, width: 84, height: 174),
            CGRect(x: 382, y: 0, width: CGFloat.infinity, height: 174),
            CGRect(x: 382, y: 0, width: 84, height: CGFloat.infinity)
        ]

        for region in broken {
            let located = ChipLocator.locate(in: [region], bounds: laneBounds, insets: rightInset, offset: nil)
            XCTAssertNil(located, "\(region)")
        }
    }
}
