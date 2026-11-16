import XCTest
import UIKit
import WebKit
import Capacitor
@testable import App

final class StartScriptTests: XCTestCase {
    private let prefix = "window.__LAYOUT_START__ = "

    private func revised(_ revision: Int, width: CGFloat = 390) -> LayoutObserver.Revised {
        let snapshot = LayoutSnapshot(
            width: width,
            viewportHeight: 844,
            insets: LayoutSnapshot.Insets(top: 47, right: 5, bottom: 34, left: 3),
            statusChip: nil
        )

        return LayoutObserver.Revised(revision: revision, snapshot: snapshot)
    }

    func testSourceAssignsTheMessageJSONToTheStartGlobal() throws {
        let source = try XCTUnwrap(StartScript.source(for: revised(3)))

        XCTAssertTrue(source.hasPrefix(prefix))
        XCTAssertTrue(source.hasSuffix(";"))

        let json = String(source.dropFirst(prefix.count).dropLast())
        let object = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
        let snapshot = try XCTUnwrap(object["snapshot"] as? [String: Any])

        XCTAssertEqual(Set(object.keys), ["revision", "snapshot"])
        XCTAssertEqual(object["revision"] as? Int, 3)
        XCTAssertEqual(snapshot["width"] as? Double, 390)
        XCTAssertEqual(snapshot["viewport_height"] as? Double, 844)
    }

    func testSourceCarriesNoCauseOrDuration() throws {
        let source = try XCTUnwrap(StartScript.source(for: revised(1)))

        XCTAssertFalse(source.contains("\"cause\""))
        XCTAssertFalse(source.contains("\"duration\""))
    }

    func testInstallAddsOneDocumentStartScriptForTheMainFrame() throws {
        let controller = WKUserContentController()

        StartScript().install(revised(1), into: controller)

        let installed = try XCTUnwrap(controller.userScripts.first)
        XCTAssertEqual(controller.userScripts.count, 1)
        XCTAssertEqual(installed.injectionTime, .atDocumentStart)
        XCTAssertTrue(installed.isForMainFrameOnly)
        XCTAssertTrue(installed.source.hasPrefix(prefix))
        XCTAssertTrue(installed.source.contains("\"revision\":1"))
    }

    func testInstallingAgainReplacesTheEarlierScript() {
        let controller = WKUserContentController()
        let script = StartScript()
        script.install(revised(1), into: controller)

        script.install(revised(2, width: 430), into: controller)

        XCTAssertEqual(controller.userScripts.count, 1)
        XCTAssertTrue(controller.userScripts.first?.source.contains("\"revision\":2") == true)
        XCTAssertTrue(controller.userScripts.first?.source.contains("\"revision\":1") == false)
    }

    func testInstallLeavesOtherScriptsInPlace() {
        let controller = WKUserContentController()
        let other = WKUserScript(source: "window.other = 1;", injectionTime: .atDocumentEnd, forMainFrameOnly: false)
        controller.addUserScript(other)
        let script = StartScript()

        script.install(revised(1), into: controller)
        script.install(revised(2), into: controller)

        XCTAssertEqual(controller.userScripts.count, 2)
        XCTAssertTrue(controller.userScripts.contains { $0 === other })
    }

    func testInstallingNothingRemovesItsEarlierScriptAndKeepsOthers() {
        let controller = WKUserContentController()
        let other = WKUserScript(source: "window.other = 1;", injectionTime: .atDocumentEnd, forMainFrameOnly: false)
        controller.addUserScript(other)
        let script = StartScript()
        script.install(revised(1), into: controller)

        script.install(nil, into: controller)

        XCTAssertEqual(controller.userScripts.count, 1)
        XCTAssertTrue(controller.userScripts.first === other)
    }
}
