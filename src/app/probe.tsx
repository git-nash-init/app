// Temporary: finds out why typed text is invisible in some fields on Android. Removed once known.
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Field, Text } from '@/ui';
import { font } from '@/ui/theme';

const FULL = { fontFamily: font.regular, fontSize: 16, color: '#000000', paddingVertical: 8, flex: 1, minWidth: 0 } as const;

const VARIANTS: { id: string; note: string; props: TextInputProps; suffix?: boolean }[] = [
  { id: 'a', note: 'base + space', props: { style: FULL } },
  { id: 'b', note: 'maxLength', props: { style: FULL, maxLength: 80 } },
  { id: 'c', note: 'selectionColor', props: { style: FULL, selectionColor: '#F5A623' } },
  { id: 'd', note: 'cap words', props: { style: FULL, autoCapitalize: 'words' } },
  { id: 'e', note: 'a11y label', props: { style: FULL, accessibilityLabel: 'Label' } },
  { id: 'f', note: 'hint colour', props: { style: FULL, placeholderTextColor: '#666661' } },
  { id: 'g', note: 'multiline=undefined', props: { style: FULL, multiline: undefined } },
  { id: 'h', note: 'all but maxLength', props: { style: FULL, selectionColor: '#F5A623', autoCapitalize: 'words', accessibilityLabel: 'x', placeholderTextColor: '#666661' } },
];

function FieldProbe({ id }: { id: string }) {
  const [value, setValue] = useState('');
  return (
    <View style={styles.cell}>
      <Field label={`${id} real [${value}]`} value={value} onChangeText={setValue} placeholder="Hint" maxLength={80} testID={`probe-${id}`} />
    </View>
  );
}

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
      <FieldProbe id="i" />
      <ScrollView style={styles.cell} keyboardShouldPersistTaps="handled">
        <FieldProbe id="j" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF', flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', padding: 8 },
  cell: { width: '50%', padding: 4 },
  box: { minHeight: 50, borderWidth: 2, borderColor: '#888888', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
});
