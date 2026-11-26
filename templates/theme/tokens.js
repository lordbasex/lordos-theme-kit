// tokens.js — the colours and shapes of __NAME__. The base keys (mode … inputBg) are the contract with the apps: every
// LordOS app reads them through useTheme(), isolated apps get them through the broker and Linux apps get the mode, the
// accent and the title-bar button order through the settings portal, so they must be plain JSON values (no functions).
// The shape tokens restyle the SDK's shared controls in every app (docs/DESIGN.md, "Theme tokens for the shared
// controls"). The keys after "This theme's own" are read only by this theme's components.
import { lordosWallpapers } from '@lordos/sdk';

// The same accent names as LordOS's own themes, so the person's choice in Settings → Appearance survives a switch.
export const accents = {
  azul: '#3478f6',
  violeta: '#9b5de5',
  rosa: '#e5487f',
  naranja: '#f08c2e',
  verde: '#2fb171',
  grafito: '#7d7d85',
};

// mode: 'dark' | 'light'; accent: a name from `accents`; effects: false means "no transparency" (opaque bars, no blur)
export function makeTheme({ mode, accent, effects }) {
  const dark = mode === 'dark';
  const glass = effects !== false;
  return {
    // --- the contract with the apps ---
    mode: dark ? 'dark' : 'light',
    accent: accents[accent] || accents.azul,
    accents,
    wallpapers: lordosWallpapers,
    text: dark ? '#f1f2f6' : '#1b1d22',
    textDim: dark ? 'rgba(241,242,246,0.62)' : 'rgba(27,29,34,0.62)',
    windowBg: dark ? '#1d1f24' : '#fbfbfc',
    sidebarBg: dark ? '#23262c' : '#f1f2f5',
    separator: dark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)',
    hover: dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
    control: dark ? '#33363d' : '#e4e6eb',
    inputBg: dark ? '#272a30' : '#ffffff',
    // --- shapes of the shared controls ---
    radius: 10,
    controlRadius: 8,
    controlRadiusSmall: 6,
    groupRadius: 10,
    menuRadius: 10,
    menuItemRadius: 6,
    menuHighlight: 'accent',
    popupBg: dark ? '#26292f' : '#ffffff',
    // GTK apps put their buttons where this frame does (the end of the title bar)
    gtkButtons: ':minimize,maximize,close',
    // --- This theme's own ---
    titleBg: dark ? '#25282e' : '#eceef1',
    windowBorder: dark ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.14)',
    barBg: dark ? (glass ? 'rgba(22,24,28,0.78)' : '#16181c') : (glass ? 'rgba(246,247,249,0.80)' : '#f2f3f5'),
    dockBg: dark ? (glass ? 'rgba(30,32,38,0.70)' : '#1e2026') : (glass ? 'rgba(250,250,252,0.72)' : '#f4f5f7'),
    blur: glass ? 18 : 0,
    onAccent: '#ffffff',                 // text and glyphs on an accent fill (a lit menu row)
    closeHover: '#e0443e',               // the close button under the pointer
    shadow: dark ? '0 14px 36px rgba(0,0,0,0.55)' : '0 14px 36px rgba(0,0,0,0.20)',
    desktopBg: dark ? '#101216' : '#cfd5de',
  };
}
