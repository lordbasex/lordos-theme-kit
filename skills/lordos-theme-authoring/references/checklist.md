# Checklist before sharing a theme

Source: LordOS `docs/THEMES-GUIDE.md` §5 ("Checklist before sharing a theme"), plus the kit's steps. The issue that
`/lordos-theme publish` writes repeats this list; the kit ticks what it checked by itself.

Automatic:

- [ ] `/lordos-theme check`: no errors (and read every warning).
- [ ] `/lordos-theme screenshot`: as a community theme, light, dark and Arabic start in the restricted realm and finish
      their tour with no `TypeError`/`ReferenceError` and no refused call.
- [ ] `/lordos-theme package`: the `.zip` and its SHA-256.

On a real development session (screenshots with `screendump` or the Screenshots app):

- [ ] **Both kinds of window**: LordOS apps (the Terminal for a transparent one, Settings, Files) and Linux apps with and
      without their own frame (`args.csd`), the window menu from a right click on an app's own bar, an app opening at
      the size it asked for (`chrome`).
- [ ] **Menus**: every app's menus reachable, the Window menu works, menus never under the Dock or off screen.
- [ ] **Light and dark**, every accent, transparency on and off.
- [ ] **Right to left**: rows mirrored, `textAlign: 'start'`, menus opening inwards, mouse-driven pieces in
      `direction: 'ltr'`.
- [ ] **Translations**: no hard-coded text; long translations truncate with an ellipsis.
- [ ] **Accessibility**: readable `text`/`textDim` on every background in both modes; reduce motion respected; Escape
      closes what the keyboard opened; targets big enough for a touchpad.
- [ ] **Several displays**: wallpaper on each, work areas right, maximize on a second display, unplug and plug back,
      mirror mode, one display at 150 %.
- [ ] **The work area follows the bars and the Dock** live.
- [ ] **Performance**: smooth dragging and resizing with your blur; nothing re-renders when idle.
- [ ] **Theme switch both ways** with windows open (into yours and back to Lord Flow).
- [ ] **Login and lock screen** untouched; nothing imitates them.
- [ ] **Notifications, search, permission prompts and the power dialog** look right with your tokens, and the privacy
      indicators are visible.
- [ ] **Provenance**: PROVENANCE.md says what inspired it, what was written new, any reused code and its licence.
- [ ] **No personal data** in the screenshots (the `--full` tour shows the person's name, user, host and disks).
