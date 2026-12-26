import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { MAX_WIDTH, space, useColors } from './theme';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/** Modal bottom sheet for short, focused choices. Tapping the scrim or pressing back closes it. */
export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.sheet, paddingBottom: insets.bottom + space.xl }]}>
          <View style={[styles.edge, { backgroundColor: colors.primary }]} />
          <Text variant="headline" accessibilityRole="header">
            {title}
          </Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.md },
  edge: { position: 'absolute', top: 0, left: 0, right: 0, height: 7 },
});
