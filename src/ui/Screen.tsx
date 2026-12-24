import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { space, useColors } from './theme';

export interface ScreenProps {
  children: ReactNode;
  /** Large in-content title for tab screens that have no navigation header. */
  title?: string;
  subtitle?: string;
  headerRight?: ReactNode;
  scroll?: boolean;
  /** Pinned below the scroll area and never overlapped by it (ad banner, primary action). */
  footer?: ReactNode;
  /** Apply the top safe-area inset. Off for screens under a navigation header. */
  topInset?: boolean;
  scrollProps?: ScrollViewProps;
}

const MAX_WIDTH = 640;

export function Screen({ children, title, subtitle, headerRight, scroll = true, footer, topInset = true, scrollProps }: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const header = title ? (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text variant="headline" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {headerRight}
    </View>
  ) : null;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background, paddingTop: topInset ? insets.top : 0 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          {...scrollProps}>
          <View style={styles.column}>
            {header}
            {children}
          </View>
        </ScrollView>
      ) : (
        <View style={[styles.column, styles.fill]}>
          {header}
          {children}
        </View>
      )}
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1, paddingHorizontal: space.lg, paddingTop: space.lg },
  scrollContent: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xxl },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  headerText: { flex: 1, gap: 2 },
});
