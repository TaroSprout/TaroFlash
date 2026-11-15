import XCTest
import UIKit
import Capacitor
@testable import App

final class ChipRetryTests: XCTestCase {
    private func settle(for seconds: TimeInterval) {
        let passed = expectation(description: "frames pass")
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { passed.fulfill() }
        wait(for: [passed], timeout: seconds + 5)
    }

    func testStartRunsTheAttemptEveryFrameUntilItSucceeds() {
        var attempts = 0
        let succeeded = expectation(description: "attempt succeeds")
        let retry = ChipRetry {
            attempts += 1
            if attempts == 3 { succeeded.fulfill() }
            return attempts >= 3
        }

        retry.start()
        wait(for: [succeeded], timeout: 5)
        settle(for: 0.2)

        XCTAssertEqual(attempts, 3)
    }

    func testItStopsRetryingAfterTheAttemptSucceeds() {
        var attempts = 0
        let first = expectation(description: "first attempt")
        let retry = ChipRetry {
            attempts += 1
            first.fulfill()
            return true
        }

        retry.start()
        wait(for: [first], timeout: 5)
        settle(for: 0.2)

        XCTAssertEqual(attempts, 1)
    }

    func testCancelStopsFurtherAttempts() {
        var attempts = 0
        let first = expectation(description: "first attempt")
        first.assertForOverFulfill = false
        let retry = ChipRetry {
            attempts += 1
            first.fulfill()
            return false
        }

        retry.start()
        wait(for: [first], timeout: 5)
        retry.cancel()
        let atCancel = attempts
        settle(for: 0.2)

        XCTAssertEqual(attempts, atCancel)
    }

    func testItGivesUpOnceTheTimeoutPasses() {
        var attempts = 0
        let retry = ChipRetry {
            attempts += 1
            return false
        }

        retry.start()
        settle(for: 2.0)
        let atTimeout = attempts
        settle(for: 0.3)

        XCTAssertGreaterThan(atTimeout, 0)
        XCTAssertEqual(attempts, atTimeout)
    }

    func testCancelBeforeStartIsHarmless() {
        let retry = ChipRetry { false }

        retry.cancel()
    }
}
