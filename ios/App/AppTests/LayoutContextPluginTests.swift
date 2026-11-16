import XCTest
import UIKit
import Capacitor
@testable import App

private final class PluginHostView: UIView {
    var insets = UIEdgeInsets.zero

    override var safeAreaInsets: UIEdgeInsets { return insets }
}

@MainActor
final class LayoutContextPluginTests: XCTestCase {
    private var plugin: LayoutContextPlugin!
    private var windows: [UIWindow] = []
    private var progress = 0

    override func setUp() {
        super.setUp()
        clearStoredLayout()
        plugin = LayoutContextPlugin()
        progress = 0
        plugin.onPaintProgress = { [unowned self] in self.progress += 1 }
    }

    override func tearDown() {
        windows.forEach { $0.isHidden = true }
        windows = []
        plugin = nil
        clearStoredLayout()
        super.tearDown()
    }

    private func clearStoredLayout() {
        UserDefaults.standard.removeObject(forKey: LayoutStore.snapshotKey)
        UserDefaults.standard.removeObject(forKey: LayoutStore.offsetKey)
    }

    private func sceneHost(width: CGFloat = 390) throws -> UIView {
        let scene = try XCTUnwrap(
            UIApplication.shared.connectedScenes
                .compactMap { $0 as? UIWindowScene }
                .first { $0.activationState == .foregroundActive },
            "the test host has no foregroundActive scene"
        )
        let window = UIWindow(windowScene: scene)
        let host = PluginHostView(frame: CGRect(x: 0, y: 0, width: width, height: 844))
        window.addSubview(host)
        windows.append(window)

        return host
    }

