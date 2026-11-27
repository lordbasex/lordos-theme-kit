#!/bin/sh
# screenshot.sh — headless screenshots of a theme running as a community theme: installed the way LordOS installs one
# from a .zip, built by LordOS's own compiler and run in the restricted realm, in a headless build/lord-server-test
# (--headless, --test-hooks, the CPU path) with a private home made here. A theme that would fail on a person's LordOS
# (an import the facade doesn't give, a refused lord.* call, a crash at start) fails here too, and the script says why.
#
#   scripts/screenshot.sh <theme folder> [--lordos <LordOS checkout>] [--variants "en:dark en:light ar:dark"] [--size WxH] [--full]
#
# By default the tour opens only apps that show nothing about the person (Text Editor, Calculator, Characters). --full adds
# Settings, Files and the Terminal, which show the person's name, user, host name and disks: review those before sharing.
#
# How, and what it never touches:
#   1. scripts/stage.mjs unpacks the theme's package (the check's files) into a temporary folder named after its id;
#   2. <checkout>/server/tests/community_theme_install.mjs (LordOS's test installer: tools/themec/themec.js, the
#      compiler lord-themec runs) installs it into the private home's ~/.local/share/lordos/themes/<id>/;
#   3. the kit's tour (scenes/theme_tour/driver.js) runs after LordOS's theme host, in LordOS's realm, from a private
#      copy of the checkout's assets/ (links to its files; the host bundle and the other code copied, the host with
#      the tour after it), named with lord-server-test's --fonts;
#   4. lord-server-test runs the session with settings.json choosing the theme; the test hooks move the pointer away.
# Nothing is written into the checkout: not themes/, not assets/, not code-manifest.json (a development build runs code
# outside the LordOS folder unchecked: server/src/sec/codesig.c).
#
# Needs, in the checkout: server/build/lord-server-test (`make -C server build/lord-server-test`, Debian 13 with the build
# dependencies of docs/VM-SETUP.md), assets/theme-host.bundle.js and themes/default/theme.bundle.js (`npm install &&
# npm run build`), server/tests/community_theme_install.mjs, python3. Each variant is <language>:<dark|light>; the
# PNGs go to <theme>/screenshots/<language>-<mode>-<n>-<step>.png.
# Exit status: 0 every variant done, 1 a variant failed (or the theme didn't install or start), 2 bad usage, 77 skipped.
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
        -h|--help) sed -n '2,27p' "$0"; exit 0 ;;
        *) THEME_DIR=$1; shift ;;
    esac
done
[ -n "$THEME_DIR" ] || { echo "usage: scripts/screenshot.sh <theme folder> [--lordos <checkout>] [--variants \"en:dark ar:dark\"] [--size WxH]"; exit 2; }
[ -n "$SRC" ] || { echo "screenshot: no LordOS checkout: pass --lordos <dir> or set LORDOS_SRC"; exit 2; }
THEME_DIR=$(cd "$THEME_DIR" && pwd) || exit 2
SRC=$(cd "$SRC" && pwd) || exit 2
case "$SIZE" in [0-9]*x[0-9]*) ;; *) echo "screenshot: --size is WxH"; exit 2 ;; esac
SERVER="$SRC/server/build/lord-server-test"
INSTALL="$SRC/server/tests/community_theme_install.mjs"
[ -x "$SERVER" ] || { echo "skipped: needs $SERVER (on Debian 13: make -C server build/lord-server-test)"; exit 77; }
[ -f "$INSTALL" ] || { echo "screenshot: $SRC has no server/tests/community_theme_install.mjs (a LordOS older than 0.8.9.6.2?)"; exit 2; }
[ -f "$SRC/assets/theme-host.bundle.js" ] && [ -f "$SRC/themes/default/theme.bundle.js" ] || { echo "skipped: needs npm run build in $SRC (assets/theme-host.bundle.js)"; exit 77; }
command -v python3 >/dev/null 2>&1 || { echo "skipped: needs python3"; exit 77; }

D=$(mktemp -d "${TMPDIR:-/var/tmp}/lordos-tour.XXXXXX") || exit 1
chmod 700 "$D"
P=
cleanup() {
    [ -n "$P" ] && { kill "$P" 2>/dev/null; sleep 1; kill -9 "$P" 2>/dev/null; }
    rm -rf "$D"
}
trap cleanup EXIT INT TERM

# 1. the package's files, unpacked under the id (theme.json's, checked: never a path)
mkdir "$D/stage"
ID=$(node "$KIT/scripts/stage.mjs" "$THEME_DIR" "$D/stage") || exit 1
case "$ID" in ''|*[!A-Za-z0-9_-]*) echo "screenshot: \"$ID\" is not a theme id"; exit 1 ;; esac
# 3. a private assets/: links to the checkout's files, its code copied (the verified-code check never follows a link),
# the theme host with the tour after it
mkdir -p "$D/root"
cp -rs "$SRC/assets" "$D/root/assets" || exit 1
find "$SRC/assets" -name '*.js' -type f | while read -r f; do cp --remove-destination "$f" "$D/root/assets/${f#"$SRC/assets/"}"; done
HOST="$D/root/assets/theme-host.bundle.js"
{ printf 'globalThis.THEME_TOUR_FULL = %s;\n' "$FULL"; cat "$SRC/assets/theme-host.bundle.js" "$KIT/scenes/theme_tour/driver.js"; } >"$HOST.new" && mv "$HOST.new" "$HOST"

