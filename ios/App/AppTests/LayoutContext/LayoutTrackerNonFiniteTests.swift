import XCTest
import UIKit
import Capacitor
@testable import App

final class LayoutTrackerNonFiniteTests: XCTestCase {
    private let suite = "LayoutTrackerNonFiniteTests"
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
    private func pass(bounds: CGRect? = nil) -> LayoutTracker.Change? {
        return tracker.layoutPass(
            bounds: bounds ?? self.bounds,
            insets: insets,
            isActive: true,
            animationDuration: 0,
            regions: {
                self.regionCalls += 1
                return [self.chipRect]
            }
        )
    }

    private func nonFinitePass(field: Int, value: CGFloat) -> LayoutTracker.Change? {
        var boundsWidth = bounds.width
        var boundsHeight = bounds.height
        var top = insets.top
        var right = insets.right
        var bottom = insets.bottom
        var left = insets.left
        switch field {
        case 0: boundsWidth = value
        case 1: boundsHeight = value
        case 2: top = value
        case 3: right = value
        case 4: bottom = value
        default: left = value
        }
        return tracker.layoutPass(
            bounds: CGRect(x: 0, y: 0, width: boundsWidth, height: boundsHeight),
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
