---
description: Create, check, build, screenshot, package and publish a LordOS desktop style (theme) — new <name> | check | build | screenshot | package | publish
argument-hint: "new <Name> | check [dir] | build [dir] | screenshot [dir] | package [dir] | publish [dir]"
allowed-tools: Bash(node:*), Bash(sh:*), Read, Glob, Grep, Edit, Write
---

You are running `/lordos-theme-kit:lordos-theme $ARGUMENTS` (`/lordos-theme` for short) from the lordos-theme-kit plugin. The kit's scripts are in
`${CLAUDE_PLUGIN_ROOT}/scripts` (Node.js 18+, no dependencies). Load the skill `lordos-theme-authoring` before writing or
changing theme code. Answer in the person's language; keep code, comments and commit messages in English.

The first word of the arguments is the subcommand; the rest are its arguments. `[dir]` is the theme folder (default: the
current folder if it has a `theme.json`, otherwise ask). The LordOS checkout is `$LORDOS_SRC` or a `--lordos <dir>`
argument. With no subcommand, show this list with one line each and ask what they want to do.

## new <Name> [--author "<who>"] [--license <SPDX>] [--dir <parent>] [--description "<sentence>"]

1. If the author's name or the licence is missing, ask (suggest `git config user.name` and MIT). Ask for one sentence
   describing the style if they have one.
2. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/new.mjs "<Name>" --author "<who>" --license <SPDX> [--dir …] [--description …]`.
3. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs <new folder>` and show the result (it should have no errors; the
   only warning is the 32 languages still to translate).
4. Explain the layout in a few lines (theme.json with its "id", tokens.js, index.jsx, components/, locales/, PROVENANCE.md) and what
   to do next: change tokens and components, then `check`, `build`, `screenshot`. Offer to translate the texts into the
   other 32 languages, listing which ones a native speaker should review.

## check [dir | file.zip] [--lordos <checkout>] [--strict]

Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs <dir>` (add `--lordos` if a checkout is known, so LordOS keys and its
development tree's allowlist are checked too). A `.zip` is read the way lord-themec reads it (one folder at the top named
after theme.json's `id`, no `..`, links or duplicates) and then checked like a folder. The id is theme.json's `"id"`,
not the folder's name. Show the report as it comes. Then, for each error, say in one line what to change and offer to
fix them; group the warnings. An `imports.name` error means LordOS doesn't give a community theme that name (React
Native's `Pressable`, or an SDK function outside the allowlist): replace it with what `scripts/lib/lordos-api.json`
lists, never by reaching for `lord.*`. The rules and why: the skill's `references/checks.md`. Exit code 0 means no
errors. A theme made with kit 0.1 may need `node ${CLAUDE_PLUGIN_ROOT}/scripts/migrate.mjs <dir>` (THIRD_PARTY.md →
PROVENANCE.md, theme.json's `id`).

## build [dir] [--lordos <checkout>]

Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/build.mjs <dir> --lordos <checkout>`. It copies the theme into
`<checkout>/themes/<id>/` and its `locales/` into `<checkout>/assets/locales/<lang>/theme-<id>.json`, then runs LordOS's
`node tools/build-theme.mjs <id>`. If there is no checkout, explain how to get one and stop:

```sh
git clone --depth 1 https://github.com/lordbasex/LordOS.git && cd LordOS && npm install
export LORDOS_SRC=$PWD
```

Say that the result runs only on a **development build** of LordOS (a release build loads only code LordOS signed) and
how to try it: a development session of that tree (LordOS `docs/THEMES-GUIDE.md`, "Installing and testing"), then
Settings → Appearance → Desktop style.

## screenshot [dir] [--lordos <checkout>] [--variants "en:dark en:light ar:dark"] [--size 1280x800] [--full]

Run `sh ${CLAUDE_PLUGIN_ROOT}/scripts/screenshot.sh <dir> --lordos <checkout>`. It installs the theme the way LordOS
installs a `.zip` (its package's files, built by LordOS's own compiler through `server/tests/community_theme_install.mjs`
into a private home) and runs it **as a community theme**, in its restricted realm, in a headless
`build/lord-server-test --test-hooks`, with the kit's tour after LordOS's theme host (desktop, two windows, a sidebar
app), for dark, light and Arabic, and saves PNGs in `<dir>/screenshots/`. Nothing is written into the checkout. It
reports whether the theme started, which `lord.*` calls were refused and whether the watchdog took it off: a failure
there is a failure on a person's LordOS too, so fix it before anything else. Prerequisites, if it says "skipped":
Debian 13 with the build packages listed in LordOS's `docs/VM-SETUP.md`, then `npm install && npm run build` and
`make -C server -j4 build/lord-server-test` in the checkout (a development build of 0.8.9.6.2 or later).
Look at every screenshot with the Read tool and report what looks wrong (overlaps, text cut, unreadable contrast, a
menu off screen, RTL not mirrored). `--full` adds Settings, Files and the Terminal: warn that those show the person's
name, user name, host name and disks, and must be reviewed before sharing.

## package [dir]

Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/package.mjs <dir>`. It refuses a theme with check errors and writes
`<dir>/dist/<id>-<version>.zip` (source only: never a built bundle; screenshots stay out) with `MANIFEST.json` (every file
and its SHA-256) and `<zip>.sha256`. Show the path, the size and the SHA-256.

## publish [dir]

Opens the issue "New desktop style: <name>" in **lordbasex/LordOS**. Never send anything without the author's explicit
yes to the exact text.

1. Make sure `check` has no errors, there are screenshots, and `package` has run (run them if needed).
2. `gh` can't attach images to an issue. The screenshots and the `.zip` must live in the author's own GitHub repository
   (or a fork). Check `gh auth status`. Propose, and do only after the author agrees: a repository for the theme
   (`gh repo create <owner>/<id> --public --source <dir> --push`, or push to an existing one), so `screenshots/` is
   online, then a release with the package (`gh release create v<version> <dir>/dist/<zip> <dir>/dist/<zip>.sha256`).
   Use raw URLs pinned to the pushed commit for the images:
   `https://raw.githubusercontent.com/<owner>/<repo>/<commit sha>/screenshots`.
3. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/publish.mjs <dir> --images <base URL> --package <zip URL> --source <repo URL>`.
   It writes `<dir>/dist/issue.md` and `issue-title.txt` and sends nothing.
4. **Show the full title and body** (read `issue.md`), ask the author to look at every screenshot for personal data and
   to tick the "Tested" items they really checked (edit the file with them). Ask: "Open this issue in lordbasex/LordOS
   from your GitHub account?"
5. Only after a clear yes: `gh issue create --repo lordbasex/LordOS --title "<title>" --body-file <dir>/dist/issue.md`.
   Give them the issue's URL. If they say no or want changes, change the file and ask again.

## Always

- Tell the truth about limits: community themes install only on development builds until LordOS ships installing from
  a file (part 2 of its community themes plan); app skins (e.g. Files as the XP Explorer) aren't available yet (skill
  `lordos-app-skins`).
- Porting someone else's desktop: follow skill `lordos-port-a-rice` (ideas only, never GPL code, "inspired by", own name).
