import XCTest
import UIKit
import Capacitor
@testable import App

final class PendingChipReportTests: XCTestCase {
    private func flushed(queueing queued: [(Report, TimeInterval)]) -> [(Report, TimeInterval)] {
        var flushes: [(Report, TimeInterval)] = []
        let flushedOnce = expectation(description: "flush")
        let pending = PendingChipReport { report, duration in
            flushes.append((report, duration))
            flushedOnce.fulfill()
        }

        for (report, duration) in queued {
            pending.queue(report, duration: duration)
        }

        wait(for: [flushedOnce], timeout: 5)

        return flushes
    }

    func testLatestReportAndDurationWinWhenAZeroDurationFollowsAnimated() {
        let flushes = flushed(queueing: [(["id": 1], 0.3), (["id": 2], 0)])

        XCTAssertEqual(flushes.count, 1)
        XCTAssertEqual(flushes[0].0["id"] as? Int, 2)
        XCTAssertEqual(flushes[0].1, 0)
    }

    func testLatestReportAndDurationWinWhenAnimatedFollowsZeroDuration() {
        let flushes = flushed(queueing: [(["id": 1], 0), (["id": 2], 0.3)])

        XCTAssertEqual(flushes.count, 1)
        XCTAssertEqual(flushes[0].0["id"] as? Int, 2)
        XCTAssertEqual(flushes[0].1, 0.3)
    }

    func testCancelDropsThePendingReport() {
        var flushCount = 0
        let pending = PendingChipReport { _, _ in flushCount += 1 }

        pending.queue(["id": 1], duration: 0.3)
        pending.cancel()

        let frameElapsed = expectation(description: "next frame flushes a control report")
        let control = PendingChipReport { _, _ in frameElapsed.fulfill() }
        control.queue(["id": 2], duration: 0.3)
        wait(for: [frameElapsed], timeout: 5)

        XCTAssertEqual(flushCount, 0)
    }
}
