import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { radius, space, useColors } from './theme';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/**
 * Modal bottom sheet for short, focused choices. Tapping the scrim or pressing back closes it.
 * A modal draws in its own window, which Android cannot blur through, so the sheet is
 * frosted (dense fill, bright edge, gloss) rather than live-blurred.
 */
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
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.sheet, borderColor: colors.glassEdge, paddingBottom: insets.bottom + space.xl }]}>
          <LinearGradient
            pointerEvents="none"
            colors={[colors.sheen, 'rgba(255, 255, 255, 0)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.gloss}
          />
          <View style={[styles.grabber, { backgroundColor: colors.glassEdge }]} />
          <Text variant="title" accessibilityRole="header">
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
  sheet: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    gap: space.md,
    overflow: 'hidden',
  },
  gloss: { position: 'absolute', left: 0, right: 0, top: 0, height: 72 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: space.xs },
});