OUT="$THEME_DIR/screenshots"
mkdir -p "$OUT"
FAILED=0
for V in $VARIANTS; do
    LANGID=${V%%:*}
    MODE=${V#*:}
    case "$MODE" in dark|light) ;; *) echo "screenshot: variant $V: mode is dark or light"; exit 2 ;; esac
    case "$LANGID" in *[!A-Za-z-]*|'') echo "screenshot: variant $V: not a language"; exit 2 ;; esac
    [ -d "$SRC/assets/locales/$LANGID" ] || { echo "screenshot: LordOS has no language $LANGID"; exit 2; }
    rm -rf "$D/home" "$D/run"
    mkdir -p "$D/home/.config/lordos" "$D/run"
    chmod 700 "$D/home" "$D/run"
    # 2. installed the way LordOS installs a .zip, trusted as if the person had confirmed it
    if ! node "$INSTALL" "$D/stage/$ID" "$D/home" >"$D/install.log" 2>&1; then
        echo "== $ID: LordOS's compiler refused it:"; cat "$D/install.log"; exit 1
    fi
    printf '{"schema": 9, "desktopChosen": true, "welcomeShown": true, "theme": "%s", "language": "%s", "mode": "%s"}\n' "$ID" "$LANGID" "$MODE" >"$D/home/.config/lordos/settings.json"
    printf '{ "version": 1, "apps": { "screenshots": { "screen": { "state": "allow", "when": 1 } } } }\n' >"$D/home/.config/lordos/permisos.json"
    LOG="$D/home/.cache/lordos/shell.log"
    echo "== $ID $LANGID $MODE ($SIZE, community realm)"
    (cd "$SRC/server" && env -u WAYLAND_DISPLAY -u DISPLAY -u XAUTHORITY -u LORD_SESSIOND -u LORDOS_SESSIOND -u DBUS_SESSION_BUS_ADDRESS \
        XDG_RUNTIME_DIR="$D/run" HOME="$D/home" LORD_GPU=0 LANG=en_US.UTF-8 LORD_HEADLESS_DRAW=1 \
        "$SERVER" --headless "$SIZE" --theme "$SRC/themes/default/theme.bundle.js" --fonts "$D/root/assets/fonts" \
        --timeout 120 --user "$(id -un)" --test-hooks >"$D/server.log" 2>&1) &
    P=$!
    logs() { cat "$D/home/.cache/lordos/"*.log "$D/server.log" 2>/dev/null; }
    i=0 moved=0
    while [ $i -lt 240 ]; do
        logs | grep -aq 'THEME-TOUR done' && break
        logs | grep -aq "community theme $ID marked failed" && break        # the watchdog took it off: no tour
        kill -0 "$P" 2>/dev/null || break
        # 4. the pointer out of the way (no hover state in the pictures), through the test hooks
        if [ $moved = 0 ] && [ -S "$D/run/lordos-test-hooks.sock" ]; then
            python3 -I - "$D/run/lordos-test-hooks.sock" "${SIZE%x*}" "${SIZE#*x}" <<'EOF' >/dev/null 2>&1 && moved=1
import socket, sys
s = socket.socket(socket.AF_UNIX, socket.SOCK_SEQPACKET)
s.connect(sys.argv[1]); s.settimeout(5)
s.send(f'ptr {int(sys.argv[2]) - 2} {int(sys.argv[3]) // 2}'.encode()); s.recv(64)
EOF
        fi
        sleep 0.5; i=$((i + 1))
    done
    sleep 1
    logs | grep -ah 'THEME-TOUR' | sed 's/.*THEME-TOUR/ /'
    # what happened to the community theme: started, refused calls, the watchdog
    if logs | grep -aq "community theme $ID started"; then echo "  community theme $ID started in its own realm"
    else echo "  the community theme never started:"; logs | grep -ai "community theme\|theme failed\|not loaded" | head -6; FAILED=1; fi
    logs | grep -a "community theme: lord\..* refused" | sort | uniq -c | head -8
    logs | grep -ai 'TypeError\|ReferenceError\|SyntaxError\|exception\|taken off\|the theme failed' | tail -8
    REC=$(cat "$D/home/.local/share/lordos/themes/$ID/install.json" 2>/dev/null)
    case "$REC" in *'"failed":""'*) ;; *) echo "  marked failed: $REC"; FAILED=1 ;; esac
    kill "$P" 2>/dev/null; sleep 1; kill -9 "$P" 2>/dev/null; P=
    logs | grep -aq 'THEME-TOUR done' || { echo "  the tour didn't finish (last lines of the server log:)"; tail -5 "$D/server.log"; FAILED=1; }
    for f in "$D"/home/shot-*.png; do
        [ -f "$f" ] || continue
        b=$(basename "$f" .png)
        mv "$f" "$OUT/$LANGID-$MODE-${b#shot-}.png"
    done
    logs | grep -a 'THEME-TOUR' | grep -aq 'failed\|missing' && FAILED=1
done
ls -1 "$OUT"/*.png 2>/dev/null
exit $FAILED
