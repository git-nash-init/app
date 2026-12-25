import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from './Backdrop';
import { Text } from './Text';
import { MAX_WIDTH, space, TAB_BAR } from './theme';

/** Room a tab page leaves at the bottom so the floating tab bar never covers its last row. */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  return TAB_BAR.height + TAB_BAR.gap * 2 + insets.bottom;
}

export interface ScreenProps {
  children: ReactNode;
  /** Small uppercase line above the title. */
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  headerRight?: ReactNode;
  scroll?: boolean;
  /** Pinned below the scroll area and never overlapped by it (the ad banner). */
  footer?: ReactNode;
  scrollProps?: ScrollViewProps;
}

/** Page shell for the four tab pages: backdrop, large title, scrolling column. */
export function Screen({ children, eyebrow, title, subtitle, headerRight, scroll = true, footer, scrollProps }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  // The footer is usually an ad banner, which renders nothing until an ad has loaded.
  const [footerHeight, setFooterHeight] = useState(0);
  const hasFooter = footerHeight > 0;

  const header = title ? (
    <View style={styles.header}>
      <View style={styles.headerText}>
        {eyebrow ? (
          <Text variant="label" color="accent">
            {eyebrow}
          </Text>
        ) : null}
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
    <View style={styles.root}>
      <Backdrop />
      <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top }]} behavior="padding">
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.scrollContent, { paddingBottom: hasFooter ? space.md : tabSpace + space.md }]}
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
        {footer ? (
          <View style={hasFooter ? { marginBottom: tabSpace } : null} onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}>
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1, paddingHorizontal: space.md, paddingTop: space.md },
  scrollContent: { paddingHorizontal: space.md, paddingTop: space.md },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, marginBottom: space.xxs },
  headerText: { flex: 1, gap: 2 },
});
