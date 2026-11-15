import XCTest
import UIKit
import Capacitor
@testable import App

private final class FakeFrameSource: FrameSource {
    let onTick: () -> Void
    private(set) var starts = 0
    private(set) var stops = 0

    init(onTick: @escaping () -> Void) {
        self.onTick = onTick
    }

    func start() { starts += 1 }
    func stop() { stops += 1 }
}

private final class RetryHarness {
    var time: CFTimeInterval = 0
    var attempts = 0
    var source: FakeFrameSource?
    private var succeedsOn: Int?

    init(succeedsOn: Int? = nil) {
        self.succeedsOn = succeedsOn
    }

    lazy var retry = ChipRetry(
        timeout: 1.5,
        now: { [unowned self] in self.time },
        makeSource: { [unowned self] onTick in
            let fake = FakeFrameSource(onTick: onTick)
            self.source = fake
            return fake
        },
        attempt: { [unowned self] in
            self.attempts += 1
            guard let target = self.succeedsOn else { return false }
            return self.attempts >= target
        }
    )

    func tick(at seconds: CFTimeInterval) {
        time = seconds
        source?.onTick()
    }
}

final class ChipRetryTests: XCTestCase {
    func testStartStartsTheSourceWithoutAttemptingYet() {
        let harness = RetryHarness()

        harness.retry.start()

        XCTAssertEqual(harness.source?.starts, 1)
        XCTAssertEqual(harness.attempts, 0)
    }

    func testEachTickRunsTheAttemptUntilItSucceeds() {
        let harness = RetryHarness(succeedsOn: 3)
        harness.retry.start()

        harness.tick(at: 0.1)
        harness.tick(at: 0.2)
        XCTAssertEqual(harness.source?.stops, 0)
        harness.tick(at: 0.3)

        XCTAssertEqual(harness.attempts, 3)
        XCTAssertEqual(harness.source?.stops, 1)
    }

    func testItStopsTheSourceOnceTheAttemptSucceeds() {
        let harness = RetryHarness(succeedsOn: 1)
        harness.retry.start()

        harness.tick(at: 0.1)

        XCTAssertEqual(harness.source?.stops, 1)
    }

    func testItKeepsRetryingUpToTheDeadline() {
        let harness = RetryHarness()
        harness.retry.start()

        harness.tick(at: 1.0)
        harness.tick(at: 1.49)

        XCTAssertEqual(harness.attempts, 2)
        XCTAssertEqual(harness.source?.stops, 0)
    }

    func testItStopsTheSourceAtTheDeadline() {
        let harness = RetryHarness()
        harness.retry.start()

        harness.tick(at: 1.5)

        XCTAssertEqual(harness.attempts, 1)
        XCTAssertEqual(harness.source?.stops, 1)
    }

    func testTheDeadlineCountsFromWhenStartWasCalled() {
        let harness = RetryHarness()
        harness.time = 10
        harness.retry.start()

        harness.tick(at: 11.4)
        XCTAssertEqual(harness.source?.stops, 0)
        harness.tick(at: 11.5)

        XCTAssertEqual(harness.source?.stops, 1)
    }

    func testCancelStopsTheSource() {
        let harness = RetryHarness()
        harness.retry.start()

        harness.retry.cancel()

        XCTAssertEqual(harness.source?.stops, 1)
    }

    func testCancelBeforeStartLeavesStartRunningTheAttemptOnce() {
        let harness = RetryHarness()

        harness.retry.cancel()
        harness.retry.start()
        harness.tick(at: 0.1)

        XCTAssertEqual(harness.source?.starts, 1)
        XCTAssertEqual(harness.attempts, 1)
    }
}
