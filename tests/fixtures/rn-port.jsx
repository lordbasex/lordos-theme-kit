// A component ported from React Native as it was (tests/kit.test.mjs): every line below is a mistake check.mjs names.
import { View, Pressable, MaterialIcon, useSystemState, useSystemControls, useMediaSession, useSystemClock, registerTranslations, useBattery } from '@lordos/sdk';
import * as SDK from '@lordos/sdk';
import { useState, useFoo } from 'react';
import { apps, nothing } from '@lordos/apps';
const styles = StyleSheet.create({ img: { resizeMode: 'cover' } });
export const Port = () => (
  <View onPress={() => 1} inset={3}>
    <Pressable onPress={() => 2} />
    <SDK.Image source={{ uri: 'x' }} resizeMode="cover" />
    <SDK.TextInput placeholderTextColor="#888" />
    {SDK.useSystemClock()}
  </View>
);
