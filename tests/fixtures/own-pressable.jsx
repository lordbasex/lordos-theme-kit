// A theme's own component named like React Native's, with its own onPress (tests/kit.test.mjs): fine.
import { View } from '@lordos/sdk';
function Pressable({ onPress, children }) { return <View onClick={onPress}>{children}</View>; }
export const Fine = () => <Pressable onPress={() => 1} />;
