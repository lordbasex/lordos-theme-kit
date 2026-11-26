# A LordOS checkout for theme authors

What you need from the LordOS repository to build a desktop style (theme) and to take screenshots of it, without
building the whole system. The theme guide is [THEMES-GUIDE.md](THEMES-GUIDE.md); the Claude Code plugin
[lordos-theme-kit](https://github.com/lordbasex/lordos-theme-kit) runs these steps for you.

## To build a theme (any system with Node.js 18 or later)

```sh
git clone --depth 1 https://github.com/lordbasex/LordOS.git
cd LordOS
npm install                         # React, the reconciler and esbuild; nothing else
```

`tools/build-theme.mjs` builds only folders under `themes/` of this tree, and bundles every native app with the theme,
so it needs `apps/`, `sdk/`, `runtime/`, `assets/`, `apt/catalog.json` and `tools/` — a shallow clone has them all
(a few hundred MB, most of it wallpapers, fonts and the server's sources). A sparse checkout is not worth it: the bundle imports from all of
those folders.

```sh
cp -r ~/my-theme themes/my-theme
cp ~/my-theme/locales/en.json assets/locales/en/theme-my-theme.json     # and each other language
node tools/build-theme.mjs my-theme
```

This writes `themes/my-theme/theme.bundle.js` and rewrites the unsigned `code-manifest.json` (a development build
accepts it; a release build never runs a theme LordOS didn't sign, see THEMES-GUIDE.md, "Verified code").

## To take headless screenshots (Debian 13)

Install the build packages listed in [VM-SETUP.md](VM-SETUP.md) (the `apt install` lines for building lord-server),
then:

```sh
make -C server -j4                   # a development build: server/build/lord-server
cd server
tests/app_scene_headless.sh theme_tour_scene /tmp/shots my-theme en dark
tests/app_scene_headless.sh theme_tour_scene /tmp/shots my-theme en light
tests/app_scene_headless.sh theme_tour_scene /tmp/shots my-theme ar dark
```

The headless server uses the CPU path (`LORD_GPU=0`), no monitor, a private home and an empty settings file; it never
touches your own session. Screenshots that open Settings, Files or the Terminal show your name, user name, host name and
disks: look at them before you share them.

## To try it for real

A development session of the same tree ([VM-SETUP.md](VM-SETUP.md) for a VM), then Settings → Appearance → Desktop
style. There is no hot reload: after rebuilding, switch to another style and back.
