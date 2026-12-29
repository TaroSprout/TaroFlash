---
lastUpdated: 2026-12-29T00:00:00Z
paths:
  - 'src/**/*.{ts,vue}'
---

# Animations

**Owns how an animation is sequenced, transitioned, and where its code lives.** Reaches you editing
any `.ts`/`.vue` file that animates something.

## Sequencing

- **Prefer animation-completion hooks over wall-clock waits** — emit from the hook's `onComplete` so
  timing stays in sync if the animation changes.

```ts
await new Promise((resolve) => {
  gsap.to(el, { duration: 0.4, opacity: 0, onComplete: resolve })
})
```

- **Extract a duration into a named constant** when it's referenced in more than one place, rather
  than repeating the magic number.

## Motion policy

- **Write a tween's duration in raw seconds or `DURATIONS[n].s`, never multiplied by a tier
  factor** — the motion store scales GSAP's global timeline by the tier once, so a hand-scaled
  duration is scaled twice.
- **Name a vocabulary easing by its token (`ease: 'spring'`, `'out'`)** rather than repeating its
  GSAP curve — the motion store registers every `EASINGS` entry with GSAP under its token name.
- **Wrap a GSAP tween or delayed call that times something other than motion in `onWallClock`**
  (`src/utils/motion/wall-clock.ts`) — a hold that gates an action, or a stagger tuned in real
  seconds, otherwise speeds up with the tier.
- **Write a hold inside a motion — a tween's `delay`, a dwell step in a timeline — as
  `wallSeconds(s)`** (`src/utils/motion/wall-clock.ts`), not `onWallClock`, which would unscale
  the motion around it too.
- **Read reduced motion from the motion store** — `prefers_reduced_motion` to skip or collapse a
  motion, `quiet` to drop a decorative flourish that the minimal tier also bans — never from
  `window.matchMedia`.
- **Read reduced motion through `useMatchMedia('reduced-motion')` (`@/platform/media-query`) in
  code kept free of Pinia**, such as the scroll region.
- **Read reduced motion through `watchMedia('reduced-motion', onChange)` (`@/platform/media-query`)
  in code kept free of both Pinia and Vue**, such as the finish engine host.
- **Return the GSAP tween or timeline from an animation util** instead of wrapping it in a handle;
  a mid-point a caller awaits is a timeline label.
- **Await a motion that something may kill through `settled()`**
  (`src/utils/motion/interrupt.ts`), never its bare `then()` — a killed GSAP animation never
  resolves `then()`.
- **Stop a motion that should land on its stylesheet rest with `handBack()`**, and one that should
  finish where it was heading with `progress(1)`.
- **Track a component's in-flight motions with `useMotionScope()` only when reverting them on
  unmount is harmless** — a revert also rewinds finished motions to their pre-animation styles,
  which jumps an element still painting through a parent's leave transition.

## Co-animated properties

- **Give a property gated by a second, concurrently-animated property a diverging easing curve**
  (blur gated by opacity, a shadow gated by scale, …) — sharing a curve makes the gated property peak
  exactly when the gate suppresses it, so it renders without ever being seen.

## Transform cleanup

- **Add `clearProps: 'transform'`** to any tween that animates a transform-family property (`x`, `y`,
  `rotation`, `scale`, …) on an element that also carries a class-driven transform (`rotate-6
scale-75`) — a GSAP tween writes the whole inline `transform` style and leaves it in place after
  completing, permanently outranking the resting CSS transform even though the classes stay applied.

## File structure

- **Put animation functions in `src/utils/animations/`**, named after the element or effect they
  animate (`modal.ts`, `phone.ts`, `blur.ts`).
- **Put the game's own animation functions in `src/game/` instead** — a move every object shares in
  `stage/`, a scene's custom move in that scene's folder.

## Transitions

- **Wire `<Transition>` with `:css="false"` and JS hooks** (`@enter`, `@leave`) that delegate to the
  helpers above.
- **Never write `*-enter-active` / `*-leave-to` class rules in a `<style>` block**, even though Vue
  supports it — mixing CSS-class transitions with GSAP gives inconsistent feel and hides the timing.
- **Prefer a simultaneous swap over `out-in`** — entering and leaving panes overlapping, not the
  sequential two-step `out-in` reads as.
- **Adapt the existing util rather than deleting it** when a transition needs reworking.
- **Size a simultaneous swap's container to the entering pane's own content**, not a fixed/
  `min-height` wrapper — stack the two panes on the same `grid-area` inside a `display: grid`
  container instead of absolutely positioning either one; a `min-height` wrapper with an
  absolutely-positioned pane inside it clips content taller than the guessed minimum.

## Sequencing dependent work

- **Inside a reducer-driven feature (study session), dispatch the completion as an input instead of
  awaiting it.**
- **Make the state-transition function `async` and resolve it from the real GSAP completion, then
  `await` it**, when something must happen after a transition — keep the synchronous effect
  synchronous; only the returned promise is deferred, so non-awaiting callers are unaffected.
- **Don't suppress native browser behaviour to dodge a mid-animation glitch** (e.g.
  `focus({ preventScroll: true })` to avoid a scroll jump) — sequence the work after the animation
  settles so it reads final positions instead.
  </content>
