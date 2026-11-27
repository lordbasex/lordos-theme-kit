// a stand-in for LordOS's sdk/index.js (tests/kit.test.mjs, gen-api)
export { View, Text, Image } from '@lordos/runtime';
export { t, direction } from './i18n.js';
export { useBattery, BatteryGlyph } from './battery.js';
export { dock } from './dock.js';
export function startShell() {}
export const settings = {};
export * as fs from './fs.js';
