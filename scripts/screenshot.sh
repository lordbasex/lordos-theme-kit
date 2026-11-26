#!/bin/sh
# screenshot.sh — headless screenshots of a theme: a real lord-server with no monitor (--headless, the CPU path), the
# theme's bundle with the kit's tour (scenes/theme_tour/driver.js) after it, in a private home made here. The same
# method as LordOS's server/tests/app_scene_headless.sh, with the kit's own scene so the LordOS tree needs no change.
#
#   scripts/screenshot.sh <theme folder> [--lordos <LordOS checkout>] [--variants "en:dark en:light ar:dark"] [--size WxH] [--full]
#
# By default the tour opens only apps that show nothing about the person (Text Editor, Calculator, Characters). --full adds
# Settings, Files and the Terminal, which show the person's name, user, host name and disks: review those before sharing.
#
# Needs, in the checkout: server/build/lord-server (a development build: `make -C server`, on Debian 13 with the build
# dependencies of docs/VM-SETUP.md) and node_modules (`npm install`). The theme is built first (scripts/build.mjs).
# Each variant is <language>:<dark|light>; the PNGs go to <theme>/screenshots/<language>-<mode>-<n>-<step>.png.
# Exit status: 0 every variant done, 1 a variant failed, 2 bad usage, 77 skipped (no lord-server).
set -u
KIT=$(cd "$(dirname "$0")/.." && pwd)
THEME_DIR=
SRC=${LORDOS_SRC:-}
VARIANTS="en:dark en:light ar:dark"
SIZE=1280x800
FULL=false
while [ $# -gt 0 ]; do
    case "$1" in
        --lordos) SRC=$2; shift 2 ;;
        --variants) VARIANTS=$2; shift 2 ;;
        --size) SIZE=$2; shift 2 ;;
        --full) FULL=true; shift ;;
        -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
        *) THEME_DIR=$1; shift ;;
    esac
done
[ -n "$THEME_DIR" ] || { echo "usage: scripts/screenshot.sh <theme folder> [--lordos <checkout>] [--variants \"en:dark ar:dark\"] [--size WxH]"; exit 2; }
[ -n "$SRC" ] || { echo "screenshot: no LordOS checkout: pass --lordos <dir> or set LORDOS_SRC"; exit 2; }
THEME_DIR=$(cd "$THEME_DIR" && pwd) || exit 2
SRC=$(cd "$SRC" && pwd) || exit 2
ID=$(basename "$THEME_DIR")
case "$SIZE" in *x*) ;; *) echo "screenshot: --size is WxH"; exit 2 ;; esac
[ -x "$SRC/server/build/lord-server" ] || {
    echo "skipped: needs $SRC/server/build/lord-server (on Debian 13: install the build dependencies of docs/VM-SETUP.md, then make -C server -j4)"
    exit 77
}
[ -f "$SRC/server/tests/perf/manifest.mjs" ] || { echo "screenshot: $SRC has no server/tests/perf/manifest.mjs (an older LordOS?)"; exit 2; }

node "$KIT/scripts/build.mjs" "$THEME_DIR" --lordos "$SRC" || exit 1

OUT="$THEME_DIR/screenshots"
mkdir -p "$OUT"
T="$SRC/themes/zscene/$ID"
D=$(mktemp -d "${TMPDIR:-/var/tmp}/lordos-tour.XXXXXX") || exit 1
chmod 700 "$D"
P=
cleanup() {
    [ -n "$P" ] && { kill "$P" 2>/dev/null; sleep 1; kill -9 "$P" 2>/dev/null; }
    rm -rf "$D" "$SRC/themes/zscene"
    (cd "$SRC" && node tools/code-manifest.mjs >/dev/null 2>&1)
}
trap cleanup EXIT INT TERM
FAILED=0
for V in $VARIANTS; do
    LANGID=${V%%:*}
    MODE=${V#*:}
    case "$MODE" in dark|light) ;; *) echo "screenshot: variant $V: mode is dark or light"; exit 2 ;; esac
    [ -d "$SRC/assets/locales/$LANGID" ] || { echo "screenshot: LordOS has no language $LANGID"; exit 2; }
    rm -rf "$SRC/themes/zscene" "$D/home"
    mkdir -p "$SRC/themes/zscene" "$D/home/.config/lordos"
    cp -r "$SRC/themes/$ID" "$T"
    { printf 'globalThis.THEME_TOUR_FULL = %s;\n' "$FULL"; cat "$SRC/themes/$ID/theme.bundle.js" "$KIT/scenes/theme_tour/driver.js"; } >"$T/theme.bundle.js"
    node "$SRC/server/tests/perf/manifest.mjs" "$SRC" "themes/zscene/$ID/theme.bundle.js" || exit 1
    printf '{"schema": 9, "desktopChosen": true, "welcomeShown": true, "language": "%s", "mode": "%s"}\n' "$LANGID" "$MODE" >"$D/home/.config/lordos/settings.json"
    printf '{ "version": 1, "apps": { "screenshots": { "screen": { "state": "allow", "when": 1 } } } }\n' >"$D/home/.config/lordos/permisos.json"
    LOG="$D/home/.cache/lordos/shell.log"
    echo "== $ID $LANGID $MODE ($SIZE)"
    (cd "$SRC/server" && env -u WAYLAND_DISPLAY -u DISPLAY -u LORD_SESSIOND -u LORDOS_SESSIOND -u DBUS_SESSION_BUS_ADDRESS \
        XDG_RUNTIME_DIR="$D" HOME="$D/home" LORD_GPU=0 LANG=en_US.UTF-8 LORD_HEADLESS_DRAW=1 \
        ./build/lord-server --headless "$SIZE" --theme "$T/theme.bundle.js" --timeout 120 >"$D/server.log" 2>&1) &
    P=$!
    i=0
    while [ $i -lt 220 ]; do
        grep -aq 'THEME-TOUR done' "$LOG" 2>/dev/null && break
        kill -0 "$P" 2>/dev/null || break
        sleep 0.5; i=$((i + 1))
    done
    sleep 1
    grep -ah 'THEME-TOUR' "$LOG" 2>/dev/null | sed 's/.*THEME-TOUR/ /'
    # the theme's own errors (its stack is in the log), and the server's
    grep -ai 'TypeError\|ReferenceError\|SyntaxError\|exception\|\[error\]' "$LOG" "$D/server.log" 2>/dev/null | tail -8
    kill "$P" 2>/dev/null; sleep 1; kill -9 "$P" 2>/dev/null; P=
    grep -aq 'THEME-TOUR done' "$LOG" 2>/dev/null || { echo "  the tour didn't finish (last lines of the server log:)"; tail -5 "$D/server.log"; FAILED=1; }
    for f in "$D"/home/shot-*.png; do
        [ -f "$f" ] || continue
        b=$(basename "$f" .png)
        mv "$f" "$OUT/$LANGID-$MODE-${b#shot-}.png"
    done
    grep -aq 'failed\|missing' "$LOG" 2>/dev/null && grep -a 'THEME-TOUR' "$LOG" | grep -aq 'failed\|missing' && FAILED=1
done
ls -1 "$OUT"/*.png 2>/dev/null
exit $FAILED