    private func sceneLessHost(width: CGFloat = 390) -> UIView {
        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: width, height: 844))
        let host = PluginHostView(frame: CGRect(x: 0, y: 0, width: width, height: 844))
        window.addSubview(host)
        windows.append(window)

        return host
    }

    private func paint(_ revision: Int) {
        let done = expectation(description: "didPaint \(revision) resolved")
        let call = CAPPluginCall(
            callbackId: "paint-\(revision)",
            methodName: "didPaint",
            options: ["revision": revision],
            success: { _, _ in done.fulfill() },
            error: { _ in done.fulfill() }
        )

        plugin.didPaint(call!)
        wait(for: [done], timeout: 2)
    }

    func testNothingIsPaintedBeforeAnyRevisionExists() {
        XCTAssertFalse(plugin.hasPaintedActiveLayout)
        XCTAssertNil(plugin.activeRevision)
        XCTAssertNil(plugin.paintedRevision)
    }

    func testAPaintWithNoActiveRevisionIsNotYetPainted() {
        paint(1)

        XCTAssertEqual(plugin.paintedRevision, 1)
        XCTAssertNil(plugin.activeRevision)
        XCTAssertFalse(plugin.hasPaintedActiveLayout)
    }

    func testAnActiveRevisionWithNoPaintIsNotYetPainted() throws {
        plugin.attach(to: try sceneHost())

        plugin.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(plugin.activeRevision, 1)
        XCTAssertNil(plugin.paintedRevision)
        XCTAssertFalse(plugin.hasPaintedActiveLayout)
    }

    func testPaintingTheActiveRevisionLiftsTheGate() throws {
        plugin.attach(to: try sceneHost())
        plugin.layoutDidChange(animationDuration: 0)

        paint(1)

        XCTAssertTrue(plugin.hasPaintedActiveLayout)
    }

    func testAPaintBelowTheActiveRevisionKeepsTheGateClosed() throws {
        plugin.attach(to: sceneLessHost())
        plugin.layoutDidChange(animationDuration: 0)
        let host = try sceneHost(width: 430)
        plugin.attach(to: host)
        plugin.layoutDidChange(animationDuration: 0)
        XCTAssertEqual(plugin.activeRevision, 2)

        paint(1)

        XCTAssertFalse(plugin.hasPaintedActiveLayout)
    }

    func testTheHighestPaintedRevisionIsKept() throws {
        plugin.attach(to: try sceneHost())
        plugin.layoutDidChange(animationDuration: 0)

        paint(5)
        paint(2)

        XCTAssertEqual(plugin.paintedRevision, 5)
        XCTAssertTrue(plugin.hasPaintedActiveLayout)
    }

    func testEachPaintReportsProgress() {
        paint(1)
        paint(2)

        XCTAssertEqual(progress, 2)
    }

    func testAPaintCallWithoutARevisionResolvesAndRecordsNothing() {
        let done = expectation(description: "resolved")
        let call = CAPPluginCall(
            callbackId: "paint-none",
            methodName: "didPaint",
            options: [:],
            success: { _, _ in done.fulfill() },
            error: { _ in done.fulfill() }
        )

        plugin.didPaint(call!)
        wait(for: [done], timeout: 2)

        XCTAssertNil(plugin.paintedRevision)
        XCTAssertEqual(progress, 0)
    }

    func testTheActiveRevisionIsRecordedOnlyOnTheFirstForegroundActivePass() throws {
        plugin.attach(to: sceneLessHost())
        plugin.layoutDidChange(animationDuration: 0)
        XCTAssertNil(plugin.activeRevision)

        plugin.attach(to: try sceneHost(width: 430))
        plugin.layoutDidChange(animationDuration: 0)
        XCTAssertEqual(plugin.activeRevision, 2)

        plugin.attach(to: try sceneHost(width: 600))
        plugin.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(plugin.activeRevision, 2)
    }

    func testAnActivationThatChangesNothingLiftsTheGateAtOnce() throws {
        plugin.attach(to: sceneLessHost())
        plugin.layoutDidChange(animationDuration: 0)
        paint(1)
        XCTAssertFalse(plugin.hasPaintedActiveLayout)
        let before = progress

        plugin.attach(to: try sceneHost())
        plugin.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(plugin.activeRevision, 1)
        XCTAssertTrue(plugin.hasPaintedActiveLayout)
        XCTAssertEqual(progress, before + 1)
    }

    func testARepeatPassAfterTheActiveRevisionIsRecordedReportsNoProgress() throws {
        plugin.attach(to: try sceneHost())
        plugin.layoutDidChange(animationDuration: 0)
        let before = progress

        plugin.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(progress, before)
    }

    func testGetSnapshotResolvesWithNothingBeforeAnyLayout() {
        let done = expectation(description: "resolved")
        var resolved: CAPPluginCallResult?
        let call = CAPPluginCall(
            callbackId: "snapshot-none",
            methodName: "getSnapshot",
            options: [:],
            success: { result, _ in
                resolved = result
                done.fulfill()
            },
            error: { _ in done.fulfill() }
        )

        plugin.getSnapshot(call!)
        wait(for: [done], timeout: 2)

        XCTAssertNil(resolved?.data)
    }

    func testGetSnapshotResolvesWithTheLatestMessage() throws {
        plugin.attach(to: sceneLessHost(width: 412))
        plugin.layoutDidChange(animationDuration: 0)
        let done = expectation(description: "resolved")
        var data: [AnyHashable: Any]?
        let call = CAPPluginCall(
            callbackId: "snapshot",
            methodName: "getSnapshot",
            options: [:],
            success: { result, _ in
                data = result?.data
                done.fulfill()
            },
            error: { _ in done.fulfill() }
        )

        plugin.getSnapshot(call!)
        wait(for: [done], timeout: 2)

        let snapshot = try XCTUnwrap(data?["snapshot"] as? [String: Any])
        XCTAssertEqual(data?["revision"] as? Int, 1)
        XCTAssertEqual(snapshot["width"] as? Double, 412)
        XCTAssertNil(data?["cause"])
    }

    func testThereIsNoSavedSnapshotWhenNothingWasStored() {
        XCTAssertFalse(plugin.hasSavedSnapshot)
    }

    func testAStoredSnapshotIsSeenAtInit() {
        LayoutStore().save(
            LayoutSnapshot(
                width: 390,
                viewportHeight: 844,
                insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: 0, left: 0),
                statusChip: nil
            )
        )

        XCTAssertTrue(LayoutContextPlugin().hasSavedSnapshot)
    }
}
