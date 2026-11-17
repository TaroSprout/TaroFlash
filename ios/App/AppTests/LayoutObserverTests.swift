import XCTest
import UIKit
import Capacitor
@testable import App

private final class FakeOcclusionSource: OcclusionSource {
    var regions: [CGRect] = []
    private(set) var reads = 0

    @MainActor func regions(in view: UIView) -> [CGRect] {
        reads += 1

        return regions
    }
}

private final class HostView: UIView {
    var insets = UIEdgeInsets(top: 0, left: 0, bottom: 0, right: 84)
    private(set) var layoutRequests = 0

    override var safeAreaInsets: UIEdgeInsets { return insets }

    override func setNeedsLayout() {
        layoutRequests += 1
        super.setNeedsLayout()
    }
}

private final class FakeCoordinator: NSObject, UIViewControllerTransitionCoordinator {
    private(set) var completion: ((UIViewControllerTransitionCoordinatorContext) -> Void)?

    func finish() {
        completion?(self)
    }

    func animate(
        alongsideTransition animation: ((UIViewControllerTransitionCoordinatorContext) -> Void)?,
        completion: ((UIViewControllerTransitionCoordinatorContext) -> Void)? = nil
    ) -> Bool {
        self.completion = completion

        return true
    }

    func animateAlongsideTransition(
        in view: UIView?,
        animation: ((UIViewControllerTransitionCoordinatorContext) -> Void)?,
        completion: ((UIViewControllerTransitionCoordinatorContext) -> Void)? = nil
    ) -> Bool {
        return true
    }

    func notifyWhenInteractionEnds(_ handler: @escaping (UIViewControllerTransitionCoordinatorContext) -> Void) {}
    func notifyWhenInteractionChanges(_ handler: @escaping (UIViewControllerTransitionCoordinatorContext) -> Void) {}

    var isAnimated: Bool { return true }
    var presentationStyle: UIModalPresentationStyle { return .none }
    var initiallyInteractive: Bool { return false }
    var isInterruptible: Bool { return false }
    var isInteractive: Bool { return false }
    var isCancelled: Bool { return false }
    var transitionDuration: TimeInterval { return 0.3 }
    var percentComplete: CGFloat { return 0 }
    var completionVelocity: CGFloat { return 1 }
    var completionCurve: UIView.AnimationCurve { return .easeInOut }
    var containerView: UIView { return UIView() }
    var targetTransform: CGAffineTransform { return .identity }

    func viewController(forKey key: UITransitionContextViewControllerKey) -> UIViewController? { return nil }
    func view(forKey key: UITransitionContextViewKey) -> UIView? { return nil }
}

@MainActor
final class LayoutObserverTests: XCTestCase {
    private let suite = "LayoutObserverTests"
    private let accuracy: CGFloat = 0.001

    private var defaults: UserDefaults!
    private var store: LayoutStore!
    private var source: FakeOcclusionSource!
    private var center: NotificationCenter!
    private var observer: LayoutObserver!
    private var window: UIWindow!
    private var host: HostView!
    private var changes: [LayoutObserver.Change] = []

    private let chipFrame = CGRect(x: 867, y: 0, width: 84, height: 84)

    override func setUp() {
        super.setUp()
        UserDefaults().removePersistentDomain(forName: suite)
        defaults = UserDefaults(suiteName: suite)
        store = LayoutStore(defaults: defaults)
        source = FakeOcclusionSource()
        center = NotificationCenter()
        changes = []
        observer = LayoutObserver(source: source, store: store, center: center)
        observer.onChange = { [unowned self] change in self.changes.append(change) }
        host = HostView(frame: CGRect(x: 0, y: 0, width: 951, height: 669))
        observer.hostView = host
    }

    override func tearDown() {
        window?.isHidden = true
        window = nil
        host = nil
        observer = nil
        defaults.removePersistentDomain(forName: suite)
        defaults = nil
        super.tearDown()
    }

    private var activeScene: UIWindowScene? {
        return UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
    }

