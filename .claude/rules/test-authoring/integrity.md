---
lastUpdated: 2026-11-12T00:00:00Z
paths:
  - 'tests/**/*'
  - 'vite.config.ts'
  - 'supabase/functions/**/*.test.ts'
  - 'ios/App/AppTests/**'
---

# Test integrity

**Owns conflicts, incorrect assertions, and redundant coverage across a batch of changed test
files** — read relationally, against each other and against the source, not line by line. Read by
`review-work`'s `test-integrity` concern over a diff's full changed test files; the hub
[`test-authoring`](../test-authoring.md) owns everything about writing one test in isolation. Its
`paths:` add `ios/App/AppTests/**` to the hub's because every section here holds for a Swift test
too, and `## iOS tests` holds only for one.

## Cross-test conflicts

- Two changed tests asserting different expected values for the same behavior, input, or code path
  is a conflict — name both files and the contradiction; the fix corrects whichever side disagrees
  with the source's actual contract, never both left standing.

## Assertion correctness

- An assertion that contradicts what the source under test actually does fails, regardless of which
  test landed first or which branch wrote it — read the source, not the sibling test, to decide which
  side is wrong.
- An assertion that would pass for more than one real outcome (a broad match standing in for the
  specific value under test, a check the exercised code path can't actually fail) manufactures
  coverage without catching the behavior — flag it, especially when another changed test in the same
  batch already asserts the same path concretely.

## Redundant coverage

- Two changed tests exercising the identical path and input with equivalent assertions are redundant
  — collapse to one, or require the newer one to name the distinct case (an edge value, an error
  branch, a different starting state) it actually adds.

## iOS tests

Every section above applies to a changed `ios/App/AppTests/**` file unchanged; these add what only a
Swift test can get wrong. The [`ios`](./ios.md) spoke owns how one is written.

- A test labelled for one outcome (`testReturnsNilForNaN`) whose body runs a different path — a
  finite input, the plugin wrapper instead of the pure type — fails, since the label promises
  coverage the run never exercises.
- An assertion on a path that raises an Objective-C exception (`JSONSerialization` fed NaN,
  Infinity, or a `Date`, guarded only by `try?`) is incorrect — the runner aborts before the
  assertion is read, so require the source fix the [`ios`](./ios.md#objective-c-exceptions) spoke
  names, never a deleted or skipped test.
- A changed Swift producer shape (a plugin message or start value) is held against the TS parser
  that consumes it (e.g. `parseReport` in `src/layout-context/measurers/native.ts`) and that
  parser's Vitest test — a key, value type, or optionality the two sides disagree on is a
  cross-language conflict; name the XCTest, the Vitest test, and the field.
- A shared shape the batch changed on one side only — the Swift producer and its XCTest updated, the
  TS parser's test still pinning the old shape, or the reverse — is contract drift, even when both
  suites pass on their own.
