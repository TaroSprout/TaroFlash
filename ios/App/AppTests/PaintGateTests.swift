import XCTest
import UIKit
import Capacitor
@testable import App

final class PaintGateTests: XCTestCase {
    func testAFreshGateIsClosedWithNothingRecorded() {
        let gate = PaintGate()

        XCTAssertNil(gate.activeRevision)
        XCTAssertNil(gate.paintedRevision)
        XCTAssertFalse(gate.hasPaintedActiveLayout)
    }

    func testAPaintWithNoActiveRevisionStaysClosed() {
        var gate = PaintGate()

        gate.recordPaint(3)

        XCTAssertFalse(gate.hasPaintedActiveLayout)
    }

    func testAnActiveRevisionWithNoPaintStaysClosed() {
        var gate = PaintGate()

        gate.recordActive(3)

        XCTAssertFalse(gate.hasPaintedActiveLayout)
    }

    func testPaintingExactlyTheActiveRevisionOpensTheGate() {
        var gate = PaintGate()
        gate.recordActive(3)

        gate.recordPaint(3)

        XCTAssertTrue(gate.hasPaintedActiveLayout)
    }

    func testAPaintBelowTheActiveRevisionStaysClosed() {
        var gate = PaintGate()
        gate.recordActive(3)

        gate.recordPaint(2)

        XCTAssertFalse(gate.hasPaintedActiveLayout)
    }

    func testTheHighestPaintIsKept() {
        var gate = PaintGate()

        gate.recordPaint(5)
        gate.recordPaint(2)

        XCTAssertEqual(gate.paintedRevision, 5)
    }

    func testRecordActiveReturnsTrueOnceAndKeepsTheFirstValue() {
        var gate = PaintGate()

        XCTAssertTrue(gate.recordActive(2))
        XCTAssertFalse(gate.recordActive(7))
        XCTAssertEqual(gate.activeRevision, 2)
    }

    func testRecordPaintReturnsWhetherTheActiveLayoutHasPainted() {
        var gate = PaintGate()

        XCTAssertEqual(gate.recordPaint(1), gate.hasPaintedActiveLayout)

        gate.recordActive(3)
        XCTAssertEqual(gate.recordPaint(2), gate.hasPaintedActiveLayout)
        XCTAssertEqual(gate.recordPaint(3), gate.hasPaintedActiveLayout)
        XCTAssertTrue(gate.hasPaintedActiveLayout)
    }

    func testAPaintRecordedBeforeActivationOpensOnceAnEqualOrLowerActiveRevisionArrives() {
        var equal = PaintGate()
        equal.recordPaint(4)
        equal.recordActive(4)

        var lower = PaintGate()
        lower.recordPaint(4)
        lower.recordActive(1)

        XCTAssertTrue(equal.hasPaintedActiveLayout)
        XCTAssertTrue(lower.hasPaintedActiveLayout)
    }
}