    private func attachToActiveScene() throws {
        let scene = try XCTUnwrap(activeScene, "the test host has no foregroundActive scene")
        window = UIWindow(windowScene: scene)
        window.addSubview(host)
    }

    private func attachWithoutAScene() {
        window = UIWindow(frame: CGRect(x: 0, y: 0, width: 951, height: 669))
        window.addSubview(host)
    }

    private func resize(width: CGFloat, height: CGFloat) {
        host.frame = CGRect(x: 0, y: 0, width: width, height: height)
    }

    func testAPassWithoutAHostViewEmitsNothing() {
        observer.hostView = nil

        observer.layoutDidChange(animationDuration: 0)

        XCTAssertTrue(changes.isEmpty)
        XCTAssertNil(observer.latest)
    }

    func testAPassOutsideAWindowEmitsNothing() {
        observer.layoutDidChange(animationDuration: 0)

        XCTAssertTrue(changes.isEmpty)
    }

    func testAPassOnAnEmptyViewEmitsNothing() {
        attachWithoutAScene()
        resize(width: 0, height: 0)

        observer.layoutDidChange(animationDuration: 0)

        XCTAssertTrue(changes.isEmpty)
    }

    func testTheFirstPassEmitsRevisionOneWithTheViewMeasurements() throws {
        attachWithoutAScene()
        host.insets = UIEdgeInsets(top: 47, left: 3, bottom: 34, right: 5)

        observer.layoutDidChange(animationDuration: 0)

        let change = try XCTUnwrap(changes.first)
        XCTAssertEqual(change.revision, 1)
        XCTAssertEqual(change.snapshot.width, 951)
        XCTAssertEqual(change.snapshot.viewportHeight, 669)
        XCTAssertEqual(change.snapshot.insets, LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3))
        XCTAssertEqual(change.cause, .layout)
    }

    func testAnIdenticalPassEmitsNothing() {
        attachWithoutAScene()

        observer.layoutDidChange(animationDuration: 0)
        observer.layoutDidChange(animationDuration: 0)
        observer.layoutDidChange(animationDuration: 0.3)

        XCTAssertEqual(changes.count, 1)
        XCTAssertEqual(observer.latest?.revision, 1)
    }

    func testEachChangeBumpsTheRevisionByOne() {
        attachWithoutAScene()

        observer.layoutDidChange(animationDuration: 0)
        resize(width: 500, height: 669)
        observer.layoutDidChange(animationDuration: 0)
        host.insets = UIEdgeInsets(top: 20, left: 0, bottom: 0, right: 84)
        observer.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(changes.map { $0.revision }, [1, 2, 3])
        XCTAssertEqual(observer.latest?.revision, 3)
    }

    func testAChangeThatIsOnlyTheChipStillBumpsTheRevision() throws {
        try attachToActiveScene()
        observer.layoutDidChange(animationDuration: 0)

        source.regions = [chipFrame]
        observer.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(changes.map { $0.revision }, [1, 2])
        XCTAssertNil(changes[0].snapshot.statusChip)
        XCTAssertNotNil(changes[1].snapshot.statusChip)
    }

    func testADurationIsPassedThroughWhenPositive() {
        attachWithoutAScene()

        observer.layoutDidChange(animationDuration: 0.35)

        XCTAssertEqual(changes.first?.duration, 0.35)
    }

    func testTheDurationIsClampedToZeroWhenNotPositiveAndFinite() {
        attachWithoutAScene()
        let bad: [TimeInterval] = [0, -0.3, .nan, .infinity, -.infinity]

        for (index, duration) in bad.enumerated() {
            resize(width: CGFloat(400 + index), height: 669)
            observer.layoutDidChange(animationDuration: duration)
        }

        XCTAssertEqual(changes.count, bad.count)
        XCTAssertTrue(changes.allSatisfy { $0.duration == 0 })
    }

    func testAPassDuringATransitionIsARotationWithNoChipAndNoRegionRead() throws {
        try attachToActiveScene()
        source.regions = [chipFrame]
        let coordinator = FakeCoordinator()

        observer.willTransition(with: coordinator)
        resize(width: 669, height: 951)
        observer.layoutDidChange(animationDuration: 0.4)

        let change = try XCTUnwrap(changes.first)
        XCTAssertTrue(observer.isTransitioning)
        XCTAssertEqual(change.cause, .rotation)
        XCTAssertNil(change.snapshot.statusChip)
        XCTAssertEqual(source.reads, 0)
    }

    func testAPassAfterTheTransitionEndsIsALayoutAgainAndReadsRegions() throws {
        try attachToActiveScene()
        source.regions = [chipFrame]
        let coordinator = FakeCoordinator()
        observer.willTransition(with: coordinator)
        resize(width: 669, height: 951)
        observer.layoutDidChange(animationDuration: 0)

        coordinator.finish()
        source.regions = [CGRect(x: 585, y: 0, width: 84, height: 84)]
        observer.layoutDidChange(animationDuration: 0)

        XCTAssertFalse(observer.isTransitioning)
        XCTAssertEqual(changes.last?.cause, .layout)
        XCTAssertNotNil(changes.last?.snapshot.statusChip)
        XCTAssertEqual(source.reads, 1)
    }

    func testEndingATransitionAsksTheHostViewForAnotherLayout() {
        let coordinator = FakeCoordinator()
        observer.willTransition(with: coordinator)
        let before = host.layoutRequests

        coordinator.finish()

        XCTAssertEqual(host.layoutRequests, before + 1)
    }

    func testOverlappingTransitionsStayTransitioningUntilTheLastEnds() {
        let first = FakeCoordinator()
        let second = FakeCoordinator()
        observer.willTransition(with: first)
        observer.willTransition(with: second)

        first.finish()
        XCTAssertTrue(observer.isTransitioning)

        second.finish()
        XCTAssertFalse(observer.isTransitioning)
    }

    func testEveryChangeIsSavedIncludingOneMidTransition() throws {
        attachWithoutAScene()
        observer.layoutDidChange(animationDuration: 0)
        XCTAssertEqual(store.load(), observer.latest?.snapshot)

        observer.willTransition(with: FakeCoordinator())
        resize(width: 669, height: 951)
        observer.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(changes.last?.cause, .rotation)
        XCTAssertEqual(store.load()?.width, 669)
        XCTAssertEqual(store.load(), observer.latest?.snapshot)
    }

    func testAnUnchangedPassSavesNothingNew() {
        attachWithoutAScene()
        observer.layoutDidChange(animationDuration: 0)
        defaults.removeObject(forKey: LayoutStore.snapshotKey)

        observer.layoutDidChange(animationDuration: 0)

        XCTAssertNil(store.load())
    }

    func testAChipPassOnAnActiveSceneReportsTheChipWithItsAxis() throws {
        try attachToActiveScene()
        source.regions = [chipFrame]

        observer.layoutDidChange(animationDuration: 0)

        let chip = try XCTUnwrap(changes.first?.snapshot.statusChip)
        XCTAssertEqual(chip.x, chipFrame.minX)
        XCTAssertEqual(chip.width, chipFrame.width)
        XCTAssertEqual(chip.axisX, chipFrame.midX, accuracy: accuracy)
    }

    func testTheLearnedOffsetIsSavedWhenACameraIsPresent() throws {
        try attachToActiveScene()
        let camera = CGRect(x: 900, y: 20, width: 24, height: 24)
        source.regions = [chipFrame, camera]

        observer.layoutDidChange(animationDuration: 0)

        let expected = chipFrame.maxX - camera.midX
        XCTAssertEqual(try XCTUnwrap(store.loadOffset()), expected, accuracy: accuracy)
        XCTAssertEqual(try XCTUnwrap(changes.first?.snapshot.statusChip).axisX, camera.midX, accuracy: accuracy)
    }

    func testTheStoredOffsetPlacesTheAxisWhenNoCameraIsPresent() throws {
        try attachToActiveScene()
        store.saveOffset(30)
        source.regions = [chipFrame]

        observer.layoutDidChange(animationDuration: 0)

        let chip = try XCTUnwrap(changes.first?.snapshot.statusChip)
        XCTAssertEqual(chip.axisX, chipFrame.maxX - 30, accuracy: accuracy)
    }

    func testAnImplausibleRegionGivesNoChip() throws {
        try attachToActiveScene()
        source.regions = [CGRect(x: 100, y: 300, width: 84, height: 84)]

        observer.layoutDidChange(animationDuration: 0)

        XCTAssertNil(changes.first?.snapshot.statusChip)
        XCTAssertEqual(source.reads, 1)
    }

    func testAWindowOutsideAnActiveSceneGivesNoChipAndReadsNoRegions() {
        attachWithoutAScene()
        source.regions = [chipFrame]

        observer.layoutDidChange(animationDuration: 0)

        XCTAssertNil(changes.first?.snapshot.statusChip)
        XCTAssertEqual(source.reads, 0)
    }

    func testAdoptingASnapshotTheFirstPassMatchesSuppressesThatPass() {
        attachWithoutAScene()
        let snapshot = LayoutSnapshot(
            width: 951,
            viewportHeight: 669,
            insets: LayoutSnapshot.Insets(top: 0, right: 84, bottom: 0, left: 0),
            statusChip: nil
        )

        let adopted = observer.adopt(snapshot)
        observer.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(adopted, LayoutObserver.Revised(revision: 1, snapshot: snapshot))
        XCTAssertTrue(changes.isEmpty)
        XCTAssertEqual(observer.latest?.revision, 1)
    }

    func testAdoptingASnapshotTheFirstPassDiffersFromEmitsTheNextRevision() {
        attachWithoutAScene()
        let chip = LayoutSnapshot.Chip(x: 867, y: 0, width: 84, height: 84, axisX: 909)
        let snapshot = LayoutSnapshot(
            width: 951,
            viewportHeight: 669,
            insets: LayoutSnapshot.Insets(top: 0, right: 84, bottom: 0, left: 0),
            statusChip: chip
        )

        observer.adopt(snapshot)
        observer.layoutDidChange(animationDuration: 0)

        XCTAssertEqual(changes.map { $0.revision }, [2])
        XCTAssertNil(changes.first?.snapshot.statusChip)
    }

    func testAdoptingTheCurrentSnapshotAgainReturnsItWithoutANewRevision() {
        let snapshot = LayoutSnapshot(
            width: 390,
            viewportHeight: 844,
            insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: 0, left: 0),
            statusChip: nil
        )
        observer.adopt(snapshot)

        let again = observer.adopt(snapshot)

        XCTAssertEqual(again?.revision, 1)
        XCTAssertEqual(observer.latest?.revision, 1)
    }

    func testAdoptingSavesTheSnapshot() {
        let snapshot = LayoutSnapshot(
            width: 390,
            viewportHeight: 844,
            insets: LayoutSnapshot.Insets(top: 0, right: 0, bottom: 0, left: 0),
            statusChip: nil
        )

        observer.adopt(snapshot)

        XCTAssertEqual(store.load(), snapshot)
    }

    func testActivatingTheHostsSceneAsksForAnotherLayout() throws {
        try attachToActiveScene()
        let scene = try XCTUnwrap(window.windowScene)
        let before = host.layoutRequests

        center.post(name: UIScene.didActivateNotification, object: scene)

        XCTAssertEqual(host.layoutRequests, before + 1)
    }

    func testANonSceneNotificationDoesNothing() throws {
        try attachToActiveScene()
        let before = host.layoutRequests

        center.post(name: UIScene.didActivateNotification, object: NSObject())

        XCTAssertEqual(host.layoutRequests, before)
    }

    func testActivatingASceneTheHostIsNotInDoesNothing() throws {
        attachWithoutAScene()
        let scene = try XCTUnwrap(activeScene)
        let before = host.layoutRequests

        center.post(name: UIScene.didActivateNotification, object: scene)

        XCTAssertEqual(host.layoutRequests, before)
    }
}
