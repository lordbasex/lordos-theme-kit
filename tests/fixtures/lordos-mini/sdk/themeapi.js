// a stand-in for LordOS's sdk/themeapi.js, the same shape (tests/kit.test.mjs, gen-api)
const COMPONENTS = ['View', 'Text', 'Image', 'Gone'];
const FUNCTIONS = ['t', 'direction', 'notExported'];
const CAPABILITY = {
  battery: ['useBattery', 'BatteryGlyph'],
  media: ['useNowPlaying'],
};
const themeReact = () => Object.freeze({
  createElement: (...a) => lord.themeCall(themeCreateElement, ...a), Fragment: React.Fragment,
  useState: (init) => { const [v, set] = React.useState(fnOr(init)); return [v, setterFor(set)]; },
  useEffect: effect(React.useEffect),
});

export function makeThemeSdk({ id, caps }) {
  const sdk = {};
  for (const [n, type] of [['View', 'view'], ['Text', 'text']]) { sdk[n] = wrapComponent(type, n); facadeTypes.add(sdk[n]); }
  for (const [n, C] of [['Layer', ThemeLayer], ['WindowShell', ThemeWindowShell]]) { facadeTypes.add(C); sdk[n] = C; }
  sdk.settings = Object.freeze({ get: () => snapshot(SDK.settings.get()) });
  sdk.dock = SDK.dock ? Object.freeze({}) : undefined;
  sdk.trash = SDK.trash ? Object.freeze({}) : undefined;
  sdk.startShell = (el) => startThemeShell(el);
  return Object.freeze(sdk);
}
