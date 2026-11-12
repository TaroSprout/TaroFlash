---
lastUpdated: 2026-11-12T00:00:00Z
paths:
  - 'ios/App/AppTests/**'
  - 'ios/App/App.xcodeproj/**'
---

# iOS tests

**Owns writing and running a Swift test against the iOS app** — the `AppTests` XCTest target, what it
covers, and how it runs. Read once the work under test is done. Its `paths:` deviate from the hub's
because a Swift test shares none of the hub's Vitest triggers; the hub's
[A failing test accuses the source first](../test-authoring.md#a-failing-test-accuses-the-source-first)
binds here unchanged, and its Vitest sections don't apply.

## The target

- **One target.** Put every Swift unit test in `ios/App/AppTests/` as `<Subject>Tests.swift` — the
  hosted XCTest target `AppTests` (host `App`, shared `App` scheme) is the only test target.
- **Never hand-edit `project.pbxproj` to add a test file** — `AppTests` is a synchronized folder
  (objectVersion 77, Xcode 16+), so a file dropped into it joins the target with no project edit.
- **Deployment targets stay split** — an API a test needs above iOS 15 is used only inside
  `AppTests` (iOS 17), never by raising `App`'s iOS 15 target.
- **Imports are exactly** `import XCTest`, `import UIKit`, `import Capacitor`, `@testable import App`.
- **Never add Capacitor as a dependency of `AppTests`** — the host app already links it.

## Running

- **Run the suite from `ios/App`** against an iPhone simulator `xcrun simctl list devices available`
  actually lists, never a hardcoded device name:

  ```sh
  xcodebuild test -project App.xcodeproj -scheme App \
    -destination 'platform=iOS Simulator,name=<available iPhone>'
  ```

- **`vp install` first in a fresh worktree** — the Swift packages resolve through `node_modules`.
- **The build needs the gitignored `App/public/`, `App/capacitor.config.json`, and `App/config.xml`**
  — produce them with `vp build` then `cap sync ios`.
- **Placeholders stand in only for a unit-test run** — `App/public/index.html` holding
  `<html></html>`, `App/capacitor.config.json` holding `{}`, `App/config.xml` holding a bare
  `<widget/>`.
- **Delete every placeholder once the run ends, and never stage one.**
- **CI runs `AppTests` in `build-ios`, on macOS runners, only when a native path changes** — CI gates
  the merge.
- **A branch carrying a Swift change runs `xcodebuild test` locally before it leaves your hands** —
  local gates the handoff.

## What a unit test covers

- **Logic under test lives in a plain Swift type or enum outside the `CAPPlugin` subclass** (e.g.
  `LayoutReport` in `ios/App/App/LayoutContextPlugin.swift`), with the plugin, UIKit, and
  `WKWebView` glue left as a thin caller of it.
- **Test that type blackbox through its API** — never instantiate a plugin, a `WKWebView`, or a view
  controller to reach it.
- **Bridge, UIKit, and `WKWebView` behaviour is UI/simulator territory with no harness yet
  (TARO-561)** — leave it out of `AppTests` and name the uncovered path in your report, never stand
  up a UI-test target or fake the Capacitor bridge to cover it.

## Objective-C exceptions

- **Never rely on `try?` to catch an Objective-C exception** — `JSONSerialization.data(withJSONObject:)`
  raises `NSInvalidArgumentException` on NaN, Infinity, or a `Date`, and aborts the whole runner.
- **Every path serializing a computed or caller-supplied value gets a test feeding it NaN and
  Infinity** that asserts the nil or empty result the source promises.
- **An exception-path test that crashes the runner is a source bug** — stop and report it per the
  hub, never delete, skip, or weaken the test.

## Cross-language contracts

- **A Swift test pins the shape the TS consumer requires** — the exact keys and value types a plugin
  message or start value must carry for its parser (e.g. `parseReport` in
  `src/layout-context/measurers/native.ts`) to accept it.
- **Each side keeps its own test** — the XCTest pins what the Swift producer emits, the Vitest test
  pins what the TS parser accepts, and neither stands in for the other.
- **A change to a shared shape updates both sides' tests in the same branch.**
