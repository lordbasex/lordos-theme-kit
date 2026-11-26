# Performance rules (LordOS 0.8.9.6.2)

Source: LordOS `docs/THEMES-GUIDE.md` §2 "Performance rules", `docs/LAYERS.md`.

Everything runs on lord-server's main thread, which also composites the screen and serves Linux apps: **a slow theme
makes the whole desktop slow**.

- **No React render per frame.** Moving and resizing are already in C. To animate, change one style from a timer or
  `requestAnimationFrame` with `lord.setStyle(ref.current.id, 'opacity' | 'rotate' | 'scaleX' | 'scaleY' | …, value)`
  (engine keys, not a CSS `transform` string: an unknown key changes nothing and is logged once). Stop the loop when
  the animation ends or the surface hides; don't start it with reduce motion.
- `transform` scale and rotate are cheap: the subtree is rasterized once and composited (freed 30 s after last use).
- **Blur costs**: `backdropFilter: blur(r)` reads a 2×r margin, and any change touching it repaints the whole surface.
  Few, small blurred surfaces; none with `effects: false`.
- **Subscribe narrowly**: `useStore(store, selector)`; `useTrackedSettings()` re-renders only for the settings read; a
  clock re-renders only its own text (`useClock(format, 1000)` in a small component).
- **Don't poll** when a store exists (sound, battery, Bluetooth, displays arrive as events); 5 s is the upper bound.
- No CSS animations, dashed borders, skew or 3D in the style subset. An unknown style key logs
  `js: unsupported style '<key>'` once.
- Idle means idle: no `requestAnimationFrame` loop left running when nothing moves.

Debugging: `/var/log/lordos/users/<user>/shell.log` (the `js:` lines and stacks) and `compositor.log`; a standalone
lord-server logs to its terminal; headless runs to `~/.cache/lordos/`. `lord-server --profile` for per-primitive
timings.
