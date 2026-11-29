# lordos-theme-kit

A [Claude Code](https://claude.com/claude-code) plugin for designing **LordOS desktop styles** (themes): describe the
desktop you want, and Claude writes it as a LordOS theme, checks it, takes screenshots, packages it and opens the issue
that shares it with the LordOS project. For **LordOS 0.8.9.6.2 and later**.

A LordOS theme is the whole desktop written in React — bars, Dock or taskbar, launcher, panels, menus and every window
frame — drawn by LordOS's own compositor, not a browser. [LordOS](https://lordos.org) is a Debian 13 distribution with its
own display server and desktop.

*(En español: [más abajo](#en-español).)*

## Install

In Claude Code:

```text
/plugin marketplace add lordbasex/lordos-theme-kit
/plugin install lordos-theme-kit@lordos
```

Or from a clone: `claude --plugin-dir /path/to/lordos-theme-kit`. The scripts need Node.js 18 or later and no packages.

Plugin commands are namespaced: the command's full name is **`/lordos-theme-kit:lordos-theme`** (`… new`, `… check`…).
Below it is written `/lordos-theme` for short; Claude Code may accept the short form when no other command uses it, and
the full one always works. You can also just ask ("check my theme", "take screenshots of it").

## What's inside

| | |
|---|---|
| `/lordos-theme new <Name>` | A theme that already passes the checks: `theme.json` with community, author, licence, version and `minLordOS`; tokens; a top bar with the app's menus, status and clock; a Dock; window frames for LordOS and Linux apps; menus; every text through `t()` in English, Spanish and Portuguese |
| `/lordos-theme check` | The static checks lord-themec runs when LordOS installs a community theme, on a folder or on its `.zip` (one folder at the top named after the id, read the way lord-themec reads it): manifest, allowed files and sizes, no links or `..`, only `react`/`@lordos/sdk`/`@lordos/apps` imports and **only the names LordOS gives a community theme** (the allowlist of LordOS's `sdk/themeapi.js`, per release), no React Native components or props, every file the code or `theme.json` names present, no `eval`/`Function`/dynamic `import()`/network/remote URLs/`globalThis`/obfuscation, visible text through `t()` (JSX expressions and text tables too) with `locales/`, translations, right-to-left hints |
| `/lordos-theme build` | Builds it with LordOS's own `tools/build-theme.mjs` in a LordOS checkout (`LORDOS_SRC`) |
| `/lordos-theme screenshot` | Headless screenshots with the theme installed and run **as a community theme** (LordOS's own compiler and restricted realm, `lord-server-test --test-hooks`): light, dark and Arabic (right to left); it says when the theme fails to start or a call is refused, and never writes into the LordOS checkout |
| `/lordos-theme package` | The source-only `.zip` with a manifest of every file and its SHA-256 (reproducible) |
| `/lordos-theme publish` | Writes the issue "New desktop style: ‹name›" for lordbasex/LordOS — description, screenshots, install steps, provenance, check report — **shows it to you and asks before sending** |
| skill `lordos-theme-authoring` | What a theme is and must never do, its anatomy, the token contract with the apps, frames, menus, layers, Dock, panels, light/dark/accent/transparency/reduce motion, right to left, several displays, performance, the 35 languages, the checklist |
| skill `lordos-wayland-reference` | The 48 Wayland globals and their conformance, what's left out on purpose, X11, what GTK 3/4, Qt 5/6 and X11 apps get (`lordos-testbench --toolkits`) |
| skill `lordos-port-a-rice` | Turning a dotfiles shell (Quickshell/QML, AGS, eww, waybar, Hyprland) into a LordOS theme, with LordOS's provenance rule |
| skill `lordos-app-skins` | The honest answer about reshaping apps' insides (planned, not available yet) |

Try: *"Make me a LordOS theme with a floating bar at the top and a Dock on the left, in soft greens"*, or *"Port the
layout of caelestia-dots/shell to LordOS"*.

## What you need

- **To write and check a theme**: only this plugin.
- **To build it**: a LordOS checkout with `npm install` (any OS with Node.js 18+):
  `git clone --depth 1 https://github.com/lordbasex/LordOS.git && cd LordOS && npm install && export LORDOS_SRC=$PWD`.
- **For screenshots**: Debian 13 with the build packages listed in LordOS's `docs/VM-SETUP.md`, then `npm run build` and
  `make -C server -j4 build/lord-server-test` in the checkout (0.8.9.6.2 or later: it needs LordOS's community-theme
  installer, `server/tests/community_theme_install.mjs`).
- **To publish**: a GitHub account and `gh`. GitHub's CLI can't attach images to an issue, so the screenshots and the
  `.zip` go to your own repository (the plugin offers to create it) and the issue links them.

## Limits today

- **Community themes install only on development builds of LordOS.** A theme is privileged code (it runs inside the
  display server with the session's whole API), so release builds run only code LordOS signed. Installing a community
  theme on a normal LordOS needs the security piece LordOS is designing (part 2 of its community themes plan: install
  from a source `.zip`, the same static checks, a restricted API, system prompts out of a theme's reach, a watchdog).
  Approved themes would then get a "Verified" star (part 3).
- **App skins are not available**: a theme recolours and reshapes every app's controls through tokens, but can't change
  the layout inside an app (Files as the XP Explorer). That's planned (part 4).
- A community theme's own `theme.json` options and its translated name show in Settings only on a LordOS with the
  approved `theme-namespace-labels` proposal (its development tree since 2026-11-26, 0.8.9.6.2); an older one drops
  those options and shows the name from `theme.json`.
- The checks are static and heuristic: they catch what a reviewer would flag first, not everything. LordOS still reviews
  every theme by hand.
- Screenshots are headless (one display, the CPU path, no Linux app). The checklist in the issue covers the rest, on a
  real development session.

## Which LordOS settings a theme follows (`supports`)

Settings → Appearance (a style's **General** and **Windows** tabs) and **Desktop & Dock** offer settings that work only if
the theme's code reads them: the window buttons' size does nothing in a theme whose title bar has a fixed height. From
LordOS 0.8.9.6.3, `theme.json` lists the ones it follows and Settings hides the rest:

```json
"supports": ["accent", "transparency", "windowButtonSize", "windowButtonSide", "windowMenuTiling", "snap", "browserTabs"]
```

| Name | Declare it when the theme… |
|---|---|
| `accent` | takes its accent from `settings.accent` (the names `azul`, `violeta`, `rosa`, `naranja`, `verde`, `grafito`) |
| `transparency` | makes its surfaces opaque when `settings.effects` is `false` |
| `windowButtonSize` | sizes its title bar, buttons and hit areas with `useWindowButtons().px` (and `titleBarPx` in `configureWindows`' chrome) |
| `windowButtonSide` | orders its window buttons with `useWindowButtons().order` / `atStart` |
| `windowMenuTiling` | builds its window menu from `windowMenuItems` (which carries the tiling options) |
| `snap` | calls `configureWindows({ …, snap: true })` and shows `snapPreview` |
| `browserTabs` | gives a window that draws its own title bar (`win.args.csd`) only its `<AppHost>` |
| `dock` | has Flow's Dock and follows `dockPrefs`' position, size, magnification, hiding and recent apps |
| `taskbar` | has Classic's taskbar and follows `taskbarPosition` and `taskbarAlign` |
| `menuBar` | follows the Menu Bar items of `menuBarPrefs` |
| `controlCenter` | has a Control Center that follows the `cc*` items of `menuBarPrefs` |
| `windowMenu` | opens LordOS's window menu (`systemMenuItems(id)`) for every window, from the openers its `"windowMenu"` names; a Linux app's window then gets no LordOS menu row (below) |

With `windowButtonSide`, the person picks **Window buttons: Left / Right** per style (Style settings → Windows, and
Desktop & Dock → Title bars for the style in use), and `useWindowButtons()` hands your frame `atStart` and `order`; add
`"windowButtonsDefault": "left"` or `"right"` for the side your frames use when nobody chose (mirrored in right-to-left
languages; `check` warns when it's missing). Without `windowButtonSide` your theme always gets its own side.

**Linux apps: one menu bar (`windowMenu`, LordOS 0.8.9.6.3).** A Linux app (GTK, Qt, Electron, XWayland, Flatpak) has
its own menus. A theme that declares `windowMenu` draws no LordOS menu row under its title bar (`useMenusWithSpeech`
leaves LordOS's Edit menu out for it, and `useLinuxMenuRow(win)` says so) and opens LordOS's window menu instead:

```json
"supports": [..., "windowMenu"],
"windowMenu": { "opener": ["icon", "titlebarRightClick", "altSpace"], "linuxMenuRow": false }
```

`opener` names where it opens: `icon` (the app's icon in the title bar), `titlebarRightClick`, `altSpace`, `button` (a
button of the theme's own, Meridian's ≡) and `menuBar` (a global bar's Window menu, Flow's). Draw `win.windowMenu`
(`{ x, y, keys }`) with `systemMenuItems(win.id, { flavor: 'windows' })` (or `'mac'`) for every window, and open it with
`openWindowMenu(win.id, { x, y })`; Alt+Space and a Linux app's own bar (`xdg_toplevel.show_window_menu`) set it too.
The menu carries "Show LordOS's menu row in this app", remembered per app. `"linuxMenuRow": true` keeps the row anyway.
A theme that doesn't declare `windowMenu` keeps the row, and Alt+Space still opens LordOS's own menu over it.

Mode, Reduce motion, the scroll bars, the wallpaper, ❖ + drag and the desktops are LordOS's own and always shown.
**Without the field**, Settings shows a community theme only those (a switch that might do nothing is worse than none)
and says so under the tab; an older LordOS ignores the field and shows everything. `check` warns when the field is
missing or names something LordOS doesn't know, and refuses anything but a list of names, as lord-themec does. The
template declares what its code does: `accent`, `transparency`, `windowButtonSide`, `windowMenuTiling`, `browserTabs`
(its Dock follows only the size and its title bar has one height, so no `dock` and no `windowButtonSize`).

## Provenance rule

Take ideas, never code — unless its licence allows it, every condition is met, and it's credited in the theme's
`PROVENANCE.md`/`NOTICE` (the name LordOS-themes uses; a theme from kit 0.1 with `THIRD_PARTY.md` still passes, and
`node scripts/migrate.mjs <theme>` renames it). GPL code is never copied into a theme LordOS distributes. A port says "inspired by ‹project›"
with a link and has a name of its own. The plugin's port skill and the check enforce it.

## What LordOS gives a community theme

`scripts/lib/lordos-api.json` lists, per LordOS release, every name `react`, `@lordos/sdk` and `@lordos/apps` give a
community theme (from LordOS's `sdk/themeapi.js`, the facade's allowlist), which model needs which capability, and what
lord-themec accepts (`../` imports) and the facade takes (shortcut tables). `check` uses the entry of the release a theme
names in `minLordOS`. Regenerate it from a checkout with
`node scripts/gen-api.mjs --lordos <checkout> --release <version>`; `LORDOS_SRC=<checkout> npm test` fails while the
shipped entry and the checkout disagree.

## The doc snapshot

The skills carry a snapshot of LordOS's docs (`THEMES-GUIDE.md`, `themes/README.md`, the Wayland protocol table and
conformance, `wayland-conformance.json`, `TOOLKIT-AUDIT.md`) taken from the LordOS 0.8.9.6.2 tree; see
`skills/lordos-wayland-reference/references/SNAPSHOT.json`. Refresh it with
`node scripts/refresh-docs.mjs` (raw files from GitHub `main`; `--ref <tag>`; `--check` only compares). Until 0.8.9.6.2
is released, `main` is 0.8.9.6.1, older than the snapshot.

## For LordOS

`proposals/` holds what the kit would like in the LordOS repository (an issue template, a screenshot scene for
`app_scene_headless.sh`, a doc for theme authors' checkouts, `minLordOS`, translated option labels, SDK stores), as
exact files and patches for the maintainer to approve. Approved on 2026-11-26 and in LordOS's development tree: the
issue template, the theme tour scene, `minLordOS` and translated option labels (`proposals/README.md` has the state of
each).

## Development

```sh
npm test                                   # node --test tests/*.test.mjs (no dependencies)
LORDOS_SRC=~/LordOS npm test               # also scans LordOS's sdk/ and themes/ with the kit's lexer
claude plugin validate .
```

Code, comments and commits in English; commits signed off (`git commit -s`).

## Licence

MIT, © 2026 iPERFEX and the LordOS contributors. The doc snapshot under `skills/*/references/` is LordOS's own
documentation (MIT, same copyright).

---

## En español

**lordos-theme-kit** es un plugin de Claude Code para crear **estilos de escritorio** (temas) de LordOS 0.8.9.6.2 en
adelante: le contás a Claude el escritorio que querés y lo escribe como tema de LordOS, lo verifica, saca capturas, lo
empaqueta y abre el issue para compartirlo con el proyecto.

**Instalar**, dentro de Claude Code:

```text
/plugin marketplace add lordbasex/lordos-theme-kit
/plugin install lordos-theme-kit@lordos
```

**Comandos** (nombre completo `/lordos-theme-kit:lordos-theme`, abreviado acá como `/lordos-theme`; también podés pedirlo con tus palabras): `/lordos-theme new <Nombre>` (un tema que ya pasa las verificaciones, con textos en inglés, español y
portugués), `check` (las verificaciones que LordOS planea hacer al instalar un tema de la comunidad), `build` (con un
checkout de LordOS en `LORDOS_SRC`), `screenshot` (capturas sin monitor con el tema instalado como tema de la comunidad:
claro, oscuro y árabe; necesita Debian 13 y `make -C server build/lord-server-test`), `package` (el `.zip` solo con código fuente y SHA-256) y `publish` (escribe el issue "New desktop
style: ‹nombre›" para lordbasex/LordOS, **te lo muestra completo y pregunta antes de enviarlo**).

**Límites hoy:** los temas de la comunidad solo se instalan en builds de desarrollo de LordOS hasta que exista la pieza
de seguridad (instalar desde un `.zip`, API restringida, avisos del sistema fuera del alcance del tema); las "skins" de
apps (por ejemplo Archivos como el Explorador de XP) todavía no existen.

**`supports` (LordOS 0.8.9.6.3):** en `theme.json`, la lista de ajustes de LordOS que el tema respeta (`accent`,
`transparency`, `windowButtonSize`, `windowButtonSide`, `windowMenuTiling`, `snap`, `browserTabs`, `dock`, `taskbar`,
`menuBar`, `controlCenter`). Ajustes muestra solo esos (más modo, reducir movimiento, barras de desplazamiento, fondo,
❖ + arrastrar y escritorios, que valen para todos); sin el campo, solo los que valen para todos.

**Regla de procedencia:** se toman ideas, nunca código salvo que la licencia lo permita y se acredite; código GPL nunca;
un port dice "inspirado en ‹proyecto›" y tiene nombre propio.

El código, los comentarios y los commits van en inglés; la interfaz de cada tema, en los 35 idiomas de LordOS.
