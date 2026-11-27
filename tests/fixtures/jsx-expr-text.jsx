// Text hard-coded inside JSX expressions (tests/kit.test.mjs): the "flagged" lines are errors, the others are fine.
import { View, Text, t } from '@lordos/sdk';
export const A = ({ open, name, mode, items }) => (
  <View title={open ? 'Close the panel' : t('theme-test-glass.bar.apps')}>
    <Text>{open ? 'Close' : 'Open'}</Text>
    <Text>{name || 'Untitled'}</Text>
    <Text>{`Hello ${name}`}</Text>
    <Text>{'Hi ' + name}</Text>
    <Text>{mode === 'dark' ? t('theme-test-glass.bar.apps') : null}</Text>
    <Text>{items.map((x) => x.label || 'No name')}</Text>
    <View style={{ textAlign: 'center', fontFamily: 'theme' }} />
    <Text>{f({ mode: 'dark', kind: 'files' })}</Text>
    <Text>{t('theme-test-glass.bar.window')}</Text>
  </View>
);
const f = (o) => o.mode;
