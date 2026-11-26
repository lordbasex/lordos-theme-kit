# Provenance: THIRD_PARTY.md, NOTICE and the issue section

LordOS's rule (docs/drafts/COMMUNITY-THEMES.md, "How we treat other projects' designs"): we take the idea, we never copy
code unless its licence allows it, every condition is met and it fits as is; GPL code is never copied into a theme
LordOS distributes; a port says "inspired by <project>" with a link, credits the original authors, and should have a
name of its own.

## Licences at a glance

| Licence of the original | Ideas, layout | Code | Notes |
|---|---|---|---|
| GPL-2.0/3.0, AGPL, LGPL | yes | **no** | Not copied, not translated line by line |
| MIT, BSD-2/3, ISC, Apache-2.0, Zlib | yes | yes, as is, with its notice | Apache-2.0 also needs NOTICE text kept and changes stated |
| MPL-2.0 | yes | file-level only, kept under MPL | Usually simpler to write your own |
| CC-BY / CC-BY-SA (art) | yes | — | Art: credit; -SA binds the result: avoid in a theme |
| none stated | yes | **no** | All rights reserved by default |

## THIRD_PARTY.md template

```markdown
# Provenance and credits: <Theme name>

## Inspired by

<Project> (<https://github.com/owner/repo>), by <authors>, licensed <SPDX>. The layout idea: <one sentence: what about
it — the frame around the screen, the side bar, drawers sliding from the edges…>.

## What was studied

- <files or screenshots looked at, and for what: "the drawer layout in modules/drawers/", "screenshots in README">

## What was written new

- Everything in this folder, for LordOS's SDK: <components>. No code, assets or text from <Project>.

## Reused code

None. (Or, per file: `components/x.jsx` lines a–b from <repo>/<path> at <commit>, <licence>, © <holder>; changed: <…>.
The licence text is in NOTICE.)

## Images and fonts

LordOS's own wallpapers (`lordosWallpapers`) and drawn glyphs. (Or each file, its source and licence.)
```

The `/lordos-theme publish` issue copies this file as its **Provenance** section, so the maintainer reviews exactly
what is written here. The check fails a theme whose description says "inspired by"/"based on"/"port of" without it.

## NOTICE

Only when code (or art) is reused: the original copyright line and licence text, one block per source, e.g.

```
components/easing.js contains code from example/anim (https://github.com/example/anim), MIT License:

Copyright (c) 2024 Example Author
Permission is hereby granted, free of charge, … (the full MIT text)
```

## Naming

Pick a name of its own ("Lord Celeste" for a layout inspired by Caelestia). Don't use the original's name or logo as the
theme's name or in its art; "inspired by" goes in the description and THIRD_PARTY.md.
