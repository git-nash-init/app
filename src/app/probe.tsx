// Temporary: finds out why typed text is invisible in some fields on Android. Removed once known.
import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/ui';
import { font } from '@/ui/theme';

const FULL = { fontFamily: font.regular, fontSize: 16, color: '#000000', paddingVertical: 8, flex: 1, minWidth: 0 } as const;

const VARIANTS: { id: string; note: string; props: TextInputProps; suffix?: boolean }[] = [
  { id: 'a', note: 'as shipped', props: { style: [FULL, { lineHeight: undefined }] } },
  { id: 'b', note: 'no lineHeight key', props: { style: FULL } },
  { id: 'c', note: 'number pad', props: { style: FULL, keyboardType: 'decimal-pad' } },
  { id: 'd', note: 'with suffix', props: { style: FULL }, suffix: true },
  { id: 'e', note: 'system font', props: { style: { ...FULL, fontFamily: undefined } } },
  { id: 'f', note: 'no padding', props: { style: { ...FULL, paddingVertical: 0 } } },
  { id: 'g', note: 'fixed height', props: { style: { ...FULL, paddingVertical: 0, height: 48 } } },
  { id: 'h', note: 'heavy 30', props: { style: { ...FULL, fontFamily: font.heavy, fontSize: 30, paddingVertical: 0 } } },
  { id: 'i', note: 'no autocorrect', props: { style: FULL, autoCorrect: false } },
  { id: 'j', note: 'no placeholder', props: { style: FULL, placeholder: undefined } },
];

function Probe({ id, note, props, suffix }: (typeof VARIANTS)[number]) {
  const [value, setValue] = useState('');
  return (
    <View style={styles.cell}>
      <Text variant="legal">{`${id} ${note} [${value}]`}</Text>
      <View style={styles.box}>
        <TextInput placeholder="Hint" value={value} onChangeText={setValue} testID={`probe-${id}`} {...props} />
        {suffix ? <Text>mi</Text> : null}
      </View>
    </View>
  );
}

export default function ProbeScreen() {
  return (
    <SafeAreaView style={styles.page}>
      {VARIANTS.map((variant) => (
        <Probe key={variant.id} {...variant} />
      ))}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF', flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', padding: 8 },
  cell: { width: '50%', padding: 4 },
  box: { minHeight: 50, borderWidth: 2, borderColor: '#888888', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
});
