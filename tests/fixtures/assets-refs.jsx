// Files a theme names (tests/kit.test.mjs): which of them check.mjs finds missing or not loadable.
import { View, Image } from '@lordos/sdk';
export const wallpapers = [
  { id: 'night', src: 'assets/wallpapers/night.jpg' },          // missing
  { id: 'day', src: 'assets/wallpapers/day.png' },              // there
];
export const fonts = { title: './assets/fonts/Orbitron.ttf' }; // a font file: LordOS loads none from a theme
export const iconFont = 'assets/icons/material.woff2';         // the same
export const Logo = () => <Image src="images/logo.png" />;      // there, but outside assets/: never installed
export const Glyph = ({ id }) => <Image src={`assets/glyphs/${id}.png`} />;   // no file matches
export const Folder = ({ id }) => <Image src={'assets/icons/' + id + '.png'} />;   // the folder is there
export const Svg = () => <Image src="assets/logo.svg" />;       // SVG: not drawn from a theme
