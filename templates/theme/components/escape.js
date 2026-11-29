// escape.js — what Escape closes: the open panel or menu, the newest first. A community theme's own key listeners hear
// keys only while no LordOS window has the focus, so Escape also comes through the theme's shortcut table (index.jsx),
// which runs whatever window is in front, and only while something here is open (its `when`).
const open = [];
export function onEscape(close) {
  open.push(close);
  return () => { const i = open.lastIndexOf(close); if (i >= 0) open.splice(i, 1); };
}
export const escapeOpen = () => open.length > 0;
export function escapeTop() { const close = open[open.length - 1]; if (close) close(); }
