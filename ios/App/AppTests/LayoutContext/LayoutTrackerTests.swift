import XCTest
import UIKit
import Capacitor
@testable import App

final class LayoutTrackerTests: XCTestCase {
    private let suite = "LayoutTrackerTests"
    private var defaults: UserDefaults!
    private var store: LayoutStore!
    private var tracker: LayoutTracker!
    private var regionCalls = 0

    private let bounds = CGRect(x: 0, y: 0, width: 466, height: 951)
    private let insets = UIEdgeInsets(top: 0, left: 0, bottom: 0, right: 84)
    private let chipRect = CGRect(x: 382, y: 0, width: 84, height: 174)
    private let camera = CGRect(x: 412, y: 20, width: 24, height: 24)

    override func setUp() {
        super.setUp()
        UserDefaults().removePersistentDomain(forName: suite)
        defaults = UserDefaults(suiteName: suite)
        store = LayoutStore(defaults: defaults)
        tracker = LayoutTracker(store: store)
        regionCalls = 0
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suite)
        defaults = nil
        store = nil
        tracker = nil
        super.tearDown()
    }

    @discardableResult
    private func pass(
        bounds: CGRect? = nil,
        isActive: Bool = true,
        duration: TimeInterval = 0,
        regions: [CGRect]? = nil
    ) -> LayoutTracker.Change? {
        let given = regions ?? [chipRect]
        return tracker.layoutPass(
            bounds: bounds ?? self.bounds,
            insets: insets,
            isActive: isActive,
            animationDuration: duration,
            regions: {
                self.regionCalls += 1
                return given
            }
        )
    }

    private func plain(width: CGFloat = 390) -> LayoutSnapshot {
        return LayoutSnapshot(
            width: width,
            viewportHeight: 844,
            insets: LayoutSnapshot.Insets(top: 47, right: 0, bottom: 34, left: 0),
            statusChip: nil
        )
    }

    func testTheFirstPassEmitsRevisionOneWithTheMeasurements() throws {
        let change = try XCTUnwrap(pass())

        XCTAssertEqual(change.revision, 1)
        XCTAssertEqual(change.snapshot.width, 466)
        XCTAssertEqual(change.snapshot.viewportHeight, 951)
        XCTAssertEqual(change.snapshot.insets.right, 84)
    }

    func testAnIdenticalPassEmitsNothing() {
        pass()

        XCTAssertNil(pass())
    }

    func testAChangedPassEmits() {
        pass()

        XCTAssertNotNil(pass(bounds: CGRect(x: 0, y: 0, width: 430, height: 951)))
    }

    func testAChangeThatIsOnlyTheChipStillEmits() {
        pass(regions: [])

        XCTAssertNotNil(pass())
    }

    func testZeroWidthGivesNil() {
        XCTAssertNil(pass(bounds: CGRect(x: 0, y: 0, width: 0, height: 951)))
    }

    func testZeroHeightGivesNil() {
        XCTAssertNil(pass(bounds: CGRect(x: 0, y: 0, width: 466, height: 0)))
    }

    func testAnUnreadablePassDoesNotConsumeARevision() throws {
        pass(bounds: .zero)

        XCTAssertEqual(try XCTUnwrap(pass()).revision, 1)
    }

    func testRevisionsGoUpByOne() throws {
        let first = try XCTUnwrap(pass())
        let second = try XCTUnwrap(pass(bounds: CGRect(x: 0, y: 0, width: 430, height: 951)))
        let third = try XCTUnwrap(pass(bounds: CGRect(x: 0, y: 0, width: 400, height: 951)))

        XCTAssertEqual([first.revision, second.revision, third.revision], [1, 2, 3])
    }

    func testTheCounterIsSharedAcrossAdoptLayoutPassAndTransitionDidBegin() throws {
        let adopted = try XCTUnwrap(tracker.adopt(plain()))
        let passed = try XCTUnwrap(pass())
        let begun = try XCTUnwrap(tracker.transitionDidBegin())

        XCTAssertEqual([adopted.revision, passed.revision, begun.revision], [1, 2, 3])
    }

    func testAdoptBeforeAnyReadRecords() {
        let revised = tracker.adopt(plain())

        XCTAssertEqual(revised?.revision, 1)
        XCTAssertEqual(revised?.snapshot, plain())
        XCTAssertEqual(tracker.latest, revised)
    }

    func testAdoptingAnEqualSnapshotReturnsLatestWithoutABump() {
        let first = tracker.adopt(plain())

        let again = tracker.adopt(plain())

        XCTAssertEqual(again, first)
        XCTAssertEqual(tracker.latest?.revision, 1)
    }

    func testAnAdoptedSnapshotSuppressesAMatchingFirstPass() {
        tracker.adopt(
            LayoutSnapshot(
                width: 466,
                viewportHeight: 951,
                insets: LayoutSnapshot.Insets(top: 0, right: 84, bottom: 0, left: 0),
                statusChip: nil
            )
        )

        XCTAssertNil(pass(isActive: false))
    }

    func testAnAdoptedSnapshotThatDiffersLetsTheNextPassEmitTheNextRevision() throws {
        tracker.adopt(plain())

        XCTAssertEqual(try XCTUnwrap(pass()).revision, 2)
    }

    func testEveryRecordedSnapshotIsSaved() throws {
        let change = try XCTUnwrap(pass())

        XCTAssertEqual(store.load(), change.snapshot)

        let adopted = plain()
        tracker.adopt(adopted)

        XCTAssertEqual(store.load(), adopted)
    }

    func testASnapshotRecordedMidTransitionIsSaved() throws {
        tracker.transitionDidBegin()

        let change = try XCTUnwrap(pass())

        XCTAssertEqual(store.load(), change.snapshot)
    }

    func testAnUnchangedPassDoesNotSave() {
        pass()
        let marker = plain(width: 1)
        store.save(marker)

        XCTAssertNil(pass())
        XCTAssertEqual(store.load(), marker)
    }

    func testANegativeDurationClampsToZero() throws {
        XCTAssertEqual(try XCTUnwrap(pass(duration: -0.3)).duration, 0)
    }

    func testANaNDurationClampsToZero() throws {
        XCTAssertEqual(try XCTUnwrap(pass(duration: .nan)).duration, 0)
    }

    func testAPositiveInfinityDurationClampsToZero() throws {
        XCTAssertEqual(try XCTUnwrap(pass(duration: .infinity)).duration, 0)
    }

    func testANegativeInfinityDurationClampsToZero() throws {
        XCTAssertEqual(try XCTUnwrap(pass(duration: -.infinity)).duration, 0)
    }

    func testAPositiveDurationPassesThrough() throws {
        XCTAssertEqual(try XCTUnwrap(pass(duration: 0.35)).duration, 0.35)
    }

    func testAPassIsALayoutWhenNoTransitionIsActive() throws {
        XCTAssertEqual(try XCTUnwrap(pass()).cause, .layout)
    }

    func testAPassDuringATransitionIsARotation() throws {
        tracker.transitionDidBegin()

        XCTAssertEqual(try XCTUnwrap(pass()).cause, .rotation)
    }

    func testNestedTransitionsStayTransitioningUntilTheLastEnds() {
        tracker.transitionDidBegin()
        tracker.transitionDidBegin()
        XCTAssertTrue(tracker.isTransitioning)

        tracker.transitionDidEnd()
        XCTAssertTrue(tracker.isTransitioning)

        tracker.transitionDidEnd()
        XCTAssertFalse(tracker.isTransitioning)
    }

    func testEndingMoreTimesThanBegunNeverGoesBelowZero() {
        tracker.transitionDidBegin()
        tracker.transitionDidEnd()
        tracker.transitionDidEnd()
        tracker.transitionDidEnd()

        XCTAssertEqual(tracker.activeTransitions, 0)

        tracker.transitionDidBegin()

        XCTAssertEqual(tracker.activeTransitions, 1)
    }

    func testRegionsAreNotReadWhileTransitioning() throws {
        tracker.transitionDidBegin()

        let change = try XCTUnwrap(pass())

        XCTAssertEqual(regionCalls, 0)
        XCTAssertNil(change.snapshot.statusChip)
    }

    func testRegionsAreNotReadWhenInactive() throws {
        let change = try XCTUnwrap(pass(isActive: false))

        XCTAssertEqual(regionCalls, 0)
        XCTAssertNil(change.snapshot.statusChip)
    }

    func testRegionsAreReadWhenActiveAndIdle() throws {
        let change = try XCTUnwrap(pass())

        XCTAssertEqual(regionCalls, 1)
        XCTAssertNotNil(change.snapshot.statusChip)
    }

    func testTheLearnedOffsetIsSavedFromACameraReading() {
        pass(regions: [chipRect, camera])

        XCTAssertEqual(store.loadOffset() ?? -1, 42, accuracy: 0.001)
    }

    func testTheLearnedOffsetIsSavedEvenWhenTheSnapshotIsUnchanged() {
        pass(regions: [chipRect, camera])
        store.saveOffset(1)

        XCTAssertNil(pass(regions: [chipRect, camera]))
        XCTAssertEqual(store.loadOffset() ?? -1, 42, accuracy: 0.001)
    }

    func testAStoredOffsetReachesTheChipAxis() throws {
        store.saveOffset(30)

        let chip = try XCTUnwrap(try XCTUnwrap(pass()).snapshot.statusChip)

        XCTAssertEqual(chip.axisX, 436, accuracy: 0.001)
    }

    func testBeginningATransitionWithAChipGivesAChiplessRotationChange() throws {
        let first = try XCTUnwrap(pass())
        var chipless = first.snapshot
        chipless.statusChip = nil

        let change = try XCTUnwrap(tracker.transitionDidBegin())

        XCTAssertEqual(change.snapshot, chipless)
        XCTAssertEqual(change.cause, .rotation)
        XCTAssertEqual(change.duration, 0)
        XCTAssertEqual(change.revision, first.revision + 1)
        XCTAssertEqual(store.load(), change.snapshot)
    }

    func testBeginningATransitionWithNoChipGivesNilAndNoBump() throws {
        let first = try XCTUnwrap(pass(isActive: false))

        XCTAssertNil(tracker.transitionDidBegin())
        XCTAssertEqual(tracker.latest?.revision, first.revision)
    }

    func testBeginningATransitionBeforeTheFirstReadGivesNil() {
        XCTAssertNil(tracker.transitionDidBegin())
        XCTAssertNil(tracker.latest)
    }

    func testAnIdenticalChiplessPassAfterBeginningEmitsNothing() {
        pass()
        tracker.transitionDidBegin()

        XCTAssertNil(pass())
    }

    private func nonFinitePass(field: Int, value: CGFloat) -> LayoutTracker.Change? {
        var w = bounds.width
        var h = bounds.height
        var top = insets.top
        var right = insets.right
        var bottom = insets.bottom
        var left = insets.left
        switch field {
        case 0: w = value
        case 1: h = value
        case 2: top = value
        case 3: right = value
        case 4: bottom = value
        default: left = value
        }
        return tracker.layoutPass(
            bounds: CGRect(x: 0, y: 0, width: w, height: h),
            insets: UIEdgeInsets(top: top, left: left, bottom: bottom, right: right),
            isActive: true,
            animationDuration: 0,
            regions: {
                self.regionCalls += 1
                return [self.chipRect, self.camera]
            }
        )
    }

    func testANonFiniteBoundsOrInsetFieldIsIgnoredAndSavesNothing() {
        let names = ["width", "height", "top", "right", "bottom", "left"]
        let values: [CGFloat] = [.nan, .infinity, -.infinity]

        for field in 0..<names.count {
            for value in values {
                let tracker0 = LayoutTracker(store: store)
                tracker = tracker0
                pass()
                let before = tracker.latest
                regionCalls = 0
                defaults.removeObject(forKey: LayoutStore.snapshotKey)
                defaults.removeObject(forKey: LayoutStore.offsetKey)

                let change = nonFinitePass(field: field, value: value)

                XCTAssertNil(change, "\(names[field]) = \(value)")
                XCTAssertEqual(tracker.latest, before, "\(names[field]) = \(value)")
                XCTAssertEqual(tracker.latest?.revision, before?.revision, "\(names[field]) = \(value)")
                XCTAssertNil(defaults.object(forKey: LayoutStore.snapshotKey), "\(names[field]) = \(value)")
                XCTAssertNil(defaults.object(forKey: LayoutStore.offsetKey), "\(names[field]) = \(value)")
            }
        }
    }

    func testANonFinitePassBetweenTwoIdenticalSnapshotsDoesNotReEmit() throws {
        let first = try XCTUnwrap(pass())

        XCTAssertNil(nonFinitePass(field: 0, value: .nan))
        XCTAssertNil(pass())
        XCTAssertEqual(tracker.latest?.revision, first.revision)
    }

    func testANonFinitePassDoesNotConsumeARevision() throws {
        let first = try XCTUnwrap(pass())

        XCTAssertNil(nonFinitePass(field: 3, value: .infinity))

        let next = try XCTUnwrap(pass(bounds: CGRect(x: 0, y: 0, width: 430, height: 951)))
        XCTAssertEqual(next.revision, first.revision + 1)
    }

    func testTheRegionClosureIsNotCalledForANonFinitePass() {
        XCTAssertNil(nonFinitePass(field: 1, value: -.infinity))
        XCTAssertNil(nonFinitePass(field: 2, value: .nan))

        XCTAssertEqual(regionCalls, 0)
    }
}
