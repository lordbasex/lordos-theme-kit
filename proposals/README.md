# Proposals for the LordOS repository

The kit works today without any change to LordOS. These are the changes it would like in `lordbasex/LordOS`, each
written as the exact files or patch to add, for the maintainer to approve or reject. None widens what third-party code
can do except where marked; the ones that touch theme loading belong to part 2 of the community themes plan and need an
AGENTS.md entry there.

| # | Proposal | Files | Touches security? | State |
|---|---|---|---|---|
| 1 | [Issue template "New desktop style"](#1-issue-template) | `files/.github/ISSUE_TEMPLATE/new-desktop-style.yml` | no | approved 2026-11-26, in LordOS's tree |
| 2 | [The theme tour scene for `app_scene_headless.sh`](#2-theme-tour-scene) | `files/server/tests/theme_tour_scene/{pre,driver}.js` | no (test tool) | approved 2026-11-26, in LordOS's tree (each step logs "done" or "missing") |
| 3 | [Minimal checkout for theme authors](#3-minimal-checkout) | `files/docs/THEME-AUTHORS-CHECKOUT.md` | no | proposed |
| 4 | [`minLordOS` in theme.json](theme-json-min-lordos.md) | patch to `sdk/thememeta.js`, a test, THEMES-GUIDE row | no | approved 2026-11-26, in LordOS's tree; `themes.use` refuses the theme too |
| 5 | [Translated names and options for community themes](theme-namespace-labels.md) | patch to `sdk/thememeta.js`, `sdk/index.js` | no (data only) | approved 2026-11-26, in LordOS's tree; texts cut at fixed lengths, `.lpk` ids `theme-*` reserved |
| 6 | [`@lordos/apps` in the plan's allowed imports](allowed-imports.md) | one line in docs/drafts/COMMUNITY-THEMES.md and THEMES-PLAN.md | no | not approved |
| 7 | [SDK stores so themes don't call `lord.net` / `lord.mpris`](sdk-for-themes.md) | `sdk/netstatus` export, a media control | no (narrows what themes need) | not approved |
| 8 | [A demo identity for headless screenshots](sdk-for-themes.md#a-demo-identity-for-screenshots) | env var in lord-server's headless mode | needs review | not approved |

## 1. Issue template

Copy `files/.github/ISSUE_TEMPLATE/new-desktop-style.yml` to `.github/ISSUE_TEMPLATE/new-desktop-style.yml`. It mirrors
the sections `/lordos-theme publish` writes, for people who submit from the web. Create the labels `desktop-style` and
`community` first (a template with a missing label still works; the label is just not applied). `gh issue create
--body-file` (what the plugin runs) bypasses forms, so both paths produce the same headings.

## 2. Theme tour scene

Copy `files/server/tests/theme_tour_scene/` to `server/tests/theme_tour_scene/`. Then any theme in `themes/<id>` (a
community one too) can be screenshot by LordOS's own tool:

```sh
cd server && tests/app_scene_headless.sh theme_tour_scene /tmp/shots <id> en dark
tests/app_scene_headless.sh theme_tour_scene /tmp/shots <id> ar dark
```

It is the kit's `scenes/theme_tour/driver.js` with the `APP-SCENE` prefix and `shot-<n>.png` names the script expects.
Add a line for it to the scene list in the script's header comment. The kit keeps its own copy so it also works with
LordOS trees that don't have it.

## 3. Minimal checkout

Copy `files/docs/THEME-AUTHORS-CHECKOUT.md` to `docs/` and link it from `docs/THEMES-GUIDE.md` §3 and `docs/README.md`.
It states what a theme author needs: a shallow clone and `npm install` to build (any OS with Node.js 18+), and Debian
13 with the build packages of VM-SETUP.md plus `make -C server` for headless screenshots.
