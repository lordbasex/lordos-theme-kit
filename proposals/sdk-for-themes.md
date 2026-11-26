# Proposal: SDK stores so themes don't need `lord.*`

Run on LordOS 0.8.9.6.2's own themes, the kit's check finds the direct `lord.*` calls a desktop still needs because the
SDK has no store for them. Part 2 (a restricted `lord.*` for theme code) is simpler if themes never need these:

| Call | In | Needed for | Proposed SDK export |
|---|---|---|---|
| `lord.net.interfaces()` | all four themes (Control Center, taskbar, Celeste's bar) | the Wi-Fi/Ethernet glyph and name | `useNetwork()` → `{ online, wifi, name, ip, vpn, bars }`, one shared 5 s poll in the SDK (the shape `themes/classic/components/Taskbar.jsx` already computes) |
| `lord.mpris.control(name, cmd)` | Celeste's media drawer | play/pause/next of Linux players | `mediaControl(player, cmd)` (play, pause, next, previous) next to `useLinuxPlayers()` in `sdk/media.js` |
| `lord.power.setProfile` | Lord Workspaces' Control Center | the power profile switch | a `power.setProfile(p)` wrapper in the SDK |
| `lord.wm.pointer` | Lord Workspaces' snap targets | the pointer position during a drag | `pointerPosition()` in `sdk/windows.js` |
| `lord.apps.launchProfile` | Lord Workspaces | an app with a browser profile | already an approved exception for LordOS's own code; community themes use `launchApp(id)` |

With these, the kit's check can move `lord.net` from "forbidden" to "use `useNetwork()`", and the four official themes
would pass its code rules (they'd still differ on the metadata a community theme declares and on imports between
themes, which are fine inside LordOS).

## A demo identity for screenshots

The kit's `--full` screenshot tour (Settings, Files, Terminal) shows the tester's real name, user name, host name and
disks, which then go into a public issue. Today the kit avoids those apps by default and warns. A proposal for the
maintainer's review, since it touches what lord-server reports: in `--headless` mode only, an environment variable
(`LORD_HEADLESS_DEMO=1`) under which `lord.system`/`lord.session` report a fixed demo user ("Lumo", `lumo@lordos`), and
Files lists no mounted volumes. It would also serve LordOS's own docs screenshots. Not needed for phase 1.
