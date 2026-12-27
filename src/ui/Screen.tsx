import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { DISMISS_KEYBOARD, MAX_WIDTH, space, useColors } from './theme';

export interface ScreenProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  /** Full-bleed artwork above the title; it runs up under the status bar. */
  hero?: ReactNode;
  /** Pinned below the scroll area and never overlapped by it (the ad banner). */
  footer?: ReactNode;
}

/** Page shell for the four tab pages: optional artwork, heavy title, scrolling column. */
export function Screen({ children, title, subtitle, headerRight, hero, footer }: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: colors.canvas }]} behavior="padding">
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode={DISMISS_KEYBOARD} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {hero ?? <View style={{ height: insets.top }} />}
        <View style={styles.column}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text variant="headline" accessibilityRole="header" testID="screen-title">
                {title}
              </Text>
              {subtitle ? (
                <Text variant="body" color="textMuted">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {headerRight}
          </View>
          {children}
        </View>
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: space.xxl },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, marginBottom: space.xxs },
  headerText: { flex: 1, gap: 2 },
});
